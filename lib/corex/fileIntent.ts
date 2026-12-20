export type RequestedFileFormat =
  | "pdf"
  | "invoice"
  | "docs"
  | "excel"
  | "csv"
  | "ppt"
  | "image";

const FORMAT_PATTERNS: Array<{ format: RequestedFileFormat; regex: RegExp }> = [
  {
    format: "invoice",
    regex: /\b(?:invoice|tax\s+invoice|bill|receipt|quotation|proforma|estimate)\b/i,
  },
  {
    format: "csv",
    regex: /\b(?:csv|csv\s*file|comma\s+separated)\b/i,
  },
  {
    format: "excel",
    regex: /\b(?:excel|xlsx?|spreadsheet|excel\s*sheet|workbook)\b/i,
  },
  {
    format: "ppt",
    regex: /\b(?:powerpoint|pptx?|slides?|presentation|pitch\s*deck|deck)\b/i,
  },
  {
    format: "docs",
    regex: /\b(?:word\s+(?:doc|document|file)|docx?|google\s+doc)\b/i,
  },
  {
    format: "image",
    regex:
      /\b(?:image|images|png|jpe?g|picture|photo|poster|banner|logo|illustration|diagram|artwork|wallpaper|infographic|thumbnail|icon|portrait|graphic)\b/i,
  },
  {
    format: "pdf",
    regex: /\b(?:pdf|pdfs)\b/i,
  },
];

const EXPLICIT_CREATE_VERB_RE =
  /\b(?:create|generate|make|build|export|download|save\s+as|produce|design|draw|render|convert\s+to|turn\s+into|prepare|draft|give\s+me\s+(?:a|an)?\s*(?:pdf|invoice|bill|receipt|word|doc|docx|excel|xls|xlsx|csv|ppt|pptx|presentation|slide|slides|image|png|jpe?g|picture|photo|poster|logo|banner|diagram)|banao|bana\s*do|banado|taiyar\s*karo|nikal\s*do|de\s*do|dedo|chahiye)\b/i;

const QUESTION_ABOUT_FORMAT_RE =
  /^\s*(?:what\s+is|what's|how\s+does|how\s+to\s+open|explain|difference\s+between|tell\s+me\s+about|can\s+you\s+explain|why\s+use)\b/i;

export function detectExplicitFileIntent(
  message: string,
  hasAttachments: boolean = false
): { allowed: boolean; format?: RequestedFileFormat } {
  const text = String(message || "").trim();
  if (!text) return { allowed: false };

  // Never trigger file generation when user is simply asking what a format is or how to use it
  if (
    QUESTION_ABOUT_FORMAT_RE.test(text) &&
    !/\b(?:create|generate|export|download|banao|bana\s*do)\b/i.test(text)
  ) {
    return { allowed: false };
  }

  // If user uploaded files and didn't explicitly ask to export/generate a new file, treat as analysis
  if (
    hasAttachments &&
    /\b(?:analyze|read|summarize|extract|check|review|explain|what\s+is\s+in)\b/i.test(text) &&
    !/\b(?:export|convert\s+to|generate\s+(?:a|an)|create\s+(?:a|an)|make\s+(?:a|an)|banao|bana\s*do)\b/i.test(
      text
    )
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
