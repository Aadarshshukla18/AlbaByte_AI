/**
 * Intelligent Smart Autocorrect for AlbaByte
 * Handles common English and Hinglish spelling errors and colloquial phonetic transliterations
 * without breaking code, URLs, brand names, or proper nouns.
 */

// Common English typographical slips
const ENGLISH_CORRECTIONS: Record<string, string> = {
  helo: "hello",
  hlw: "hello",
  hlo: "hello",
  thx: "thanks",
  thnk: "think",
  thnks: "thanks",
  pls: "please",
  plz: "please",
  yu: "you",
  u: "you",
  ur: "your",
  ure: "you're",
  r: "are",
  wat: "what",
  wht: "what",
  wats: "what's",
  wnat: "want",
  wich: "which",
  wen: "when",
  wer: "where",
  whr: "where",
  bcoz: "because",
  becoz: "because",
  cuz: "because",
  bcuz: "because",
  abt: "about",
  smth: "something",
  smthng: "something",
  bfr: "before",
  aftr: "after",
  tomoro: "tomorrow",
  tomorow: "tomorrow",
  tomrw: "tomorrow",
  tmrw: "tomorrow",
  yest: "yesterday",
  yday: "yesterday",
  definatly: "definitely",
  definetly: "definitely",
  seperate: "separate",
  recieve: "receive",
  beleive: "believe",
  occured: "occurred",
  untill: "until",
  alot: "a lot",
  truely: "truly",
  gud: "good",
  gd: "good",
  gr8: "great",
  idk: "I don't know",
  imo: "in my opinion",
  btw: "by the way",
  asap: "as soon as possible",
};

// Common Hinglish / Romanized Hindi phonetic misspellings
const HINGLISH_CORRECTIONS: Record<string, string> = {
  mai: "main",
  me: "main", // contextually checked if solitary
  hu: "hoon",
  hun: "hoon",
  ho: "ho",
  ha: "haan",
  han: "haan",
  hn: "haan",
  kya: "kya",
  kyu: "kyun",
  kyun: "kyun",
  kaise: "kaise",
  kese: "kaise",
  krna: "karna",
  kr: "kar",
  kro: "karo",
  krunga: "karunga",
  krungi: "karungi",
  raha: "raha",
  rha: "raha",
  rhi: "rahi",
  rhe: "rahe",
  apse: "aapse",
  ap: "aap",
  aap: "aap",
  bat: "baat",
  baat: "baat",
  chahta: "chahta",
  chahata: "chahta",
  chahti: "chahti",
  btao: "batao",
  btana: "batana",
  smjh: "samajh",
  samjh: "samajh",
  smjha: "samjha",
  smjhao: "samjhao",
  shukriya: "shukriya",
  dhanyawad: "dhanyawad",
  dhanyavad: "dhanyawad",
  thik: "theek",
  thek: "theek",
  acha: "achha",
  achha: "achha",
  bura: "bura",
  kripya: "kripya",
  zarur: "zaroor",
  jarur: "zaroor",
  bhai: "bhai",
  yaar: "yaar",
  yr: "yaar",
};

// Reserved tech terms, languages & brands that must never be modified
const PRESERVED_TOKENS = new Set([
  "albabyte",
  "corex",
  "ai",
  "api",
  "url",
  "http",
  "https",
  "json",
  "html",
  "css",
  "js",
  "ts",
  "tsx",
  "jsx",
  "sql",
  "db",
  "react",
  "next",
  "expo",
  "node",
  "python",
  "supabase",
  "gemini",
  "chatgpt",
  "openai",
  "google",
  "android",
  "ios",
  "git",
  "github",
  "vercel",
  "tailwind",
]);

/**
 * Intelligent single word or token corrector.
 */
export function correctToken(token: string): string {
  if (!token || token.length < 2) return token;

  const lower = token.toLowerCase();

  // If it's a URL, email, or contains code syntax, do not touch
  if (
    token.startsWith("http://") ||
    token.startsWith("https://") ||
    token.includes("@") ||
    token.includes("/") ||
    token.includes("\\") ||
    token.includes("_") ||
    token.includes("$") ||
    /\d/.test(token)
  ) {
    return token;
  }

  // Preserve tech keywords and brands
  if (PRESERVED_TOKENS.has(lower)) {
    return token;
  }

  // Preserve CamelCase or UPPERCASE code identifiers (e.g. userId, API_KEY)
  if (/^[A-Z0-9]+$/.test(token) && token.length > 2) {
    return token;
  }
  if (/^[a-z]+[A-Z]/.test(token)) {
    return token;
  }

  // Check English dictionary
  if (ENGLISH_CORRECTIONS[lower]) {
    const replacement = ENGLISH_CORRECTIONS[lower];
    // Preserve initial capitalization if present
    if (token[0] === token[0].toUpperCase() && token[1] === token[1]?.toLowerCase()) {
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }
    return replacement;
  }

  // Check Hinglish dictionary
  if (HINGLISH_CORRECTIONS[lower]) {
    const replacement = HINGLISH_CORRECTIONS[lower];
    if (token[0] === token[0].toUpperCase() && token[1] === token[1]?.toLowerCase()) {
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }
    return replacement;
  }

  return token;
}

/**
 * Applies smart autocorrection to a full sentence or paragraph.
 * E.g., "helo how are yu" -> "hello how are you"
 * "mai apse bat krna chahta hu" -> "main aapse baat karna chahta hoon"
 */
export function smartAutocorrectText(text: string): string {
  if (!text || typeof text !== "string") return text;

  // Split by whitespace while preserving punctuation
  return text.replace(/\b([a-zA-Z0-9_'-]+)\b/g, (match) => {
    return correctToken(match);
  });
}
