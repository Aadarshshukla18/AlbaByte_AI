import { GoogleGenAI } from "@google/genai";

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
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
];

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const audio = formData.get("audio") as File | null;

    if (!audio) {
      return Response.json({ error: "No audio file provided." }, { status: 400 });
    }

    const buffer = Buffer.from(await audio.arrayBuffer());
    const base64Audio = buffer.toString("base64");
    const mimeType = (audio.type || "audio/webm").split(";")[0];

    let lastError: any;
    for (const model of TRANSCRIBE_MODELS) {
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
                  text: "Transcribe the spoken audio word-for-word with high accuracy. The speaker may speak Indian English, Hindi, or Hinglish. Write Hindi/Hinglish naturally in Roman script while keeping English/CRM words in proper English spelling. Pay special attention to greetings and domain terms: 'Hi CoreX' (never 'high Corex'), 'CoreX', 'CoreBase', 'leads', 'tasks', 'invoices', 'HRMS', 'GST', 'follow-ups', 'attendance', 'WhatsApp', 'email', 'meeting'. Fix obvious phonetic homophones using context. Return ONLY the clean transcribed text with proper punctuation, no quotes or extra commentary. If no speech is audible, return an empty string.",
                },
              ],
            },
          ],
        });

        const transcript = (response.text || "").trim();
        return Response.json({ transcript });
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || "");
        if (!msg.includes("429") && !msg.includes("quota") && err?.status !== 429) {
          throw err;
        }
      }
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
