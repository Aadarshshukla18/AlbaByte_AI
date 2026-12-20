import * as XLSX from "xlsx";
import mammoth from "mammoth";
import JSZip from "jszip";
import type { GoogleGenAI } from "@google/genai";

export interface RawAttachment {
  name?: string;
  mimeType?: string;
  data?: string;
  textContent?: string;
}

const PDF_EXTRACT_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-3.1-flash-lite",
];

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  txt: "text/plain",
  md: "text/markdown",
  json: "application/json",
  xml: "application/xml",
  html: "text/html",
  htm: "text/html",
  log: "text/plain",
};

export function inferMimeType(fileName: string, providedMime?: string): string {
  const cleanProvided = (providedMime || "").trim().toLowerCase();
  if (cleanProvided && cleanProvided !== "application/octet-stream") {
    return cleanProvided;
  }
  const ext = (fileName.split(".").pop() || "").toLowerCase();
  return EXT_TO_MIME[ext] || cleanProvided || "application/octet-stream";
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

function extractTextFromSlideXml(xml: string): string {
  // Group text runs by paragraph (<a:p>...</a:p>) for clean slide structure
  const paragraphs = xml.match(/<a:p\b[\s\S]*?<\/a:p>/g) || [];
  const lines: string[] = [];
  for (const p of paragraphs) {
    const runs = p.match(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g) || [];
    const line = runs
      .map((r) => decodeXmlEntities(r.replace(/<[^>]+>/g, "")))
      .join("")
      .trim();
    if (line) lines.push(line);
  }
  if (lines.length > 0) return lines.join("\n");

  // Fallback: grab any <a:t> or <t> tags
  const allRuns = xml.match(/<(?:a:)?t\b[^>]*>([\s\S]*?)<\/(?:a:)?t>/g) || [];
  return allRuns
    .map((r) => decodeXmlEntities(r.replace(/<[^>]+>/g, "")))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

async function extractPptxText(buf: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buf);
  const slideFiles = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/i.test(f))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      return na - nb;
    });

  if (slideFiles.length === 0) {
    return "[No slides found in this PPTX presentation]";
  }

  const sections: string[] = [];
  for (const slidePath of slideFiles) {
    const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] || "?";
    const xml = await zip.files[slidePath].async("string");
    const slideText = extractTextFromSlideXml(xml);

    const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    let notesText = "";
    if (zip.files[notesPath]) {
      try {
        const notesXml = await zip.files[notesPath].async("string");
        notesText = extractTextFromSlideXml(notesXml);
      } catch {}
    }

    const block = [
      `### Slide ${slideNum}`,
      slideText || "(No text on this slide)",
      notesText ? `Speaker Notes: ${notesText}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    sections.push(block);
  }

  return sections.join("\n\n");
}

function extractLegacyBinaryText(buf: Buffer): string {
  // Extract readable ASCII & UTF-16LE text runs from legacy .doc / .ppt files
  const asciiRuns = (buf.toString("latin1").match(/[A-Za-z0-9 ,.;:!?@#%&()_\-\/\n\r'"]{8,}/g) || [])
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 8 && /[A-Za-z]{3,}/.test(s));

  const utf16Runs = (buf.toString("utf16le").match(/[A-Za-z0-9\u0900-\u097F ,.;:!?@#%&()_\-\/\n\r'"]{8,}/g) || [])
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 8 && /[A-Za-z\u0900-\u097F]{3,}/.test(s));

  const combined = Array.from(new Set([...utf16Runs, ...asciiRuns])).join("\n");
  return combined.slice(0, 30000).trim();
}

export async function extractAttachmentContent(
  att: RawAttachment,
  getGenAIClient: () => GoogleGenAI,
  onStep?: (phase: "start" | "end", label: string, durationMs?: number) => void
): Promise<{
  docSection: string;
  imagePart?: { type: "image_url"; image_url: { url: string } };
}> {
  const fname = att.name || "file";
  const mime = inferMimeType(fname, att.mimeType);

  // 1. Images (Camera, Gallery, Screenshots, Diagrams, Invoices)
  if (mime.startsWith("image/") && att.data) {
    return {
      imagePart: {
        type: "image_url",
        image_url: { url: `data:${mime};base64,${att.data}` },
      },
      docSection: `[Attached Image: ${fname} (${mime}) — Examine this image carefully in full detail: read all visible text/handwriting/numbers/tables, describe visual elements, and explain clearly.]`,
    };
  }

  // 2. Plain text / CSV / JSON / Markdown / Code already decoded
  if (att.textContent && att.textContent.trim()) {
    return {
      docSection: `[File: ${fname} (${mime})]\n\`\`\`\n${String(att.textContent).slice(0, 38000)}\n\`\`\``,
    };
  }

  const isTextLike =
    mime.startsWith("text/") ||
    mime === "application/json" ||
    mime === "application/xml" ||
    /\.(txt|csv|tsv|json|md|log|xml|html|htm|js|ts|py|java|cpp|c|css|sql)$/i.test(fname);

  if (isTextLike && att.data) {
    const decoded = Buffer.from(att.data, "base64").toString("utf8").trim();
    return {
      docSection: `[File: ${fname} (${mime})]\n\`\`\`\n${decoded.slice(0, 38000)}\n\`\`\``,
    };
  }

  // 3. Excel (.xlsx, .xls, .ods)
  const isExcel =
    /\.(xlsx|xls|ods)$/i.test(fname) ||
    mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    mime === "application/vnd.ms-excel";

  if (isExcel && att.data) {
    const label = `Reading Excel spreadsheet (${fname})`;
    const start = Date.now();
    onStep?.("start", label);
    let excelText = "";
    try {
      const buf = Buffer.from(att.data, "base64");
      const wb = XLSX.read(buf, { type: "buffer" });
      const sheetBlocks = wb.SheetNames.map((sheetName) => {
        const sheet = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false }) as any[][];
        const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim();
        return `### Sheet: ${sheetName} (${rows.length} rows)\n${csv || "(empty sheet)"}`;
      });
      excelText = sheetBlocks.join("\n\n");
    } catch (e: any) {
      excelText = `[Could not parse Excel file: ${e?.message || "unknown error"}]`;
    }
    onStep?.("end", label, Date.now() - start);
    return {
      docSection: `[Excel Spreadsheet: ${fname}]\n${excelText.slice(0, 40000)}`,
    };
  }

  // 4. Word (.docx)
  const isDocx =
    /\.docx$/i.test(fname) ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  if (isDocx && att.data) {
    const label = `Reading Word document (${fname})`;
    const start = Date.now();
    onStep?.("start", label);
    let docxText = "";
    try {
      const buf = Buffer.from(att.data, "base64");
      const parsed = await mammoth.extractRawText({ buffer: buf });
      docxText = (parsed?.value || "").trim();
    } catch (e: any) {
      docxText = `[Could not parse DOCX file: ${e?.message || "unknown error"}]`;
    }
    onStep?.("end", label, Date.now() - start);
    return {
      docSection: `[Word Document: ${fname}]\n${docxText.slice(0, 40000)}`,
    };
  }

  // 5. PowerPoint (.pptx)
  const isPptx =
    /\.pptx$/i.test(fname) ||
    mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation";

  if (isPptx && att.data) {
    const label = `Reading PowerPoint slides (${fname})`;
    const start = Date.now();
    onStep?.("start", label);
    let pptxText = "";
    try {
      const buf = Buffer.from(att.data, "base64");
      pptxText = await extractPptxText(buf);
    } catch (e: any) {
      pptxText = `[Could not parse PPTX file: ${e?.message || "unknown error"}]`;
    }
    onStep?.("end", label, Date.now() - start);
    return {
      docSection: `[PowerPoint Presentation: ${fname}]\n${pptxText.slice(0, 40000)}`,
    };
  }

  // 6. Legacy binary Word/PowerPoint (.doc, .ppt)
  const isLegacyOffice =
    /\.(doc|ppt)$/i.test(fname) ||
    mime === "application/msword" ||
    mime === "application/vnd.ms-powerpoint";

  if (isLegacyOffice && att.data) {
    const label = `Reading Office document (${fname})`;
    const start = Date.now();
    onStep?.("start", label);
    const buf = Buffer.from(att.data, "base64");
    const legacyText = extractLegacyBinaryText(buf);
    onStep?.("end", label, Date.now() - start);
    return {
      docSection: `[Office Document: ${fname}]\n${legacyText || "[Legacy binary document had no extractable plain text. Please save as .docx or .pdf for best accuracy.]"}`,
    };
  }

  // 7. PDF & other Gemini-supported documents (via Gemini multimodal extraction)
  if (att.data) {
    const label = `Reading document (${fname})`;
    const start = Date.now();
    onStep?.("start", label);
    const effectiveMime = /\.pdf$/i.test(fname) ? "application/pdf" : mime;
    let extracted = "";
    for (const extractModel of PDF_EXTRACT_MODELS) {
      try {
        const extractRes = await getGenAIClient().models.generateContent({
          model: extractModel,
          contents: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType: effectiveMime, data: att.data } },
                {
                  text: "Thoroughly read and extract ALL text, headings, bullet points, tables, formulas, names, emails, phone numbers, dates, amounts, invoice details, charts/visuals, and key observations from this document accurately and completely.",
                },
              ],
            },
          ],
        });
        extracted = (extractRes.text || "").trim();
        if (extracted) break;
      } catch {
        continue;
      }
    }
    if (!extracted) {
      extracted = "[Could not extract text from this file right now. Please try re-uploading or converting to PDF/DOCX/image.]";
    }
    onStep?.("end", label, Date.now() - start);
    return {
      docSection: `[Document Content: ${fname}]\n${extracted.slice(0, 42000)}`,
    };
  }

  return {
    docSection: `[Attached File: ${fname} — No readable content provided]`,
  };
}
