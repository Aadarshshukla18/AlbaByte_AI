import fs from "fs/promises";
import path from "path";
import { supabase } from "@/lib/supabase";
import {
  extractBearerToken,
  verifyUserToken,
  getCanonicalUserIds,
} from "@/lib/corex/authServer";

export const runtime = "nodejs";

type FeedbackRecord = {
  id: string;
  user_id: string;
  chat_id: string;
  message_index: number;
  message_excerpt: string;
  rating: "like" | "dislike";
  reason: string;
  updated_at: string;
};

function localFileForUser(userId: string): string {
  return path.join(process.cwd(), ".corex-sync", `feedback-${userId}.json`);
}

async function readLocalFeedback(userId: string): Promise<FeedbackRecord[]> {
  try {
    const raw = await fs.readFile(localFileForUser(userId), "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalFeedback(
  userId: string,
  items: FeedbackRecord[]
): Promise<void> {
  try {
    const file = localFileForUser(userId);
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

  const url = new URL(req.url);
  const chatId = url.searchParams.get("chatId")?.trim();

  try {
    let query = supabase
      .from("corex_message_feedback")
      .select("*")
      .in("user_id", userIds);
    if (chatId) query = query.eq("chat_id", chatId);
    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      return Response.json({ feedback: data });
    }
  } catch {}

  const local = await readLocalFeedback(primaryId);
  const filtered = chatId
    ? local.filter((f) => f.chat_id === chatId)
    : local;
  return Response.json({ feedback: filtered });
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

  const chatId = String(body.chatId || "").trim();
  const messageIndex = Number(body.messageIndex);
  const rating = body.rating === "like" ? "like" : body.rating === "dislike" ? "dislike" : null;
  const reason = String(body.reason || "").trim().slice(0, 600);
  const messageExcerpt = String(body.messageExcerpt || "").trim().slice(0, 200);

  if (!chatId || !Number.isInteger(messageIndex) || messageIndex < 0 || !rating) {
    return Response.json({ error: "Invalid feedback payload" }, { status: 400 });
  }

  const id = `${primaryId}:${chatId}:${messageIndex}`;
  const record: FeedbackRecord = {
    id,
    user_id: primaryId,
    chat_id: chatId,
    message_index: messageIndex,
    message_excerpt: messageExcerpt,
    rating,
    reason,
    updated_at: new Date().toISOString(),
  };

  let savedToSupabase = false;
  try {
    const { error } = await supabase
      .from("corex_message_feedback")
      .upsert(record, { onConflict: "id" });
    if (!error) savedToSupabase = true;
  } catch {}

  if (!savedToSupabase) {
    const local = await readLocalFeedback(primaryId);
    const idx = local.findIndex((f) => f.id === id);
    if (idx >= 0) local[idx] = record;
    else local.push(record);
    await writeLocalFeedback(primaryId, local);
  }

  return Response.json({ ok: true, feedback: record });
}

export async function DELETE(req: Request) {
  const token = extractBearerToken(req);
  const verified = await verifyUserToken(token);
  if (!verified) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { primaryId } = getCanonicalUserIds(verified);

  const url = new URL(req.url);
  const chatId = url.searchParams.get("chatId")?.trim();
  const messageIndex = Number(url.searchParams.get("messageIndex"));

  if (!chatId || !Number.isInteger(messageIndex)) {
    return Response.json({ error: "Missing chatId or messageIndex" }, { status: 400 });
  }

  const id = `${primaryId}:${chatId}:${messageIndex}`;
  try {
    await supabase.from("corex_message_feedback").delete().eq("id", id);
  } catch {}

  const local = await readLocalFeedback(primaryId);
  const next = local.filter((f) => f.id !== id);
  await writeLocalFeedback(primaryId, next);

  return Response.json({ ok: true });
}
