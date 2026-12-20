"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Share2, Download, Copy, Check, Trash2, X, FileText, Shield, Loader2 } from "lucide-react";

type ShareMessage = {
  role: string;
  text: string;
};

type ShareLinkItem = {
  id: string;
  title: string;
  created_at?: string;
  expires_at?: string | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  token: string;
  chatId: string;
  title: string;
  messages: ShareMessage[];
};

export default function ShareExportModal({ open, onClose, token, chatId, title, messages }: Props) {
  const [tab, setTab] = useState<"share" | "export">("share");
  const [expiryDays, setExpiryDays] = useState<number | null>(30);
  const [creating, setCreating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [shares, setShares] = useState<ShareLinkItem[]>([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);

  const loadShares = useCallback(async () => {
    if (!token) return;
    setLoadingShares(true);
    try {
      const res = await fetch("/api/corex/share", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setShares(Array.isArray(data?.shares) ? data.shares : []);
      }
    } catch {
    } finally {
      setLoadingShares(false);
    }
  }, [token]);

  useEffect(() => {
    if (open) {
      setGeneratedUrl("");
      setCopied(false);
      void loadShares();
    }
  }, [open, loadShares]);

  if (!open) return null;

  const handleCreateShare = async () => {
    if (!token) {
      alert("Please sign in to create public share links.");
      return;
    }
    if (messages.length === 0) return;
    setCreating(true);
    try {
      const res = await fetch("/api/corex/share", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          chatId,
          title,
          messages,
          scope: "full",
          expiryDays,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.shareId) {
        const url = `${window.location.origin}/share/${data.shareId}`;
        setGeneratedUrl(url);
        void loadShares();
      } else {
        alert(data?.error || "Could not create share link.");
      }
    } catch {
      alert("Network error creating share link.");
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!token) return;
    setShares((prev) => prev.filter((s) => s.id !== id));
    await fetch(`/api/corex/share?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExport = async (format: "md" | "txt" | "docx") => {
    setExporting(format);
    const safeName = (title || "albabyte_chat").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 42);
    try {
      if (format === "md") {
        const header = `# ${title}\n_Exported from AlbaByte • ${new Date().toLocaleString()}_\n\n---\n\n`;
        const body = messages
          .map((m) => `### ${m.role === "user" ? "You" : "AlbaByte"}\n\n${m.text}\n`)
          .join("\n---\n\n");
        triggerDownload(new Blob([header + body], { type: "text/markdown;charset=utf-8" }), `${safeName}.md`);
      } else if (format === "txt") {
        const header = `${title}\nExported from AlbaByte • ${new Date().toLocaleString()}\n${"=".repeat(48)}\n\n`;
        const body = messages
          .map((m) => `[${m.role === "user" ? "YOU" : "ALBABYTE"}]\n${m.text}\n`)
          .join(`\n${"-".repeat(40)}\n\n`);
        triggerDownload(new Blob([header + body], { type: "text/plain;charset=utf-8" }), `${safeName}.txt`);
      } else if (format === "docx") {
        const res = await fetch("/api/corex/export-docx", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ title, messages }),
        });
        if (!res.ok) throw new Error("DOCX export failed");
        const blob = await res.blob();
        triggerDownload(blob, `${safeName}.docx`);
      }
    } catch (err: any) {
      alert(err?.message || "Export failed.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#0c1324] border border-white/15 shadow-2xl text-white overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Share2 className="h-4 w-4 text-cyan-300" />
            Share & Export Chat
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-2 px-5 pt-3">
          <button
            type="button"
            onClick={() => setTab("share")}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              tab === "share" ? "bg-violet-600/25 text-cyan-300 border border-violet-500/40" : "bg-white/[0.04] text-slate-400"
            }`}
          >
            Public Link
          </button>
          <button
            type="button"
            onClick={() => setTab("export")}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              tab === "export" ? "bg-violet-600/25 text-cyan-300 border border-violet-500/40" : "bg-white/[0.04] text-slate-400"
            }`}
          >
            Export File
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {tab === "share" ? (
            <>
              <div className="flex items-center gap-2 text-slate-300">
                <Shield className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Create a read-only link for this AlbaByte conversation.</span>
              </div>
              <div className="flex items-center gap-2">
                {[
                  { label: "7 Days", value: 7 },
                  { label: "30 Days", value: 30 },
                  { label: "Never", value: null },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setExpiryDays(opt.value)}
                    className={`flex-1 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      expiryDays === opt.value
                        ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-200"
                        : "bg-white/[0.03] border-white/10 text-slate-400"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCreateShare}
                disabled={creating || messages.length === 0}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {creating ? "Generating Link..." : "Create Public Share Link"}
              </button>

              {generatedUrl && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2">
                  <span className="truncate text-emerald-200 font-mono text-[11px]">{generatedUrl}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(generatedUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 font-semibold shrink-0 flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              )}

              {loadingShares ? (
                <div className="flex items-center gap-2 text-slate-400 justify-center py-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading links...
                </div>
              ) : shares.length > 0 ? (
                <div className="space-y-1.5 pt-2 border-t border-white/10 max-h-40 overflow-y-auto">
                  <div className="text-[11px] font-semibold text-slate-400">Your Shared Links ({shares.length})</div>
                  {shares.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/[0.04]">
                      <span className="truncate text-slate-200">{s.title}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => navigator.clipboard.writeText(`${window.location.origin}/share/${s.id}`)}
                          className="p-1 rounded hover:bg-white/10 text-cyan-300 cursor-pointer"
                          title="Copy link"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRevoke(s.id)}
                          className="p-1 rounded hover:bg-red-500/20 text-red-400 cursor-pointer"
                          title="Revoke link"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <div className="space-y-2.5">
              {(
                [
                  { id: "docx", label: "Word Document (.docx)", desc: "Formatted Microsoft Word document" },
                  { id: "md", label: "Markdown (.md)", desc: "Clean Markdown with headings & code blocks" },
                  { id: "txt", label: "Plain Text (.txt)", desc: "Simple universal text transcript" },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  disabled={!!exporting}
                  onClick={() => void handleExport(fmt.id)}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-cyan-300 shrink-0" />
                    <div>
                      <div className="font-semibold text-white">{fmt.label}</div>
                      <div className="text-[11px] text-slate-400">{fmt.desc}</div>
                    </div>
                  </div>
                  {exporting === fmt.id ? (
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
                  ) : (
                    <Download className="h-4 w-4 text-slate-400" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
