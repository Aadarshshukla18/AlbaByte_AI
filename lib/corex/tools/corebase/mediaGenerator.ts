import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import { MODEL_CANDIDATES } from "../../agent";

let _ai: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI {
  if (!_ai) {
    _ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || "",
    });
  }
  return _ai;
}

function escHtml(v: any): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildInvoiceSvg(params: {
  title: string;
  clientName: string;
  amount: number;
  gstRate: number;
  description: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
}): string {
  const subtotal = params.amount || 0;
  const gstAmount = params.gstRate > 0 ? Math.round(subtotal * params.gstRate) / 100 : 0;
  const grandTotal = subtotal + gstAmount;
  const dateStr = new Date().toLocaleDateString("en-IN");
  const primary = params.primaryColor || "#080D18";
  const secondary = params.secondaryColor || "#8B5CF6";
  const accent = params.accentColor || "#00D9FF";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="540" viewBox="0 0 800 540">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${escHtml(primary)}"/>
      <stop offset="100%" stop-color="#0D1424"/>
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${escHtml(secondary)}"/>
      <stop offset="100%" stop-color="${escHtml(accent)}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="540" rx="20" fill="url(#bg)"/>
  <rect x="24" y="24" width="752" height="492" rx="16" fill="#ffffff"/>
  <rect x="24" y="24" width="752" height="106" rx="16" fill="${escHtml(primary)}"/>
  <rect x="24" y="24" width="752" height="7" rx="4" fill="url(#accent)"/>
  <text x="56" y="76" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#ffffff">CoreBase</text>
  <text x="56" y="102" font-family="Arial, sans-serif" font-size="13" fill="#94a3b8">Official Tax Invoice</text>
  <text x="744" y="76" text-anchor="end" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="${escHtml(accent)}">INVOICE</text>
  <text x="744" y="102" text-anchor="end" font-family="Arial, sans-serif" font-size="13" fill="#cbd5e1">Date: ${escHtml(dateStr)}</text>
  <text x="56" y="164" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#64748b">BILLED TO</text>
  <text x="56" y="188" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#0f172a">${escHtml(params.clientName || "Valued Client")}</text>
  <rect x="56" y="220" width="688" height="40" rx="8" fill="${escHtml(primary)}"/>
  <text x="76" y="245" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#ffffff">Description</text>
  <text x="724" y="245" text-anchor="end" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="${escHtml(accent)}">Amount</text>
  <text x="76" y="294" font-family="Arial, sans-serif" font-size="15" fill="#0f172a">${escHtml(params.description || "CoreBase BOS / Professional Services")}</text>
  <text x="724" y="294" text-anchor="end" font-family="Arial, sans-serif" font-size="15" font-weight="bold" fill="#0f172a">₹${subtotal.toLocaleString("en-IN")}</text>
  <line x1="56" y1="322" x2="744" y2="322" stroke="#e2e8f0" stroke-width="1"/>
  <text x="560" y="362" text-anchor="end" font-family="Arial, sans-serif" font-size="14" fill="#475569">Subtotal:</text>
  <text x="724" y="362" text-anchor="end" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#0f172a">₹${subtotal.toLocaleString("en-IN")}</text>
  ${
    gstAmount > 0
      ? `<text x="560" y="392" text-anchor="end" font-family="Arial, sans-serif" font-size="14" fill="#475569">GST (${params.gstRate}%):</text>
         <text x="724" y="392" text-anchor="end" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#0f172a">₹${gstAmount.toLocaleString("en-IN")}</text>`
      : ""
  }
  <rect x="440" y="414" width="304" height="52" rx="10" fill="url(#accent)"/>
  <text x="464" y="446" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#ffffff">Grand Total:</text>
  <text x="724" y="447" text-anchor="end" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#ffffff">₹${grandTotal.toLocaleString("en-IN")}</text>
</svg>`;
}

export const generateDeliverableTool = tool(
  async ({ format, title, prompt, client_name, amount, gst_rate, description, colors }) => {
    const safeTitle = (title || "CoreX Deliverable").trim();
    const slug =
      safeTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "corex-file";
    const colorList = Array.isArray(colors) ? colors.filter(Boolean) : [];
    const colorInstruction =
      colorList.length > 0
        ? `Use this exact color palette / combination: ${colorList.join(", ")}.`
        : "Use the CoreX brand palette (Dark Navy #080D18, Electric Cyan #00D9FF, Royal Violet #8B5CF6, clean white cards).";

    if (format === "image") {
      if (amount && Number(amount) > 0) {
        const svgMarkup = buildInvoiceSvg({
          title: safeTitle,
          clientName: client_name || "Valued Client",
          amount: Number(amount),
          gstRate: Number(gst_rate || 0),
          description: description || safeTitle,
          primaryColor: colorList[0],
          secondaryColor: colorList[1] || colorList[0],
          accentColor: colorList[2] || colorList[1] || colorList[0],
        });
        const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
        return JSON.stringify({
          type: "generated_deliverable",
          format: "image",
          title: safeTitle,
          filename: `${slug}.png`,
          svgMarkup,
          imageUrl: svgDataUrl,
        });
      }

      let svgMarkup = "";
      for (const model of MODEL_CANDIDATES) {
        try {
          const res = await getGenAI().models.generateContent({
            model,
            contents: `Create a clean, modern, high-contrast, visually polished SVG graphic (width="800" height="500" viewBox="0 0 800 500") for: "${prompt || safeTitle}". ${colorInstruction} Use crisp vector shapes, gradients, and clear typography (Arial/sans-serif). Return ONLY valid <svg ...>...</svg> markup with no markdown fences.`,
          });
          const raw = (res.text || "")
            .trim()
            .replace(/^```(?:svg|xml)?\s*/i, "")
            .replace(/\s*```$/i, "");
          if (raw.includes("<svg") && raw.includes("</svg>")) {
            svgMarkup = raw.slice(raw.indexOf("<svg"), raw.lastIndexOf("</svg>") + 6);
            break;
          }
        } catch {}
      }

      if (!svgMarkup) {
        svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><rect width="800" height="500" rx="20" fill="#0f172a"/><text x="400" y="250" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#e2e8f0">${escHtml(safeTitle)}</text></svg>`;
      }

      const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
      return JSON.stringify({
        type: "generated_deliverable",
        format: "image",
        title: safeTitle,
        filename: `${slug}.png`,
        svgMarkup,
        imageUrl: svgDataUrl,
      });
    }

    if (format === "ppt") {
      let slides: Array<{ title: string; bullets: string[] }> = [];
      for (const model of MODEL_CANDIDATES) {
        try {
          const res = await getGenAI().models.generateContent({
            model,
            contents: `Create a crisp 6-slide presentation in JSON for: "${prompt || safeTitle}". Return ONLY a JSON array of objects: [{"title": "...", "bullets": ["...", "..."]}]. No markdown fences.`,
          });
          const raw = (res.text || "")
            .trim()
            .replace(/^```json\s*/i, "")
            .replace(/\s*```$/i, "");
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            slides = parsed;
            break;
          }
        } catch {}
      }
      if (slides.length === 0) {
        slides = [
          {
            title: safeTitle,
            bullets: ["Executive Overview", "Key Objectives & Scope", "Next Steps"],
          },
        ];
      }
      return JSON.stringify({
        type: "generated_deliverable",
        format: "ppt",
        title: safeTitle,
        filename: `${slug}.ppt`,
        slides,
      });
    }

    if (format === "excel") {
      let sheets: Array<{
        name: string;
        headers: string[];
        rows: Array<Array<string | number>>;
      }> = [];

      for (const model of MODEL_CANDIDATES) {
        try {
          const res = await getGenAI().models.generateContent({
            model,
            contents: `Create a clean, realistic Excel spreadsheet dataset in JSON for: "${prompt || safeTitle}".
Return ONLY a JSON object with this exact shape (no markdown fences):
{"sheets":[{"name":"Sheet1","headers":["Col1","Col2"],"rows":[["val1",123]]}]}
Include 1-2 meaningful sheets with realistic rows (8-15 rows) and totals/summaries where appropriate.`,
          });
          const raw = (res.text || "")
            .trim()
            .replace(/^```json\s*/i, "")
            .replace(/\s*```$/i, "");
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed?.sheets) && parsed.sheets.length > 0) {
            sheets = parsed.sheets.map((s: any, idx: number) => ({
              name: String(s?.name || `Sheet${idx + 1}`).slice(0, 31),
              headers: Array.isArray(s?.headers) ? s.headers.map(String) : ["Item", "Value"],
              rows: Array.isArray(s?.rows) ? s.rows : [],
            }));
            break;
          }
        } catch {}
      }

      if (sheets.length === 0) {
        sheets = [
          {
            name: "Summary",
            headers: ["Item", "Category", "Value", "Notes"],
            rows: [
              [safeTitle, "General", 0, "Generated by CoreX AI"],
            ],
          },
        ];
      }

      return JSON.stringify({
        type: "generated_deliverable",
        format: "excel",
        title: safeTitle,
        filename: `${slug}.xlsx`,
        sheets,
      });
    }

    // format === "docs" or "pdf"
    let htmlBody = "";
    for (const model of MODEL_CANDIDATES) {
      try {
        const res = await getGenAI().models.generateContent({
          model,
          contents: `Create a well-structured, professional HTML document body (using <h1>, <h2>, <p>, <ul>, <table> tags with clean inline styles) for: "${prompt || safeTitle}". ${colorInstruction}${
            amount
              ? ` Include billing details: Client=${client_name || "Valued Client"}, Subtotal=₹${amount}, GST=${gst_rate || 0}%, Grand Total=₹${Number(amount) + (Number(gst_rate || 0) > 0 ? Math.round(Number(amount) * Number(gst_rate)) / 100 : 0)}.`
              : ""
          } Return ONLY inner HTML content (no <html> or <body> wrapper, no markdown fences).`,
        });
        const raw = (res.text || "")
          .trim()
          .replace(/^```html\s*/i, "")
          .replace(/\s*```$/i, "");
        if (raw) {
          htmlBody = raw;
          break;
        }
      } catch {}
    }

    if (!htmlBody) {
      htmlBody = `<h1>${escHtml(safeTitle)}</h1><p>${escHtml(prompt || description || "")}</p>`;
    }

    return JSON.stringify({
      type: "generated_deliverable",
      format,
      title: safeTitle,
      filename: `${slug}.${format === "docs" ? "doc" : "pdf"}`,
      htmlBody,
    });
  },
  {
    name: "generate_deliverable",
    description:
      "ONLY call this tool when the user EXPLICITLY asks to create, generate, make, export, or download a file ('image', 'docs' Word doc, 'excel' .xlsx spreadsheet, 'ppt' PowerPoint slides, or 'pdf' document). NEVER call this for normal chat questions, study plans, advice, or explanations unless a downloadable file is explicitly requested.",
    schema: z.object({
      format: z.enum(["image", "docs", "excel", "ppt", "pdf"]),
      title: z.string(),
      prompt: z.string().describe("Detailed instructions for the content/visual to generate"),
      client_name: z.string().optional(),
      amount: z.number().optional(),
      gst_rate: z.number().optional(),
      description: z.string().optional(),
      colors: z
        .array(z.string())
        .optional()
        .describe(
          "Optional array of hex colors or color names requested by the user (e.g. ['#0F172A', '#F59E0B'])"
        ),
    }),
  }
);
