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

export type PromptRecord = {
  id: string;
  user_id: string;
  title: string;
  content: string;
  category: string;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
};

function localPromptsPath(userId: string): string {
  return path.join(process.cwd(), ".corex-sync", `prompts-${userId}.json`);
}

async function readLocalPrompts(userId: string): Promise<PromptRecord[]> {
  try {
    const raw = await fs.readFile(localPromptsPath(userId), "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalPrompts(
  userId: string,
  items: PromptRecord[]
): Promise<void> {
  try {
    const file = localPromptsPath(userId);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(items), "utf8");
  } catch {}
}

export async function GET(req: Request) {
  const token = extractBearerToken(req);
  const verified = await verifyUserToken(token);
  if (!verified) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { primaryId, legacyId } = getCanonicalUserIds(verified);
  const userIds = legacyId ? [primaryId, legacyId] : [primaryId];

  try {
    const { data, error } = await supabase
      .from("corex_prompts")
      .select("*")
      .in("user_id", userIds)
      .order("updated_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      return Response.json({ prompts: data });
    }
  } catch {}

  const local = await readLocalPrompts(primaryId);
  return Response.json({ prompts: local });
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

  const title = String(body.title || "").trim().slice(0, 120);
  const content = String(body.content || "").trim().slice(0, 8000);
  const category = String(body.category || "My Prompts").trim().slice(0, 60) || "My Prompts";
  const is_favorite = Boolean(body.is_favorite);

  if (!title || !content) {
    return Response.json(
      { error: "Title and prompt content are required." },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const record: PromptRecord = {
    id: `prm-${crypto.randomBytes(6).toString("hex")}`,
    user_id: primaryId,
    title,
    content,
    category,
    is_favorite,
    created_at: now,
    updated_at: now,
  };

  let savedToSupabase = false;
  try {
    const { error } = await supabase.from("corex_prompts").insert(record);
    if (!error) savedToSupabase = true;
  } catch {}

  if (!savedToSupabase) {
    const local = await readLocalPrompts(primaryId);
    local.unshift(record);
    await writeLocalPrompts(primaryId, local);
  }

  return Response.json({ prompt: record });
}

export async function PATCH(req: Request) {
  const token = extractBearerToken(req);
  const verified = await verifyUserToken(token);
  if (!verified) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { primaryId, legacyId } = getCanonicalUserIds(verified);
  const userIds = legacyId ? [primaryId, legacyId] : [primaryId];

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const id = String(body.id || "").trim();
  if (!id) {
    return Response.json({ error: "Missing prompt id" }, { status: 400 });
  }

  const updates: Partial<PromptRecord> = {
    updated_at: new Date().toISOString(),
  };
  if (typeof body.title === "string") updates.title = body.title.trim().slice(0, 120);
  if (typeof body.content === "string") updates.content = body.content.trim().slice(0, 8000);
  if (typeof body.category === "string") updates.category = body.category.trim().slice(0, 60);
  if (typeof body.is_favorite === "boolean") updates.is_favorite = body.is_favorite;

  let updatedRow: PromptRecord | null = null;
  try {
    const { data, error } = await supabase
      .from("corex_prompts")
      .update(updates)
      .eq("id", id)
      .in("user_id", userIds)
      .select()
      .maybeSingle();
    if (!error && data) updatedRow = data as PromptRecord;
  } catch {}

  if (!updatedRow) {
    const local = await readLocalPrompts(primaryId);
    const idx = local.findIndex((p) => p.id === id);
    if (idx >= 0) {
      local[idx] = { ...local[idx], ...updates };
      updatedRow = local[idx];
      await writeLocalPrompts(primaryId, local);
    }
  }

  return Response.json({ ok: true, prompt: updatedRow });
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
  const id = url.searchParams.get("id")?.trim();
  if (!id) {
    return Response.json({ error: "Missing prompt id" }, { status: 400 });
  }

  try {
    await supabase
      .from("corex_prompts")
      .delete()
      .eq("id", id)
      .in("user_id", userIds);
  } catch {}

  const local = await readLocalPrompts(primaryId);
  const next = local.filter((p) => p.id !== id);
  await writeLocalPrompts(primaryId, next);

  return Response.json({ ok: true });
}
