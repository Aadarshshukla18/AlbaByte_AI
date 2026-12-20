"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  FileText,
  Table2,
  Presentation,
  Image as ImageIcon,
} from "lucide-react";
import { DeliverableItem, downloadDeliverableFile } from "@/lib/corex/downloadFile";

function splitHtmlIntoPages(html: string): string[] {
  if (!html) return ["<p>Empty document</p>"];
  if (typeof DOMParser === "undefined") return [html];
  const doc = new DOMParser().parseFromString(html, "text/html");
  let children = Array.from(doc.body.children);
  while (
    children.length === 1 &&
    ["div", "section", "article", "main"].includes(children[0].tagName.toLowerCase()) &&
    children[0].children.length > 1
  ) {
    children = Array.from(children[0].children);
  }
  if (children.length === 0) return [html];

  const pages: string[] = [];
  let currentChunk: string[] = [];
  let charBudget = 0;

  for (const el of children) {
    const outer = el.outerHTML;
    const len = (el.textContent || "").length + 60;
    if (currentChunk.length > 0 && charBudget + len > 1700) {
      pages.push(currentChunk.join(""));
      currentChunk = [outer];
      charBudget = len;
    } else {
      currentChunk.push(outer);
      charBudget += len;
    }
  }
  if (currentChunk.length > 0) {
    pages.push(currentChunk.join(""));
  }
  return pages.length > 0 ? pages : [html];
}

function colLetter(idx: number): string {
  let n = idx;
  let s = "";
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

export default function FilePreviewModal({
  item,
  onClose,
}: {
  item: DeliverableItem;
  onClose: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // PDF pagination + zoom
  const pdfPages = useMemo(
    () => (item.format === "pdf" || item.format === "invoice" ? splitHtmlIntoPages(item.htmlBody || "") : []),
    [item.format, item.htmlBody]
  );
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfZoom, setPdfZoom] = useState(1);
  const pdfPageRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Excel sheet tab
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);

  // PPT slide index
  const [slideIdx, setSlideIdx] = useState(0);

  // Image zoom
  const [imageZoom, setImageZoom] = useState(1);

  useEffect(() => {
    setPdfPage(1);
    setPdfZoom(1);
    setActiveSheetIdx(0);
    setSlideIdx(0);
    setImageZoom(1);
    setDownloadStatus(null);
  }, [item]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (item.format === "ppt" && item.slides && item.slides.length > 1) {
        if (e.key === "ArrowRight") {
          setSlideIdx((p) => Math.min(item.slides!.length - 1, p + 1));
        } else if (e.key === "ArrowLeft") {
          setSlideIdx((p) => Math.max(0, p - 1));
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, item.format, item.slides]);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadStatus(null);
    const result = await downloadDeliverableFile(item);
    setDownloading(false);
    setDownloadStatus({
      type: result.ok ? "success" : "error",
      text: result.message,
    });
    if (result.ok) {
      setTimeout(() => {
        setDownloadStatus((curr) => (curr?.type === "success" ? null : curr));
      }, 3500);
    }
  };

  const jumpToPdfPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(pdfPages.length, pageNum));
    setPdfPage(clamped);
    const el = pdfPageRefs.current[clamped - 1];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const formatBadge =
    item.format === "excel"
      ? "XLSX"
      : item.format === "csv"
      ? "CSV"
      : item.format === "docs"
      ? "DOC"
      : item.format === "ppt"
      ? "PPT"
      : item.format === "invoice"
      ? "INVOICE PDF"
      : item.format === "pdf"
      ? "PDF"
      : item.imageFormat === "jpeg"
      ? "JPEG"
      : "PNG";

  const FormatIcon =
    item.format === "excel" || item.format === "csv"
      ? Table2
      : item.format === "ppt"
      ? Presentation
      : item.format === "image"
      ? ImageIcon
      : FileText;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${item.title} preview`}
      className="fixed inset-0 z-[9999] bg-[#060a14] text-slate-100 flex flex-col w-full h-[100dvh]"
    >
      {/* Top Bar */}
      <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] bg-[#0a1020]/95 border-b border-white/10 backdrop-blur-xl">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs sm:text-sm font-medium text-slate-100 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <div className="min-w-0 flex-1 flex items-center justify-center gap-2 px-1">
          <FormatIcon className="h-4 w-4 text-cyan-300 shrink-0 hidden sm:block" />
          <span className="text-xs sm:text-sm font-semibold text-white truncate">
            {item.title}
          </span>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-violet-500/20 text-cyan-200 border border-violet-500/35">
            {formatBadge}
          </span>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 disabled:opacity-60 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-violet-950/40 transition-opacity cursor-pointer shrink-0"
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          <span>{downloading ? "Saving..." : "Download"}</span>
        </button>
      </header>

      {/* Download status banner */}
      {downloadStatus && (
        <div
          className={`shrink-0 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b ${
            downloadStatus.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-200"
              : "bg-red-500/15 border-red-500/30 text-red-200"
          }`}
        >
          {downloadStatus.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
          )}
          <span>{downloadStatus.text}</span>
        </div>
      )}

      {/* Main Full-Screen Preview Area */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#060a14]">
        {/* PDF / INVOICE VIEWER */}
        {(item.format === "pdf" || item.format === "invoice") && (
          <>
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 bg-[#0b1224] border-b border-white/[0.08] text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pdfPage <= 1}
                  onClick={() => jumpToPdfPage(pdfPage - 1)}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 font-medium text-slate-200">
                  Page {pdfPage} of {pdfPages.length}
                </span>
                <button
                  type="button"
                  disabled={pdfPage >= pdfPages.length}
                  onClick={() => jumpToPdfPage(pdfPage + 1)}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="w-12 text-center font-mono text-slate-300">
                  {Math.round(pdfZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 sm:px-6 py-4 sm:py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 sm:space-y-5 bg-[#080d1b]">
              {pdfPages.map((pageHtml, idx) => (
                <div
                  key={idx}
                  ref={(el) => {
                    pdfPageRefs.current[idx] = el;
                  }}
                  onMouseEnter={() => setPdfPage(idx + 1)}
                  className="mx-auto w-full max-w-[794px] bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
                >
                  <div className="h-1.5 bg-gradient-to-r from-violet-600 to-cyan-500" />
                  <div
                    style={{ fontSize: `${Math.round(14 * pdfZoom)}px` }}
                    className="p-4 sm:p-10 break-words leading-relaxed"
                  >
                    {idx === 0 && (
                      <div className="mb-4 sm:mb-5 pb-2.5 sm:pb-3 border-b border-slate-200">
                        <h1 className="text-lg sm:text-2xl font-bold text-slate-900 leading-snug">
                          {item.title}
                        </h1>
                      </div>
                    )}
                    <div
                      className="max-w-none text-slate-800 [&_h1]:text-lg sm:[&_h1]:text-xl [&_h1]:font-bold [&_h1]:mb-2.5 [&_h2]:text-base sm:[&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-sm sm:[&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_p]:mb-2.5 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3 [&_li]:mb-1 [&_table]:block [&_table]:w-full [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:my-3 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-xs [&_td]:border [&_td]:border-slate-200 [&_td]:px-2.5 [&_td]:py-1.5 [&_td]:text-xs [&_pre]:overflow-x-auto [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:bg-slate-100 [&_pre]:text-xs"
                      dangerouslySetInnerHTML={{ __html: pageHtml }}
                    />
                  </div>
                  <div className="px-4 sm:px-6 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                    <span className="truncate">{item.title}</span>
                    <span className="shrink-0">Page {idx + 1} of {pdfPages.length}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* DOC / DOCX VIEWER */}
        {item.format === "docs" && (
          <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-[#080d1b]">
            <div className="mx-auto w-full max-w-[820px] bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
              <div className="h-1.5 bg-gradient-to-r from-blue-600 to-cyan-500" />
              <div className="p-6 sm:p-10">
                <div
                  className="prose prose-sm sm:prose-base max-w-none text-slate-800 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-3 [&_th]:py-2 [&_td]:border [&_td]:border-slate-200 [&_td]:px-3 [&_td]:py-2"
                  dangerouslySetInnerHTML={{
                    __html: item.htmlBody || `<h1>${item.title}</h1>`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* EXCEL / CSV VIEWER */}
        {(item.format === "excel" || item.format === "csv") && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {Array.isArray(item.sheets) && item.sheets.length > 0 ? (
              <>
                <div className="shrink-0 flex items-center gap-1.5 px-3 sm:px-5 py-2 bg-[#0b1224] border-b border-white/[0.08] overflow-x-auto">
                  {item.sheets.map((s, idx) => (
                    <button
                      key={`${s.name}-${idx}`}
                      type="button"
                      onClick={() => setActiveSheetIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        activeSheetIdx === idx
                          ? "bg-gradient-to-r from-violet-600 to-cyan-500 text-white"
                          : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
                      }`}
                    >
                      {s.name || `Sheet ${idx + 1}`}
                    </button>
                  ))}
                </div>
                <div className="flex-1 min-h-0 overflow-auto p-3 sm:p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                  {(() => {
                    const sheet = item.sheets![activeSheetIdx] || item.sheets![0];
                    const headers = sheet.headers || [];
                    const rows = sheet.rows || [];
                    const colCount = Math.max(
                      headers.length,
                      ...rows.map((r) => (Array.isArray(r) ? r.length : 0)),
                      1
                    );
                    return (
                      <div className="inline-block min-w-full rounded-xl border border-white/15 overflow-hidden bg-[#0b1224]">
                        <table className="min-w-full border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="bg-[#111a33] text-slate-400">
                              <th className="w-10 px-2.5 py-2 border-b border-r border-white/10 text-center font-mono text-[11px]">
                                #
                              </th>
                              {Array.from({ length: colCount }).map((_, ci) => (
                                <th
                                  key={ci}
                                  className="px-3 py-2 border-b border-r border-white/10 text-center font-mono text-[11px] font-semibold"
                                >
                                  {colLetter(ci)}
                                </th>
                              ))}
                            </tr>
                            {headers.length > 0 && (
                              <tr className="bg-violet-500/15 text-cyan-200 font-semibold">
                                <td className="px-2.5 py-2 border-b border-r border-white/10 text-center font-mono text-[11px] text-slate-400">
                                  1
                                </td>
                                {Array.from({ length: colCount }).map((_, ci) => (
                                  <td
                                    key={ci}
                                    className="px-3 py-2.5 border-b border-r border-white/10 whitespace-nowrap"
                                  >
                                    {headers[ci] ?? ""}
                                  </td>
                                ))}
                              </tr>
                            )}
                          </thead>
                          <tbody>
                            {rows.map((row, ri) => (
                              <tr
                                key={ri}
                                className="hover:bg-white/[0.04] transition-colors"
                              >
                                <td className="px-2.5 py-2 border-b border-r border-white/10 text-center font-mono text-[11px] text-slate-500 bg-[#0d152a]">
                                  {headers.length > 0 ? ri + 2 : ri + 1}
                                </td>
                                {Array.from({ length: colCount }).map((_, ci) => (
                                  <td
                                    key={ci}
                                    className="px-3 py-2 border-b border-r border-white/10 text-slate-200 whitespace-nowrap"
                                  >
                                    {Array.isArray(row) ? String(row[ci] ?? "") : ""}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
                No spreadsheet data available.
              </div>
            )}
          </div>
        )}

        {/* PPT / PPTX SLIDE VIEWER */}
        {item.format === "ppt" && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {Array.isArray(item.slides) && item.slides.length > 0 ? (
              <>
                <div className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
                  <div className="w-full max-w-4xl aspect-[16/10] sm:aspect-[16/9] rounded-2xl bg-gradient-to-br from-[#0e172f] via-[#0b1224] to-[#131b38] border border-violet-500/35 shadow-2xl p-6 sm:p-12 flex flex-col justify-between overflow-y-auto">
                    <div>
                      <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-cyan-300 mb-3">
                        <span>
                          Slide {slideIdx + 1} of {item.slides.length}
                        </span>
                      </div>
                      <h2 className="text-xl sm:text-3xl font-bold text-white mb-5 leading-snug">
                        {item.slides[slideIdx]?.title}
                      </h2>
                      <ul className="space-y-3 text-sm sm:text-lg text-slate-200 list-disc pl-6">
                        {(item.slides[slideIdx]?.bullets || []).map((b, bi) => (
                          <li key={bi} className="leading-relaxed">
                            {b}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{item.title}</span>
                      <span>CoreX AI Presentation</span>
                    </div>
                  </div>
                </div>

                {/* Slide controls & thumbnail strip */}
                <div className="shrink-0 bg-[#0a1020] border-t border-white/10 px-3 sm:px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={slideIdx <= 0}
                      onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 text-xs font-medium cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev Slide
                    </button>
                    <span className="text-xs font-semibold text-slate-300">
                      {slideIdx + 1} / {item.slides.length}
                    </span>
                    <button
                      type="button"
                      disabled={slideIdx >= item.slides.length - 1}
                      onClick={() =>
                        setSlideIdx((p) => Math.min(item.slides!.length - 1, p + 1))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 text-xs font-medium cursor-pointer"
                    >
                      Next Slide
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                    {item.slides.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSlideIdx(idx)}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer max-w-[180px] truncate ${
                          slideIdx === idx
                            ? "bg-violet-600/30 border-cyan-400/60 text-white"
                            : "bg-white/[0.04] border-white/10 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {idx + 1}. {s.title}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
                No slides available.
              </div>
            )}
          </div>
        )}

        {/* IMAGE VIEWER */}
        {item.format === "image" && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="shrink-0 flex items-center justify-center gap-2 px-4 py-2 bg-[#0b1224] border-b border-white/[0.08] text-xs">
              <button
                type="button"
                onClick={() => setImageZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="w-14 text-center font-mono text-slate-200">
                {Math.round(imageZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setImageZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setImageZoom(1)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 cursor-pointer"
                aria-label="Reset zoom"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center p-4 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <div
                style={{
                  transform: `scale(${imageZoom})`,
                  transformOrigin: "center center",
                }}
                className="transition-transform rounded-2xl overflow-hidden border border-white/15 bg-[#0a1020] shadow-2xl max-w-full"
              >
                {item.svgMarkup ? (
                  <div
                    className="max-w-[92vw] max-h-[75dvh] [&>svg]:max-w-full [&>svg]:max-h-[75dvh] [&>svg]:w-auto [&>svg]:h-auto [&>svg]:block"
                    dangerouslySetInnerHTML={{ __html: item.svgMarkup }}
                  />
                ) : item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="max-w-[92vw] max-h-[75dvh] w-auto h-auto object-contain block"
                  />
                ) : null}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>,
    document.body
  );
}
