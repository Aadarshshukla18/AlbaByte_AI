export type RequestedFileFormat = "pdf" | "docs" | "excel" | "ppt" | "image";

const FORMAT_PATTERNS: Array<{ format: RequestedFileFormat; regex: RegExp }> = [
  { format: "pdf", regex: /\b(?:pdf|pdfs)\b/i },
  {
    format: "docs",
    regex: /\b(?:word\s+(?:doc|document|file)|docx?|google\s+doc)\b/i,
  },
  {
    format: "excel",
    regex: /\b(?:excel|xlsx?|spreadsheet|csv\s*(?:file|sheet)?|excel\s*sheet)\b/i,
  },
  {
    format: "ppt",
    regex: /\b(?:powerpoint|pptx?|slides?|presentation|deck)\b/i,
  },
  {
    format: "image",
    regex: /\b(?:image|picture|photo|poster|banner|logo|illustration|diagram|artwork|wallpaper|infographic)\b/i,
  },
];

const EXPLICIT_CREATE_VERB_RE =
  /\b(?:create|generate|make|build|export|download|save\s+as|produce|design|draw|render|convert\s+to|turn\s+into|give\s+me\s+(?:a|an)\s+(?:pdf|word|doc|docx|excel|xls|xlsx|csv|ppt|pptx|presentation|slide|slides|image|picture|photo|poster|logo|banner|diagram)|banao|bana\s*do|banado|taiyar\s*karo|nikal\s*do)\b/i;

const QUESTION_ABOUT_FORMAT_RE =
  /^\s*(?:what\s+is|what's|how\s+does|how\s+to\s+open|explain|difference\s+between|tell\s+me\s+about|can\s+you\s+explain|why\s+use)\b/i;

export function detectExplicitFileIntent(
  message: string,
  hasAttachments: boolean = false
): { allowed: boolean; format?: RequestedFileFormat } {
  const text = String(message || "").trim();
  if (!text) return { allowed: false };

  // Never trigger file generation when user is simply asking what a format is or how to use it
  if (QUESTION_ABOUT_FORMAT_RE.test(text) && !/\b(?:create|generate|export|download)\b/i.test(text)) {
    return { allowed: false };
  }

  // If user uploaded files and didn't explicitly ask to export/generate a new file, treat as analysis
  if (
    hasAttachments &&
    /\b(?:analyze|read|summarize|extract|check|review|explain|what\s+is\s+in)\b/i.test(text) &&
    !/\b(?:export|convert\s+to|generate\s+(?:a|an)|create\s+(?:a|an))\b/i.test(text)
  ) {
    return { allowed: false };
  }

  let matchedFormat: RequestedFileFormat | undefined;
  for (const item of FORMAT_PATTERNS) {
    if (item.regex.test(text)) {
      matchedFormat = item.format;
      break;
    }
  }

  if (!matchedFormat) {
    return { allowed: false };
  }

  if (!EXPLICIT_CREATE_VERB_RE.test(text)) {
    return { allowed: false };
  }

  return { allowed: true, format: matchedFormat };
}
