import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

let _ai: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI {
  if (!_ai) {
    _ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || "",
    });
  }
  return _ai;
}

const TRANSCRIBE_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-3.1-flash-lite",
];

const LIVE_TRANSCRIBE_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

function buildLiveAudioPrompt(): string {
  return `Quickly transcribe this partial live audio clip accurately in English or Romanized Hindi/Hinglish. Fix obvious phonetic mishearings like "AlbaByte" and "CoreBase". Return ONLY the spoken words so far, no quotes or commentary. If silent, return empty string.`;
}

function buildAudioPrompt(draft: string): string {
  const draftHint = draft
    ? `\n\nA rough live speech-to-text draft captured while speaking was:\n"${draft}"\nUse the audio as the primary source of truth, and use the draft only as a secondary hint if parts of the audio are quiet.`
    : "";

  return `You are AlbaByte's high-accuracy voice transcription and refinement engine.
Listen carefully to the spoken audio and produce the exact, clean, natural message the user intended to send to their AI assistant AlbaByte.

Rules:
1. The speaker may speak Indian English, Hindi, or Hinglish. Write Hindi/Hinglish naturally in clean Roman script while keeping English words in proper English spelling.
2. Understand context and fix all spelling mistakes, grammar slips, and phonetic mishearings — especially:
   - "AlbaByte" (often misheard by browsers as "Albert", "Alba byte", "Alba bite", "Alpha byte", "All the byte", "Alba white", "Alva byte")
   - "CoreBase" (often misheard as "core base", "corbase", "core bass")
   - Common terms: "Hi AlbaByte", "Hello AlbaByte", "leads", "tasks", "invoices", "PDF", "Excel", "CSV", "HRMS", "GST", "WhatsApp", "email", "meeting".
3. Preserve the user's exact meaning and tone — do not answer the prompt, do not add commentary, and do not wrap in quotes.
4. Return ONLY the final clean, properly punctuated text. If no speech is audible and no draft exists, return an empty string.${draftHint}`;
}

function buildTextRefinePrompt(draft: string): string {
  return `You are AlbaByte's voice transcript refinement engine.
The user spoke to their AI assistant AlbaByte and browser speech recognition produced this rough draft:
"${draft}"

Understand the user's intended meaning and fix spelling errors, broken words, and phonetic mishearings:
- Fix mishearings of "AlbaByte" (e.g. "Albert", "Alba byte", "Alba bite", "Alpha byte", "All the byte" when greeting or addressing the assistant -> "AlbaByte") and "CoreBase" ("core base", "corbase" -> "CoreBase").
- Keep Hindi/Hinglish in natural clean Roman script and English in proper spelling with clean punctuation.
- Do NOT answer the user's question and do NOT add extra commentary or quotes.
Return ONLY the refined text.`;
}

function cleanModelOutput(raw: string): string {
  return raw
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .trim();
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const audio = formData.get("audio") as File | null;
    const draft = String(formData.get("draft") || "").trim();
    const isLive = String(formData.get("live") || "") === "1";

    if (!audio && !draft) {
      return Response.json(
        { error: "No audio or draft text provided." },
        { status: 400 }
      );
    }

    const hasUsableAudio = Boolean(audio && audio.size >= 400);
    let base64Audio = "";
    let mimeType = "audio/webm";
    if (hasUsableAudio && audio) {
      const buffer = Buffer.from(await audio.arrayBuffer());
      base64Audio = buffer.toString("base64");
      mimeType = (audio.type || "audio/webm").split(";")[0] || "audio/webm";
    }

    let lastError: any = null;

    // 1. Primary: Audio + Draft refinement with Gemini
    if (hasUsableAudio && base64Audio) {
      const modelOrder = isLive ? LIVE_TRANSCRIBE_MODELS : TRANSCRIBE_MODELS;
      const promptText = isLive ? buildLiveAudioPrompt() : buildAudioPrompt(draft);
      for (const model of modelOrder) {
        try {
          const response = await getGenAI().models.generateContent({
            model,
            contents: [
              {
                role: "user",
                parts: [
                  {
                    inlineData: {
                      mimeType,
                      data: base64Audio,
                    },
                  },
                  {
                    text: promptText,
                  },
                ],
              },
            ],
          });

          const transcript = cleanModelOutput(response.text || "");
          if (transcript || isLive) {
            return Response.json({ transcript, refined: !isLive, model });
          }
        } catch (err: any) {
          lastError = err;
          // Try next model on any error (404, 429, 400, etc.)
          continue;
        }
      }
    }

    // 2. Fallback: Refine the rough live-speech draft text with Gemini
    if (draft) {
      for (const model of TRANSCRIBE_MODELS) {
        try {
          const response = await getGenAI().models.generateContent({
            model,
            contents: [{ role: "user", parts: [{ text: buildTextRefinePrompt(draft) }] }],
          });

          const transcript = cleanModelOutput(response.text || "");
          if (transcript) {
            return Response.json({ transcript, refined: true, model });
          }
        } catch (err: any) {
          lastError = err;
          continue;
        }
      }
      // Return original draft if all models failed
      return Response.json({ transcript: draft, refined: false });
    }

    throw lastError || new Error("Transcription failed.");
  } catch (err: any) {
    console.error("TRANSCRIBE ERROR:", err);
    return Response.json(
      { error: err?.message || "Transcription failed." },
      { status: 500 }
    );
  }
}
