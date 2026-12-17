import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { supabase } from "@/lib/supabase";
import { verifyCoreBaseToken } from "@/lib/corebase-client";

const LOCAL_SYNC_DIR = path.join(process.cwd(), ".corex-sync");

async function readLocalStore(userId: string): Promise<StoredPayload | null> {
  try {
    const raw = await fs.readFile(path.join(LOCAL_SYNC_DIR, `${userId}.json`), "utf8");
    return parseStoredPayload(raw);
  } catch {
    return null;
  }
}

async function writeLocalStore(userId: string, payload: StoredPayload): Promise<boolean> {
  try {
    await fs.mkdir(LOCAL_SYNC_DIR, { recursive: true });
    await fs.writeFile(
      path.join(LOCAL_SYNC_DIR, `${userId}.json`),
      JSON.stringify(payload),
      "utf8"
    );
    return true;
  } catch {
    return false;
  }
}

type StoredChat = {
  id: string;
  title?: string;
  createdAt?: number;
  updatedAt?: number;
  messages?: any[];
  pinned?: boolean;
  locked?: boolean;
  archived?: boolean;
  project?: string;
};

type StoredPayload = {
  chats: StoredChat[];
  deleted: Record<string, number>;
};

const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

function toUserUuid(rawId: string): string {
  if (isUuid(rawId)) return rawId;
  const hash = crypto.createHash("sha256").update(`corex:${rawId}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function extractBearerToken(req: Request): string {
  const auth = req.headers.get("authorization") || "";
  return auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
}

function parseStoredPayload(raw: string | null | undefined): StoredPayload {
  try {
    const parsed = JSON.parse(raw || "[]");
    if (Array.isArray(parsed)) {
      return { chats: parsed, deleted: {} };
    }
    if (parsed && typeof parsed === "object") {
      return {
        chats: Array.isArray(parsed.chats) ? parsed.chats : [],
        deleted:
          parsed.deleted && typeof parsed.deleted === "object" && !Array.isArray(parsed.deleted)
            ? parsed.deleted
            : {},
      };
    }
  } catch {}
  return { chats: [], deleted: {} };
}

function mergeChatLists(
  server: StoredPayload,
  incomingChats: StoredChat[],
  deletedIds: string[] = [],
  incomingDeleted: Record<string, number> = {}
): StoredPayload {
  const now = Date.now();
  const cutoff = now - TOMBSTONE_TTL_MS;
  const mergedDeleted: Record<string, number> = {};

  for (const [id, ts] of Object.entries({ ...server.deleted, ...incomingDeleted })) {
    if (typeof ts === "number" && ts >= cutoff) {
      mergedDeleted[id] = Math.max(mergedDeleted[id] || 0, ts);
    }
  }
  for (const id of deletedIds) {
    if (id) mergedDeleted[id] = now;
  }

  const byId = new Map<string, StoredChat>();
  for (const c of server.chats) {
    if (c?.id) byId.set(c.id, c);
  }
  for (const c of incomingChats) {
    if (!c?.id) continue;
    const existing = byId.get(c.id);
    if (!existing) {
      byId.set(c.id, c);
      continue;
    }
    const cUpdated = c.updatedAt || 0;
    const eUpdated = existing.updatedAt || 0;
    if (cUpdated > eUpdated) {
      byId.set(c.id, c);
    } else if (cUpdated === eUpdated) {
      const cLen = c.messages?.length || 0;
      const eLen = existing.messages?.length || 0;
      if (cLen >= eLen) byId.set(c.id, c);
    }
  }

  const mergedChats = Array.from(byId.values())
    .filter((c) => {
      const delTs = mergedDeleted[c.id];
      return !delTs || (c.updatedAt || 0) > delTs;
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 40);

  return { chats: mergedChats, deleted: mergedDeleted };
}

async function verifyUserToken(token: string): Promise<{ id: string; email?: string } | null> {
  if (!token) return null;
  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (!error && data?.user?.id) {
      return { id: data.user.id, email: data.user.email };
    }
  } catch {}
  try {
    const verified = await verifyCoreBaseToken(token);
    if (verified && verified.id) {
      return { id: String(verified.id), email: verified.email };
    }
  } catch {}
  return null;
}

function getCanonicalUserIds(verified: { id: string; email?: string }): {
  primaryId: string;
  legacyId: string | null;
} {
  const email = verified.email?.trim().toLowerCase();
  const primaryId = toUserUuid(email ? `email:${email}` : verified.id);
  const legacyId = toUserUuid(verified.id);
  return {
    primaryId,
    legacyId: legacyId !== primaryId ? legacyId : null,
  };
}

export async function GET(req: Request) {
  try {
    const token = extractBearerToken(req);
    const verified = await verifyUserToken(token);
    if (!verified || !verified.id) {
      return Response.json({ chats: [], deleted: {}, synced: false }, { status: token ? 401 : 200 });
    }

    const { primaryId, legacyId } = getCanonicalUserIds(verified);
    const idsToCheck = legacyId ? [primaryId, legacyId] : [primaryId];

    const { data, error } = await supabase
      .from("chat_messages")
      .select("id, user_id, role, message, created_at")
      .in("user_id", idsToCheck)
      .eq("role", "session_store")
      .order("created_at", { ascending: false });

    if (!error && data && data.length > 0) {
      let merged: StoredPayload = { chats: [], deleted: {} };
      for (const row of data) {
        const p = parseStoredPayload(row.message);
        merged = mergeChatLists(merged, p.chats, [], p.deleted);
      }
      const localPrimary = await readLocalStore(primaryId);
      if (localPrimary) {
        merged = mergeChatLists(merged, localPrimary.chats, [], localPrimary.deleted);
      }
      return Response.json({
        chats: merged.chats,
        deleted: merged.deleted,
        synced: true,
        backend: "supabase",
      });
    }

    // Fallback to server-side file store if Supabase chat_messages table is missing/blocked
    const localPrimary = await readLocalStore(primaryId);
    const localLegacy = legacyId ? await readLocalStore(legacyId) : null;
    if (localPrimary || localLegacy) {
      const merged = mergeChatLists(
        localPrimary || { chats: [], deleted: {} },
        localLegacy?.chats || [],
        [],
        localLegacy?.deleted || {}
      );
      return Response.json({
        chats: merged.chats,
        deleted: merged.deleted,
        synced: true,
        backend: "server-store",
      });
    }

    return Response.json({ chats: [], deleted: {}, synced: true, backend: error ? "server-store" : "supabase" });
  } catch {
    return Response.json({ chats: [], deleted: {}, synced: false });
  }
}

export async function POST(req: Request) {
  try {
    const token = extractBearerToken(req);
    const verified = await verifyUserToken(token);
    if (!verified || !verified.id) {
      return Response.json({ synced: false }, { status: 401 });
    }

    const body = await req.json();
    const incomingChats = body?.chats;
    const deletedIds = Array.isArray(body?.deletedIds) ? body.deletedIds : [];
    const incomingDeleted =
      body?.deleted && typeof body.deleted === "object" && !Array.isArray(body.deleted)
        ? body.deleted
        : {};

    if (!Array.isArray(incomingChats)) {
      return Response.json({ synced: false }, { status: 400 });
    }

    const { primaryId, legacyId } = getCanonicalUserIds(verified);
    const idsToCheck = legacyId ? [primaryId, legacyId] : [primaryId];

    const { data: existingRows, error: selectErr } = await supabase
      .from("chat_messages")
      .select("id, user_id, message")
      .in("user_id", idsToCheck)
      .eq("role", "session_store")
      .order("created_at", { ascending: false });

    const localPrimary = await readLocalStore(primaryId);
    const localLegacy = legacyId ? await readLocalStore(legacyId) : null;

    let supabasePayload: StoredPayload = { chats: [], deleted: {} };
    if (!selectErr && existingRows && existingRows.length > 0) {
      for (const row of existingRows) {
        const p = parseStoredPayload(row.message);
        supabasePayload = mergeChatLists(supabasePayload, p.chats, [], p.deleted);
      }
    }

    let serverPayload = supabasePayload;
    if (localPrimary) {
      serverPayload = mergeChatLists(serverPayload, localPrimary.chats, [], localPrimary.deleted);
    }
    if (localLegacy) {
      serverPayload = mergeChatLists(serverPayload, localLegacy.chats, [], localLegacy.deleted);
    }

    const merged = mergeChatLists(serverPayload, incomingChats, deletedIds, incomingDeleted);
    const serialized = JSON.stringify(merged);

    let supabaseOk = false;
    if (!selectErr) {
      await supabase
        .from("chat_messages")
        .delete()
        .in("user_id", idsToCheck)
        .eq("role", "session_store");

      const { error } = await supabase.from("chat_messages").insert([
        {
          user_id: primaryId,
          role: "session_store",
          message: serialized,
        },
      ]);
      supabaseOk = !error;
    }

    const localOk = await writeLocalStore(primaryId, merged);

    return Response.json({
      chats: merged.chats,
      deleted: merged.deleted,
      synced: supabaseOk || localOk,
      backend: supabaseOk ? "supabase" : "server-store",
    });
  } catch {
    return Response.json({ synced: false });
  }
}
