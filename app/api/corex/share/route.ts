import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { supabase } from "@/lib/supabase";
import {
  extractBearerToken,
  verifyUserToken,
  getCanonicalUserIds,
} from "@/lib/corex/authServer";

export const runtime = "nodejs";

type ShareMessage = {
  role: "user" | "assistant";
  text: string;
  timestamp?: number;
};

type SharedChatRecord = {
  id: string;
  user_id: string;
  chat_id: string;
  title: string;
  messages: ShareMessage[];
  scope: "full" | "selected";
  revoked: boolean;
  expires_at: string | null;
  created_at: string;
};

const LOCAL_SHARE_FILE = path.join(process.cwd(), ".corex-sync", "shares.json");

async function readLocalShares(): Promise<SharedChatRecord[]> {
  try {
    const raw = await fs.readFile(LOCAL_SHARE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalShares(items: SharedChatRecord[]): Promise<void> {
  try {
    await fs.mkdir(path.dirname(LOCAL_SHARE_FILE), { recursive: true });
    await fs.writeFile(LOCAL_SHARE_FILE, JSON.stringify(items), "utf8");
  } catch {}
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const shareId = url.searchParams.get("id")?.trim();

  // Public lookup by share id
  if (shareId) {
    try {
      const { data, error } = await supabase
        .from("corex_shared_chats")
        .select("id, title, messages, scope, revoked, expires_at, created_at")
        .eq("id", shareId)
        .maybeSingle();

      if (!error && data) {
        const expired =
          data.expires_at && new Date(data.expires_at).getTime() <= Date.now();
        if (data.revoked || expired) {
          return Response.json(
            { error: "This shared link has been revoked or expired." },
            { status: 410 }
          );
        }
        return Response.json({ share: data });
      }
    } catch {}

    const local = await readLocalShares();
    const found = local.find((s) => s.id === shareId);
    if (!found) {
      return Response.json({ error: "Shared chat not found." }, { status: 404 });
    }
    const expired =
      found.expires_at && new Date(found.expires_at).getTime() <= Date.now();
    if (found.revoked || expired) {
      return Response.json(
        { error: "This shared link has been revoked or expired." },
        { status: 410 }
      );
    }
    return Response.json({
      share: {
        id: found.id,
        title: found.title,
        messages: found.messages,
        scope: found.scope,
        revoked: found.revoked,
        expires_at: found.expires_at,
        created_at: found.created_at,
      },
    });
  }

  // Authenticated list of user's shared links
  const token = extractBearerToken(req);
  const verified = await verifyUserToken(token);
  if (!verified) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { primaryId, legacyId } = getCanonicalUserIds(verified);
  const userIds = legacyId ? [primaryId, legacyId] : [primaryId];

  try {
    const { data, error } = await supabase
      .from("corex_shared_chats")
      .select("id, chat_id, title, scope, revoked, expires_at, created_at")
      .in("user_id", userIds)
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error && Array.isArray(data)) {
      return Response.json({ shares: data });
    }
  } catch {}

  const local = await readLocalShares();
  const mine = local
    .filter((s) => userIds.includes(s.user_id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 50)
    .map(({ id, chat_id, title, scope, revoked, expires_at, created_at }) => ({
      id,
      chat_id,
      title,
      scope,
      revoked,
      expires_at,
      created_at,
    }));

  return Response.json({ shares: mine });
}

export async function POST(req: Request) {
  const token = extractBearerToken(req);
  const verified = await verifyUserToken(token);
  if (!verified) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { primaryId } = getCanonicalUserIds(verified);

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const chatId = String(body.chatId || `chat-${Date.now()}`).trim();
  const title = String(body.title || "Shared Conversation").trim().slice(0, 140);
  const scope = body.scope === "selected" ? "selected" : "full";
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const messages: ShareMessage[] = rawMessages
    .filter((m: any) => m && typeof m.text === "string" && m.text.trim())
    .slice(0, 200)
    .map((m: any) => ({
      role: m.role === "user" ? "user" : "assistant",
      text: String(m.text),
      timestamp: typeof m.timestamp === "number" ? m.timestamp : undefined,
    }));

  if (messages.length === 0) {
    return Response.json(
      { error: "Cannot share an empty conversation." },
      { status: 400 }
    );
  }

  const expiresInDays =
    typeof body.expiresInDays === "number" && body.expiresInDays > 0
      ? Math.min(365, body.expiresInDays)
      : null;
  const expires_at = expiresInDays
    ? new Date(Date.now() + expiresInDays * 86400_000).toISOString()
    : null;

  const id = crypto.randomBytes(8).toString("hex");
  const record: SharedChatRecord = {
    id,
    user_id: primaryId,
    chat_id: chatId,
    title,
    messages,
    scope,
    revoked: false,
    expires_at,
    created_at: new Date().toISOString(),
  };

  let savedToSupabase = false;
  try {
    const { error } = await supabase.from("corex_shared_chats").insert(record);
    if (!error) savedToSupabase = true;
  } catch {}

  if (!savedToSupabase) {
    const local = await readLocalShares();
    local.unshift(record);
    await writeLocalShares(local.slice(0, 200));
  }

  const origin =
    req.headers.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://corex-ai-kappa.vercel.app";
  const shareUrl = `${origin.replace(/\/$/, "")}/share/${id}`;

  return Response.json({
    shareId: id,
    shareUrl,
    share: {
      id: record.id,
      chat_id: record.chat_id,
      title: record.title,
      scope: record.scope,
      revoked: record.revoked,
      expires_at: record.expires_at,
      created_at: record.created_at,
    },
  });
}

export async function DELETE(req: Request) {
  const token = extractBearerToken(req);
  const verified = await verifyUserToken(token);
  if (!verified) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { primaryId, legacyId } = getCanonicalUserIds(verified);
  const userIds = legacyId ? [primaryId, legacyId] : [primaryId];

  const url = new URL(req.url);
  const shareId = url.searchParams.get("id")?.trim();
  if (!shareId) {
    return Response.json({ error: "Missing share id" }, { status: 400 });
  }

  try {
    await supabase
      .from("corex_shared_chats")
      .update({ revoked: true })
      .eq("id", shareId)
      .in("user_id", userIds);
  } catch {}

  const local = await readLocalShares();
  let changed = false;
  const updated = local.map((s) => {
    if (s.id === shareId && userIds.includes(s.user_id)) {
      changed = true;
      return { ...s, revoked: true };
    }
    return s;
  });
  if (changed) {
    await writeLocalShares(updated);
  }

  return Response.json({ ok: true, revoked: true, id: shareId });
}
