import { GoogleGenAI } from "@google/genai";
import {
  getOrderedModelCandidates,
  recordModelSuccess,
  recordModelFailure,
} from "@/lib/corex/agent";

let _genai: GoogleGenAI | null = null;
function getGenAIClient(): GoogleGenAI {
  if (!_genai) {
    _genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  }
  return _genai;
}

function cleanGeneratedTitle(raw: string): string {
  return raw
    .replace(/^["'`*#\-\s]+|["'`*#\-\s]+$/g, "")
    .replace(/^title:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 64);
}

function fallbackIntentTitle(messages: Array<{ role: string; text: string }>): string {
  const firstUser = messages.find((m) => m.role === "user")?.text || "";
  const cleaned = firstUser
    .replace(/\s+/g, " ")
    .replace(/^(hi|hello|hey|please|can you|could you|help me|explain how|explain|tell me about|what is|how to|write a|create a|make a)\s+/i, "")
    .replace(/[?!.]+$/g, "")
    .trim();
  if (!cleaned) return "New Conversation";
  const words = cleaned.split(" ").slice(0, 5).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const currentTitle = String(body?.currentTitle || "").trim();
    const allowUpdate = Boolean(body?.allowUpdate);
    const projectName = String(body?.projectName || "").trim();

    const usable = rawMessages
      .filter((m: any) => m && typeof m.text === "string" && m.text.trim())
      .slice(0, 10)
      .map((m: any) => ({
        role: m.role === "user" ? "user" : "assistant",
        text: String(m.text).replace(/\s+/g, " ").trim().slice(0, 450),
      }));

    if (usable.length === 0) {
      return Response.json({ title: "New Chat", changed: false });
    }

    const transcript = usable
      .map((m: { role: string; text: string }) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
      .join("\n");

    const prompt = allowUpdate && currentTitle
      ? `You are an expert conversation title generator.
Current chat title: "${currentTitle}"${projectName ? `\nProject context: "${projectName}"` : ""}

Conversation:
${transcript}

Task:
- Decide if the conversation's main topic has shifted significantly away from "${currentTitle}".
- If it is still about the same topic or just a follow-up, reply with EXACTLY: NO_CHANGE
- If the topic shifted significantly, reply with ONLY a new concise, professional 3–6 word title that captures the overall intent (not a verbatim copy of the user message). Match the conversation's language. No quotes, no punctuation at the end.`
      : `You are an expert conversation title generator, like ChatGPT.${projectName ? `\nProject context: "${projectName}"` : ""}

Conversation:
${transcript}

Task:
- Generate a short, meaningful, professional title (3–6 words) based on the overall context and intent.
- Do NOT copy the user's question verbatim. Summarize the topic cleanly.
- Examples:
  - "Explain how transformers and attention mechanisms work." -> Understanding Transformers and Attention
  - "Help me build a CRM using Next.js and Supabase." -> Building a CRM with Next.js
- Match the language of the conversation (English, Hindi, Hinglish, or any other language).
- Return ONLY the title text — no quotes, no markdown, no trailing period.`;

    for (const modelName of getOrderedModelCandidates()) {
      const started = Date.now();
      try {
        const res = await getGenAIClient().models.generateContent({
          model: modelName,
          contents: prompt,
        });
        recordModelSuccess(modelName, Date.now() - started);
        const rawText = String(res?.text || "").trim();
        if (!rawText) continue;

        if (allowUpdate && /^NO_CHANGE$/i.test(rawText.replace(/["'.\s]/g, ""))) {
          return Response.json({ title: currentTitle, changed: false });
        }

        const cleaned = cleanGeneratedTitle(rawText);
        if (cleaned) {
          return Response.json({ title: cleaned, changed: cleaned !== currentTitle });
        }
      } catch {
        recordModelFailure(modelName);
      }
    }

    if (allowUpdate && currentTitle) {
      return Response.json({ title: currentTitle, changed: false });
    }
    return Response.json({
      title: fallbackIntentTitle(usable),
      changed: true,
    });
  } catch {
    return Response.json({ title: "New Chat", changed: false });
  }
}
