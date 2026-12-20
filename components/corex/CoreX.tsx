"use client";
import { Send, Mic, LogIn, LogOut, Maximize2, Minimize2, Copy, Check, ArrowDown, Sparkles, Download, FileText, ChevronDown, ChevronUp, ChevronRight, CheckCircle2, Loader2, MessageSquare, Trash2, Plus, PanelLeft, Search, X, MoreHorizontal, Pin, Pencil, Share2, Lock, Unlock, FolderInput, Archive, Settings, LifeBuoy, UserCircle, SquarePen, Library, ThumbsUp, ThumbsDown, RotateCcw, Sun, Moon, Camera, Image as ImageIcon, FolderOpen, ArrowLeftRight, Folder, FolderPlus, ArrowLeft, Upload, Eye, EyeOff, Volume2, VolumeX, Square } from "lucide-react";
import Link from "next/link";
import { useState, useEffect, useRef, memo, useDeferredValue } from "react";
import type { Components } from "react-markdown";
import { createPortal } from "react-dom";
import { supabaseClient } from "@/lib/supabase-client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import FilePreviewModal from "./FilePreviewModal";
import PromptLibraryModal from "@/components/albabyte/PromptLibraryModal";
import ShareExportModal from "@/components/albabyte/ShareExportModal";
import { DeliverableItem, downloadDeliverableFile } from "@/lib/corex/downloadFile";
import { getTimeBasedGreeting, GreetingInfo, smartAutocorrectText } from "@albabyte/shared";

const MARKDOWN_PLUGINS = [remarkGfm, [remarkMath, { singleDollarTextMath: true }] as any];
const REHYPE_PLUGINS = [[rehypeKatex, { strict: false, throwOnError: false }] as any];

function normalizeMathMarkdown(raw: string): string {
  if (!raw) return "";
  // Split out fenced/inline code spans so we never alter code blocks
  const parts = raw.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      let s = part;
      // Convert \[ ... \] block math and \( ... \) inline math to $$ / $ for remark-math
      s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner) => `\n$$\n${String(inner).trim()}\n$$\n`);
      s = s.replace(/\\\(([^\n]*?)\\\)/g, (_m, inner) => `$${String(inner).trim()}$`);
      // Escape standalone currency like "$100" / "$50.00" when not closing a math span
      s = s.replace(/(^|[\s(])\$(?=\d+(?:[.,]\d+)?(?:\s|$|[.,;:!?)]))/gm, "$1\\$");
      return s;
    })
    .join("");
}

const buildMarkdownComponents = (isLight: boolean): Components => ({
  table: ({ children }) => (
    <div
      className={`my-3 overflow-x-auto rounded-xl border ${
        isLight ? "border-indigo-500/25 bg-white shadow-xs" : "border-white/10 bg-[#080d1a]/70"
      }`}
    >
      <table className="w-full text-left text-xs border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead
      className={`uppercase text-[10px] tracking-wider ${
        isLight
          ? "bg-gradient-to-r from-violet-100 to-cyan-50 text-violet-900"
          : "bg-gradient-to-r from-violet-500/15 to-cyan-500/10 text-violet-200"
      }`}
    >
      {children}
    </thead>
  ),
  th: ({ children }) => (
    <th
      className={`px-3 py-2 font-semibold border-b whitespace-nowrap ${
        isLight ? "border-indigo-500/25" : "border-white/10"
      }`}
    >
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td
      className={`px-3 py-2 border-b ${
        isLight ? "border-indigo-500/15 text-black" : "border-white/[0.05] text-slate-200"
      }`}
    >
      {children}
    </td>
  ),
  tr: ({ children }) => (
    <tr className={`transition-colors ${isLight ? "hover:bg-slate-50" : "hover:bg-white/[0.03]"}`}>
      {children}
    </tr>
  ),
  blockquote: ({ children }) => (
    <blockquote
      className={`my-2.5 border-l-2 rounded-r-xl px-3.5 py-2 text-xs not-italic [&>p]:m-0 ${
        isLight
          ? "border-violet-500 bg-violet-50 text-black"
          : "border-cyan-400 bg-cyan-500/[0.07] text-slate-200"
      }`}
    >
      {children}
    </blockquote>
  ),
  hr: () => (
    <hr
      className={`my-3 h-px border-0 bg-gradient-to-r from-transparent to-transparent ${
        isLight ? "via-slate-300" : "via-white/15"
      }`}
    />
  ),
  pre: ({ children }) => (
    <pre
      className={`my-2 overflow-x-auto max-w-full rounded-xl border p-3 text-xs ${
        isLight ? "bg-slate-100 border-indigo-500/25 text-black" : "bg-black/40 border-white/10"
      }`}
    >
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code
      className={`px-1.5 py-0.5 rounded-md border text-[11px] font-mono whitespace-pre-wrap break-words ${
        isLight
          ? "bg-violet-100 text-violet-900 border-violet-300"
          : "bg-violet-500/15 text-cyan-200 border-violet-500/20"
      }`}
    >
      {children}
    </code>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`underline underline-offset-2 ${
        isLight
          ? "text-violet-700 hover:text-violet-900 decoration-violet-400"
          : "text-cyan-300 hover:text-cyan-200 decoration-cyan-400/40"
      }`}
    >
      {children}
    </a>
  ),
});

const LIGHT_MD_COMPONENTS = buildMarkdownComponents(true);
const DARK_MD_COMPONENTS = buildMarkdownComponents(false);

const MemoizedMarkdown = memo(function MemoizedMarkdown({
  text,
  isLight,
}: {
  text: string;
  isLight: boolean;
}) {
  const normalized = normalizeMathMarkdown(text);
  return (
    <ReactMarkdown
      remarkPlugins={MARKDOWN_PLUGINS}
      rehypePlugins={REHYPE_PLUGINS}
      components={isLight ? LIGHT_MD_COMPONENTS : DARK_MD_COMPONENTS}
    >
      {normalized}
    </ReactMarkdown>
  );
});

type InvoiceItem = {
  id: string;
  invoice_number: string;
  client_name: string;
  client_email?: string;
  amount: number;
  status: string;
  date?: string;
  due_date?: string;
  pdf_url?: string;
  items?: any[];
  company_name?: string;
  company_gst?: string;
  company_address?: string;
};

type ProjectFileRecord = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  textContent: string;
  createdAt: number;
};

type ProjectRecord = {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  files: ProjectFileRecord[];
};

type ChatSession = {
  id: string;
  title: string;
  titleSource?: "placeholder" | "auto" | "manual";
  titleUpdatedAtMsgCount?: number;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  pinned?: boolean;
  locked?: boolean;
  archived?: boolean;
  project?: string;
  projectId?: string;
};

function generateChatTitle(): string {
  return "New Chat";
}

function makeChatId(): string {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeProjectId(): string {
  return `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

type ThinkingStep = {
  id: string;
  label: string;
  status: "running" | "done";
  durationMs?: number;
};

type AttachmentData = {
  name: string;
  mimeType: string;
  data: string;
  textContent?: string;
  previewUrl?: string;
};

type Message = {
  role: "user" | "assistant";
  text: string;
  feedback?: "up" | "down";

  emailPreview?: {
    to: string;
    subject: string;
    body: string;
  };
  invoiceList?: InvoiceItem[];
  deliverable?: DeliverableItem;
  thinkingSteps?: ThinkingStep[];
  thinkingTotalMs?: number;
  attachment?: {
    name: string;
    mimeType: string;
    previewUrl?: string;
  };
  attachments?: Array<{
    name: string;
    mimeType: string;
    previewUrl?: string;
  }>;
};

function DeliverableCard({
  item,
  isLight = false,
  onOpenPreview,
}: {
  item: DeliverableItem;
  isLight?: boolean;
  onOpenPreview: (item: DeliverableItem) => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadFeedback(null);
    const res = await downloadDeliverableFile(item);
    setDownloading(false);
    setDownloadFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setTimeout(() => {
        setDownloadFeedback((curr) => (curr?.ok ? null : curr));
      }, 3500);
    }
  };

  const buttonLabel =
    item.format === "image"
      ? "Download Image"
      : item.format === "docs"
      ? "Download Docs"
      : item.format === "excel"
      ? "Download Excel"
      : item.format === "ppt"
      ? "Download PPT"
      : "Download PDF";

  const formatLabel =
    item.format === "excel"
      ? "XLSX"
      : item.format === "docs"
      ? "DOC"
      : item.format.toUpperCase();

  return (
    <div className="space-y-2.5 w-full min-w-[240px]">
      {item.format === "image" && (item.svgMarkup || item.imageUrl) && (
        <div
          onClick={() => onOpenPreview(item)}
          title="Tap to open full-screen preview"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpenPreview(item);
            }
          }}
          className="group/img relative rounded-2xl overflow-hidden border border-white/15 bg-[#060a14] cursor-zoom-in"
        >
          {item.svgMarkup ? (
            <div
              className="w-full [&>svg]:w-full [&>svg]:h-auto [&>svg]:block"
              dangerouslySetInnerHTML={{ __html: item.svgMarkup }}
            />
          ) : (
            <img
              src={item.imageUrl}
              alt={item.title}
              className="w-full max-h-72 object-contain bg-[#060a14]"
            />
          )}
          <div className="pointer-events-none opacity-0 group-hover/img:opacity-100 transition-opacity absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-medium backdrop-blur-sm flex items-center gap-1">
            <Maximize2 className="h-3 w-3" />
            Full Preview
          </div>
        </div>
      )}

      <div
        className={`border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${
          isLight ? "bg-slate-50 border-indigo-500/25" : "bg-white/[0.04] border-white/10"
        }`}
      >
        <div className="min-w-0 w-full sm:w-auto sm:flex-1">
          <div className={`text-xs font-semibold truncate ${isLight ? "text-black" : "text-white"}`}>
            {item.title}
          </div>
          <div className={`text-[10px] uppercase tracking-wider whitespace-nowrap ${isLight ? "text-slate-700" : "text-slate-400"}`}>
            {formatLabel}
            {item.format === "ppt" && Array.isArray(item.slides)
              ? ` · ${item.slides.length} slides`
              : item.format === "excel" && Array.isArray(item.sheets)
              ? ` · ${item.sheets.length} sheet${item.sheets.length > 1 ? "s" : ""}`
              : ""}
          </div>
        </div>
        <div className="flex items-center justify-end gap-1.5 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => onOpenPreview(item)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1 ${
              isLight
                ? "bg-white hover:bg-slate-100 text-black border border-violet-500/30"
                : "bg-white/[0.07] hover:bg-white/15 text-slate-200 border border-white/10"
            }`}
          >
            <Maximize2 className="h-3 w-3" />
            Preview
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 disabled:opacity-60 text-white shadow-md cursor-pointer"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {downloading ? "Saving..." : buttonLabel}
          </button>
        </div>
      </div>

      {downloadFeedback && (
        <div
          className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
            downloadFeedback.ok
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-red-500/10 border-red-500/30 text-red-300"
          }`}
        >
          {downloadFeedback.text}
        </div>
      )}
    </div>
  );
}

function InvoiceDownloadCard({ invoices, isLight = false }: { invoices: InvoiceItem[]; isLight?: boolean }) {
  const handleDownload = async (inv: InvoiceItem) => {
    if (inv.pdf_url && inv.pdf_url.startsWith("http")) {
      window.open(inv.pdf_url, "_blank", "noopener,noreferrer");
      return;
    }

    const res = await fetch("/api/corebase/invoice-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(inv),
    });

    const html = await res.text();
    const w = window.open("", "_blank");
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
    }
  };

  return (
    <div className="space-y-2.5 w-full min-w-[260px]">
      {invoices.map((inv) => (
        <div
          key={inv.id || inv.invoice_number}
          className={`border rounded-xl p-3.5 flex flex-col gap-2.5 ${
            isLight ? "bg-slate-50 border-indigo-500/25" : "bg-white/[0.04] border-white/10"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`p-2 rounded-lg border shrink-0 ${
                isLight
                  ? "bg-violet-100 text-violet-700 border-violet-300"
                  : "bg-violet-500/15 text-violet-300 border-violet-500/30"
              }`}>
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className={`text-sm font-semibold truncate ${isLight ? "text-black" : "text-white"}`}>
                  {inv.client_name}
                </p>
                <p className={`text-xs ${isLight ? "text-slate-700" : "text-slate-400"}`}>
                  #{inv.invoice_number}
                </p>
              </div>
            </div>
            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border shrink-0 ${
              isLight
                ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
            }`}>
              {inv.status}
            </span>
          </div>

          <div className={`flex items-center justify-between pt-2 border-t ${
            isLight ? "border-indigo-500/15" : "border-white/5"
          }`}>
            <span className={`text-sm font-bold ${isLight ? "text-violet-800" : "text-cyan-300"}`}>
              ₹{Number(inv.amount || 0).toLocaleString("en-IN")}
            </span>
            <button
              type="button"
              onClick={() => handleDownload(inv)}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 text-white transition-opacity"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmailPreviewCard({
  to,
  subject,
  body,
  onSend,
  onEdit,
  onCancel,
  isLight = false,
}: {
  to: string;
  subject: string;
  body: string;
  onSend: () => void;
  onEdit: () => void;
  onCancel: () => void;
  isLight?: boolean;
})

{
  return (
    <div className={`border rounded-2xl p-4 w-full ${
      isLight ? "bg-white border-indigo-500/30 shadow-sm" : "bg-slate-800 border-cyan-900/30"
    }`}>
      <div className="mb-3">
        <p className={`text-xs ${isLight ? "text-slate-700" : "text-slate-400"}`}>
          TO
        </p>

        <p className={isLight ? "text-black font-medium" : "text-white"}>
          {to}
        </p>
      </div>

      <div className="mb-3">
        <p className={`text-xs ${isLight ? "text-slate-700" : "text-slate-400"}`}>
          SUBJECT
        </p>

        <p className={`font-semibold ${isLight ? "text-violet-800" : "text-cyan-400"}`}>
          {subject}
        </p>
      </div>

<div className={`rounded-xl p-3 text-sm whitespace-pre-wrap max-h-[250px] overflow-y-auto border ${
  isLight ? "bg-slate-50 border-indigo-500/20 text-black" : "bg-slate-900 border-transparent text-slate-200"
}`}>
  {body}
</div>

<div className="flex gap-2 mt-4">
  <button
    onClick={onSend}
    className="flex-1 bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-xl"
  >
    Send
  </button>

  <button
  onClick={onEdit}
  className="flex-1 bg-slate-700 hover:bg-slate-600 text-white rounded-xl py-2"
  >
  Edit
  </button>

  <button
  onClick={onCancel}
  className="flex-1 bg-red-600 hover:bg-red-500 text-white rounded-xl py-2"
  >
  Cancel
  </button>
</div>
    </div>
  );
}

export default function CoreX({
  embedded = false,
  onClose,
  uiScale,
  externalToken,
  externalUser,
  theme = "dark",
  onToggleTheme,
}: {
  embedded?: boolean;
  onClose?: () => void;
  uiScale?: number;
  externalToken?: string;
  externalUser?: any;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}) {
const [themeOverride, setThemeOverride] = useState<"light" | "dark" | null>(null);
const prevThemeRef = useRef<"light" | "dark">(theme);
const effectiveTheme = onToggleTheme ? theme : (themeOverride ?? theme);
const isLight = effectiveTheme === "light";

useEffect(() => {
  if (onToggleTheme) return;
  try {
    const saved = localStorage.getItem("corex_theme_override");
    if (saved === "light" || saved === "dark") {
      setThemeOverride(saved);
    }
  } catch {}
}, [onToggleTheme]);

useEffect(() => {
  if (prevThemeRef.current !== theme) {
    prevThemeRef.current = theme;
    if (!onToggleTheme) {
      setThemeOverride(null);
      try {
        localStorage.removeItem("corex_theme_override");
      } catch {}
    }
  }
}, [theme, onToggleTheme]);

const toggleCorexTheme = () => {
  if (onToggleTheme) {
    onToggleTheme();
    return;
  }
  const nextTheme: "light" | "dark" = isLight ? "dark" : "light";
  setThemeOverride(nextTheme);
  try {
    localStorage.setItem("corex_theme_override", nextTheme);
  } catch {}
};
const [mounted, setMounted] = useState(false);
const [input, setInput] = useState("");
const [showScrollButton, setShowScrollButton] = useState(false);
const messagesEndRef = useRef<HTMLDivElement>(null);
const messagesContainerRef = useRef<HTMLDivElement>(null);
const inputRef = useRef<HTMLTextAreaElement | null>(null);
const isNearBottomRef = useRef<boolean>(true);
const isComposingRef = useRef<boolean>(false);
const lastTextareaHeightRef = useRef<number>(40);
const msgLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
const [vvStyle, setVvStyle] = useState<{ height?: string; top?: string }>({});

useEffect(() => {
  const el = inputRef.current;
  if (!el || isComposingRef.current) return;
  if (!input) {
    if (lastTextareaHeightRef.current !== 40) {
      el.style.height = "40px";
      lastTextareaHeightRef.current = 40;
    }
    return;
  }
  const raf = requestAnimationFrame(() => {
    if (isComposingRef.current || !inputRef.current) return;
    const prevHeight = lastTextareaHeightRef.current;
    // Measure scrollHeight without disrupting single-line IME typing
    if (el.scrollHeight <= 44 && prevHeight === 40) return;
    el.style.height = "40px";
    const nextHeight = Math.max(40, Math.min(el.scrollHeight, 144));
    el.style.height = `${nextHeight}px`;
    lastTextareaHeightRef.current = nextHeight;
  });
  return () => cancelAnimationFrame(raf);
}, [input]);
const [loading, setLoading] = useState(false);
const [voiceMode, setVoiceMode] = useState(false);
const [listening, setListening] = useState(false);
const [transcribing, setTranscribing] = useState(false);
const [voiceError, setVoiceError] = useState<string | null>(null);
const mediaRecorderRef = useRef<MediaRecorder | null>(null);
const mediaStreamRef = useRef<MediaStream | null>(null);
const audioChunksRef = useRef<Blob[]>([]);
const livePreviewRecRef = useRef<any>(null);
const livePreviewTextRef = useRef<string>("");
const voiceCancelledRef = useRef<boolean>(false);
const listeningRef = useRef<boolean>(false);
const voiceSessionRef = useRef<number>(0);
const [showEmailEditor, setShowEmailEditor] =
  useState(false);
const [isFullScreen, setIsFullScreen] = useState(!embedded);
const [showSidebarMenu, setShowSidebarMenu] = useState(false);
const [showAllPinned, setShowAllPinned] = useState(false);
const [showAllRecent, setShowAllRecent] = useState(false);
const [activeAdminModal, setActiveAdminModal] = useState<"profile" | "settings" | "help" | "switch_account" | null>(null);
const [showPromptLibrary, setShowPromptLibrary] = useState(false);
const [showShareExport, setShowShareExport] = useState(false);
const [showPlusMenu, setShowPlusMenu] = useState(false);
const [savedAccounts, setSavedAccounts] = useState<Array<{ id: string; email: string; full_name: string; token: string }>>([]);
const [switchEmail, setSwitchEmail] = useState("");
const [switchPassword, setSwitchPassword] = useState("");
const [switchLoading, setSwitchLoading] = useState(false);
const [switchError, setSwitchError] = useState<string | null>(null);
const [greetingInfo, setGreetingInfo] = useState<GreetingInfo>(() => getTimeBasedGreeting());

useEffect(() => {
  const updateGreeting = () => {
    const next = getTimeBasedGreeting(new Date());
    setGreetingInfo((prev) =>
      prev.greeting === next.greeting && prev.heading === next.heading ? prev : next
    );
  };
  updateGreeting();
  const timer = setInterval(updateGreeting, 30000);
  return () => clearInterval(timer);
}, []);
const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
const [liveSteps, setLiveSteps] = useState<ThinkingStep[]>([]);
const [thinkingElapsedMs, setThinkingElapsedMs] = useState(0);
const [expandedThinking, setExpandedThinking] = useState<Record<number, boolean>>({});
const [chats, setChats] = useState<ChatSession[]>([]);
const [activeChatId, setActiveChatId] = useState<string>("");
const [temporaryMode, setTemporaryMode] = useState<boolean>(false);
const temporaryModeRef = useRef<boolean>(false);
const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
const longPressTriggeredRef = useRef<boolean>(false);
const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
const [dockedSidebarOpen, setDockedSidebarOpen] = useState<boolean>(false);
const [chatSearch, setChatSearch] = useState<string>("");
const deferredChatSearch = useDeferredValue(chatSearch);
const [storageKey, setStorageKey] = useState<string>("corex_chats_guest");
const deletedMapRef = useRef<Record<string, number>>({});
const activeChatIdRef = useRef<string>("");
const loadingRef = useRef<boolean>(false);
const storageKeyRef = useRef<string>("corex_chats_guest");
const abortControllerRef = useRef<AbortController | null>(null);
const thinkingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
const activeRequestIdRef = useRef<number>(0);

const abortActiveRequest = () => {
  activeRequestIdRef.current += 1;
  if (abortControllerRef.current) {
    try {
      abortControllerRef.current.abort();
    } catch {}
    abortControllerRef.current = null;
  }
  if (thinkingTimerRef.current) {
    clearInterval(thinkingTimerRef.current);
    thinkingTimerRef.current = null;
  }
  setLoading(false);
  setLiveSteps([]);
  setThinkingElapsedMs(0);
};
const [selectedFiles, setSelectedFiles] = useState<AttachmentData[]>([]);
const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);
const [activePreviewItem, setActivePreviewItem] = useState<DeliverableItem | null>(null);
const activePreviewRef = useRef<DeliverableItem | null>(null);
const lightboxImageRef = useRef<{ url: string; name: string } | null>(null);
const activeAdminModalRef = useRef<"profile" | "settings" | "help" | "switch_account" | null>(null);
const chatsRef = useRef<ChatSession[]>([]);
const fileInputRef = useRef<HTMLInputElement | null>(null);

useEffect(() => {
  chatsRef.current = chats;
}, [chats]);

useEffect(() => {
  activePreviewRef.current = activePreviewItem;
}, [activePreviewItem]);

useEffect(() => {
  lightboxImageRef.current = lightboxImage;
}, [lightboxImage]);

useEffect(() => {
  activeAdminModalRef.current = activeAdminModal;
}, [activeAdminModal]);

const openFilePreview = (item: DeliverableItem) => {
  setActivePreviewItem(item);
  if (typeof window !== "undefined" && window.history.state?.corexOverlay !== "preview") {
    window.history.pushState(
      { ...(window.history.state || {}), corexChatId: activeChatIdRef.current, corexOverlay: "preview" },
      ""
    );
  }
};

const closeFilePreview = () => {
  if (typeof window !== "undefined" && window.history.state?.corexOverlay === "preview") {
    window.history.back();
  } else {
    setActivePreviewItem(null);
  }
};

useEffect(() => {
  const onPopState = (e: PopStateEvent) => {
    if (activePreviewRef.current) {
      setActivePreviewItem(null);
      return;
    }
    if (lightboxImageRef.current) {
      setLightboxImage(null);
      return;
    }
    if (activeAdminModalRef.current) {
      setActiveAdminModal(null);
      return;
    }
    const targetChatId = e.state?.corexChatId;
    if (targetChatId && targetChatId !== activeChatIdRef.current) {
      const target = chatsRef.current.find((c) => c.id === targetChatId);
      abortActiveRequest();
      setActiveChatId(targetChatId);
      setMessages(target ? target.messages || [] : []);
      setExpandedThinking({});
      setEditingUserIdx(null);
      setEditingUserText("");
    }
  };
  window.addEventListener("popstate", onPopState);
  return () => window.removeEventListener("popstate", onPopState);
}, []);
const cameraInputRef = useRef<HTMLInputElement | null>(null);
const photosInputRef = useRef<HTMLInputElement | null>(null);

useEffect(() => {
  if (!lightboxImage) return;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") setLightboxImage(null);
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}, [lightboxImage]);

const makeCompactThumbnail = (dataUrl: string): Promise<string> =>
  new Promise((resolve) => {
    if (dataUrl.length <= 160000) {
      resolve(dataUrl);
      return;
    }
    const img = new window.Image();
    img.onload = () => {
      try {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
          return;
        }
      } catch {}
      resolve(dataUrl);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

const compressImageForAnalysis = (
  dataUrl: string,
  maxDim = 1600,
  quality = 0.84
): Promise<{ base64: string; mimeType: string }> =>
  new Promise((resolve) => {
    const fallbackBase64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.width || maxDim;
        let h = img.height || maxDim;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ base64: fallbackBase64, mimeType: "image/jpeg" });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/jpeg", quality);
        const base64 = compressed.includes(",") ? compressed.split(",")[1] : compressed;
        resolve({ base64, mimeType: "image/jpeg" });
      } catch {
        resolve({ base64: fallbackBase64, mimeType: "image/jpeg" });
      }
    };
    img.onerror = () => resolve({ base64: fallbackBase64, mimeType: "image/jpeg" });
    img.src = dataUrl;
  });

const inferClientMime = (file: File): string => {
  if (file.type && file.type !== "application/octet-stream") return file.type;
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const map: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    heic: "image/heic",
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    doc: "application/msword",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    xls: "application/vnd.ms-excel",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ppt: "application/vnd.ms-powerpoint",
    csv: "text/csv",
    txt: "text/plain",
    md: "text/markdown",
    json: "application/json",
  };
  return map[ext] || "application/octet-stream";
};

const processUploadedFile = (file: File) => {
  const mime = inferClientMime(file);
  const isImage = mime.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif|bmp|heic)$/i.test(file.name);
  const isTextLike =
    !isImage &&
    (mime.startsWith("text/") ||
      mime === "application/json" ||
      /\.(txt|csv|tsv|json|md|log|xml|html|htm)$/i.test(file.name));

  if (isTextLike) {
    const reader = new FileReader();
    reader.onload = () => {
      const textContent = String(reader.result || "");
      const base64 = btoa(unescape(encodeURIComponent(textContent)));
      setSelectedFiles((prev) =>
        [
          ...prev,
          {
            name: file.name,
            mimeType: mime || "text/plain",
            data: base64,
            textContent,
          },
        ].slice(0, 6)
      );
    };
    reader.readAsText(file);
  } else {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      let base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      let finalMime = mime;
      let previewUrl: string | undefined;

      if (isImage) {
        const [compressed, thumb] = await Promise.all([
          compressImageForAnalysis(dataUrl, 1600, 0.84),
          makeCompactThumbnail(dataUrl),
        ]);
        base64 = compressed.base64;
        finalMime = compressed.mimeType;
        previewUrl = thumb;
      }

      setSelectedFiles((prev) =>
        [
          ...prev,
          {
            name: file.name,
            mimeType: finalMime,
            data: base64,
            previewUrl,
          },
        ].slice(0, 6)
      );
    };
    reader.readAsDataURL(file);
  }
};

const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const files = Array.from(e.target.files || []);
  for (const file of files.slice(0, 6)) {
    processUploadedFile(file);
  }
  e.target.value = "";
};

const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
const [ttsLoadingIndex, setTtsLoadingIndex] = useState<number | null>(null);
const [sharedIndex, setSharedIndex] = useState<number | null>(null);
const [shareSheetData, setShareSheetData] = useState<{ text: string; idx: number } | null>(null);
const [shareSheetCopied, setShareSheetCopied] = useState(false);
const [deleteMessageTargetIdx, setDeleteMessageTargetIdx] = useState<number | null>(null);
const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
const ttsQueueRef = useRef<string[]>([]);
const ttsSessionRef = useRef<number>(0);

const stopTtsPlayback = () => {
  ttsSessionRef.current += 1;
  ttsQueueRef.current = [];
  if (ttsAudioRef.current) {
    try {
      ttsAudioRef.current.onended = null;
      ttsAudioRef.current.onerror = null;
      ttsAudioRef.current.onplaying = null;
      ttsAudioRef.current.pause();
      ttsAudioRef.current.removeAttribute("src");
      ttsAudioRef.current.load();
    } catch {}
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
  setSpeakingIndex(null);
  setTtsLoadingIndex(null);
};

useEffect(() => {
  return () => {
    stopTtsPlayback();
    if (msgLongPressTimerRef.current) {
      clearTimeout(msgLongPressTimerRef.current);
      msgLongPressTimerRef.current = null;
    }
  };
}, []);

const copyTextReliable = async (text: string): Promise<boolean> => {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
};

const splitSpeechChunks = (raw: string): string[] => {
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, " code block ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[#*_~>|]/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1800);
  if (!cleaned) return [];
  const maxLen = 180;
  if (cleaned.length <= maxLen) return [cleaned];
  const chunks: string[] = [];
  let remaining = cleaned;
  while (remaining.length > maxLen) {
    let cut = -1;
    for (const sep of [". ", "! ", "? ", "। ", ", ", " "]) {
      const idx = remaining.lastIndexOf(sep, maxLen);
      if (idx > maxLen * 0.4) {
        cut = idx + sep.length;
        break;
      }
    }
    if (cut === -1) cut = maxLen;
    const part = remaining.slice(0, cut).trim();
    if (part) chunks.push(part);
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
};

const toggleSpeakMessage = (rawText: string, idx: number) => {
  if (typeof window === "undefined") return;
  if (speakingIndex === idx || ttsLoadingIndex === idx) {
    stopTtsPlayback();
    return;
  }
  stopTtsPlayback();
  const chunks = splitSpeechChunks(rawText);
  if (chunks.length === 0) return;

  const sessionId = ++ttsSessionRef.current;
  ttsQueueRef.current = chunks;
  setTtsLoadingIndex(idx);
  setSpeakingIndex(idx);

  if (!ttsAudioRef.current) {
    ttsAudioRef.current = new Audio();
  }
  const audio = ttsAudioRef.current;
  audio.preload = "auto";

  const playNextChunk = (chunkIdx: number) => {
    if (ttsSessionRef.current !== sessionId) return;
    const chunk = ttsQueueRef.current[chunkIdx];
    if (!chunk) {
      setSpeakingIndex(null);
      setTtsLoadingIndex(null);
      return;
    }
    const url = `/api/corex/tts?text=${encodeURIComponent(chunk)}`;
    audio.onplaying = () => {
      if (ttsSessionRef.current !== sessionId) return;
      setTtsLoadingIndex(null);
    };
    audio.onended = () => {
      if (ttsSessionRef.current !== sessionId) return;
      playNextChunk(chunkIdx + 1);
    };
    audio.onerror = () => {
      if (ttsSessionRef.current !== sessionId) return;
      // Fallback to browser speechSynthesis if server audio fails
      try {
        if ("speechSynthesis" in window) {
          const u = new SpeechSynthesisUtterance(chunks.slice(chunkIdx).join(" "));
          u.lang = /[\u0900-\u097F]/.test(chunk) ? "hi-IN" : "en-IN";
          u.onend = () => {
            if (ttsSessionRef.current === sessionId) {
              setSpeakingIndex(null);
              setTtsLoadingIndex(null);
            }
          };
          u.onerror = () => {
            if (ttsSessionRef.current === sessionId) {
              setSpeakingIndex(null);
              setTtsLoadingIndex(null);
            }
          };
          setTtsLoadingIndex(null);
          window.speechSynthesis.speak(u);
          return;
        }
      } catch {}
      setSpeakingIndex(null);
      setTtsLoadingIndex(null);
    };
    audio.src = url;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        if (ttsSessionRef.current === sessionId) {
          setSpeakingIndex(null);
          setTtsLoadingIndex(null);
        }
      });
    }
  };

  // Start synchronously inside user click handler so Android WebView / iOS allows audio
  playNextChunk(0);
};

const shareSingleMessage = async (text: string, idx: number) => {
  if (!text) return;
  const shareText = `${text}\n\n— Shared from AlbaByte`;

  // 1. Try native Capacitor Share plugin if present
  try {
    const capShare = (window as any)?.Capacitor?.Plugins?.Share;
    if (capShare && typeof capShare.share === "function") {
      await capShare.share({
        title: "AlbaByte Response",
        text: shareText,
        dialogTitle: "Share AlbaByte Response",
      });
      setSharedIndex(idx);
      setTimeout(() => setSharedIndex((prev) => (prev === idx ? null : prev)), 1600);
      return;
    }
  } catch (err: any) {
    if (String(err?.message || "").toLowerCase().includes("cancel")) return;
  }

  // 2. Try standard Web Share API (Chrome / Safari mobile)
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: "AlbaByte Response",
        text: shareText,
      });
      setSharedIndex(idx);
      setTimeout(() => setSharedIndex((prev) => (prev === idx ? null : prev)), 1600);
      return;
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    }
  }

  // 3. Always-working AlbaByte Share Sheet (for Android WebView APK & Desktop)
  setShareSheetCopied(false);
  setShareSheetData({ text: shareText, idx });
};

const startUserMsgLongPress = (idx: number) => {
  if (msgLongPressTimerRef.current) {
    clearTimeout(msgLongPressTimerRef.current);
  }
  msgLongPressTimerRef.current = setTimeout(() => {
    msgLongPressTimerRef.current = null;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(40);
      }
    } catch {}
    setDeleteMessageTargetIdx(idx);
  }, 450);
};

const cancelUserMsgLongPress = () => {
  if (msgLongPressTimerRef.current) {
    clearTimeout(msgLongPressTimerRef.current);
    msgLongPressTimerRef.current = null;
  }
};

const confirmDeleteUserMessage = () => {
  if (deleteMessageTargetIdx === null) return;
  const targetIdx = deleteMessageTargetIdx;
  setMessages((prev) => prev.filter((_, i) => i !== targetIdx));
  setDeleteMessageTargetIdx(null);
};

const copyMessage = async (text: string, idx: number) => {
  const ok = await copyTextReliable(text);
  if (ok) {
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 1600);
  }
};

const handleMessageFeedback = (idx: number, rating: "up" | "down") => {
  setMessages((prev) =>
    prev.map((m, i) =>
      i === idx ? { ...m, feedback: m.feedback === rating ? undefined : rating } : m
    )
  );
};

const [editingUserIdx, setEditingUserIdx] = useState<number | null>(null);
const [editingUserText, setEditingUserText] = useState<string>("");

const handleEditUserSubmit = async (userIdx: number) => {
  const trimmed = editingUserText.trim();
  if (!trimmed || loading) return;
  const targetMsg = messages[userIdx];
  if (!targetMsg || targetMsg.role !== "user") return;
  const updatedUserMsg: Message = { ...targetMsg, text: trimmed };
  const baseMessages = [...messages.slice(0, userIdx), updatedUserMsg];
  setEditingUserIdx(null);
  setEditingUserText("");
  await sendMessage(trimmed, { replaceFromIndex: userIdx + 1, baseMessages });
};

const handleRegenerate = async (assistantIdx: number) => {
  if (loading) return;
  let userText = "";
  let userIdx = -1;
  for (let i = assistantIdx - 1; i >= 0; i--) {
    if (messages[i]?.role === "user" && messages[i]?.text) {
      userText = messages[i].text;
      userIdx = i;
      break;
    }
  }
  if (!userText || userIdx < 0) return;
  const baseMessages = messages.slice(0, userIdx + 1);
  await sendMessage(userText, { replaceFromIndex: assistantIdx, baseMessages });
};

function sanitizeChatsForStorage(list: ChatSession[]): ChatSession[] {
  return list.slice(0, 40).map((c) => ({
    ...c,
    messages: (c.messages || []).map((m) => ({
      ...m,
      attachment: m.attachment
        ? {
            name: m.attachment.name,
            mimeType: m.attachment.mimeType,
            ...(m.attachment.previewUrl && m.attachment.previewUrl.length <= 220000
              ? { previewUrl: m.attachment.previewUrl }
              : {}),
          }
        : undefined,
      attachments: Array.isArray(m.attachments)
        ? m.attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            ...(a.previewUrl && a.previewUrl.length <= 220000
              ? { previewUrl: a.previewUrl }
              : {}),
          }))
        : undefined,
    })),
  }));
}

const toggleTemporaryMode = (forceValue?: boolean) => {
  const next = typeof forceValue === "boolean" ? forceValue : !temporaryModeRef.current;
  abortActiveRequest();
  temporaryModeRef.current = next;
  setTemporaryMode(next);
  setActiveProjectId(null);
  setProjectWorkspaceOpen(false);
  setActiveChatId(next ? `temp-${Date.now()}` : makeChatId());
  setMessages([]);
  setExpandedThinking({});
  setEditingUserIdx(null);
  setEditingUserText("");
  setTimeout(() => inputRef.current?.focus(), 60);
};

const resetChat = (targetProjectId?: string) => {
  abortActiveRequest();
  const prevId = activeChatIdRef.current;
  const newId = temporaryModeRef.current ? `temp-${Date.now()}` : makeChatId();
  setActiveChatId(newId);
  setMessages([]);
  setExpandedThinking({});
  setEditingUserIdx(null);
  setEditingUserText("");
  if (temporaryModeRef.current) {
    setActiveProjectId(null);
    setProjectWorkspaceOpen(false);
  } else if (typeof targetProjectId === "string") {
    setActiveProjectId(targetProjectId || null);
    setProjectWorkspaceOpen(false);
  } else {
    setActiveProjectId(null);
    setProjectWorkspaceOpen(false);
  }
  if (typeof window !== "undefined" && !temporaryModeRef.current && prevId && messages.length > 0) {
    if (window.history.state?.corexChatId !== prevId) {
      window.history.replaceState({ ...(window.history.state || {}), corexChatId: prevId }, "");
    }
    window.history.pushState({ corexChatId: newId }, "");
  }
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    setSidebarOpen(false);
  }
  setDockedSidebarOpen(false);
  setTimeout(() => inputRef.current?.focus(), 60);
};

const selectChat = (id: string) => {
  const found = chats.find((c) => c.id === id);
  if (!found) return;
  if (found.locked) {
    const ok = typeof window === "undefined"
      ? true
      : window.confirm(`"${found.title}" is locked. Do you want to unlock and view this conversation?`);
    if (!ok) return;
  }
  const prevId = activeChatIdRef.current;
  abortActiveRequest();
  temporaryModeRef.current = false;
  setTemporaryMode(false);
  setActiveChatId(found.id);
  setMessages(found.messages || []);
  setActiveProjectId(found.projectId || null);
  setProjectWorkspaceOpen(false);
  setExpandedThinking({});
  setEditingUserIdx(null);
  setEditingUserText("");
  if (typeof window !== "undefined" && found.id !== prevId) {
    if (prevId && window.history.state?.corexChatId !== prevId) {
      window.history.replaceState({ ...(window.history.state || {}), corexChatId: prevId }, "");
    }
    if (window.history.state?.corexChatId !== found.id) {
      window.history.pushState({ corexChatId: found.id }, "");
    }
  }
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    setSidebarOpen(false);
  }
  setDockedSidebarOpen(false);
  setTimeout(() => inputRef.current?.focus(), 60);
};

const [menuChatId, setMenuChatId] = useState<string | null>(null);
const [projectMenuChatId, setProjectMenuChatId] = useState<string | null>(null);
const [projects, setProjects] = useState<ProjectRecord[]>([]);
const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
const [projectWorkspaceOpen, setProjectWorkspaceOpen] = useState<boolean>(false);
const [projectsLoading, setProjectsLoading] = useState<boolean>(false);
const [projectsError, setProjectsError] = useState<string | null>(null);
const [projectFileUploading, setProjectFileUploading] = useState<boolean>(false);
const [newProjectModalOpen, setNewProjectModalOpen] = useState<boolean>(false);
const [newProjectName, setNewProjectName] = useState<string>("");
const [newProjectDesc, setNewProjectDesc] = useState<string>("");
const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
const [renameProjectValue, setRenameProjectValue] = useState<string>("");
const [menuProjectId, setMenuProjectId] = useState<string | null>(null);
const projectFileInputRef = useRef<HTMLInputElement | null>(null);
const deletedProjectsRef = useRef<Record<string, number>>({});
const titleGenInFlightRef = useRef<Record<string, boolean>>({});
const activeProjectIdRef = useRef<string | null>(null);

useEffect(() => {
  activeProjectIdRef.current = activeProjectId;
}, [activeProjectId]);

useEffect(() => {
  if (!showSidebarMenu && !menuChatId && !projectMenuChatId && !showPlusMenu && !menuProjectId) return;
  const handleOutsideClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest?.("[data-corex-menu]")) return;
    setShowSidebarMenu(false);
    setMenuChatId(null);
    setProjectMenuChatId(null);
    setShowPlusMenu(false);
    setMenuProjectId(null);
  };
  const handleEsc = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setShowSidebarMenu(false);
      setMenuChatId(null);
      setProjectMenuChatId(null);
      setShowPlusMenu(false);
      setMenuProjectId(null);
    }
  };
  document.addEventListener("mousedown", handleOutsideClick);
  document.addEventListener("keydown", handleEsc);
  return () => {
    document.removeEventListener("mousedown", handleOutsideClick);
    document.removeEventListener("keydown", handleEsc);
  };
}, [showSidebarMenu, menuChatId, projectMenuChatId, showPlusMenu, menuProjectId]);
const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
const [renameValue, setRenameValue] = useState<string>("");
const [showArchived, setShowArchived] = useState<boolean>(false);
const [shareToast, setShareToast] = useState<string | null>(null);

const projectsStorageKey = storageKey.replace("corex_chats_", "corex_projects_");

const persistProjectsLocal = (nextProjects: ProjectRecord[]) => {
  try {
    localStorage.setItem(projectsStorageKey, JSON.stringify(nextProjects));
  } catch {}
};

const callProjectsApi = async (payload: Record<string, any>) => {
  const token = corebaseToken || localStorage.getItem("corebase_token") || "";
  if (!token) return null;
  const doReq = (authToken: string) =>
    fetch("/api/corex/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
  let r = await doReq(token);
  if (r.status === 401) {
    const fresh = await getFreshAuthToken(true);
    if (fresh && fresh !== token) r = await doReq(fresh);
  }
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err?.error || "Project request failed");
  }
  return r.json();
};

const createProject = async (name: string, description = "") => {
  const cleanName = name.trim();
  if (!cleanName) return;
  const now = Date.now();
  const newProj: ProjectRecord = {
    id: makeProjectId(),
    name: cleanName.slice(0, 80),
    description: description.trim().slice(0, 300),
    createdAt: now,
    updatedAt: now,
    files: [],
  };
  setProjectsError(null);
  setProjects((prev) => {
    const next = [newProj, ...prev];
    persistProjectsLocal(next);
    return next;
  });
  setActiveProjectId(newProj.id);
  setProjectWorkspaceOpen(true);
  setNewProjectModalOpen(false);
  setNewProjectName("");
  setNewProjectDesc("");
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    setSidebarOpen(false);
  }
  setDockedSidebarOpen(false);
  try {
    const res = await callProjectsApi({
      action: "create",
      id: newProj.id,
      name: newProj.name,
      description: newProj.description,
    });
    if (Array.isArray(res?.projects)) {
      setProjects(res.projects);
      persistProjectsLocal(res.projects);
    }
  } catch (err: any) {
    setProjectsError(err?.message || "Saved locally; cloud sync pending");
  }
};

const renameProject = async (projectId: string, nextName: string) => {
  const clean = nextName.trim();
  setRenamingProjectId(null);
  if (!clean) return;
  const now = Date.now();
  setProjects((prev) => {
    const next = prev.map((p) => (p.id === projectId ? { ...p, name: clean, updatedAt: now } : p));
    persistProjectsLocal(next);
    return next;
  });
  setChats((prev) => {
    const updated = prev.map((c) => (c.projectId === projectId ? { ...c, project: clean } : c));
    persistChatsList(updated);
    return updated;
  });
  try {
    const res = await callProjectsApi({ action: "rename", projectId, name: clean });
    if (Array.isArray(res?.projects)) {
      setProjects(res.projects);
      persistProjectsLocal(res.projects);
    }
  } catch {}
};

const deleteProject = async (projectId: string) => {
  setMenuProjectId(null);
  deletedProjectsRef.current[projectId] = Date.now();
  setProjects((prev) => {
    const next = prev.filter((p) => p.id !== projectId);
    persistProjectsLocal(next);
    return next;
  });
  setChats((prev) => {
    const updated = prev.map((c) =>
      c.projectId === projectId ? { ...c, projectId: undefined, project: undefined } : c
    );
    persistChatsList(updated);
    return updated;
  });
  if (activeProjectId === projectId) {
    setActiveProjectId(null);
    setProjectWorkspaceOpen(false);
  }
  try {
    const res = await callProjectsApi({ action: "delete", projectId });
    if (Array.isArray(res?.projects)) {
      setProjects(res.projects);
      persistProjectsLocal(res.projects);
    }
  } catch {}
};

const openProjectWorkspace = (projectId: string) => {
  abortActiveRequest();
  setActiveProjectId(projectId);
  setProjectWorkspaceOpen(true);
  setMessages([]);
  setActiveChatId(makeChatId());
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    setSidebarOpen(false);
  }
  setDockedSidebarOpen(false);
};

const assignChatToProject = (chatId: string, proj: ProjectRecord | null) => {
  updateChatMeta(chatId, {
    projectId: proj ? proj.id : undefined,
    project: proj ? proj.name : undefined,
  });
  setProjectMenuChatId(null);
  setMenuChatId(null);
};

const handleProjectFileUpload = async (projectId: string, fileList: FileList | null) => {
  if (!fileList || fileList.length === 0) return;
  setProjectFileUploading(true);
  setProjectsError(null);
  try {
    for (const file of Array.from(fileList).slice(0, 5)) {
      const isTextLike =
        file.type.startsWith("text/") ||
        /\.(txt|md|csv|json|ts|tsx|js|jsx|py|sql|html|css)$/i.test(file.name);
      const textContent = isTextLike ? await file.text() : undefined;
      let base64Data = "";
      if (!isTextLike) {
        base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const raw = String(reader.result || "");
            resolve(raw.includes(",") ? raw.split(",")[1] : raw);
          };
          reader.onerror = () => resolve("");
          reader.readAsDataURL(file);
        });
      }
      const localRecord: ProjectFileRecord = {
        id: `pfile-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        textContent: textContent ? textContent.slice(0, 28000) : `[Uploaded file: ${file.name}]`,
        createdAt: Date.now(),
      };
      const res = await callProjectsApi({
        action: "add_file",
        projectId,
        file: {
          id: localRecord.id,
          name: file.name,
          mimeType: localRecord.mimeType,
          sizeBytes: file.size,
          textContent,
          data: base64Data || undefined,
        },
      }).catch(() => null);

      if (Array.isArray(res?.projects)) {
        setProjects(res.projects);
        persistProjectsLocal(res.projects);
      } else {
        setProjects((prev) => {
          const next = prev.map((p) =>
            p.id === projectId
              ? { ...p, updatedAt: Date.now(), files: [localRecord, ...(p.files || [])] }
              : p
          );
          persistProjectsLocal(next);
          return next;
        });
      }
    }
  } catch (err: any) {
    setProjectsError(err?.message || "Failed to upload project file");
  } finally {
    setProjectFileUploading(false);
    if (projectFileInputRef.current) projectFileInputRef.current.value = "";
  }
};

const removeProjectFile = async (projectId: string, fileId: string) => {
  setProjects((prev) => {
    const next = prev.map((p) =>
      p.id === projectId
        ? { ...p, updatedAt: Date.now(), files: (p.files || []).filter((f) => f.id !== fileId) }
        : p
    );
    persistProjectsLocal(next);
    return next;
  });
  try {
    const res = await callProjectsApi({ action: "remove_file", projectId, fileId });
    if (Array.isArray(res?.projects)) {
      setProjects(res.projects);
      persistProjectsLocal(res.projects);
    }
  } catch {}
};

const mergeChatListsClient = (
  cloudChats: ChatSession[],
  localChats: ChatSession[],
  deletedMap: Record<string, number>
): ChatSession[] => {
  const byId = new Map<string, ChatSession>();
  for (const c of cloudChats) {
    if (c?.id) byId.set(c.id, c);
  }
  for (const c of localChats) {
    if (!c?.id) continue;
    const existing = byId.get(c.id);
    if (!existing) {
      byId.set(c.id, c);
      continue;
    }
    const cUpdated = c.updatedAt || 0;
    const eUpdated = existing.updatedAt || 0;
    if (cUpdated > eUpdated || (cUpdated === eUpdated && (c.messages?.length || 0) > (existing.messages?.length || 0))) {
      byId.set(c.id, c);
    }
  }
  return Array.from(byId.values())
    .filter((c) => {
      const delTs = deletedMap[c.id];
      return !delTs || (c.updatedAt || 0) > delTs;
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 40);
};

const getFreshAuthToken = async (forceRefresh = false): Promise<string> => {
  try {
    const res = forceRefresh
      ? await supabaseClient.auth.refreshSession()
      : await supabaseClient.auth.getSession();
    const session = res?.data?.session;
    if (session?.access_token) {
      localStorage.setItem("corebase_token", session.access_token);
      setCorebaseToken(session.access_token);
      if (session.user) {
        const u = session.user;
        const normalized = {
          id: u.id,
          email: u.email,
          full_name: u.user_metadata?.full_name || u.email?.split("@")[0] || "User",
        };
        localStorage.setItem("corebase_user", JSON.stringify(normalized));
        setCorebaseUser(normalized);
      }
      return session.access_token;
    }
  } catch {}
  return localStorage.getItem("corebase_token") || corebaseToken || "";
};

const pushChatsToCloud = async (
  safe: ChatSession[],
  deletedIds: string[] = []
): Promise<void> => {
  const token = corebaseToken || localStorage.getItem("corebase_token") || "";
  if (!token) return;
  const doPost = (authToken: string) =>
    fetch("/api/corex/chats", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        chats: safe,
        deletedIds,
        deleted: deletedMapRef.current,
      }),
    });

  try {
    let r = await doPost(token);
    if (r.status === 401) {
      const fresh = await getFreshAuthToken(true);
      if (fresh && fresh !== token) {
        r = await doPost(fresh);
      }
    }
    if (!r.ok) return;
    const res = await r.json();
    if (res?.deleted && typeof res.deleted === "object") {
      deletedMapRef.current = res.deleted;
    }
  } catch {}
};

const persistChatsList = (updated: ChatSession[], deletedIds: string[] = []) => {
  const safe = sanitizeChatsForStorage(updated);
  try {
    localStorage.setItem(storageKey, JSON.stringify(safe));
  } catch {}
  void pushChatsToCloud(safe, deletedIds);
};

const updateChatMeta = (id: string, patch: Partial<ChatSession>) => {
  const now = Date.now();
  setChats((prev) => {
    const updated = prev.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now } : c));
    persistChatsList(updated);
    return updated;
  });
};

const shareChat = async (chat: ChatSession) => {
  const transcript = (chat.messages || [])
    .map((m) => `${m.role === "user" ? "You" : "AlbaByte"}: ${m.text}`)
    .join("\n\n");
  const shareText = `# ${chat.title}\n\n${transcript}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: chat.title, text: shareText });
    } else {
      await navigator.clipboard.writeText(shareText);
    }
    setShareToast(`Copied "${chat.title}" to clipboard`);
    setTimeout(() => setShareToast(null), 2200);
  } catch {}
};

const startRenameChat = (chat: ChatSession) => {
  setRenamingChatId(chat.id);
  setRenameValue(chat.title);
  setMenuChatId(null);
};

const commitRenameChat = (id: string) => {
  const next = renameValue.trim();
  if (next) {
    updateChatMeta(id, { title: next, titleSource: "manual" });
  }
  setRenamingChatId(null);
};

const deleteChat = (id: string, e: React.MouseEvent) => {
  e.stopPropagation();
  const target = chats.find((c) => c.id === id);
  if (target?.locked) {
    setShareToast("Chat is locked. Unlock it first to delete.");
    setTimeout(() => setShareToast(null), 2200);
    return;
  }
  if (
    typeof window !== "undefined" &&
    !window.confirm(`Permanently delete "${target?.title || "this chat"}"?`)
  ) {
    return;
  }
  setMenuChatId(null);
  deletedMapRef.current[id] = Date.now();
  setChats((prev) => {
    const filtered = prev.filter((c) => c.id !== id);
    persistChatsList(filtered, [id]);
    if (id === activeChatId) {
      if (filtered.length > 0) {
        setActiveChatId(filtered[0].id);
        setMessages(filtered[0].messages || []);
      } else {
        setActiveChatId(makeChatId());
        setMessages([]);
      }
    }
    return filtered;
  });
};

const [corebaseUser, setCorebaseUser] = useState<{
  id?: string;
  email?: string;
  full_name?: string;
  avatar_url?: string;
} | null>(null);
const [corebaseToken, setCorebaseToken] = useState<string>("");
const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
const profilePhotoInputRef = useRef<HTMLInputElement | null>(null);

const userDisplayName = (
  corebaseUser?.full_name?.trim() ||
  corebaseUser?.email?.split("@")[0]?.trim() ||
  ""
);
const userFirstName = userDisplayName ? userDisplayName.split(/\s+/)[0] : "";
const userAvatarInitial = (
  corebaseUser?.full_name?.trim()?.[0] ||
  corebaseUser?.email?.trim()?.[0] ||
  "G"
).toUpperCase();

const getAvatarStorageKey = (u: { id?: string; email?: string } | null) =>
  `albabyte_avatar_${(u?.email || u?.id || "guest").toLowerCase()}`;

useEffect(() => {
  if (typeof window === "undefined") return;
  try {
    const saved = localStorage.getItem(getAvatarStorageKey(corebaseUser));
    if (saved) {
      setUserAvatarUrl(saved);
      return;
    }
  } catch {}
  setUserAvatarUrl(corebaseUser?.avatar_url || null);
}, [corebaseUser?.email, corebaseUser?.id, corebaseUser?.avatar_url]);

const handleProfilePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file || !file.type.startsWith("image/")) return;

  const reader = new FileReader();
  reader.onload = () => {
    const src = typeof reader.result === "string" ? reader.result : "";
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      try {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL("image/jpeg", 0.85);
        setUserAvatarUrl(compressed);
        try {
          localStorage.setItem(getAvatarStorageKey(corebaseUser), compressed);
        } catch {}
        supabaseClient?.auth
          ?.updateUser?.({ data: { avatar_url: compressed } })
          .catch(() => {});
      } catch {}
    };
    img.src = src;
  };
  reader.readAsDataURL(file);
};

const handleRemoveProfilePhoto = () => {
  setUserAvatarUrl(null);
  try {
    localStorage.removeItem(getAvatarStorageKey(corebaseUser));
  } catch {}
  supabaseClient?.auth
    ?.updateUser?.({ data: { avatar_url: "" } })
    .catch(() => {});
};

const [editingEmail, setEditingEmail] =
  useState({
    to: "",
    subject: "",
    body: "",
  });

  const [messages, setMessages] = useState<Message[]>([]);

  const sendEmailFromPreview = async (
  leadName: string,
  subject: string,
  body: string
) => {
  try {
    const authData = await resOrGetAuth();
    async function resOrGetAuth() {
      const token = externalToken || localStorage.getItem("corebase_token") || "";
      let cbUser: any = externalUser || null;
      if (!cbUser) {
        try {
          cbUser = JSON.parse(localStorage.getItem("corebase_user") || "null");
        } catch {}
      }
      let user: any = null;
      if (!token) {
        const authRes = await supabaseClient.auth.getUser();
        user = authRes?.data?.user || null;
      }
      return {
        token,
        userId: cbUser?.id || user?.id,
        userEmail: cbUser?.email || user?.email,
      };
    }

    const response = await fetch("/api/corex", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: `Send email to ${leadName}
Subject: ${subject}

${body}`,
        userId: authData.userId,
        userEmail: authData.userEmail,
        corebaseToken: authData.token,
      }),
    });

    let reply = "";
    let totalMs = 0;
    const reader = response.body?.getReader();
    if (reader) {
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "final") {
            reply = ev.reply || "";
            totalMs = ev.totalMs || 0;
          } else if (ev.type === "error") {
            throw new Error(ev.error || "AlbaByte Failed");
          }
        }
      }
    }

    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        text: reply,
        thinkingTotalMs: totalMs,
      },
    ]);
  } catch (error) {
    console.error(error);
  }
};

const editEmailPreview = (
  to: string,
  subject: string,
  body: string
) => {
  setEditingEmail({
    to,
    subject,
    body,
  });

  setShowEmailEditor(true);
};

const cancelEmailPreview = (
  index: number
) => {
  setMessages((prev) =>
    prev.filter((_, i) => i !== index)
  );
};

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
    try {
      const savedList = JSON.parse(localStorage.getItem("corex_saved_accounts") || "[]");
      if (Array.isArray(savedList)) setSavedAccounts(savedList);
    } catch {}

    const savedToken = localStorage.getItem("corebase_token") || "";
    setCorebaseToken(savedToken);
    let parsedUser: any = null;
    try {
      parsedUser = JSON.parse(localStorage.getItem("corebase_user") || "null");
      setCorebaseUser(parsedUser);
    } catch {
      setCorebaseUser(null);
    }

    if (savedToken && parsedUser?.email) {
      try {
        const prevList: any[] = JSON.parse(localStorage.getItem("corex_saved_accounts") || "[]");
        const nextList = [
          {
            id: String(parsedUser.id || parsedUser.email),
            email: String(parsedUser.email),
            full_name: String(parsedUser.full_name || parsedUser.email.split("@")[0] || "User"),
            token: savedToken,
          },
          ...(Array.isArray(prevList) ? prevList.filter((a) => a?.email !== parsedUser.email) : []),
        ].slice(0, 6);
        localStorage.setItem("corex_saved_accounts", JSON.stringify(nextList));
        setSavedAccounts(nextList);
      } catch {}
    }

    // Always verify/refresh Supabase session on mount so expired tokens in localStorage never block cloud sync
    supabaseClient.auth.getSession().then(({ data }) => {
      const session = data?.session;
      if (session?.access_token && session.user) {
        const u = session.user;
        const normalized = {
          id: u.id,
          email: u.email,
          full_name: u.user_metadata?.full_name || u.email?.split("@")[0] || "User",
        };
        localStorage.setItem("corebase_token", session.access_token);
        localStorage.setItem("corebase_user", JSON.stringify(normalized));
        setCorebaseToken(session.access_token);
        setCorebaseUser(normalized);
        const idKey = `corex_chats_${(u.email || u.id).toLowerCase()}`;
        setStorageKey(idKey);
        storageKeyRef.current = idKey;
      }
    });

    const { data: authSub } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token && session.user) {
        const u = session.user;
        const normalized = {
          id: u.id,
          email: u.email,
          full_name: u.user_metadata?.full_name || u.email?.split("@")[0] || "User",
        };
        localStorage.setItem("corebase_token", session.access_token);
        localStorage.setItem("corebase_user", JSON.stringify(normalized));
        setCorebaseToken(session.access_token);
        setCorebaseUser(normalized);
        const idKey = `corex_chats_${(u.email || u.id).toLowerCase()}`;
        setStorageKey(idKey);
        storageKeyRef.current = idKey;
      }
    });

    const userIdentity = (parsedUser?.email || parsedUser?.id || "guest").toLowerCase();
    const key = `corex_chats_${userIdentity}`;
    setStorageKey(key);
    storageKeyRef.current = key;

    let localChats: ChatSession[] = [];
    try {
      const savedChats: ChatSession[] = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(savedChats) && savedChats.length > 0) {
        localChats = savedChats;
        setChats(savedChats);
      }
    } catch {}

    // Cloud sync merge verified by Bearer token
    if (savedToken) {
      fetch("/api/corex/chats", {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
        .then((r) => r.json())
        .then((res) => {
          if (res?.deleted && typeof res.deleted === "object") {
            deletedMapRef.current = { ...deletedMapRef.current, ...res.deleted };
          }
          const cloudChats: ChatSession[] = Array.isArray(res?.chats) ? res.chats : [];
          if (cloudChats.length > 0 || localChats.length > 0 || Object.keys(deletedMapRef.current).length > 0) {
            const merged = mergeChatListsClient(cloudChats, localChats, deletedMapRef.current);
            setChats(merged);
            try {
              localStorage.setItem(key, JSON.stringify(sanitizeChatsForStorage(merged)));
            } catch {}
            // Push merged state back if local had newer/extra chats
            if (localChats.length > 0) {
              fetch("/api/corex/chats", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${savedToken}`,
                },
                body: JSON.stringify({
                  chats: sanitizeChatsForStorage(merged),
                  deleted: deletedMapRef.current,
                }),
              }).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }

    setActiveChatId(makeChatId());
    setMessages([]);
    setTimeout(() => inputRef.current?.focus(), 100);
    return () => {
      authSub?.subscription?.unsubscribe();
    };
  }, []);

  // Reactively switch CoreX session when CoreBase account changes (logout / login as another user)
  useEffect(() => {
    if (!mounted || externalToken === undefined) return;
    if (externalToken === corebaseToken) return;

    setCorebaseToken(externalToken);
    if (externalUser) {
      const normalizedUser = {
        id: String(externalUser.id || ""),
        full_name: externalUser.full_name || externalUser.email?.split("@")[0] || "User",
        email: externalUser.email || "",
      };
      setCorebaseUser(normalizedUser);
      const identity = (normalizedUser.email || normalizedUser.id || "guest").toLowerCase();
      const key = `corex_chats_${identity}`;
      setStorageKey(key);
      storageKeyRef.current = key;
      try {
        const saved: ChatSession[] = JSON.parse(localStorage.getItem(key) || "[]");
        setChats(Array.isArray(saved) ? saved : []);
      } catch {
        setChats([]);
      }
    } else {
      setCorebaseUser(null);
      setStorageKey("corex_chats_guest");
      storageKeyRef.current = "corex_chats_guest";
      setChats([]);
    }
    setActiveChatId(makeChatId());
    setMessages([]);
  }, [externalToken, externalUser, mounted, corebaseToken]);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  // Real-time multi-device & multi-tab sync (laptop, desktop, mobile, tablet)
  useEffect(() => {
    if (!mounted || !corebaseToken) return;

    let cancelled = false;
    const syncFromCloud = async () => {
      if (cancelled || loadingRef.current) return;
      try {
        let activeToken = corebaseToken;
        let res = await fetch("/api/corex/chats", {
          headers: { Authorization: `Bearer ${activeToken}` },
          cache: "no-store",
        });
        if (res.status === 401) {
          const fresh = await getFreshAuthToken(true);
          if (!fresh || cancelled) return;
          activeToken = fresh;
          res = await fetch("/api/corex/chats", {
            headers: { Authorization: `Bearer ${activeToken}` },
            cache: "no-store",
          });
        }
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || loadingRef.current) return;

        if (data?.deleted && typeof data.deleted === "object") {
          deletedMapRef.current = { ...deletedMapRef.current, ...data.deleted };
        }
        const cloudChats: ChatSession[] = Array.isArray(data?.chats) ? data.chats : [];
        if (!data?.synced) return;

        setChats((prev) => {
          const merged = mergeChatListsClient(cloudChats, prev, deletedMapRef.current);
          const safe = sanitizeChatsForStorage(merged);
          try {
            localStorage.setItem(storageKeyRef.current, JSON.stringify(safe));
          } catch {}

          // If current open chat received newer messages from another device, update it live
          const currentId = activeChatIdRef.current;
          if (currentId) {
            if (deletedMapRef.current[currentId]) {
              setMessages([]);
            } else {
              const cloudMatch = cloudChats.find((c) => c.id === currentId);
              if (cloudMatch && Array.isArray(cloudMatch.messages)) {
                setMessages((currMsgs) =>
                  cloudMatch.messages.length > currMsgs.length ? cloudMatch.messages : currMsgs
                );
              }
            }
          }
          return merged;
        });
      } catch {}
    };

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        syncFromCloud();
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKeyRef.current && e.newValue) {
        try {
          const parsed: ChatSession[] = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setChats(parsed);
        } catch {}
      }
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("storage", onStorage);
    void syncFromCloud();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        syncFromCloud();
      }
    }, 20000);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("storage", onStorage);
      clearInterval(interval);
    };
  }, [mounted, corebaseToken]);

  useEffect(() => {
    if (!mounted) return;
    const pKey = storageKey.replace("corex_chats_", "corex_projects_");
    let localProjects: ProjectRecord[] = [];
    try {
      const saved = JSON.parse(localStorage.getItem(pKey) || "[]");
      if (Array.isArray(saved)) {
        localProjects = saved;
        setProjects(saved);
      }
    } catch {}

    if (!corebaseToken) return;
    setProjectsLoading(true);
    fetch("/api/corex/projects", {
      headers: { Authorization: `Bearer ${corebaseToken}` },
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!res?.synced) return;
        const cloud: ProjectRecord[] = Array.isArray(res.projects) ? res.projects : [];
        const deletedMap: Record<string, number> = res.deleted || {};
        const byId = new Map<string, ProjectRecord>();
        for (const p of [...cloud, ...localProjects]) {
          if (!p?.id) continue;
          const delTs = deletedMap[p.id] || deletedProjectsRef.current[p.id];
          if (delTs && (p.updatedAt || 0) <= delTs) continue;
          const existing = byId.get(p.id);
          if (!existing || (p.updatedAt || 0) > (existing.updatedAt || 0)) {
            byId.set(p.id, p);
          }
        }
        const merged = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        setProjects(merged);
        try {
          localStorage.setItem(pKey, JSON.stringify(merged));
        } catch {}
      })
      .catch(() => {})
      .finally(() => setProjectsLoading(false));
  }, [mounted, storageKey, corebaseToken]);

  useEffect(() => {
    if (!mounted || !activeChatId || messages.length === 0 || temporaryModeRef.current || activeChatId.startsWith("temp-")) return;

    const currentProjectId = activeProjectIdRef.current || undefined;
    const currentProjectObj = currentProjectId
      ? projects.find((p) => p.id === currentProjectId)
      : undefined;

    setChats((prev) => {
      const existing = prev.find((c) => c.id === activeChatId);
      const now = Date.now();
      let updated: ChatSession[];
      if (existing) {
        if (JSON.stringify(existing.messages || []) === JSON.stringify(messages)) {
          return prev;
        }
        updated = prev.map((c) =>
          c.id === activeChatId
            ? {
                ...c,
                title: c.title || generateChatTitle(),
                titleSource: c.titleSource || "placeholder",
                projectId: c.projectId || currentProjectId,
                project: c.project || currentProjectObj?.name,
                updatedAt: now,
                messages,
              }
            : c
        );
      } else {
        updated = [
          {
            id: activeChatId,
            title: generateChatTitle(),
            titleSource: "placeholder",
            titleUpdatedAtMsgCount: 0,
            projectId: currentProjectId,
            project: currentProjectObj?.name,
            createdAt: now,
            updatedAt: now,
            messages,
          },
          ...prev,
        ];
      }
      updated.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const safe = sanitizeChatsForStorage(updated);
      try {
        localStorage.setItem(storageKey, JSON.stringify(safe));
      } catch {}
      void pushChatsToCloud(safe);
      return updated;
    });
  }, [messages, activeChatId, mounted, storageKey, corebaseToken, projects]);

  // AI-Powered Automatic Chat Title Generation & Topic-Shift Updates
  useEffect(() => {
    if (!mounted || !activeChatId || loading) return;
    const hasAssistant = messages.some((m) => m.role === "assistant" && m.text?.trim());
    if (!hasAssistant) return;

    const targetChat = chats.find((c) => c.id === activeChatId);
    if (!targetChat || targetChat.titleSource === "manual") return;

    const needsInitialTitle =
      !targetChat.title ||
      targetChat.title === "New Chat" ||
      targetChat.titleSource === "placeholder" ||
      !targetChat.titleSource;

    const msgCount = messages.length;
    const lastCount = targetChat.titleUpdatedAtMsgCount || 0;
    const needsTopicShiftCheck = !needsInitialTitle && msgCount - lastCount >= 6;

    if (!needsInitialTitle && !needsTopicShiftCheck) return;
    if (titleGenInFlightRef.current[activeChatId]) return;

    titleGenInFlightRef.current[activeChatId] = true;
    const chatIdForReq = activeChatId;
    const projName =
      projects.find((p) => p.id === (targetChat.projectId || activeProjectIdRef.current))?.name ||
      targetChat.project ||
      "";

    fetch("/api/corex/title", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        currentTitle: needsInitialTitle ? "" : targetChat.title,
        allowUpdate: needsTopicShiftCheck,
        projectName: projName,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!res?.title) return;
        setChats((prev) => {
          const updated = prev.map((c) =>
            c.id === chatIdForReq && c.titleSource !== "manual"
              ? {
                  ...c,
                  title: res.changed || needsInitialTitle ? res.title : c.title,
                  titleSource: "auto" as const,
                  titleUpdatedAtMsgCount: msgCount,
                  updatedAt: Date.now(),
                }
              : c
          );
          persistChatsList(updated);
          return updated;
        });
      })
      .catch(() => {})
      .finally(() => {
        titleGenInFlightRef.current[chatIdForReq] = false;
      });
  }, [mounted, activeChatId, loading, messages, chats, projects]);

  const applyAccountSession = (acc: { id: string; email: string; full_name: string; token: string }) => {
    localStorage.setItem("corebase_token", acc.token);
    localStorage.setItem("corebase_user", JSON.stringify({ id: acc.id, email: acc.email, full_name: acc.full_name }));
    try {
      const prevList: any[] = JSON.parse(localStorage.getItem("corex_saved_accounts") || "[]");
      const nextList = [
        acc,
        ...(Array.isArray(prevList) ? prevList.filter((a) => a?.email !== acc.email) : []),
      ].slice(0, 6);
      localStorage.setItem("corex_saved_accounts", JSON.stringify(nextList));
      setSavedAccounts(nextList);
    } catch {}
    setCorebaseToken(acc.token);
    setCorebaseUser({ id: acc.id, email: acc.email, full_name: acc.full_name });
    const idKey = `corex_chats_${acc.email.toLowerCase()}`;
    setStorageKey(idKey);
    storageKeyRef.current = idKey;
    try {
      const localSaved: ChatSession[] = JSON.parse(localStorage.getItem(idKey) || "[]");
      setChats(Array.isArray(localSaved) ? localSaved : []);
    } catch {
      setChats([]);
    }
    setActiveChatId(makeChatId());
    setMessages([]);
    setActiveAdminModal(null);
  };

  const handleSwitchAccountLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSwitchLoading(true);
    setSwitchError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: switchEmail.trim(),
          password: switchPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.session || !data?.user) {
        setSwitchError(data?.error || "Invalid credentials.");
        setSwitchLoading(false);
        return;
      }
      await supabaseClient.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
      const u = data.user;
      applyAccountSession({
        id: u.id,
        email: u.email || switchEmail.trim(),
        full_name: u.full_name || u.email?.split("@")[0] || "User",
        token: data.session.access_token,
      });
      setSwitchEmail("");
      setSwitchPassword("");
    } catch (err: any) {
      setSwitchError(err?.message || "Unable to switch account.");
    } finally {
      setSwitchLoading(false);
    }
  };

  const handleLogout = async () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Log out of AlbaByte? Your saved chats and projects will remain safely synced in your account.")
    ) {
      return;
    }
    try {
      await supabaseClient.auth.signOut();
    } catch {}
    localStorage.removeItem("corebase_token");
    localStorage.removeItem("corebase_user");
    setCorebaseToken("");
    setCorebaseUser(null);
    setStorageKey("corex_chats_guest");
    setChats([]);
    setActiveChatId(makeChatId());
    setMessages([]);
  };

  useEffect(() => {
  scrollToBottom();
}, [messages]);

  const connectGoogleAccount = async () => {
  try {
    const {
      data: { user },
    } = await supabaseClient.auth.getUser();

    if (!user) {
      alert("Please login first.");
      return;
    }

    window.location.href = `/api/auth/google?userId=${encodeURIComponent(
      user.id
    )}&userEmail=${encodeURIComponent(user.email || "")}`;
  } catch (error) {
    console.error("Google connection error:", error);
    alert("Unable to connect Google account.");
  }
};

  const sendMessage = async (
    messageText: string,
    options?: { replaceFromIndex?: number; baseMessages?: Message[] }
  ) => {
    voiceSessionRef.current += 1;
    const attachedList = options?.baseMessages ? [] : selectedFiles;
    if (!messageText.trim() && attachedList.length === 0) return;

    const displayText =
      messageText.trim() ||
      (attachedList.length === 1
        ? `Analyze ${attachedList[0].name}`
        : `Analyze ${attachedList.length} files (${attachedList.map((f) => f.name).join(", ")})`);

    if (options?.baseMessages) {
      setMessages(options.baseMessages);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          role: "user",
          text: displayText,
          attachments:
            attachedList.length > 0
              ? attachedList.map((f) => ({
                  name: f.name,
                  mimeType: f.mimeType,
                  previewUrl: f.previewUrl,
                }))
              : undefined,
        },
      ]);
    }

    abortActiveRequest();
    const reqId = ++activeRequestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setInput("");
    setSelectedFiles([]);
    setLoading(true);
    setLiveSteps([]);
    setThinkingElapsedMs(0);
    const startTime = Date.now();
    const timer = setInterval(() => {
      if (activeRequestIdRef.current !== reqId) {
        clearInterval(timer);
        return;
      }
      setThinkingElapsedMs(Date.now() - startTime);
    }, 100);
    thinkingTimerRef.current = timer;

    try {
      const token = externalToken || localStorage.getItem("corebase_token") || "";
      let cbUser: any = externalUser || null;
      if (!cbUser) {
        try {
          cbUser = JSON.parse(localStorage.getItem("corebase_user") || "null");
        } catch {}
      }

      let user: any = null;
      if (!token) {
        const authRes = await supabaseClient.auth.getUser();
        user = authRes?.data?.user || null;
      }

      if (activeRequestIdRef.current !== reqId) return;

      setProjectWorkspaceOpen(false);

      const isTempSession = temporaryModeRef.current || activeChatId.startsWith("temp-");
      const currentChatObj = isTempSession ? undefined : chats.find((c) => c.id === activeChatId);
      const effectiveProjId = isTempSession ? null : (currentChatObj?.projectId || activeProjectIdRef.current);
      const activeProjectObj = effectiveProjId
        ? projects.find((p) => p.id === effectiveProjId)
        : undefined;

      const projectContext = activeProjectObj
        ? {
            projectId: activeProjectObj.id,
            projectName: activeProjectObj.name,
            description: activeProjectObj.description || "",
            files: (activeProjectObj.files || []).slice(0, 8).map((f) => ({
              name: f.name,
              mimeType: f.mimeType,
              textContent: f.textContent,
            })),
            conversations: chats
              .filter(
                (c) =>
                  !c.archived &&
                  c.id !== activeChatId &&
                  (c.projectId === activeProjectObj.id || c.project === activeProjectObj.name)
              )
              .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
              .slice(0, 10)
              .map((c) => ({
                title: c.title,
                turns: (c.messages || []).slice(-6).map((m) => ({
                  role: m.role,
                  text: String(m.text || "").replace(/\s+/g, " ").slice(0, 260),
                })),
              })),
          }
        : undefined;

      const otherChats = isTempSession
        ? []
        : chats.filter(
            (c) =>
              !c.archived &&
              c.id !== activeChatId &&
              (!activeProjectObj ||
                (c.projectId !== activeProjectObj.id && c.project !== activeProjectObj.name))
          );
      const pinnedSummaries = otherChats
        .filter((c) => c.pinned)
        .slice(0, 5)
        .map((c) => {
          const msgs = (c.messages || [])
            .slice(-4)
            .map((m) => `  - ${m.role === "user" ? "User" : "AlbaByte"}: ${String(m.text || "").replace(/\s+/g, " ").slice(0, 180)}`)
            .join("\n");
          return `• [PINNED] "${c.title}"${c.project ? ` (${c.project})` : ""}:\n${msgs}`;
        });
      const recentSummaries = otherChats
        .filter((c) => !c.pinned)
        .slice(0, 8)
        .map((c) => {
          const msgs = (c.messages || [])
            .slice(-2)
            .map((m) => `  - ${m.role === "user" ? "User" : "AlbaByte"}: ${String(m.text || "").replace(/\s+/g, " ").slice(0, 140)}`)
            .join("\n");
          return `• [SAVED] "${c.title}"${c.project ? ` (${c.project})` : ""}:\n${msgs}`;
        });
      const savedChatsContext = isTempSession ? "" : [...pinnedSummaries, ...recentSummaries].join("\n");

      const response = await fetch("/api/corex", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: displayText,
          userId: cbUser?.id || user?.id,
          userEmail: cbUser?.email || user?.email,
          corebaseToken: token,
          chatId: activeChatId,
          temporaryMode: isTempSession || undefined,
          history: (options?.baseMessages ? options.baseMessages.slice(0, -1) : messages)
            .slice(-12)
            .map((m) => ({ role: m.role, text: m.text })),
          savedChatsContext: savedChatsContext || undefined,
          projectContext,
          attachments:
            attachedList.length > 0
              ? attachedList.map((a) => ({
                  name: a.name,
                  mimeType: a.mimeType,
                  data: a.data,
                  textContent: a.textContent,
                }))
              : undefined,
        }),
      });

      if (activeRequestIdRef.current !== reqId) return;

      if (!response.ok) {
        clearInterval(timer);
        thinkingTimerRef.current = null;
        setLoading(false);
        const errorText = await response.text();

        console.error("API Error:", errorText);

        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: `❌ API Error: ${response.status}`,
          },
        ]);

        return;
      }
      let finalReply = "";
      let totalMs = Date.now() - startTime;
      let stepsSnapshot: ThinkingStep[] = [];

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("Empty response stream");
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (activeRequestIdRef.current !== reqId) {
          try {
            await reader.cancel();
          } catch {}
          return;
        }
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "step_start") {
            stepsSnapshot = [
              ...stepsSnapshot,
              { id: ev.id, label: ev.label, status: "running" },
            ];
            setLiveSteps(stepsSnapshot);
          } else if (ev.type === "step_end") {
            stepsSnapshot = stepsSnapshot.map((s) =>
              s.id === ev.id
                ? { ...s, status: "done", durationMs: ev.durationMs }
                : s
            );
            setLiveSteps(stepsSnapshot);
          } else if (ev.type === "final") {
            finalReply = ev.reply || "";
            totalMs = ev.totalMs || Date.now() - startTime;
          } else if (ev.type === "error") {
            throw new Error(ev.error || "AlbaByte Failed");
          }
        }
      }

      if (activeRequestIdRef.current !== reqId) return;

      clearInterval(timer);
      thinkingTimerRef.current = null;

      const data = { reply: finalReply };

console.log("RAW REPLY:", data.reply);

try {
  const cleanedReply = String(data.reply || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  let parsed: any = null;
  try {
    parsed = JSON.parse(cleanedReply);
  } catch {
    if (cleanedReply.includes('"generated_deliverable"') || cleanedReply.includes('"invoice_download"')) {
      const firstBrace = cleanedReply.indexOf("{");
      const lastBrace = cleanedReply.lastIndexOf("}");
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        parsed = JSON.parse(cleanedReply.slice(firstBrace, lastBrace + 1));
      }
    }
  }

  if (parsed.type === "email_preview") {
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        text: "",
        emailPreview: {
          to: parsed.to,
          subject: parsed.subject,
          body: parsed.body,
        },
        thinkingSteps: stepsSnapshot,
        thinkingTotalMs: totalMs,
      },
    ]);

    setLoading(false);
    return;
  }

  if (parsed.type === "invoice_download" && Array.isArray(parsed.invoices)) {
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        text: "",
        invoiceList: parsed.invoices,
        thinkingSteps: stepsSnapshot,
        thinkingTotalMs: totalMs,
      },
    ]);

    setLoading(false);
    return;
  }

  if (parsed.type === "generated_deliverable" && parsed.format) {
    const deliverableItem = parsed as DeliverableItem;
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        text: "",
        deliverable: deliverableItem,
        thinkingSteps: stepsSnapshot,
        thinkingTotalMs: totalMs,
      },
    ]);

    setLoading(false);
    openFilePreview(deliverableItem);
    return;
  }
} catch (err) {
  console.log("Not a structured preview");
}

setMessages((prev) => [
  ...prev,
  {
    role: "assistant",
    text: data.reply,
    thinkingSteps: stepsSnapshot,
    thinkingTotalMs: totalMs,
  },
]);

setLoading(false);
    } catch (error: any) {
      clearInterval(timer);
      if (thinkingTimerRef.current === timer) {
        thinkingTimerRef.current = null;
      }
      if (error?.name === "AbortError" || activeRequestIdRef.current !== reqId) {
        return;
      }
      setLoading(false);

      console.error(error);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: `❌ ${error?.message || "Network Error"}`,
        },
      ]);
    }
  };

  const handleSend = async () => {
    const latestText = inputRef.current?.value ?? input;
    const cleanText = smartAutocorrectText(latestText.trim());
    await sendMessage(cleanText);
  };

  useEffect(() => {
    return () => {
      try {
        livePreviewRecRef.current?.stop();
        mediaRecorderRef.current?.stop();
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      } catch {}
    };
  }, []);

  const startListening = async () => {
    setVoiceError(null);

    if (listening && mediaRecorderRef.current) {
      listeningRef.current = false;
      try {
        if (livePreviewRecRef.current) {
          livePreviewRecRef.current.onresult = null;
          livePreviewRecRef.current.stop();
        }
      } catch {}
      try {
        mediaRecorderRef.current.stop();
      } catch {}
      return;
    }

    if (transcribing) return;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError("Audio recording is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    try {
      voiceCancelledRef.current = false;
      const myVoiceSession = ++voiceSessionRef.current;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      livePreviewTextRef.current = "";
      const basePrefix = input.trim() ? `${input.trim()} ` : "";
      let nativeSpeechGotResult = false;
      let liveChunkInFlight = false;
      const isMobileUA =
        typeof navigator !== "undefined" &&
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");

      // Desktop: instant browser SpeechRecognition live preview (on Android WebView,
      // SpeechRecognition is unavailable or conflicts with MediaRecorder, so mobile uses
      // live chunked streaming transcription below).
      const SpeechRec = !isMobileUA
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
      if (SpeechRec) {
        try {
          const previewRec = new SpeechRec();
          previewRec.continuous = true;
          previewRec.interimResults = true;
          previewRec.lang = "en-IN";
          previewRec.onresult = (ev: any) => {
            if (!listeningRef.current || voiceCancelledRef.current) return;
            const parts: string[] = [];
            for (let i = 0; i < ev.results.length; i++) {
              const t = ev.results[i]?.[0]?.transcript?.trim();
              if (t) parts.push(t);
            }
            const joined = parts.join(" ");
            if (joined && listeningRef.current && !voiceCancelledRef.current) {
              nativeSpeechGotResult = true;
              livePreviewTextRef.current = joined;
              setInput(`${basePrefix}${joined}`);
            }
          };
          previewRec.onerror = () => {};
          livePreviewRecRef.current = previewRec;
          previewRec.start();
        } catch {}
      }

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
          // Live chunked streaming transcription for mobile WebView & browsers without SpeechRecognition
          if (
            !nativeSpeechGotResult &&
            listeningRef.current &&
            !voiceCancelledRef.current &&
            !liveChunkInFlight &&
            voiceSessionRef.current === myVoiceSession
          ) {
            const liveBlob = new Blob(audioChunksRef.current, {
              type: recorder.mimeType || "audio/webm",
            });
            if (liveBlob.size >= 1200) {
              liveChunkInFlight = true;
              const liveFd = new FormData();
              liveFd.append("audio", liveBlob, "live.webm");
              liveFd.append("live", "1");
              fetch("/api/corex/transcribe", {
                method: "POST",
                body: liveFd,
              })
                .then((r) => (r.ok ? r.json() : null))
                .then((d) => {
                  if (
                    !d?.transcript ||
                    !listeningRef.current ||
                    voiceCancelledRef.current ||
                    voiceSessionRef.current !== myVoiceSession ||
                    nativeSpeechGotResult
                  ) {
                    return;
                  }
                  const liveText = String(d.transcript).trim();
                  if (liveText) {
                    livePreviewTextRef.current = liveText;
                    setInput(`${basePrefix}${liveText}`);
                  }
                })
                .catch(() => {})
                .finally(() => {
                  liveChunkInFlight = false;
                });
            }
          }
        }
      };

      recorder.onstop = async () => {
        listeningRef.current = false;
        setListening(false);
        try {
          if (livePreviewRecRef.current) {
            livePreviewRecRef.current.onresult = null;
            livePreviewRecRef.current.stop();
          }
        } catch {}
        livePreviewRecRef.current = null;
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        audioChunksRef.current = [];

        if (voiceCancelledRef.current || voiceSessionRef.current !== myVoiceSession) {
          voiceCancelledRef.current = false;
          return;
        }

        const draftText = livePreviewTextRef.current.trim();
        if (blob.size < 400 && !draftText) {
          setVoiceError("No audio captured. Speak a bit longer before stopping.");
          return;
        }

        setTranscribing(true);
        try {
          const fd = new FormData();
          if (blob.size >= 400) {
            fd.append("audio", blob, "voice.webm");
          }
          if (draftText) {
            fd.append("draft", draftText);
          }

          const res = await fetch("/api/corex/transcribe", {
            method: "POST",
            body: fd,
          });

          if (voiceSessionRef.current !== myVoiceSession || voiceCancelledRef.current) return;

          const data = await res.json().catch(() => ({}));
          const raw = ((res.ok ? data?.transcript : "") || draftText).trim();
          const corrected = data?.refined ? raw : smartAutocorrectText(raw);
          const fullText = basePrefix ? `${basePrefix}${corrected}` : corrected;

          if (!fullText) {
            setVoiceError(data?.error || "Could not hear anything clearly. Please try again.");
            return;
          }

          if (voiceSessionRef.current === myVoiceSession) {
            setInput(fullText);
            setTimeout(() => inputRef.current?.focus(), 40);
          }
        } catch (err: any) {
          if (voiceSessionRef.current !== myVoiceSession || voiceCancelledRef.current) return;
          if (draftText) {
            const corrected = smartAutocorrectText(draftText);
            setInput(basePrefix ? `${basePrefix}${corrected}` : corrected);
            setTimeout(() => inputRef.current?.focus(), 40);
          } else {
            setVoiceError(err?.message || "Transcription failed.");
          }
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      // Emit chunks every 1.8s so mobile WebView gets real-time live typing while speaking
      recorder.start(1800);
      listeningRef.current = true;
      setListening(true);
      setVoiceMode(true);
    } catch (err: any) {
      setListening(false);
      const name = err?.name || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setVoiceError("Mic permission denied. Allow microphone in browser site settings.");
      } else if (name === "NotFoundError") {
        setVoiceError("No microphone found on this device.");
      } else {
        setVoiceError(err?.message || "Could not start microphone.");
      }
    }
  };
const scrollToBottom = () => {
  const container = messagesContainerRef.current;
  if (!container) return;
  container.scrollTo({
    top: container.scrollHeight,
    behavior: "smooth",
  });
};

const handleScroll = () => {
  const container = messagesContainerRef.current;

  if (!container) return;

  const isNearBottom =
    container.scrollHeight -
      container.scrollTop -
      container.clientHeight <
    100;

  isNearBottomRef.current = isNearBottom;
  setShowScrollButton(!isNearBottom);
};

useEffect(() => {
  if (!isFullScreen || typeof window === "undefined") {
    setVvStyle({});
    return;
  }
  const vv = window.visualViewport;
  let prevHeight = vv ? vv.height : window.innerHeight;

  const syncViewport = () => {
    if (window.scrollY !== 0 || window.scrollX !== 0) {
      window.scrollTo(0, 0);
    }
    if (!vv) {
      setVvStyle({});
      return;
    }
    const nextHeight = Math.round(vv.height);
    const nextTop = Math.round(vv.offsetTop);
    const keyboardLikelyOpen = nextHeight < window.innerHeight - 80 || nextTop > 0;

    if (keyboardLikelyOpen) {
      setVvStyle((prev) =>
        prev.height === `${nextHeight}px` && prev.top === `${nextTop}px`
          ? prev
          : { height: `${nextHeight}px`, top: `${nextTop}px` }
      );
      if (nextHeight < prevHeight - 60 && isNearBottomRef.current) {
        requestAnimationFrame(() => {
          const c = messagesContainerRef.current;
          if (c) c.scrollTop = c.scrollHeight;
        });
      }
    } else {
      setVvStyle((prev) => (prev.height || prev.top ? {} : prev));
    }
    prevHeight = nextHeight;
  };

  syncViewport();
  vv?.addEventListener("resize", syncViewport);
  vv?.addEventListener("scroll", syncViewport);
  window.addEventListener("resize", syncViewport);
  return () => {
    vv?.removeEventListener("resize", syncViewport);
    vv?.removeEventListener("scroll", syncViewport);
    window.removeEventListener("resize", syncViewport);
  };
}, [isFullScreen]);

  if (!mounted) {
    return null;
  }

  return (
    <div
      style={
        isFullScreen
          ? vvStyle.height
            ? { height: vvStyle.height, top: vvStyle.top ?? "0px", bottom: "auto" }
            : undefined
          : uiScale && uiScale !== 1
          ? { zoom: uiScale }
          : undefined
      }
      className={`${
        isFullScreen
          ? "fixed inset-0 z-50 w-full h-[100dvh] flex-row overscroll-none"
          : embedded
          ? "relative w-full h-full flex-col"
          : "relative w-full max-w-[450px] h-full flex-col"
      } ${
        isLight
          ? "bg-slate-50 text-slate-900 border-indigo-500/30 shadow-[0_12px_40px_rgba(15,23,42,0.12)]"
          : "cx-ambient-bg border-indigo-500/20 shadow-[0_0_50px_rgba(139,92,246,0.18)]"
      } flex overflow-hidden`}
    >
      {/* Gradient top border */}
      <div className="cx-gradient-bar absolute top-0 left-0 right-0 h-[3px] z-20" />

      {/* Collapsed Mini Icon Rail (ChatGPT-style when sidebar is collapsed in Full mode) */}
      {isFullScreen && !sidebarOpen && (
        <aside className="hidden md:flex relative z-20 w-14 shrink-0 h-full bg-[#060a14] border-r border-white/[0.08] flex-col items-center justify-between py-4">
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Open sidebar"
              aria-label="Open sidebar"
              className="group p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer mb-1 flex items-center justify-center"
            >
              <img
                src="/albabyte-logo.jpg"
                alt="AlbaByte"
                className="w-7 h-7 rounded-full object-cover ring-1 ring-violet-500/40 group-hover:hidden"
              />
              <PanelLeft className="h-5 w-5 text-slate-200 hidden group-hover:block" />
            </button>

            <button
              type="button"
              onClick={() => resetChat()}
              title="New Chat"
              aria-label="New Chat"
              className="p-2.5 rounded-xl bg-white/[0.06] hover:bg-violet-500/20 text-slate-200 hover:text-white border border-white/10 transition-colors cursor-pointer"
            >
              <SquarePen className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Search chats"
              aria-label="Search chats"
              className="p-2.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Pinned chats"
              aria-label="Pinned chats"
              className="p-2.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Pin className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Recent chats"
              aria-label="Recent chats"
              className="p-2.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Projects & Vault"
              aria-label="Projects & Vault"
              className="p-2.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-violet-300 transition-colors cursor-pointer"
            >
              <Library className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveAdminModal("profile")}
            title={corebaseUser?.full_name || corebaseUser?.email || "Profile"}
            aria-label="Profile"
            className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-xs font-bold text-white shadow-md hover:scale-105 transition-transform cursor-pointer ring-1 ring-white/15"
          >
            {userAvatarUrl ? (
              <img src={userAvatarUrl} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              userAvatarInitial
            )}
          </button>
        </aside>
      )}

      {/* Left Sidebar (Full Screen & Mobile/Docked ChatGPT/Claude-style History) */}
      {(isFullScreen ? sidebarOpen : dockedSidebarOpen) && (
        <>
          <div
            onClick={() => (isFullScreen ? setSidebarOpen(false) : setDockedSidebarOpen(false))}
            className={isFullScreen ? "fixed inset-0 bg-black/65 backdrop-blur-[2px] z-40 md:hidden" : "absolute inset-0 bg-black/65 z-40"}
          />
          <aside
            className={`${
              isFullScreen ? "fixed md:relative shadow-2xl md:shadow-none" : "absolute shadow-2xl"
            } inset-y-0 left-0 z-50 w-72 shrink-0 h-full bg-[#060a14] border-r border-white/[0.08] flex flex-col`}
          >
          <div className="p-4 pt-[max(1.25rem,env(safe-area-inset-top))] border-b border-white/[0.07] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/albabyte-logo.jpg"
                  alt="AlbaByte"
                  className="w-8 h-8 rounded-xl object-cover ring-1 ring-violet-500/50 shadow-sm"
                />
                <div>
                  <div className="text-base font-extrabold text-white tracking-tight leading-none">AlbaByte</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
                  V2.0
                </span>
                {isFullScreen && (
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    title="Collapse sidebar"
                    aria-label="Collapse sidebar"
                    className="hidden md:inline-flex p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
                  >
                    <PanelLeft className="h-3.5 w-3.5" />
                  </button>
                )}
                {!isFullScreen && (
                  <button
                    type="button"
                    onClick={() => setDockedSidebarOpen(false)}
                    aria-label="Close sidebar"
                    className="cursor-pointer p-1 rounded-lg bg-white/[0.05] text-slate-300 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => resetChat()}
              className="w-full flex items-center justify-center gap-2 text-xs font-semibold py-2.5 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 hover:opacity-95 text-white shadow-lg shadow-violet-950/50 transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Chat
            </button>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                onFocus={() => {
                  if (isFullScreen && typeof window !== "undefined") {
                    requestAnimationFrame(() => {
                      if (window.scrollY !== 0) window.scrollTo(0, 0);
                    });
                  }
                }}
                placeholder="Search chats & projects..."
                className="w-full bg-white/[0.04] border border-white/[0.08] focus:border-violet-500/50 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 outline-none transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setShowPromptLibrary(true);
                if (typeof window !== "undefined" && window.innerWidth < 768) {
                  setSidebarOpen(false);
                }
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-violet-500/15 border border-white/[0.08] hover:border-violet-500/35 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <Library className="h-3.5 w-3.5 text-cyan-300" />
              Prompt Library
            </button>
          </div>

          <div
            onClick={() => {
              setMenuChatId(null);
              setProjectMenuChatId(null);
              setMenuProjectId(null);
            }}
            className="flex-1 overflow-y-auto p-2.5 space-y-1 [scrollbar-width:thin] [scrollbar-color:rgba(139,92,246,0.3)_transparent]"
          >
            {shareToast && (
              <div className="mx-1 mb-2 px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-500/40 text-[11px] text-violet-200">
                {shareToast}
              </div>
            )}

            {/* Projects Section (ChatGPT-style) */}
            <div className="mb-3 pb-2 border-b border-white/[0.06]">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Folder className="h-3.5 w-3.5 text-violet-400" />
                  Projects
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNewProjectName("");
                    setNewProjectDesc("");
                    setNewProjectModalOpen(true);
                  }}
                  title="New Project"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/30 transition-colors cursor-pointer"
                >
                  <FolderPlus className="h-3 w-3" />
                  New Project
                </button>
              </div>

              {projectsLoading && projects.length === 0 ? (
                <div className="px-3 py-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Loading projects...
                </div>
              ) : projects.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setNewProjectModalOpen(true)}
                  className="w-full text-left px-3 py-2 rounded-lg text-[11px] text-slate-400 hover:bg-white/[0.04] hover:text-slate-200 transition-colors cursor-pointer"
                >
                  + Create your first project workspace
                </button>
              ) : (
                <div className="space-y-0.5 mt-0.5">
                  {projects
                    .filter((p) => {
                      const needle = deferredChatSearch.trim().toLowerCase();
                      return !needle || p.name.toLowerCase().includes(needle);
                    })
                    .map((proj) => {
                      const isProjActive = activeProjectId === proj.id;
                      const isProjMenu = menuProjectId === proj.id;
                      const isRenamingProj = renamingProjectId === proj.id;
                      const projChatCount = chats.filter(
                        (c) => !c.archived && (c.projectId === proj.id || c.project === proj.name)
                      ).length;

                      return (
                        <div
                          key={proj.id}
                          onClick={() => {
                            if (!isRenamingProj) openProjectWorkspace(proj.id);
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !isRenamingProj) openProjectWorkspace(proj.id);
                          }}
                          className={`relative group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] cursor-pointer transition-colors ${
                            isProjActive
                              ? "bg-violet-500/15 text-white font-medium border border-violet-500/25"
                              : "text-slate-300 hover:bg-white/[0.05] hover:text-white border border-transparent"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <FolderOpen
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isProjActive ? "text-cyan-300" : "text-violet-400/80"
                              }`}
                            />
                            {isRenamingProj ? (
                              <input
                                autoFocus
                                value={renameProjectValue}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => setRenameProjectValue(e.target.value)}
                                onBlur={() => renameProject(proj.id, renameProjectValue)}
                                onKeyDown={(e) => {
                                  e.stopPropagation();
                                  if (e.key === "Enter") renameProject(proj.id, renameProjectValue);
                                  if (e.key === "Escape") setRenamingProjectId(null);
                                }}
                                className="w-full bg-[#0d1426] border border-violet-500/60 rounded px-1.5 py-0.5 text-xs text-white outline-none"
                              />
                            ) : (
                              <span className="truncate">{proj.name}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {projChatCount > 0 && !isProjMenu && (
                              <span className="text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-white/[0.04]">
                                {projChatCount}
                              </span>
                            )}
                            <button
                              type="button"
                              data-corex-menu
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuChatId(null);
                                setShowSidebarMenu(false);
                                setMenuProjectId(isProjMenu ? null : proj.id);
                              }}
                              aria-label="Project options"
                              className={`p-1 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-all ${
                                isProjMenu ? "opacity-100 bg-white/10 text-white" : "opacity-0 group-hover:opacity-100"
                              }`}
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {isProjMenu && (
                            <div
                              data-corex-menu
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-2 top-full mt-1 w-44 rounded-xl bg-[#141926] border border-white/15 p-1.5 shadow-2xl z-50 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuProjectId(null);
                                  resetChat(proj.id);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-cyan-300"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                New Chat in Project
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingProjectId(proj.id);
                                  setRenameProjectValue(proj.name);
                                  setMenuProjectId(null);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Rename Project
                              </button>
                              <div className="my-1 border-t border-white/10" />
                              <button
                                type="button"
                                onClick={() => deleteProject(proj.id)}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-red-400 hover:bg-red-500/15 hover:text-red-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete Project
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
            {(() => {
              const searchNeedle = deferredChatSearch.trim().toLowerCase();
              const matchesSearch = (c: ChatSession) =>
                !searchNeedle ||
                c.title.toLowerCase().includes(searchNeedle) ||
                (c.project || "").toLowerCase().includes(searchNeedle);

              const pinnedChats = chats
                .filter((c) => !c.archived && c.pinned && matchesSearch(c))
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

              const recentChats = chats
                .filter((c) => !c.archived && !c.pinned && matchesSearch(c))
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

              const renderChatItem = (chat: ChatSession) => {
                const isActive = chat.id === activeChatId;
                const isMenuOpen = menuChatId === chat.id;
                const isRenaming = renamingChatId === chat.id;
                return (
                  <div
                    key={chat.id}
                    onClick={() => {
                      if (longPressTriggeredRef.current) {
                        longPressTriggeredRef.current = false;
                        return;
                      }
                      if (!isRenaming) selectChat(chat.id);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowSidebarMenu(false);
                      setProjectMenuChatId(null);
                      setMenuChatId(chat.id);
                    }}
                    onTouchStart={() => {
                      longPressTriggeredRef.current = false;
                      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                      longPressTimerRef.current = setTimeout(() => {
                        longPressTriggeredRef.current = true;
                        try {
                          navigator.vibrate?.(40);
                        } catch {}
                        setShowSidebarMenu(false);
                        setProjectMenuChatId(null);
                        setMenuChatId(chat.id);
                      }, 450);
                    }}
                    onTouchEnd={() => {
                      if (longPressTimerRef.current) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onTouchMove={() => {
                      if (longPressTimerRef.current) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onTouchCancel={() => {
                      if (longPressTimerRef.current) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !isRenaming) selectChat(chat.id);
                    }}
                    className={`relative group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] cursor-pointer select-none transition-all duration-150 ${
                      isActive
                        ? "bg-gradient-to-r from-violet-600/20 via-indigo-500/15 to-cyan-500/10 border border-violet-500/35 text-white font-semibold shadow-[0_2px_14px_rgba(139,92,246,0.14)]"
                        : "bg-white/[0.015] border border-transparent hover:border-white/[0.08] text-slate-300 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-gradient-to-b from-violet-400 to-cyan-400" />
                    )}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          chat.pinned
                            ? "bg-amber-500/15 text-amber-300 border border-amber-500/25"
                            : isActive
                            ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/25"
                            : "bg-white/[0.04] text-slate-400 group-hover:text-slate-200"
                        }`}
                      >
                        {chat.pinned ? (
                          <Pin className="h-3 w-3" />
                        ) : (
                          <MessageSquare className="h-3 w-3" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <input
                            autoFocus
                            value={renameValue}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onBlur={() => commitRenameChat(chat.id)}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === "Enter") commitRenameChat(chat.id);
                              if (e.key === "Escape") setRenamingChatId(null);
                            }}
                            className="w-full bg-[#0d1426] border border-violet-500/60 rounded px-1.5 py-0.5 text-xs text-white outline-none"
                          />
                        ) : (
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <span className="truncate">{chat.title}</span>
                            <span className="flex items-center gap-1 shrink-0">
                              {chat.project && (
                                <span className="text-[10px] text-violet-300/80 bg-violet-500/10 px-1.5 py-0.5 rounded">
                                  {chat.project}
                                </span>
                              )}
                              {chat.locked && <Lock className="h-3 w-3 text-amber-400" />}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-corex-menu
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowSidebarMenu(false);
                        setProjectMenuChatId(null);
                        setMenuChatId(isMenuOpen ? null : chat.id);
                      }}
                      title="Chat options"
                      aria-label="Chat options"
                      className={`p-1 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-all shrink-0 ${
                        isMenuOpen ? "opacity-100 bg-white/10 text-white" : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </button>

                    {isMenuOpen && (
                      <div
                        data-corex-menu
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-2 top-full mt-1 w-48 rounded-xl bg-[#141926] border border-white/15 p-1.5 shadow-2xl z-50 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            updateChatMeta(chat.id, { pinned: !chat.pinned });
                            setMenuChatId(null);
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200"
                        >
                          <span className="flex items-center gap-2">
                            <Pin className="h-3.5 w-3.5" />
                            {chat.pinned ? "Unpin" : "Pin"}
                          </span>
                          <span className="text-[10px] text-slate-500">P</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => startRenameChat(chat)}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200"
                        >
                          <span className="flex items-center gap-2">
                            <Pencil className="h-3.5 w-3.5" />
                            Rename
                          </span>
                          <span className="text-[10px] text-slate-500">R</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            shareChat(chat);
                            setMenuChatId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          Share
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            updateChatMeta(chat.id, { locked: !chat.locked });
                            setMenuChatId(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200"
                        >
                          {chat.locked ? <Unlock className="h-3.5 w-3.5 text-amber-300" /> : <Lock className="h-3.5 w-3.5" />}
                          {chat.locked ? "Unlock" : "Lock"}
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setProjectMenuChatId(projectMenuChatId === chat.id ? null : chat.id)
                            }
                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200"
                          >
                            <span className="flex items-center gap-2">
                              <FolderInput className="h-3.5 w-3.5" />
                              Move to project
                            </span>
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                          </button>
                          {projectMenuChatId === chat.id && (
                            <div className="mt-1 ml-2 pl-2 border-l border-white/10 space-y-0.5 max-h-40 overflow-y-auto">
                              {projects.length === 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuChatId(null);
                                    setProjectMenuChatId(null);
                                    setNewProjectModalOpen(true);
                                  }}
                                  className="w-full text-left px-2 py-1 rounded-md text-[11px] text-violet-300 hover:bg-white/10"
                                >
                                  + Create a project
                                </button>
                              ) : (
                                projects.map((proj) => (
                                  <button
                                    key={proj.id}
                                    type="button"
                                    onClick={() => assignChatToProject(chat.id, proj)}
                                    className={`w-full text-left px-2 py-1 rounded-md text-[11px] hover:bg-white/10 truncate ${
                                      chat.projectId === proj.id || chat.project === proj.name
                                        ? "text-cyan-300 font-semibold"
                                        : "text-slate-300"
                                    }`}
                                  >
                                    {proj.name}
                                  </button>
                                ))
                              )}
                              {(chat.projectId || chat.project) && (
                                <button
                                  type="button"
                                  onClick={() => assignChatToProject(chat.id, null)}
                                  className="w-full text-left px-2 py-1 rounded-md text-[11px] text-amber-300 hover:bg-white/10"
                                >
                                  Remove from project
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            updateChatMeta(chat.id, { archived: !chat.archived });
                            setMenuChatId(null);
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200"
                        >
                          <span className="flex items-center gap-2">
                            <Archive className="h-3.5 w-3.5" />
                            {chat.archived ? "Unarchive" : "Archive"}
                          </span>
                          <span className="text-[10px] text-slate-500">A</span>
                        </button>

                        <div className="my-1 border-t border-white/10" />

                        <button
                          type="button"
                          onClick={(e) => deleteChat(chat.id, e)}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg ${
                            chat.locked
                              ? "text-slate-500 cursor-not-allowed"
                              : "text-red-400 hover:bg-red-500/15 hover:text-red-300"
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                );
              };

              const isSearching = searchNeedle.length > 0;
              const visiblePinned =
                isSearching || showAllPinned ? pinnedChats : pinnedChats.slice(0, 5);
              const hiddenPinnedCount = Math.max(0, pinnedChats.length - 5);
              const visibleRecent =
                isSearching || showAllRecent ? recentChats : recentChats.slice(0, 5);
              const hiddenRecentCount = Math.max(0, recentChats.length - 5);

              return (
                <>
                  {pinnedChats.length > 0 && (
                    <div className="mb-4">
                      <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <Pin className="h-3 w-3 text-amber-400" />
                          Pinned
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                          {pinnedChats.length}
                        </span>
                      </div>
                      <div className="space-y-1 mt-1">
                        {visiblePinned.map(renderChatItem)}
                      </div>
                      {!isSearching && hiddenPinnedCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowAllPinned((p) => !p)}
                          className="mt-1.5 w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-white/[0.03] hover:bg-amber-500/10 border border-white/[0.07] hover:border-amber-500/30 text-[11px] font-semibold text-slate-300 hover:text-amber-200 transition-all cursor-pointer"
                        >
                          {showAllPinned ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              Show less
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              More pinned (+{hiddenPinnedCount})
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <MessageSquare className="h-3 w-3 text-cyan-400" />
                      Recent Chats
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-300 border border-white/[0.08]">
                      {recentChats.length}
                    </span>
                  </div>
                  {recentChats.length === 0 && pinnedChats.length === 0 ? (
                    <p className="px-3 py-5 text-xs text-slate-500 text-center rounded-xl border border-dashed border-white/[0.08] mt-1">
                      No saved chats yet. Start a conversation!
                    </p>
                  ) : recentChats.length === 0 ? (
                    <p className="px-2.5 py-2 text-[11px] text-slate-500">
                      No unpinned chats
                    </p>
                  ) : (
                    <>
                      <div className="space-y-1 mt-1">
                        {visibleRecent.map(renderChatItem)}
                      </div>
                      {!isSearching && hiddenRecentCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowAllRecent((p) => !p)}
                          className="mt-1.5 w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-white/[0.03] hover:bg-violet-500/15 border border-white/[0.07] hover:border-violet-500/35 text-[11px] font-semibold text-slate-300 hover:text-cyan-200 transition-all cursor-pointer"
                        >
                          {showAllRecent ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              Show less
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              More chats (+{hiddenRecentCount})
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </>
              );
            })()}

            {chats.some((c) => c.archived) && (
              <div className="pt-3 mt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setShowArchived((p) => !p)}
                  className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white"
                >
                  <span className="flex items-center gap-1.5">
                    <Archive className="h-3 w-3" />
                    Archived ({chats.filter((c) => c.archived).length})
                  </span>
                  {showArchived ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </button>
                {showArchived && (
                  <div className="mt-1 space-y-1">
                    {chats
                      .filter((c) => c.archived)
                      .map((chat) => (
                        <div
                          key={chat.id}
                          onClick={() => selectChat(chat.id)}
                          className="group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-slate-400 hover:bg-white/[0.05] hover:text-white cursor-pointer"
                        >
                          <span className="truncate">{chat.title}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateChatMeta(chat.id, { archived: false });
                            }}
                            title="Unarchive"
                            className="text-[10px] text-cyan-300 hover:underline shrink-0"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div data-corex-menu className="relative p-3 border-t border-white/[0.07] bg-white/[0.02]">
            {showSidebarMenu && (
              <div className="absolute left-3 right-3 bottom-full mb-2 rounded-2xl bg-[#141926]/95 backdrop-blur-xl border border-white/15 p-1.5 shadow-2xl z-50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowSidebarMenu(false);
                    setActiveAdminModal("profile");
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-slate-200 cursor-pointer"
                >
                  <UserCircle className="h-4 w-4 text-slate-300" />
                  My Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSidebarMenu(false);
                    setActiveAdminModal("settings");
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-slate-200 cursor-pointer"
                >
                  <Settings className="h-4 w-4 text-slate-300" />
                  AlbaByte Settings
                </button>
                <div className="my-1 border-t border-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    setShowSidebarMenu(false);
                    setActiveAdminModal("help");
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 text-slate-200 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <LifeBuoy className="h-4 w-4 text-slate-300" />
                    Help Center
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSidebarMenu(false);
                    setSwitchError(null);
                    setActiveAdminModal("switch_account");
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-cyan-300 cursor-pointer"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  Switch Account
                </button>
                {corebaseToken ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSidebarMenu(false);
                      handleLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-slate-200 hover:text-red-300 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                ) : (
                  <Link
                    href="/login"
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-violet-300"
                  >
                    <LogIn className="h-4 w-4" />
                    Log in
                  </Link>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setMenuChatId(null);
                setProjectMenuChatId(null);
                setShowSidebarMenu((p) => !p);
              }}
              className="w-full flex items-center justify-between gap-2 rounded-xl p-1.5 hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full overflow-hidden bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-[11px] font-bold text-white shrink-0 ring-1 ring-white/15">
                  {userAvatarUrl ? (
                    <img src={userAvatarUrl} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    userAvatarInitial
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">
                    {corebaseUser?.full_name || corebaseUser?.email?.split("@")[0] || "Guest"}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {corebaseUser?.email || "Not signed in"}
                  </div>
                </div>
              </div>
              <MoreHorizontal className="h-4 w-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </aside>
        </>
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full relative">
      <div className={`flex shrink-0 relative z-30 items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 border-b ${
        isLight ? "border-indigo-500/15 bg-slate-50/90" : "border-white/[0.06] bg-[#060a14]/90"
      } backdrop-blur-md`}>
        <div className="flex items-center gap-2 min-w-[36px]">
          {!(isFullScreen ? sidebarOpen : dockedSidebarOpen) && (
            <button
              type="button"
              onClick={() => (isFullScreen ? setSidebarOpen((p) => !p) : setDockedSidebarOpen((p) => !p))}
              title="Open sidebar"
              aria-label="Open sidebar"
              className={`${isFullScreen ? "md:hidden flex" : "flex"} w-9 h-9 items-center justify-center rounded-xl border backdrop-blur-md transition-all cursor-pointer ${
                isLight
                  ? "bg-white/95 hover:bg-violet-50 text-slate-700 hover:text-violet-700 border-violet-500/30 hover:border-violet-500/50 shadow-sm"
                  : "bg-[#080d1b]/80 hover:bg-violet-500/20 text-slate-200 hover:text-white border-white/10 hover:border-violet-500/40"
              }`}
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          {(() => {
            const activeProj = projects.find((p) => p.id === activeProjectId);
            if (activeProj && !temporaryMode) {
              return (
                <button
                  type="button"
                  onClick={() => openProjectWorkspace(activeProj.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border truncate max-w-[200px] sm:max-w-xs cursor-pointer transition-colors ${
                    isLight
                      ? "bg-violet-50 border-violet-300 text-violet-800 hover:bg-violet-100"
                      : "bg-violet-500/15 border-violet-500/35 text-violet-200 hover:bg-violet-500/25"
                  }`}
                  title={`Open ${activeProj.name} workspace`}
                >
                  <FolderOpen className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate">{activeProj.name}</span>
                </button>
              );
            }
            if (temporaryMode) {
              return (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 border border-amber-500/35 text-amber-300 select-none">
                  <EyeOff className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  <span>Temporary Chat</span>
                </div>
              );
            }
            return null;
          })()}
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && !temporaryMode && (
            <button
              type="button"
              onClick={() => setShowShareExport(true)}
              title="Share or Export Chat"
              aria-label="Share or Export Chat"
              className={`w-9 h-9 flex items-center justify-center rounded-xl border backdrop-blur-md transition-all cursor-pointer ${
                isLight
                  ? "bg-white/95 hover:bg-violet-50 text-slate-700 hover:text-violet-700 border-violet-500/30 hover:border-violet-500/50 shadow-sm"
                  : "bg-[#080d1b]/80 hover:bg-violet-500/20 text-slate-300 hover:text-white border-white/10 hover:border-violet-500/40"
              }`}
            >
              <Share2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => toggleTemporaryMode()}
            title={temporaryMode ? "Exit Temporary Chat" : "Temporary Chat"}
            aria-label={temporaryMode ? "Exit Temporary Chat" : "Temporary Chat"}
            className={`w-9 h-9 flex items-center justify-center rounded-xl border backdrop-blur-md transition-all cursor-pointer ${
              temporaryMode
                ? "bg-amber-500/15 border-amber-500/40 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.2)]"
                : isLight
                ? "bg-white/95 hover:bg-violet-50 text-slate-700 hover:text-violet-700 border-violet-500/30 hover:border-violet-500/50 shadow-sm"
                : "bg-[#080d1b]/80 hover:bg-violet-500/20 text-slate-300 hover:text-white border-white/10 hover:border-violet-500/40"
            }`}
          >
            {temporaryMode ? <EyeOff className="h-4 w-4 text-amber-300" /> : <Eye className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => resetChat(activeProjectId || undefined)}
            title={activeProjectId ? "New Chat in Project" : "New Chat"}
            aria-label="New Chat"
            className={`w-9 h-9 flex items-center justify-center rounded-xl border backdrop-blur-md transition-all cursor-pointer ${
              isLight
                ? "bg-white/95 hover:bg-violet-50 text-slate-700 hover:text-violet-700 border-violet-500/30 hover:border-violet-500/50 shadow-sm"
                : "bg-[#080d1b]/80 hover:bg-violet-500/20 text-slate-200 hover:text-white border-white/10 hover:border-violet-500/40"
            }`}
          >
            <Plus className="h-4 w-4" />
          </button>
          {onClose && !isFullScreen && (
            <button
              type="button"
              onClick={onClose}
              title="Close AlbaByte"
              aria-label="Close AlbaByte"
              className={`w-9 h-9 flex items-center justify-center rounded-xl border backdrop-blur-md transition-all cursor-pointer ${
                isLight
                  ? "bg-white/95 hover:bg-red-50 text-slate-700 hover:text-red-600 border-violet-500/30 hover:border-red-400 shadow-sm"
                  : "bg-[#080d1b]/80 hover:bg-red-500/20 text-slate-300 hover:text-red-300 border-white/10 hover:border-red-500/30"
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {temporaryMode && (
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-2 bg-amber-500/10 border-b border-amber-500/25 text-amber-300 text-xs select-none">
          <div className="flex items-center gap-2 min-w-0">
            <EyeOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Temporary mode: not saved to history or persistent memory.</span>
          </div>
          <button
            type="button"
            onClick={() => toggleTemporaryMode(false)}
            className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold shrink-0 transition-colors cursor-pointer"
          >
            Exit
          </button>
        </div>
      )}

      {/* Messages */}
      <div
  ref={messagesContainerRef}
  onScroll={handleScroll}
  className={`relative z-10 min-h-0 overflow-y-auto px-3 sm:px-4 py-2 sm:py-3 rounded-b-3xl flex flex-col [scrollbar-width:thin] [scrollbar-color:rgba(139,92,246,0.4)_transparent] ${
    messages.length === 0 && !projectWorkspaceOpen && isFullScreen ? "flex-1 md:flex-[0.75]" : "flex-1"
  }`}
>
        <div className={`${isFullScreen ? "max-w-4xl mx-auto w-full" : "w-full"} ${
          messages.length === 0
            ? !projectWorkspaceOpen && isFullScreen
              ? "my-auto py-2 md:my-0 md:mt-auto md:py-0 md:pb-5"
              : "my-auto py-2"
            : "pt-2 sm:pt-4 space-y-4"
        }`}>
        {messages.length === 0 && projectWorkspaceOpen && activeProjectId && (() => {
          const activeProj = projects.find((p) => p.id === activeProjectId);
          if (!activeProj) return null;
          const projChats = chats
            .filter((c) => !c.archived && (c.projectId === activeProj.id || c.project === activeProj.name))
            .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

          return (
            <div className="cx-fade-up w-full max-w-3xl mx-auto py-3 px-1 space-y-5">
              {/* Project Workspace Header */}
              <div className={`rounded-2xl border p-4 sm:p-5 ${
                isLight ? "bg-white border-indigo-500/25 shadow-sm" : "bg-[#0c1324]/90 border-white/10"
              }`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600/30 to-cyan-500/20 border border-violet-500/35 flex items-center justify-center shrink-0">
                      <FolderOpen className="h-5 w-5 text-cyan-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className={`text-lg sm:text-xl font-bold truncate ${isLight ? "text-slate-900" : "text-white"}`}>
                          {activeProj.name}
                        </h2>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
                          Project Workspace
                        </span>
                      </div>
                      <p className={`text-xs mt-1 ${isLight ? "text-slate-600" : "text-slate-400"}`}>
                        {activeProj.description || "Shared project memory & files — all chats here remember your project context."}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => resetChat()}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                        isLight ? "border-slate-300 text-slate-700 hover:bg-slate-100" : "border-white/10 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      All Chats
                    </button>
                    <button
                      type="button"
                      onClick={() => resetChat(activeProj.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-violet-600 to-cyan-500 text-white hover:opacity-95 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      New Chat
                    </button>
                  </div>
                </div>

                {projectsError && (
                  <div className="mt-3 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                    {projectsError}
                  </div>
                )}
              </div>

              {/* Project Files */}
              <div className={`rounded-2xl border p-4 ${
                isLight ? "bg-white border-indigo-500/20" : "bg-[#0c1324]/80 border-white/10"
              }`}>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className={`text-xs font-semibold uppercase tracking-wider ${isLight ? "text-slate-700" : "text-slate-300"}`}>
                      Project Files ({activeProj.files?.length || 0})
                    </h3>
                    <p className={`text-[11px] ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                      Uploaded documents are available to every chat inside {activeProj.name}.
                    </p>
                  </div>
                  <input
                    ref={projectFileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.txt,.md,.csv,.json,.doc,.docx,.xls,.xlsx,text/*,image/*"
                    onChange={(e) => handleProjectFileUpload(activeProj.id, e.target.files)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={projectFileUploading}
                    onClick={() => projectFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.06] hover:bg-violet-500/20 text-slate-200 border border-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {projectFileUploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-cyan-300" />
                    )}
                    {projectFileUploading ? "Uploading..." : "Add Files"}
                  </button>
                </div>

                {!activeProj.files || activeProj.files.length === 0 ? (
                  <div className="text-xs text-slate-500 py-3 text-center border border-dashed border-white/10 rounded-xl">
                    No project files yet. Add specs, docs, PDFs, or spreadsheets for AlbaByte to reference.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeProj.files.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 text-violet-300 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-white truncate">{f.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {Math.max(1, Math.round((f.sizeBytes || 1024) / 1024))} KB
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeProjectFile(activeProj.id, f.id)}
                          title="Remove file"
                          className="p-1 rounded-md hover:bg-red-500/20 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Project Conversations */}
              <div className={`rounded-2xl border p-4 ${
                isLight ? "bg-white border-indigo-500/20" : "bg-[#0c1324]/80 border-white/10"
              }`}>
                <h3 className={`text-xs font-semibold uppercase tracking-wider mb-3 ${isLight ? "text-slate-700" : "text-slate-300"}`}>
                  Project Conversations ({projChats.length})
                </h3>
                {projChats.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center border border-dashed border-white/10 rounded-xl">
                    No conversations in this project yet. Type below to start your first project chat!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {projChats.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => selectChat(c.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") selectChat(c.id);
                        }}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MessageSquare className="h-4 w-4 text-cyan-300 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">{c.title}</div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {c.messages?.length || 0} messages
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            assignChatToProject(c.id, null);
                          }}
                          title="Remove from project"
                          className="text-[11px] text-slate-400 hover:text-amber-300 px-2 py-1 rounded-md hover:bg-white/10 shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
        {messages.length === 0 && !projectWorkspaceOpen && (
          <div className={`cx-fade-up px-4 text-center flex flex-col items-center justify-center select-none ${isFullScreen ? "py-12 md:py-2" : "py-12"}`}>
            <div
              key={`${greetingInfo.greeting}-${userFirstName}`}
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border backdrop-blur-sm text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] mb-4 transition-all duration-500 ${
                isLight
                  ? "bg-violet-500/10 border-violet-500/40 text-violet-700 shadow-xs"
                  : "bg-gradient-to-r from-violet-500/15 via-indigo-500/10 to-cyan-500/15 border-violet-400/35 text-cyan-200 shadow-[0_0_20px_rgba(139,92,246,0.18)]"
              }`}
            >
              <Sparkles
                className={`h-3.5 w-3.5 shrink-0 ${
                  isLight ? "text-violet-600" : "text-violet-300"
                }`}
              />
              <span>
                {greetingInfo.greeting}
                {userFirstName ? `, ${userFirstName}` : ""}
              </span>
            </div>
            <h2
              key={greetingInfo.heading}
              className={`${isFullScreen ? "text-xl sm:text-2xl md:text-3xl" : "text-lg sm:text-2xl"} font-bold tracking-tight bg-gradient-to-r ${
                isLight ? "from-slate-900 via-violet-700 to-cyan-700" : "from-white via-violet-100 to-cyan-200"
              } bg-clip-text text-transparent px-2 leading-snug transition-opacity duration-500`}
            >
              {greetingInfo.heading}
            </h2>
            <div className="w-10 h-[2.5px] rounded-full mt-4 bg-gradient-to-r from-violet-500/60 to-cyan-400/60" />
          </div>
        )}
        {messages.map((msg, index) => (
          <div
            key={index}
            className={
              msg.role === "user"
                ? "flex flex-col items-end cx-fade-up group"
                : "flex items-start cx-fade-up group"
            }
          >
            {msg.role === "user" && editingUserIdx === index ? (
              <div
                className={`w-full max-w-[85%] rounded-2xl border p-3 shadow-md ${
                  isLight
                    ? "bg-white border-indigo-500/35 text-black"
                    : "bg-[#0d1426] border-violet-500/40 text-white"
                }`}
              >
                <textarea
                  value={editingUserText}
                  onChange={(e) => setEditingUserText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleEditUserSubmit(index);
                    } else if (e.key === "Escape") {
                      setEditingUserIdx(null);
                      setEditingUserText("");
                    }
                  }}
                  rows={2}
                  autoFocus
                  className={`w-full resize-none bg-transparent text-sm outline-none ${
                    isLight ? "text-black placeholder:text-slate-600" : "text-white placeholder:text-slate-400"
                  }`}
                />
                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUserIdx(null);
                      setEditingUserText("");
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      isLight
                        ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300"
                        : "bg-white/5 hover:bg-white/10 text-slate-300 border-white/10"
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditUserSubmit(index)}
                    disabled={!editingUserText.trim() || loading}
                    className="px-3 py-1 rounded-lg text-xs font-medium bg-gradient-to-r from-violet-600 to-cyan-500 text-white hover:opacity-95 disabled:opacity-40 transition-opacity cursor-pointer"
                  >
                    Save &amp; Send
                  </button>
                </div>
              </div>
            ) : (
            <div
  onTouchStart={msg.role === "user" ? () => startUserMsgLongPress(index) : undefined}
  onTouchEnd={msg.role === "user" ? cancelUserMsgLongPress : undefined}
  onTouchMove={msg.role === "user" ? cancelUserMsgLongPress : undefined}
  onTouchCancel={msg.role === "user" ? cancelUserMsgLongPress : undefined}
  onContextMenu={
    msg.role === "user"
      ? (e) => {
          e.preventDefault();
          setDeleteMessageTargetIdx(index);
        }
      : undefined
  }
  className={
    msg.emailPreview || msg.invoiceList
      ? "max-w-[95%]"
      : msg.role === "user"
      ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 text-white ring-1 ring-white/15 rounded-3xl rounded-br-md px-4 py-3 max-w-[85%] min-w-0 break-words shadow-lg shadow-violet-950/25 select-none sm:select-text"
      : isLight
      ? "relative bg-white border border-indigo-500/25 text-black rounded-3xl rounded-tl-md px-4 py-3 max-w-[88%] min-w-0 overflow-hidden break-words shadow-sm"
      : "relative bg-[#0c1324]/95 border border-white/[0.08] rounded-3xl rounded-tl-md px-4 py-3 max-w-[88%] min-w-0 overflow-hidden break-words shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
  }
>
  {msg.role === "assistant" && !msg.emailPreview && !msg.invoiceList && msg.text && (
    <button
      type="button"
      onClick={() => copyMessage(msg.text, index)}
      title="Copy response"
      aria-label="Copy response"
      className={`opacity-0 group-hover:opacity-100 transition-opacity absolute top-2 right-2 p-1 rounded-md cursor-pointer ${
        isLight
          ? "bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-black"
          : "bg-white/5 hover:bg-white/15 text-slate-400 hover:text-white"
      }`}
    >
      {copiedIndex === index ? (
        <Check className={`h-3.5 w-3.5 ${isLight ? "text-emerald-600" : "text-emerald-400"}`} />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </button>
  )}
  {msg.role === "assistant" && msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
    <div className="mb-2.5">
      <button
        type="button"
        onClick={() =>
          setExpandedThinking((prev) => ({ ...prev, [index]: !prev[index] }))
        }
        className={`inline-flex items-center gap-1.5 text-[11px] font-medium border rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
          isLight
            ? "text-violet-700 hover:text-violet-900 bg-violet-50 border-violet-300 hover:border-violet-400"
            : "text-violet-300/90 hover:text-violet-200 bg-violet-500/10 border-violet-500/25"
        }`}
      >
        {expandedThinking[index] ? (
          <ChevronDown className="h-3 w-3" />
        ) : (
          <ChevronRight className="h-3 w-3" />
        )}
        Thought for {((msg.thinkingTotalMs || 0) / 1000).toFixed(1)}s · {msg.thinkingSteps.length} steps
      </button>
      {expandedThinking[index] && (
        <div className={`mt-2 space-y-1.5 pl-2 border-l ${isLight ? "border-violet-300" : "border-violet-500/30"}`}>
          {msg.thinkingSteps.map((s) => (
            <div key={s.id} className={`flex items-center justify-between gap-3 text-[11px] ${isLight ? "text-black" : "text-slate-300"}`}>
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <CheckCircle2 className={`h-3 w-3 shrink-0 ${isLight ? "text-emerald-600" : "text-emerald-400"}`} />
                <span className="truncate">{s.label}</span>
              </span>
              {s.durationMs !== undefined && (
                <span className={`font-mono shrink-0 ${isLight ? "text-slate-700" : "text-slate-400"}`}>
                  {(s.durationMs / 1000).toFixed(1)}s
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )}
  {(msg.attachments?.length ? msg.attachments : msg.attachment ? [msg.attachment] : []).length > 0 && (
    <div className="mb-2 flex flex-wrap gap-2">
      {(msg.attachments?.length ? msg.attachments : msg.attachment ? [msg.attachment] : []).map((att, ai) =>
        att.previewUrl ? (
          <div
            key={`${att.name}-${ai}`}
            onClick={() => setLightboxImage({ url: att.previewUrl!, name: att.name })}
            title="Click to view full image"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setLightboxImage({ url: att.previewUrl!, name: att.name });
              }
            }}
            className="group/uimg relative inline-block rounded-xl overflow-hidden border border-white/20 cursor-zoom-in"
          >
            <img
              src={att.previewUrl}
              alt={att.name}
              className="max-h-52 object-cover block"
            />
            <div className="pointer-events-none opacity-0 group-hover/uimg:opacity-100 transition-opacity absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-medium backdrop-blur-sm flex items-center gap-1">
              <Maximize2 className="h-2.5 w-2.5" />
              View
            </div>
          </div>
        ) : (
          <div
            key={`${att.name}-${ai}`}
            className={`inline-flex items-center gap-2 text-xs border rounded-lg px-2.5 py-1.5 ${
              msg.role !== "user" && isLight
                ? "bg-slate-100 border-indigo-500/25 text-black"
                : "bg-black/25 border-white/15 text-slate-100"
            }`}
          >
            <FileText className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
            <span className="truncate max-w-[200px]">{att.name}</span>
          </div>
        )
      )}
    </div>
  )}
  {msg.invoiceList ? (
    <InvoiceDownloadCard invoices={msg.invoiceList} isLight={isLight} />
  ) : msg.deliverable ? (
    <DeliverableCard item={msg.deliverable} isLight={isLight} onOpenPreview={openFilePreview} />
  ) : msg.emailPreview ? (
  <EmailPreviewCard
  isLight={isLight}
  to={msg.emailPreview!.to}
  subject={msg.emailPreview!.subject}
  body={msg.emailPreview!.body}

  onSend={() =>
    sendEmailFromPreview(
      msg.emailPreview!.to,
      msg.emailPreview!.subject,
      msg.emailPreview!.body
    )
  }

  onEdit={() =>
  editEmailPreview(
    msg.emailPreview!.to,
    msg.emailPreview!.subject,
    msg.emailPreview!.body
  )
}

  onCancel={() =>
    cancelEmailPreview(index)
  }
/>
) : (
  <div
  className={`
    ${
      msg.role === "user"
        ? "text-white prose-invert prose-headings:text-white prose-strong:text-white prose-p:text-white prose-ul:text-white prose-li:text-white"
        : isLight
        ? "text-black prose-slate prose-headings:text-violet-900 prose-strong:text-black prose-p:text-black prose-ul:text-black prose-li:text-black"
        : "text-white prose-invert prose-headings:text-violet-200 prose-strong:text-white prose-p:text-slate-200 prose-ul:text-slate-200"
    }
    prose
    prose-sm
    max-w-none
    min-w-0
    break-words
    overflow-hidden
    prose-headings:font-bold
    prose-headings:tracking-tight
    prose-headings:mt-3
    prose-headings:mb-2
    prose-p:leading-relaxed
    prose-li:marker:text-cyan-500
  `}
>
  <MemoizedMarkdown text={msg.text} isLight={isLight} />
</div>
)}
  {msg.role === "assistant" && (
    <div className={`mt-2 pt-2 border-t flex items-center justify-between gap-2 text-[11px] ${
      isLight ? "border-indigo-500/20 text-slate-700" : "border-white/[0.06] text-slate-400"
    }`}>
      <div className="flex items-center gap-1">
        {msg.text && (
          <button
            type="button"
            onClick={() => copyMessage(msg.text, index)}
            title="Copy response"
            aria-label="Copy response"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLight ? "hover:bg-slate-200 text-black hover:text-black" : "hover:bg-white/10 text-slate-400 hover:text-white"
            }`}
          >
            {copiedIndex === index ? (
              <Check className={`h-3.5 w-3.5 ${isLight ? "text-emerald-600" : "text-emerald-400"}`} />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => handleMessageFeedback(index, "up")}
          title="Good response"
          aria-label="Good response"
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            msg.feedback === "up"
              ? isLight ? "bg-emerald-100 text-emerald-700" : "bg-emerald-500/20 text-emerald-300"
              : isLight ? "hover:bg-slate-200 text-black hover:text-emerald-700" : "hover:bg-white/10 text-slate-400 hover:text-emerald-300"
          }`}
        >
          <ThumbsUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => handleMessageFeedback(index, "down")}
          title="Bad response"
          aria-label="Bad response"
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            msg.feedback === "down"
              ? isLight ? "bg-rose-100 text-rose-700" : "bg-rose-500/20 text-rose-300"
              : isLight ? "hover:bg-slate-200 text-black hover:text-rose-700" : "hover:bg-white/10 text-slate-400 hover:text-rose-300"
          }`}
        >
          <ThumbsDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => handleRegenerate(index)}
          disabled={loading}
          title="Regenerate response"
          aria-label="Regenerate response"
          className={`p-1.5 rounded-lg disabled:opacity-40 transition-colors cursor-pointer ${
            isLight ? "hover:bg-slate-200 text-black hover:text-violet-700" : "hover:bg-white/10 text-slate-400 hover:text-cyan-300"
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        {msg.text && (
          <button
            type="button"
            onClick={() => toggleSpeakMessage(msg.text, index)}
            title={speakingIndex === index ? "Stop reading aloud" : "Listen to response"}
            aria-label={speakingIndex === index ? "Stop reading aloud" : "Listen to response"}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              speakingIndex === index
                ? isLight
                  ? "bg-violet-100 text-violet-700"
                  : "bg-violet-500/20 text-cyan-300"
                : isLight
                ? "hover:bg-slate-200 text-black hover:text-violet-700"
                : "hover:bg-white/10 text-slate-400 hover:text-cyan-300"
            }`}
          >
            {ttsLoadingIndex === index ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : speakingIndex === index ? (
              <VolumeX className="h-3.5 w-3.5 animate-pulse" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        )}
        {msg.text && (
          <button
            type="button"
            onClick={() => shareSingleMessage(msg.text, index)}
            title="Share response"
            aria-label="Share response"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLight ? "hover:bg-slate-200 text-black hover:text-violet-700" : "hover:bg-white/10 text-slate-400 hover:text-cyan-300"
            }`}
          >
            {sharedIndex === index ? (
              <Check className={`h-3.5 w-3.5 ${isLight ? "text-emerald-600" : "text-emerald-400"}`} />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
      {msg.feedback && (
        <span className={`text-[10px] pr-1 ${isLight ? "text-slate-700" : "text-slate-400"}`}>
          {msg.feedback === "up" ? "Thanks for the feedback!" : "Thanks, we'll improve."}
        </span>
      )}
    </div>
  )}
            </div>
            )}
            {msg.role === "user" && editingUserIdx !== index && (
              <div className="mt-1 flex items-center justify-end gap-1 pr-1">
                {msg.text && (
                  <button
                    type="button"
                    onClick={() => copyMessage(msg.text, index)}
                    title="Copy message"
                    aria-label="Copy message"
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      isLight
                        ? "hover:bg-slate-200/80 text-slate-700 hover:text-black"
                        : "hover:bg-white/10 text-slate-400 hover:text-white"
                    }`}
                  >
                    {copiedIndex === index ? (
                      <Check className={`h-3.5 w-3.5 ${isLight ? "text-emerald-600" : "text-emerald-400"}`} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingUserIdx(index);
                    setEditingUserText(msg.text || "");
                  }}
                  disabled={loading}
                  title="Edit message"
                  aria-label="Edit message"
                  className={`p-1.5 rounded-lg disabled:opacity-40 transition-colors cursor-pointer ${
                    isLight
                      ? "hover:bg-slate-200/80 text-slate-700 hover:text-violet-700"
                      : "hover:bg-white/10 text-slate-400 hover:text-cyan-300"
                  }`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteMessageTargetIdx(index)}
                  disabled={loading}
                  title="Delete message"
                  aria-label="Delete message"
                  className={`p-1.5 rounded-lg disabled:opacity-40 transition-colors cursor-pointer ${
                    isLight
                      ? "hover:bg-rose-100 text-slate-700 hover:text-rose-600"
                      : "hover:bg-rose-500/15 text-slate-400 hover:text-rose-400"
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}

        <div ref={messagesEndRef} />
        {loading && (
  <div className="flex items-start cx-fade-up">
    <div className={`border rounded-2xl rounded-tl-sm px-4 py-3 min-w-[260px] max-w-[88%] ${
      isLight
        ? "bg-white border-indigo-500/30 shadow-md"
        : "bg-[#0c1324]/95 border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
    }`}>
      <div className="flex items-center justify-between gap-4 mb-2">
        <div className="flex items-center gap-2">
          <Loader2 className={`h-3.5 w-3.5 animate-spin ${isLight ? "text-violet-600" : "text-violet-400"}`} />
          <span className={`text-xs font-semibold ${isLight ? "text-violet-800" : "text-violet-200"}`}>
            AlbaByte Thinking
          </span>
        </div>
        <span className={`text-[11px] font-mono ${isLight ? "text-violet-700" : "text-cyan-300"}`}>
          {(thinkingElapsedMs / 1000).toFixed(1)}s
        </span>
      </div>
      <div className={`space-y-1.5 pl-1 border-l ${isLight ? "border-violet-300" : "border-violet-500/30"}`}>
        {liveSteps.length === 0 ? (
          <div className={`flex items-center gap-2 text-[11px] pl-2 ${isLight ? "text-slate-700" : "text-slate-400"}`}>
            <span className="cx-dot" />
            Connecting to AlbaByte brain...
          </div>
        ) : (
          liveSteps.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 text-[11px] pl-2">
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                {s.status === "done" ? (
                  <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                ) : (
                  <Loader2 className="h-3 w-3 text-cyan-400 animate-spin shrink-0" />
                )}
                <span className={s.status === "done" ? (isLight ? "text-slate-700 truncate" : "text-slate-400 truncate") : (isLight ? "text-black font-medium truncate" : "text-slate-100 font-medium truncate")}>
                  {s.label}
                </span>
              </span>
              {s.durationMs !== undefined && (
                <span className="text-slate-500 font-mono shrink-0">
                  {(s.durationMs / 1000).toFixed(1)}s
                </span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  </div>
)}
        </div>
      </div>

      {/* Input Area */}
      <div className={`shrink-0 relative z-10 pt-1.5 px-3 sm:px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${
        messages.length === 0 && !projectWorkspaceOpen && isFullScreen
          ? "md:pb-3"
          : isFullScreen
          ? "md:pb-7"
          : ""
      }`}>
        <div className={isFullScreen ? (messages.length === 0 && !projectWorkspaceOpen ? "md:max-w-2xl mx-auto w-full" : "md:max-w-xl mx-auto w-full") : ""}>

        {transcribing && (
          <div className={`text-xs mb-2 pl-1 flex items-center gap-2 ${isLight ? "text-violet-700" : "text-violet-300"}`}>
            <span className="h-2 w-2 rounded-full bg-violet-400 animate-pulse shrink-0" />
            <span>Refining &amp; understanding your voice...</span>
          </div>
        )}

        {voiceError && (
          <div className="text-amber-300 text-xs mb-2 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-1.5">
            {voiceError}
          </div>
        )}

        {showScrollButton && (
  <button
    onClick={scrollToBottom}
    aria-label="Scroll to bottom"
    className="
      absolute
      bottom-24
      right-6
      w-9
      h-9
      rounded-full
      bg-[#121a2e]/90
      backdrop-blur-md
      border border-white/10
      hover:border-violet-500/50
      text-slate-200
      shadow-lg
      flex
      items-center
      justify-center
      z-50
      transition-colors
    "
  >
    <ArrowDown className="h-4 w-4" />
  </button>
)}

        {selectedFiles.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {selectedFiles.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className={`flex items-center justify-between gap-2 border rounded-xl px-2.5 py-1.5 max-w-full ${
                  isLight
                    ? "bg-white border-indigo-500/30 shadow-sm"
                    : "bg-white/[0.05] border-violet-500/35"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {f.previewUrl ? (
                    <img
                      src={f.previewUrl}
                      alt={f.name}
                      className={`w-8 h-8 rounded-lg object-cover border shrink-0 ${
                        isLight ? "border-indigo-500/25" : "border-white/15"
                      }`}
                    />
                  ) : (
                    <div className={`p-1.5 rounded-lg shrink-0 ${
                      isLight ? "bg-violet-100 text-violet-700" : "bg-violet-500/20 text-cyan-300"
                    }`}>
                      <FileText className="h-3.5 w-3.5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className={`text-xs font-medium truncate max-w-[160px] ${isLight ? "text-black" : "text-white"}`}>{f.name}</div>
                    <div className={`text-[10px] truncate max-w-[160px] ${isLight ? "text-slate-700" : "text-slate-400"}`}>{f.mimeType}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                  title="Remove file"
                  aria-label="Remove file"
                  className={`p-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
                    isLight ? "hover:bg-slate-100 text-slate-700 hover:text-black" : "hover:bg-white/10 text-slate-400 hover:text-white"
                  }`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Composer */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const files = Array.from(e.dataTransfer.files || []);
            for (const f of files.slice(0, 6)) processUploadedFile(f);
          }}
          className={`border focus-within:border-violet-500/50 transition-colors rounded-3xl px-2 py-1.5 flex items-center gap-1.5 ${
            isLight
              ? "bg-white border-indigo-500/30 shadow-sm focus-within:shadow-[0_0_24px_-6px_rgba(139,92,246,0.25)]"
              : "bg-[#0d1426]/90 border-violet-500/35 focus-within:shadow-[0_0_28px_-6px_rgba(139,92,246,0.45)]"
          } ${
            isFullScreen ? "md:px-2.5 md:py-1.5 md:gap-2" : ""
          }`}
        >
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={photosInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.txt,.csv,.json,.md,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf,text/*,image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <div data-corex-menu className="relative shrink-0">
            {showPlusMenu && (
              <div
                className={`absolute left-0 bottom-full mb-2 w-48 rounded-2xl border p-1.5 shadow-2xl z-50 text-xs backdrop-blur-xl ${
                  isLight
                    ? "bg-white border-indigo-500/30 text-slate-900"
                    : "bg-[#141926]/95 border-white/15 text-slate-100"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowPlusMenu(false);
                    cameraInputRef.current?.click();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                    isLight ? "hover:bg-violet-50 text-slate-900" : "hover:bg-white/10 text-slate-100"
                  }`}
                >
                  <Camera className="h-4 w-4 text-cyan-400" />
                  <span>Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPlusMenu(false);
                    photosInputRef.current?.click();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                    isLight ? "hover:bg-violet-50 text-slate-900" : "hover:bg-white/10 text-slate-100"
                  }`}
                >
                  <ImageIcon className="h-4 w-4 text-violet-400" />
                  <span>Photos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPlusMenu(false);
                    fileInputRef.current?.click();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                    isLight ? "hover:bg-violet-50 text-slate-900" : "hover:bg-white/10 text-slate-100"
                  }`}
                >
                  <FolderOpen className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Files</span>
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowPlusMenu((p) => !p)}
              title="Add Camera, Photos or Files"
              aria-label="Add Camera, Photos or Files"
              className={`w-10 h-10 shrink-0 rounded-xl transition-colors flex items-center justify-center cursor-pointer ${
                isLight ? "text-black hover:text-violet-700 hover:bg-slate-100" : "text-slate-300 hover:text-cyan-300 hover:bg-white/5"
              }`}
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) =>
              setInput(e.target.value)
            }
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              setInput((e.target as HTMLTextAreaElement).value);
            }}
            onFocus={() => {
              if (isFullScreen && typeof window !== "undefined") {
                requestAnimationFrame(() => {
                  if (window.scrollY !== 0 || window.scrollX !== 0) {
                    window.scrollTo(0, 0);
                  }
                  if (isNearBottomRef.current && messagesContainerRef.current) {
                    messagesContainerRef.current.scrollTop =
                      messagesContainerRef.current.scrollHeight;
                  }
                });
              }
            }}
            onPaste={(e) => {
              const items = e.clipboardData?.items;
              if (!items) return;
              for (let i = 0; i < items.length; i++) {
                if (items[i].type.startsWith("image/")) {
                  const file = items[i].getAsFile();
                  if (file) processUploadedFile(file);
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !isComposingRef.current) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              listening
                ? "Listening... speak now"
                : temporaryMode
                ? "Ask AlbaByte (temporary)..."
                : "Ask AlbaByte..."
            }
            autoComplete="on"
            autoCapitalize="sentences"
            autoCorrect="on"
            spellCheck={true}
            enterKeyHint="send"
            inputMode="text"
            className={`flex-1 min-w-0 min-h-[40px] bg-transparent px-1.5 py-2 text-sm outline-none resize-none max-h-36 overflow-y-auto leading-6 ${
              isLight
                ? "text-black placeholder:text-slate-700 placeholder:opacity-100"
                : "text-white placeholder:text-slate-400"
            }`}
          />

          <button
            type="button"
            onClick={startListening}
            disabled={transcribing}
            title={
              listening
                ? "Stop listening"
                : transcribing
                ? "Refining & understanding your voice..."
                : "Start voice typing"
            }
            aria-label={
              listening
                ? "Stop listening"
                : transcribing
                ? "Refining voice"
                : "Start voice typing"
            }
            className={`w-10 h-10 shrink-0 rounded-xl transition-all flex items-center justify-center cursor-pointer ${
              listening
                ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/40"
                : transcribing
                ? "bg-violet-500/20 text-violet-300 ring-1 ring-violet-500/40"
                : isLight
                ? "text-black hover:text-violet-700 hover:bg-slate-100"
                : "text-slate-400 hover:text-violet-300 hover:bg-white/5"
            }`}
          >
            <Mic className={`h-[18px] w-[18px] ${listening || transcribing ? "animate-pulse" : ""}`} />
          </button>
          {loading ? (
            <button
              type="button"
              onClick={abortActiveRequest}
              title="Stop generating"
              aria-label="Stop generating"
              className="w-10 h-10 shrink-0 bg-gradient-to-r from-rose-600 to-red-500 hover:scale-105 active:scale-95 transition-all rounded-xl flex items-center justify-center cursor-pointer shadow-md shadow-rose-950/40"
            >
              <Square className="h-4 w-4 fill-white text-white" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSend}
              disabled={(!input.trim() && selectedFiles.length === 0) || listening || transcribing}
              title="Send message"
              aria-label="Send message"
              className={`cx-shimmer w-10 h-10 shrink-0 bg-gradient-to-r from-violet-600 to-cyan-500 hover:scale-105 active:scale-95 disabled:hover:scale-100 transition-all rounded-xl flex items-center justify-center cursor-pointer disabled:cursor-default ${
                isLight ? "shadow-sm disabled:opacity-75" : "disabled:opacity-55"
              }`}
            >
              <Send className="h-[18px] w-[18px] text-white" />
            </button>
          )}
        </div>
        </div>
      </div>
      {messages.length === 0 && !projectWorkspaceOpen && isFullScreen && (
        <div className="hidden md:block flex-1 min-h-[16px] pointer-events-none" aria-hidden="true" />
      )}
      </div>

      {activePreviewItem && (
        <FilePreviewModal item={activePreviewItem} onClose={closeFilePreview} />
      )}

      {shareSheetData && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4"
          onClick={() => setShareSheetData(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0c1324] border border-white/10 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-cyan-300">
                  <Share2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Share Response</h3>
                  <p className="text-[11px] text-slate-400">Choose how you want to share</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareSheetData(null)}
                aria-label="Close share sheet"
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] px-3 py-2 text-xs text-slate-300 line-clamp-3 break-words">
              {shareSheetData.text}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(shareSheetData.text)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  setSharedIndex(shareSheetData.idx);
                  setTimeout(() => setSharedIndex(null), 1600);
                  setShareSheetData(null);
                }}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors"
              >
                <span>WhatsApp</span>
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent("https://corex-ai-kappa.vercel.app")}&text=${encodeURIComponent(shareSheetData.text)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  setSharedIndex(shareSheetData.idx);
                  setTimeout(() => setSharedIndex(null), 1600);
                  setShareSheetData(null);
                }}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-semibold transition-colors"
              >
                <span>Telegram</span>
              </a>
              <a
                href={`mailto:?subject=${encodeURIComponent("AlbaByte Response")}&body=${encodeURIComponent(shareSheetData.text)}`}
                onClick={() => {
                  setSharedIndex(shareSheetData.idx);
                  setTimeout(() => setSharedIndex(null), 1600);
                  setShareSheetData(null);
                }}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 text-xs font-semibold transition-colors"
              >
                <span>Email</span>
              </a>
              <a
                href={`sms:?body=${encodeURIComponent(shareSheetData.text)}`}
                onClick={() => {
                  setSharedIndex(shareSheetData.idx);
                  setTimeout(() => setSharedIndex(null), 1600);
                  setShareSheetData(null);
                }}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition-colors"
              >
                <span>SMS / Message</span>
              </a>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextReliable(shareSheetData.text);
                  if (ok) {
                    setShareSheetCopied(true);
                    setSharedIndex(shareSheetData.idx);
                    setTimeout(() => {
                      setSharedIndex(null);
                      setShareSheetData(null);
                    }, 900);
                  }
                }}
                className="flex-1 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-xs font-semibold cursor-pointer hover:opacity-95 transition-opacity"
              >
                {shareSheetCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{shareSheetCopied ? "Copied!" : "Copy Text"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShareSheetData(null);
                  setShowShareExport(true);
                }}
                className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-medium cursor-pointer transition-colors"
              >
                Full Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteMessageTargetIdx !== null && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDeleteMessageTargetIdx(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#0c1324] border border-white/10 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Delete message?</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  This message will be removed from the conversation.
                </p>
              </div>
            </div>
            {messages[deleteMessageTargetIdx]?.text && (
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] px-3 py-2 text-xs text-slate-300 line-clamp-3 break-words">
                {messages[deleteMessageTargetIdx].text}
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteMessageTargetIdx(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-white/[0.06] hover:bg-white/10 text-slate-200 border border-white/10 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteUserMessage}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <PromptLibraryModal
        open={showPromptLibrary}
        onClose={() => setShowPromptLibrary(false)}
        token={corebaseToken || (typeof window !== "undefined" ? localStorage.getItem("corebase_token") || "" : "")}
        onUsePrompt={(content) => {
          setInput((prev) => (prev ? `${prev}\n${content}` : content));
          setTimeout(() => inputRef.current?.focus(), 60);
        }}
      />

      <ShareExportModal
        open={showShareExport}
        onClose={() => setShowShareExport(false)}
        token={corebaseToken || (typeof window !== "undefined" ? localStorage.getItem("corebase_token") || "" : "")}
        chatId={activeChatId}
        title={chats.find((c) => c.id === activeChatId)?.title || "AlbaByte Conversation"}
        messages={messages.map((m) => ({ role: m.role, text: m.text }))}
      />

      {lightboxImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-[94vw] max-h-[90vh] flex flex-col items-center gap-3"
            >
              <div className="w-full flex items-center justify-between gap-3 px-1">
                <span className="text-xs sm:text-sm font-semibold text-white truncate max-w-[70vw]">
                  {lightboxImage.name}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  title="Close preview"
                  aria-label="Close preview"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="rounded-2xl overflow-auto border border-white/20 bg-[#060a14] shadow-2xl max-w-[92vw] max-h-[82vh] flex items-center justify-center p-2">
                <img
                  src={lightboxImage.url}
                  alt={lightboxImage.name}
                  className="max-w-[88vw] max-h-[78vh] w-auto h-auto object-contain"
                />
              </div>
            </div>
          </div>,
          document.body
        )}

      {activeAdminModal && (
        <div
          onClick={() => setActiveAdminModal(null)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0d1426] border border-white/15 p-5 shadow-2xl text-white"
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
              <h2 className="text-base font-bold flex items-center gap-2">
                {activeAdminModal === "profile" && <><UserCircle className="h-5 w-5 text-cyan-300" /> My Profile</>}
                {activeAdminModal === "settings" && <><Settings className="h-5 w-5 text-violet-300" /> AlbaByte Settings</>}
                {activeAdminModal === "help" && <><LifeBuoy className="h-5 w-5 text-emerald-300" /> AlbaByte Help Center</>}
                {activeAdminModal === "switch_account" && <><ArrowLeftRight className="h-5 w-5 text-cyan-300" /> Switch Account</>}
              </h2>
              <button
                type="button"
                onClick={() => setActiveAdminModal(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeAdminModal === "switch_account" && (
              <div className="space-y-4 text-xs">
                {savedAccounts.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      Saved Accounts
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {savedAccounts.map((acc) => {
                        const isCurrent = corebaseUser?.email?.toLowerCase() === acc.email.toLowerCase();
                        return (
                          <button
                            key={acc.email}
                            type="button"
                            onClick={() => applyAccountSession(acc)}
                            className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              isCurrent
                                ? "bg-violet-500/20 border-violet-500/40"
                                : "bg-white/[0.04] hover:bg-white/[0.08] border-white/10"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-[11px] font-bold text-white shrink-0">
                                {acc.email[0].toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-white truncate">{acc.full_name}</div>
                                <div className="text-[10px] text-slate-400 truncate">{acc.email}</div>
                              </div>
                            </div>
                            {isCurrent && (
                              <span className="text-[10px] font-semibold text-emerald-400 shrink-0">Active</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSwitchAccountLogin} className="space-y-2.5 pt-2 border-t border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Sign in to another account
                  </div>
                  {switchError && (
                    <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-red-300">
                      {switchError}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    placeholder="Email or mobile number"
                    value={switchEmail}
                    onChange={(e) => setSwitchEmail(e.target.value)}
                    className="w-full bg-white/[0.04] border border-white/10 focus:border-violet-500/50 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <input
                    type="password"
                    required
                    placeholder="Password"
                    value={switchPassword}
                    onChange={(e) => setSwitchPassword(e.target.value)}
                    className="w-full bg-white/[0.04] border border-white/10 focus:border-violet-500/50 rounded-xl px-3 py-2 text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={switchLoading}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  >
                    {switchLoading ? "Switching..." : "Sign In & Switch"}
                  </button>
                </form>

                <div className="text-center pt-1">
                  <Link
                    href="/signup"
                    onClick={() => setActiveAdminModal(null)}
                    className="text-cyan-300 hover:text-cyan-200 font-medium"
                  >
                    + Create a new AlbaByte account
                  </Link>
                </div>
              </div>
            )}

            {activeAdminModal === "profile" && (
              <div className="space-y-3 text-xs">
                <input
                  ref={profilePhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleProfilePhotoSelected}
                  className="hidden"
                />
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <button
                    type="button"
                    onClick={() => profilePhotoInputRef.current?.click()}
                    title="Change profile photo"
                    aria-label="Change profile photo"
                    className="relative w-12 h-12 rounded-full overflow-hidden bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-base font-bold text-white shrink-0 ring-2 ring-violet-500/40 cursor-pointer group"
                  >
                    {userAvatarUrl ? (
                      <img src={userAvatarUrl} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      userAvatarInitial
                    )}
                    <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Camera className="h-4 w-4 text-white" />
                    </span>
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">{corebaseUser?.full_name || "Guest"}</div>
                    <div className="text-slate-400 truncate">{corebaseUser?.email || "Not signed in"}</div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <button
                        type="button"
                        onClick={() => profilePhotoInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/35 text-violet-200 text-[11px] font-medium cursor-pointer transition-colors"
                      >
                        <Camera className="h-3 w-3" />
                        {userAvatarUrl ? "Change Photo" : "Upload Photo"}
                      </button>
                      {userAvatarUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveProfilePhoto}
                          className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-300 text-[11px] cursor-pointer transition-colors"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="text-slate-400">Status</span>
                  <span className={corebaseToken ? "text-emerald-400 font-medium" : "text-amber-300"}>
                    {corebaseToken ? "Signed in" : "Guest mode"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowSidebarMenu(false);
                    setSwitchError(null);
                    setActiveAdminModal("switch_account");
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-cyan-300 cursor-pointer"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  Switch Account
                </button>
                {corebaseToken ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAdminModal(null);
                      handleLogout();
                    }}
                    className="w-full py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 hover:bg-red-500/25 font-semibold cursor-pointer"
                  >
                    Sign Out
                  </button>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setActiveAdminModal(null)}
                    className="block w-full text-center py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 font-semibold text-white hover:opacity-95"
                  >
                    Sign In / Create Account
                  </Link>
                )}
              </div>
            )}

            {activeAdminModal === "settings" && (
              <div className="space-y-3 text-xs max-h-[65vh] overflow-y-auto pr-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Appearance</div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <div className="flex items-center gap-2">
                    {isLight ? (
                      <Sun className="h-4 w-4 text-amber-300" />
                    ) : (
                      <Moon className="h-4 w-4 text-violet-300" />
                    )}
                    <span>Theme</span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleCorexTheme}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-500/40 text-violet-200 hover:bg-violet-500/30 font-medium cursor-pointer"
                  >
                    {isLight ? (
                      <>
                        <Sun className="h-3.5 w-3.5 text-amber-300" />
                        Light Mode
                      </>
                    ) : (
                      <>
                        <Moon className="h-3.5 w-3.5 text-cyan-300" />
                        Dark Mode
                      </>
                    )}
                  </button>
                </div>

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pt-1">Voice & Audio</div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <div>
                    <div className="font-medium text-white">Voice Input & Smart Autocorrect</div>
                    <div className="text-[11px] text-slate-400">English, Hindi & Hinglish live transcription</div>
                  </div>
                  <span className="text-emerald-400 font-semibold">Enabled</span>
                </div>

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pt-1">Data Privacy</div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <div>
                    <div className="font-medium text-white">Saved Chats ({chats.length})</div>
                    <div className="text-[11px] text-slate-400">Synced securely across Web, Android & iOS</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!window.confirm("Clear all saved chats? This cannot be undone.")) return;
                      setChats([]);
                      persistChatsList([]);
                      resetChat();
                      setActiveAdminModal(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 hover:bg-red-500/25 cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pt-1">Notifications</div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <div>
                    <div className="font-medium text-white">Task & Response Alerts</div>
                    <div className="text-[11px] text-slate-400">In-app status notifications for long tasks</div>
                  </div>
                  <span className="text-cyan-300 font-semibold">Active</span>
                </div>

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pt-1">Keyboard Shortcuts</div>
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5 text-[11px] text-slate-300">
                  <div className="flex justify-between"><span>Send message</span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">Enter</kbd></div>
                  <div className="flex justify-between"><span>New line</span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">Shift + Enter</kbd></div>
                  <div className="flex justify-between"><span>Chat actions (Desktop / Mobile)</span><kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono">Right-click / Long-press</kbd></div>
                </div>
              </div>
            )}

            {activeAdminModal === "help" && (
              <div className="space-y-2.5 text-xs text-slate-300">
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5">
                  <div className="font-semibold text-white">AlbaByte Capabilities</div>
                  <div>• Study, Coding, Debugging & Deep Web Research</div>
                  <div>• Generate PDFs, Word Docs, PPT Slides, CSV & Images</div>
                  <div>• Voice Input & Multi-File Upload (PDF, Excel, Word, Images)</div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
                  <div className="font-semibold text-white">Chat Menu Shortcuts</div>
                  <div>• Pin / Unpin (`P`), Rename (`R`), Archive (`A`), Lock & Projects</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAdminModal(null);
                    sendMessage("What can you help me with today?");
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 font-semibold text-white hover:opacity-95 cursor-pointer"
                >
                  Ask AlbaByte for Help
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {newProjectModalOpen && (
        <div
          onClick={() => setNewProjectModalOpen(false)}
          className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              void createProject(newProjectName, newProjectDesc);
            }}
            className="w-full max-w-md rounded-2xl bg-[#0c1324] border border-white/15 p-5 shadow-2xl space-y-4 text-slate-200"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderPlus className="h-5 w-5 text-violet-400" />
                <h3 className="text-base font-bold text-white">Create New Project</h3>
              </div>
              <button
                type="button"
                onClick={() => setNewProjectModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Project Name
                </label>
                <input
                  autoFocus
                  required
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. AlbaByte Product Launch"
                  className="w-full rounded-xl bg-white/[0.04] border border-white/15 focus:border-violet-500/60 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Project Instructions / Goal (Optional)
                </label>
                <textarea
                  rows={2}
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  placeholder="Describe what you're building or researching in this project..."
                  className="w-full rounded-xl bg-white/[0.04] border border-white/15 focus:border-violet-500/60 px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none resize-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setNewProjectModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newProjectName.trim()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet-600 to-cyan-500 text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {showEmailEditor && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">

          <div className="bg-slate-900 w-[700px] rounded-2xl p-6 border border-cyan-800">

            <h2 className="text-white text-xl font-bold mb-4">
              Edit Email
            </h2>

            <input
              value={editingEmail.to}
              readOnly
              className="w-full mb-3 p-3 rounded-lg bg-slate-800 text-white"
            />

            <input
              value={editingEmail.subject}
              onChange={(e) =>
                setEditingEmail({
                  ...editingEmail,
                  subject: e.target.value,
                })
              }
              className="w-full mb-3 p-3 rounded-lg bg-slate-800 text-white"
            />

            <textarea
              rows={15}
              value={editingEmail.body}
              onChange={(e) =>
                setEditingEmail({
                  ...editingEmail,
                  body: e.target.value,
                })
              }
              className="w-full p-3 rounded-lg bg-slate-800 text-white"
            />

            <div className="flex gap-3 mt-4">
              <button
                onClick={async () => {

                  await sendEmailFromPreview(
                  editingEmail.to,
                  editingEmail.subject,
                  editingEmail.body
                );

                 setShowEmailEditor(false);
               }}
                className="bg-green-600 px-5 py-2 rounded-xl text-white"
              >
                Send
              </button>

              <button
                onClick={() => setShowEmailEditor(false)}
                className="bg-red-600 px-5 py-2 rounded-xl text-white"
              >
                Close
              </button>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}