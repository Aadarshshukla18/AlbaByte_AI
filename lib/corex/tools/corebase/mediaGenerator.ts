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

const IMAGE_MODELS = [
  "gemini-2.5-flash-image",
  "gemini-2.0-flash-exp-image-generation",
];

function escHtml(v: any): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildInvoiceHtml(params: {
  title: string;
  companyName: string;
  clientName: string;
  invoiceNumber: string;
  amount: number;
  gstRate: number;
  description: string;
  items?: Array<{ description: string; qty?: number; rate?: number; amount?: number }>;
}): string {
  const dateStr = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const lineItems =
    Array.isArray(params.items) && params.items.length > 0
      ? params.items.map((it) => {
          const qty = Number(it.qty || 1);
          const rate = Number(it.rate ?? it.amount ?? 0);
          const total = Number(it.amount ?? qty * rate);
          return { description: it.description, qty, rate, total };
        })
      : [
          {
            description: params.description || params.title || "Professional Services",
            qty: 1,
            rate: Number(params.amount || 0),
            total: Number(params.amount || 0),
          },
        ];

  const subtotal = lineItems.reduce((sum, it) => sum + (it.total || 0), 0);
  const gstRate = Number(params.gstRate || 0);
  const gstAmount = gstRate > 0 ? Math.round(subtotal * gstRate) / 100 : 0;
  const grandTotal = subtotal + gstAmount;

  const rowsHtml = lineItems
    .map(
      (it) => `<tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escHtml(it.description)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.qty}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">INR ${it.rate.toLocaleString("en-IN")}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:bold;">INR ${it.total.toLocaleString("en-IN")}</td>
      </tr>`
    )
    .join("");

  return `
    <div style="font-family:Arial,sans-serif;color:#0f172a;">
      <h1 style="margin:0 0 4px 0;color:#1e1b4b;">${escHtml(params.companyName || "AlbaByte")} — TAX INVOICE</h1>
      <p style="margin:0 0 14px 0;color:#475569;font-size:13px;">
        Invoice #: <strong>${escHtml(params.invoiceNumber)}</strong> &nbsp;|&nbsp; Date: <strong>${escHtml(dateStr)}</strong>
      </p>
      <h2 style="font-size:13px;color:#4f46e5;margin:12px 0 4px 0;">BILLED TO</h2>
      <p style="margin:0 0 16px 0;font-size:15px;font-weight:bold;">${escHtml(params.clientName || "Valued Client")}</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13px;">
        <thead>
          <tr style="background:#1e1b4b;color:#ffffff;">
            <th style="padding:10px 12px;text-align:left;">Description</th>
            <th style="padding:10px 12px;text-align:center;">Qty</th>
            <th style="padding:10px 12px;text-align:right;">Rate</th>
            <th style="padding:10px 12px;text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <p style="text-align:right;margin:4px 0;">Subtotal: <strong>INR ${subtotal.toLocaleString("en-IN")}</strong></p>
      ${
        gstAmount > 0
          ? `<p style="text-align:right;margin:4px 0;">GST (${gstRate}%): <strong>INR ${gstAmount.toLocaleString("en-IN")}</strong></p>`
          : ""
      }
      <h2 style="text-align:right;margin:10px 0 0 0;color:#4f46e5;">Grand Total: INR ${grandTotal.toLocaleString("en-IN")}</h2>
      <p style="margin-top:20px;font-size:12px;color:#64748b;">Thank you for your business.</p>
    </div>
  `.trim();
}

export const generateDeliverableTool = tool(
  async ({
    format,
    image_format,
    title,
    prompt,
    company_name,
    client_name,
    invoice_number,
    amount,
    gst_rate,
    description,
    items,
    colors,
  }) => {
    const safeTitle = (title || "AlbaByte Deliverable").trim();
    const slug =
      safeTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "albabyte-file";
    const colorList = Array.isArray(colors) ? colors.filter(Boolean) : [];
    const colorInstruction =
      colorList.length > 0
        ? `Use this exact color palette / combination: ${colorList.join(", ")}.`
        : "Use the AlbaByte brand palette (Dark Navy #060A14, Electric Cyan #06B6D4, Royal Violet #7C3AED, clean white cards).";

    // 1. REAL AI IMAGE GENERATION (PNG / JPEG) with high-craft SVG fallback
    if (format === "image") {
      const wantsJpeg =
        image_format === "jpeg" || /\b(?:jpe?g)\b/i.test(`${prompt || ""} ${safeTitle}`);
      const desiredExt = wantsJpeg ? "jpg" : "png";

      for (const imgModel of IMAGE_MODELS) {
        try {
          const res: any = await getGenAI().models.generateContent({
            model: imgModel,
            contents: `Generate a high-resolution, visually stunning, clean image for: ${prompt || safeTitle}. ${
              colorList.length > 0 ? colorInstruction : ""
            }`,
            config: {
              responseModalities: ["IMAGE", "TEXT"],
            },
          });

          const parts = res?.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            if (part?.inlineData?.data) {
              const rawMime = String(part.inlineData.mimeType || "image/png");
              const base64 = String(part.inlineData.data);
              const outExt = wantsJpeg
                ? "jpg"
                : rawMime.includes("jpeg") || rawMime.includes("jpg")
                ? "jpg"
                : "png";
              return JSON.stringify({
                type: "generated_deliverable",
                format: "image",
                imageFormat: wantsJpeg ? "jpeg" : "png",
                mimeType: rawMime,
                title: safeTitle,
                filename: `${slug}.${outExt}`,
                imageBase64: base64,
                imageUrl: `data:${rawMime};base64,${base64}`,
              });
            }
          }
        } catch {}
      }

      // High-craft SVG vector fallback when raster image model is unavailable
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
        imageFormat: wantsJpeg ? "jpeg" : "png",
        title: safeTitle,
        filename: `${slug}.${desiredExt}`,
        svgMarkup,
        imageUrl: svgDataUrl,
      });
    }

    // 2. DEDICATED INVOICE PDF GENERATOR
    if (format === "invoice") {
      const invNum =
        invoice_number ||
        `INV-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      const htmlBody = buildInvoiceHtml({
        title: safeTitle,
        companyName: company_name || "AlbaByte",
        clientName: client_name || "Valued Client",
        invoiceNumber: invNum,
        amount: Number(amount || 0),
        gstRate: Number(gst_rate || 0),
        description: description || prompt || safeTitle,
        items,
      });
      return JSON.stringify({
        type: "generated_deliverable",
        format: "invoice",
        title: safeTitle.toLowerCase().includes("invoice") ? safeTitle : `Invoice — ${safeTitle}`,
        filename: `${slug}.pdf`,
        htmlBody,
      });
    }

    // 3. POWERPOINT SLIDES (PPT)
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

    // 4. EXCEL (.xlsx) & CSV (.csv) SPREADSHEETS
    if (format === "excel" || format === "csv") {
      let sheets: Array<{
        name: string;
        headers: string[];
        rows: Array<Array<string | number>>;
      }> = [];

      for (const model of MODEL_CANDIDATES) {
        try {
          const res = await getGenAI().models.generateContent({
            model,
            contents: `Create a clean, realistic ${format === "csv" ? "CSV" : "Excel"} dataset in JSON for: "${prompt || safeTitle}".
Return ONLY a JSON object with this exact shape (no markdown fences):
{"sheets":[{"name":"Sheet1","headers":["Col1","Col2"],"rows":[["val1",123]]}]}
Include ${format === "csv" ? "1 clean sheet" : "1-2 meaningful sheets"} with realistic rows (8-18 rows) and totals/summaries where appropriate.`,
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
            name: "Data",
            headers: ["Item", "Category", "Value", "Notes"],
            rows: [[safeTitle, "General", 0, "Generated by AlbaByte"]],
          },
        ];
      }

      return JSON.stringify({
        type: "generated_deliverable",
        format,
        title: safeTitle,
        filename: `${slug}.${format === "csv" ? "csv" : "xlsx"}`,
        sheets,
      });
    }

    // 5. PDF & WORD DOCS
    let htmlBody = "";
    for (const model of MODEL_CANDIDATES) {
      try {
        const res = await getGenAI().models.generateContent({
          model,
          contents: `Create a well-structured, professional HTML document body (using <h1>, <h2>, <p>, <ul>, <table> tags with clean inline styles) for: "${prompt || safeTitle}". ${colorInstruction}${
            amount
              ? ` Include billing details: Client=${client_name || "Valued Client"}, Subtotal=INR ${amount}, GST=${gst_rate || 0}%, Grand Total=INR ${Number(amount) + (Number(gst_rate || 0) > 0 ? Math.round(Number(amount) * Number(gst_rate)) / 100 : 0)}.`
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
      "ONLY call this tool when the user EXPLICITLY asks to create, generate, make, export, or download a file ('image' PNG/JPEG, 'pdf', 'invoice', 'docs' Word doc, 'excel' .xlsx, 'csv' .csv, or 'ppt' PowerPoint slides). NEVER call this for normal chat questions unless a downloadable file is explicitly requested.",
    schema: z.object({
      format: z.enum(["image", "pdf", "invoice", "docs", "excel", "csv", "ppt"]),
      image_format: z
        .enum(["png", "jpeg"])
        .optional()
        .describe("When format is 'image', specify 'jpeg' if the user asked for JPEG/JPG, else 'png'."),
      title: z.string(),
      prompt: z.string().describe("Detailed instructions for the content/visual to generate"),
      company_name: z.string().optional(),
      client_name: z.string().optional(),
      invoice_number: z.string().optional(),
      amount: z.number().optional(),
      gst_rate: z.number().optional(),
      description: z.string().optional(),
      items: z
        .array(
          z.object({
            description: z.string(),
            qty: z.number().optional(),
            rate: z.number().optional(),
            amount: z.number().optional(),
          })
        )
        .optional(),
      colors: z
        .array(z.string())
        .optional()
        .describe("Optional array of hex colors or color names requested by the user"),
    }),
  }
);
