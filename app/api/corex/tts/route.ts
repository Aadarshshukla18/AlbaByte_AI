import { NextRequest } from "next/server";

export const runtime = "nodejs";

const HINGLISH_REGEX =
  /\b(hai|hain|nahi|nahin|kya|kaise|kaisa|kaisi|aap|aapka|aapke|aapki|mein|mera|meri|mere|kar|karna|karo|raha|rahi|rahe|hoga|hogi|honge|bahut|ekdum|thoda|bhi|lekin|kyunki|aur|yaar|bhai|theek|accha|achha|batao|bataiye|dekho|suno|chahiye|zaroor|bilkul|wala|wali|wale)\b/i;

function detectLang(text: string, requested?: string | null): string {
  if (requested === "hi" || requested === "en" || requested === "en-IN") {
    return requested;
  }
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (HINGLISH_REGEX.test(text)) return "hi";
  return "en";
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " code block ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[#*_~>|]/g, " ")
    // Remove emojis and pictographs so TTS doesn't read odd symbols
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoChunks(text: string, maxLen = 180): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxLen) {
    let cut = -1;
    for (const sep of [". ", "! ", "? ", "। ", "\n", ", ", " "]) {
      const idx = remaining.lastIndexOf(sep, maxLen);
      if (idx > maxLen * 0.4) {
        cut = idx + sep.length;
        break;
      }
    }
    if (cut === -1) cut = maxLen;
    const part = remaining.slice(0, cut).trim();
    if (part) chunks.push(part);
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function fetchGoogleTtsChunk(chunk: string, lang: string): Promise<Buffer> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(
    lang
  )}&q=${encodeURIComponent(chunk)}`;

  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Referer: "https://translate.google.com/",
    },
  });

  if (!res.ok) {
    throw new Error(`TTS upstream failed (${res.status})`);
  }

  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

async function synthesizeMp3(rawText: string, requestedLang?: string | null) {
  const cleaned = cleanTextForSpeech(rawText).slice(0, 1800);
  if (!cleaned) {
    return new Response("Text is required", { status: 400 });
  }

  const lang = detectLang(cleaned, requestedLang);
  const chunks = splitIntoChunks(cleaned, 180);

  const buffers: Buffer[] = [];
  for (const chunk of chunks) {
    const buf = await fetchGoogleTtsChunk(chunk, lang);
    buffers.push(buf);
  }

  const combined = Buffer.concat(buffers);
  return new Response(new Uint8Array(combined), {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(combined.length),
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const text = req.nextUrl.searchParams.get("text") || "";
    const lang = req.nextUrl.searchParams.get("lang");
    return await synthesizeMp3(text, lang);
  } catch (err: any) {
    return new Response(err?.message || "Failed to generate audio", {
      status: 500,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const text = typeof body?.text === "string" ? body.text : "";
    const lang = typeof body?.lang === "string" ? body.lang : null;
    return await synthesizeMp3(text, lang);
  } catch (err: any) {
    return new Response(err?.message || "Failed to generate audio", {
      status: 500,
    });
  }
}
