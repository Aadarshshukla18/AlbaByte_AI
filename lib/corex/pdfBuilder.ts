import { jsPDF } from "jspdf";

export type PdfAttachmentResult = {
  file_name: string;
  file_data_base64: string;
  source: string;
};

export function buildPdfAttachmentBase64(opts: {
  title: string;
  subtitle?: string;
  bodyText: string;
  filename?: string;
}): PdfAttachmentResult {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;

  // Branded dark-navy header banner
  doc.setFillColor(8, 13, 24);
  doc.rect(0, 0, pageWidth, 84, "F");
  doc.setFillColor(0, 217, 255);
  doc.rect(0, 81, pageWidth, 3, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CoreBase", margin, 38);

  doc.setTextColor(0, 217, 255);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(opts.subtitle || "Official Document", margin, 58);

  const dateStr = new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  doc.setTextColor(203, 213, 225);
  doc.text(`Date: ${dateStr}`, pageWidth - margin, 58, { align: "right" });

  // Document title
  let y = 118;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  const titleLines = doc.splitTextToSize(String(opts.title || "Document"), maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 20 + 10;

  // Body lines (replace rupee symbol with Rs. for standard Helvetica font compatibility)
  const safeBody = String(opts.bodyText || "")
    .replace(/₹/g, "Rs. ")
    .replace(/[^\x20-\x7E\n]/g, " ");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);

  const paragraphs = safeBody.split("\n");
  for (const para of paragraphs) {
    const wrapped = para.trim() ? doc.splitTextToSize(para, maxWidth) : [""];
    for (const line of wrapped) {
      if (y > pageHeight - 60) {
        doc.addPage();
        y = 50;
      }
      doc.text(line, margin, y);
      y += 16;
    }
  }

  // Footer
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("CoreBase", margin, pageHeight - 28);

  const base64 = Buffer.from(doc.output("arraybuffer")).toString("base64");
  const slug = String(opts.filename || opts.title || "document")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

  return {
    file_name: `${slug || "document"}.pdf`.replace(/\.pdf\.pdf$/i, ".pdf"),
    file_data_base64: base64,
    source: "corex_generated",
  };
}
