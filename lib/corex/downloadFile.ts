"use client";

import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";

export type DeliverableFormat = "image" | "docs" | "excel" | "ppt" | "pdf";

export type ExcelSheetData = {
  name: string;
  headers: string[];
  rows: Array<Array<string | number>>;
};

export type DeliverableItem = {
  type: "generated_deliverable";
  format: DeliverableFormat;
  title: string;
  filename: string;
  svgMarkup?: string;
  imageUrl?: string;
  htmlBody?: string;
  slides?: Array<{ title: string; bullets: string[] }>;
  sheets?: ExcelSheetData[];
};

export type DownloadResult = {
  ok: boolean;
  filename: string;
  message: string;
};

function ensureExtension(filename: string, ext: string): string {
  const clean = (filename || "corex-file").trim().replace(/[\\/:*?"<>|]+/g, "-");
  const normalizedExt = ext.startsWith(".") ? ext : `.${ext}`;
  const withoutExt = clean.replace(/\.(pdf|docx?|xlsx?|pptx?|png|svg)$/i, "");
  return `${withoutExt || "corex-file"}${normalizedExt}`;
}

function htmlToStructuredBlocks(
  html: string
): Array<{ kind: "h1" | "h2" | "li" | "p"; text: string }> {
  if (typeof DOMParser === "undefined") {
    const plain = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return plain ? [{ kind: "p", text: plain }] : [];
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks: Array<{ kind: "h1" | "h2" | "li" | "p"; text: string }> = [];

  const walk = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (tag === "h1") {
      const t = (node.textContent || "").trim();
      if (t) blocks.push({ kind: "h1", text: t });
      return;
    }
    if (tag === "h2" || tag === "h3") {
      const t = (node.textContent || "").trim();
      if (t) blocks.push({ kind: "h2", text: t });
      return;
    }
    if (tag === "li") {
      const t = (node.textContent || "").trim();
      if (t) blocks.push({ kind: "li", text: t });
      return;
    }
    if (tag === "tr") {
      const cells = Array.from(node.querySelectorAll("th,td"))
        .map((c) => (c.textContent || "").trim())
        .filter(Boolean);
      if (cells.length > 0) blocks.push({ kind: "p", text: cells.join("  |  ") });
      return;
    }
    if (tag === "p" || tag === "blockquote") {
      const t = (node.textContent || "").trim();
      if (t) blocks.push({ kind: "p", text: t });
      return;
    }
    if (node.children.length === 0) {
      const t = (node.textContent || "").trim();
      if (t) blocks.push({ kind: "p", text: t });
      return;
    }
    Array.from(node.children).forEach(walk);
  };

  Array.from(doc.body.children).forEach(walk);
  if (blocks.length === 0) {
    const fallback = (doc.body.textContent || "").trim();
    if (fallback) blocks.push({ kind: "p", text: fallback });
  }
  return blocks;
}

function toPdfSafeText(input: string): string {
  return String(input || "")
    .replace(/₹/g, "Rs. ")
    .replace(/[•●◦▪]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/→/g, "->")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/×/g, "x")
    .replace(/÷/g, "/")
    .replace(/[^\x20-\x7E\n\r\t]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildPdfBlob(item: DeliverableItem): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 54;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 54) {
      doc.addPage();
      doc.setFillColor(109, 40, 217);
      doc.rect(0, 0, pageWidth, 6, "F");
      y = 50;
    }
  };

  // Header accent bar
  doc.setFillColor(109, 40, 217);
  doc.rect(0, 0, pageWidth, 8, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(toPdfSafeText(item.title || "CoreX AI Document"), maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 22 + 6;

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  const blocks = htmlToStructuredBlocks(item.htmlBody || "");
  for (const block of blocks) {
    const safeText = toPdfSafeText(block.text);
    if (!safeText) continue;

    if (block.kind === "h1") {
      y += 6;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(30, 41, 59);
      const lines = doc.splitTextToSize(safeText, maxWidth);
      checkPageBreak(lines.length * 19 + 8);
      doc.text(lines, margin, y);
      y += lines.length * 19 + 6;
    } else if (block.kind === "h2") {
      y += 4;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(79, 70, 229);
      const lines = doc.splitTextToSize(safeText, maxWidth);
      checkPageBreak(lines.length * 17 + 6);
      doc.text(lines, margin, y);
      y += lines.length * 17 + 4;
    } else if (block.kind === "li") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(51, 65, 85);
      const lines = doc.splitTextToSize(`-  ${safeText}`, maxWidth - 10);
      checkPageBreak(lines.length * 15 + 4);
      doc.text(lines, margin + 8, y);
      y += lines.length * 15 + 4;
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(51, 65, 85);
      const lines = doc.splitTextToSize(safeText, maxWidth);
      checkPageBreak(lines.length * 15 + 6);
      doc.text(lines, margin, y);
      y += lines.length * 15 + 6;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 24, { align: "right" });
    doc.text("CoreX AI", margin, pageHeight - 24);
  }

  return doc.output("blob");
}

function buildExcelBlob(item: DeliverableItem): Blob {
  const wb = XLSX.utils.book_new();
  const sheets =
    Array.isArray(item.sheets) && item.sheets.length > 0
      ? item.sheets
      : [{ name: "Sheet1", headers: ["Title", "Notes"], rows: [[item.title, "Generated by CoreX AI"]] }];

  sheets.forEach((sheet, index) => {
    const aoa: Array<Array<string | number>> = [];
    if (Array.isArray(sheet.headers) && sheet.headers.length > 0) {
      aoa.push(sheet.headers);
    }
    if (Array.isArray(sheet.rows)) {
      aoa.push(...sheet.rows);
    }
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const safeName = (sheet.name || `Sheet${index + 1}`).replace(/[\\/?*[\]:]/g, "").slice(0, 31) || `Sheet${index + 1}`;
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  });

  const arrayBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([arrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function buildDocsBlob(item: DeliverableItem): Blob {
  const wordHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>${item.title}</title></head><body style="font-family:Calibri,Arial,sans-serif;padding:24px;line-height:1.55;">${item.htmlBody || ""}</body></html>`;
  return new Blob(["\ufeff", wordHtml], { type: "application/msword;charset=utf-8" });
}

function buildPptBlob(item: DeliverableItem): Blob {
  const slidesHtml = (item.slides || [])
    .map(
      (s, idx) => `
      <div style="page-break-after:always;padding:48px;background:#0f172a;color:#f8fafc;min-height:520px;border-radius:12px;margin-bottom:24px;font-family:Arial,sans-serif;">
        <div style="font-size:12px;color:#38bdf8;font-weight:bold;margin-bottom:10px;">SLIDE ${idx + 1}</div>
        <h1 style="font-size:28px;color:#ffffff;margin:0 0 20px 0;">${s.title}</h1>
        <ul style="font-size:18px;line-height:1.8;color:#cbd5e1;">
          ${(s.bullets || []).map((b) => `<li>${b}</li>`).join("")}
        </ul>
      </div>`
    )
    .join("");
  const pptHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:p='urn:schemas-microsoft-com:office:powerpoint' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>${item.title}</title></head><body>${slidesHtml}</body></html>`;
  return new Blob(["\ufeff", pptHtml], { type: "application/vnd.ms-powerpoint;charset=utf-8" });
}

async function buildImageBlob(item: DeliverableItem): Promise<{ blob: Blob; ext: string }> {
  if (item.svgMarkup) {
    try {
      const svgBlob = new Blob([item.svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const srcUrl = URL.createObjectURL(svgBlob);
      const pngBlob = await new Promise<Blob | null>((resolve) => {
        const img = new window.Image();
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth || 800;
            canvas.height = img.naturalHeight || 540;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((b) => resolve(b), "image/png");
          } catch {
            resolve(null);
          } finally {
            URL.revokeObjectURL(srcUrl);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(srcUrl);
          resolve(null);
        };
        img.src = srcUrl;
      });
      if (pngBlob) return { blob: pngBlob, ext: "png" };
      return { blob: svgBlob, ext: "svg" };
    } catch {
      return {
        blob: new Blob([item.svgMarkup], { type: "image/svg+xml;charset=utf-8" }),
        ext: "svg",
      };
    }
  }

  if (item.imageUrl) {
    const res = await fetch(item.imageUrl);
    const blob = await res.blob();
    const ext = blob.type.includes("svg") ? "svg" : "png";
    return { blob, ext };
  }

  throw new Error("No image content available to download.");
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || "");
      const commaIdx = res.indexOf(",");
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(reader.error || new Error("Failed to read file data."));
    reader.readAsDataURL(blob);
  });
}

export async function downloadDeliverableFile(item: DeliverableItem): Promise<DownloadResult> {
  try {
    let blob: Blob;
    let filename: string;

    if (item.format === "pdf") {
      blob = buildPdfBlob(item);
      filename = ensureExtension(item.filename || item.title, "pdf");
    } else if (item.format === "excel") {
      blob = buildExcelBlob(item);
      filename = ensureExtension(item.filename || item.title, "xlsx");
    } else if (item.format === "docs") {
      blob = buildDocsBlob(item);
      filename = ensureExtension(item.filename || item.title, "doc");
    } else if (item.format === "ppt") {
      blob = buildPptBlob(item);
      filename = ensureExtension(item.filename || item.title, "ppt");
    } else {
      const imgResult = await buildImageBlob(item);
      blob = imgResult.blob;
      filename = ensureExtension(item.filename || item.title, imgResult.ext);
    }

    // 1. Native Android APK bridge (Capacitor WebView) -> writes directly to Downloads folder
    const androidBridge = (window as any).CoreXAndroid;
    if (androidBridge && typeof androidBridge.saveBase64File === "function") {
      const base64Data = await blobToBase64(blob);
      const savedPath = androidBridge.saveBase64File(
        base64Data,
        blob.type || "application/octet-stream",
        filename
      );
      if (savedPath && String(savedPath).startsWith("ERROR:")) {
        return {
          ok: false,
          filename,
          message: String(savedPath).replace(/^ERROR:\s*/, ""),
        };
      }
      return {
        ok: true,
        filename,
        message: `Saved ${filename} to Downloads`,
      };
    }

    // 2. Android WebView without native bridge (older APK) -> server attachment download
    const isAndroidWebView =
      typeof navigator !== "undefined" &&
      /Android/i.test(navigator.userAgent) &&
      /; wv\)/i.test(navigator.userAgent);

    if (isAndroidWebView) {
      const base64Data = await blobToBase64(blob);
      const form = document.createElement("form");
      form.method = "POST";
      form.action = "/api/corex/download";
      form.style.display = "none";

      const fields: Record<string, string> = {
        filename,
        mimeType: blob.type || "application/octet-stream",
        base64: base64Data,
      };
      for (const [k, v] of Object.entries(fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = v;
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
      setTimeout(() => form.remove(), 3000);
      return {
        ok: true,
        filename,
        message: `Downloading ${filename} to Downloads`,
      };
    }

    // 3. iOS Safari / Mobile browsers: prefer anchor download, fallback to Web Share / open
    const isIOS =
      typeof navigator !== "undefined" &&
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !(window as any).MSStream;

    if (isIOS && typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        const file = new File([blob], filename, {
          type: blob.type || "application/octet-stream",
        });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: filename,
          });
          return {
            ok: true,
            filename,
            message: `Downloaded ${filename}`,
          };
        }
      } catch (shareErr: any) {
        if (shareErr?.name === "AbortError") {
          return {
            ok: false,
            filename,
            message: "Download cancelled",
          };
        }
      }
    }

    // 3. Standard Blob ObjectURL anchor download (Desktop & Android Chrome / Mobile Web)
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    a.rel = "noopener noreferrer";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(objectUrl);
    }, 15000);

    return {
      ok: true,
      filename,
      message: `Downloaded ${filename}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      filename: item.filename || "file",
      message: err?.message || "Failed to download file.",
    };
  }
}
