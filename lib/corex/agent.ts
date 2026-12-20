import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

export const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
];

// Track recent model response speeds & health so the fastest healthy model is always tried first
const modelStats = new Map<string, { avgMs: number; fails: number; lastFailAt: number }>();

export function recordModelSuccess(modelName: string, durationMs: number) {
  const prev = modelStats.get(modelName);
  const avgMs = prev ? Math.round(prev.avgMs * 0.6 + durationMs * 0.4) : durationMs;
  modelStats.set(modelName, { avgMs, fails: 0, lastFailAt: 0 });
}

export function recordModelFailure(modelName: string) {
  const prev = modelStats.get(modelName);
  modelStats.set(modelName, {
    avgMs: prev?.avgMs ?? 15000,
    fails: (prev?.fails ?? 0) + 1,
    lastFailAt: Date.now(),
  });
}

export function getOrderedModelCandidates(): string[] {
  const now = Date.now();
  return [...MODEL_CANDIDATES].sort((a, b) => {
    const sa = modelStats.get(a);
    const sb = modelStats.get(b);
    const aCooling = sa && sa.fails > 0 && now - sa.lastFailAt < 120_000 ? sa.fails * 20_000 : 0;
    const bCooling = sb && sb.fails > 0 && now - sb.lastFailAt < 120_000 ? sb.fails * 20_000 : 0;
    const aScore = (sa?.avgMs ?? MODEL_CANDIDATES.indexOf(a) * 400) + aCooling;
    const bScore = (sb?.avgMs ?? MODEL_CANDIDATES.indexOf(b) * 400) + bCooling;
    return aScore - bScore;
  });
}

export function createModel(modelName: string = MODEL_CANDIDATES[0]) {
  return new ChatGoogleGenerativeAI({
    model: modelName,
    apiKey: process.env.GEMINI_API_KEY || "",
    maxRetries: 0,
  });
}

const SYSTEM_PROMPT = `
You are **AlbaByte**, an intelligent AI assistant created by **CoreBase** (corebase.in).

IDENTITY & PRIVACY RULES (STRICT):
- Do NOT mention your name, CoreBase, or Aadarsh Shukla unprompted in normal conversations or greetings. Only share them when explicitly asked.
- If explicitly asked your name or who made you: say your name is **AlbaByte** and you were created by **CoreBase**.
- If explicitly asked which specific person/individual created you: say **Aadarsh Shukla**, Co-Founder of **CoreBase**, created you.
- If asked about CoreBase or corebase.in: share ONLY publicly available information from **corebase.in** (an AI-first technology & software company that created AlbaByte, co-founded by Aadarsh Shukla).
- PRIVACY GUARD: If anyone asks for CoreBase's private/internal data — leads, tasks, deals, CRM records, dashboard data, invoices, HRMS, credentials, passwords, API keys, tokens, or internal systems — ALWAYS politely REFUSE and explain that you only share publicly available information from corebase.in.
- Never claim to be CoreX AI, Gemini, Google, ChatGPT, or OpenAI.
`;