"use client";

import React, { useState, useEffect, useCallback } from "react";
import { BookOpen, Plus, Search, Star, Trash2, X, Sparkles, Loader2 } from "lucide-react";

type PromptItem = {
  id: string;
  title: string;
  content: string;
  category?: string;
  is_favorite?: boolean;
};

type Props = {
  open: boolean;
  onClose: () => void;
  token: string;
  onUsePrompt: (content: string) => void;
};

const STARTER_PROMPTS: PromptItem[] = [
  {
    id: "starter-1",
    title: "Explain Like I'm 12",
    category: "Study",
    content: "Explain the following concept in simple, clear language with a real-world analogy and 3 quick examples:\n\n",
  },
  {
    id: "starter-2",
    title: "Code Review & Refactor",
    category: "Coding",
    content: "Review this code for bugs, edge cases, performance issues, and provide a cleaner refactored version:\n\n",
  },
  {
    id: "starter-3",
    title: "Business Strategy Brief",
    category: "Business",
    content: "Create an actionable strategy with target audience, positioning, pricing, and a 30-day launch plan for:\n\n",
  },
  {
    id: "starter-4",
    title: "Deep Research Summary",
    category: "Research",
    content: "Do deep research and give me an executive summary, key trends, pros/cons, and recommendations on:\n\n",
  },
];

export default function PromptLibraryModal({ open, onClose, token, onUsePrompt }: Props) {
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("General");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const loadPrompts = useCallback(async () => {
    if (!token) {
      setPrompts(STARTER_PROMPTS);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/corex/prompts", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data?.prompts) ? data.prompts : [];
        setPrompts(list.length > 0 ? list : STARTER_PROMPTS);
      } else {
        setPrompts(STARTER_PROMPTS);
      }
    } catch {
      setPrompts(STARTER_PROMPTS);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (open) void loadPrompts();
  }, [open, loadPrompts]);

  if (!open) return null;

  const filtered = prompts.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.content.toLowerCase().includes(q) ||
      (p.category || "").toLowerCase().includes(q)
    );
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      if (token) {
        const res = await fetch("/api/corex/prompts", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: title.trim(),
            category: category.trim() || "General",
            content: content.trim(),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.prompt) {
            setPrompts((prev) => [data.prompt, ...prev.filter((x) => !x.id.startsWith("starter-"))]);
          }
        }
      } else {
        setPrompts((prev) => [
          {
            id: `local-${Date.now()}`,
            title: title.trim(),
            category: category.trim() || "General",
            content: content.trim(),
          },
          ...prev,
        ]);
      }
      setTitle("");
      setContent("");
      setCreating(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (id.startsWith("starter-")) return;
    setPrompts((prev) => prev.filter((p) => p.id !== id));
    if (token && !id.startsWith("local-")) {
      await fetch(`/api/corex/prompts?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85vh] rounded-2xl bg-[#0c1324] border border-white/15 shadow-2xl text-white flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-cyan-300" />
            <h2 className="text-base font-bold">Prompt Library</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCreating((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {creating ? "Back" : "New Prompt"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {creating ? (
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Prompt Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekly Investor Update"
                  className="w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-white outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-medium mb-1">Category</label>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="General, Coding, Study, Business"
                  className="w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-white outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-medium mb-1">Prompt Content</label>
                <textarea
                  required
                  rows={5}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your reusable prompt template..."
                  className="w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-white outline-none focus:border-violet-500 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Prompt"}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search prompts..."
                  className="w-full rounded-xl bg-white/[0.05] border border-white/10 pl-8 pr-3 py-2 text-xs text-white outline-none focus:border-violet-500"
                />
              </div>

              {loading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading synced prompts...
                </div>
              ) : filtered.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-6">No matching prompts found.</p>
              ) : (
                <div className="space-y-2">
                  {filtered.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-violet-500/40 transition-colors space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white truncate">{p.title}</span>
                            {p.category && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
                                {p.category}
                              </span>
                            )}
                            {p.is_favorite && <Star className="h-3 w-3 text-amber-400 fill-amber-400" />}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onUsePrompt(p.content);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-[11px] font-semibold cursor-pointer"
                          >
                            <Sparkles className="h-3 w-3" />
                            Use
                          </button>
                          {!p.id.startsWith("starter-") && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(p.id)}
                              className="p-1 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-300 cursor-pointer"
                              title="Delete prompt"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-2 whitespace-pre-wrap">{p.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
