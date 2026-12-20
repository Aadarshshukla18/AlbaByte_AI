"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import {
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Download,
  EyeOff,
  ThumbsUp,
  ThumbsDown,
  Volume2,
  VolumeX,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

import {
  ChatSessionItem,
  ChatMessageItem,
  ProjectItem,
  AlbaByteUser,
  AttachmentItem,
  smartAutocorrectText,
} from "@albabyte/shared";

import AlbaByteHeader from "./AlbaByteHeader";
import AlbaByteGreeting from "./AlbaByteGreeting";
import AlbaByteComposer from "./AlbaByteComposer";
import AlbaByteSidebar from "./AlbaByteSidebar";
import AlbaByteModals from "./AlbaByteModals";

function makeChatId(): string {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function AlbaByteApp() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [temporaryMode, setTemporaryMode] = useState(false);
  const [chats, setChats] = useState<ChatSessionItem[]>([]);
  const [activeChatId, setActiveChatId] = useState<string>(makeChatId);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [generating, setGenerating] = useState(false);
  const [thinkingElapsedMs, setThinkingElapsedMs] = useState(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const [user, setUser] = useState<AlbaByteUser | null>(null);
  const [activeModal, setActiveModal] = useState<"profile" | "settings" | "help" | "switch" | "logout" | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const speechRecognitionRef = useRef<any>(null);

  // Auto-scroll messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, generating]);

  // Load chats & user from local storage or cloud
  useEffect(() => {
    try {
      const storedUser = localStorage.getItem("albabyte_user") || localStorage.getItem("corebase_user");
      if (storedUser) setUser(JSON.parse(storedUser));
      const storedChats = localStorage.getItem("albabyte_chats_guest") || localStorage.getItem("corex_chats_guest");
      if (storedChats) setChats(JSON.parse(storedChats));
    } catch {}
  }, []);

  // Save chats
  const persistChats = useCallback((next: ChatSessionItem[]) => {
    setChats(next);
    try {
      localStorage.setItem("albabyte_chats_guest", JSON.stringify(next));
    } catch {}
  }, []);

  const handleNewChat = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setGenerating(false);
    setActiveChatId(temporaryMode ? `temp-${Date.now()}` : makeChatId());
    setMessages([]);
    setAttachments([]);
    setInput("");
  };

  const handleSelectChat = (id: string) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    setGenerating(false);
    setTemporaryMode(false);
    const found = chats.find((c) => c.id === id);
    if (found) {
      setActiveChatId(found.id);
      setMessages(found.messages || []);
      setActiveProjectId(found.projectId || null);
    }
  };

  const handlePinChat = (id: string) => {
    const next = chats.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c));
    persistChats(next);
  };

  const handleRenameChat = (id: string, newTitle: string) => {
    const next = chats.map((c) => (c.id === id ? { ...c, title: newTitle, titleSource: "manual" as const } : c));
    persistChats(next);
  };

  const handleArchiveChat = (id: string) => {
    const next = chats.map((c) => (c.id === id ? { ...c, archived: !c.archived } : c));
    persistChats(next);
  };

  const handleLockChat = (id: string) => {
    const next = chats.map((c) => (c.id === id ? { ...c, locked: !c.locked } : c));
    persistChats(next);
  };

  const handleDeleteChat = (id: string) => {
    const next = chats.filter((c) => c.id !== id);
    persistChats(next);
    if (activeChatId === id) handleNewChat();
  };

  const handleAssignChatToProject = (chatId: string, projectId: string | null) => {
    const proj = projects.find((p) => p.id === projectId);
    const next = chats.map((c) =>
      c.id === chatId
        ? { ...c, projectId: proj ? proj.id : undefined, project: proj ? proj.name : undefined }
        : c
    );
    persistChats(next);
  };

  const handleCreateProject = (name: string) => {
    const newProj: ProjectItem = {
      id: `proj-${Date.now()}`,
      name,
      createdAt: Date.now(),
    };
    setProjects((prev) => [...prev, newProj]);
  };

  const handleCopy = (idx: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  const handleToggleVoice = () => {
    if (listening) {
      speechRecognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert("Speech recognition is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-IN";
      const basePrefix = input.trim() ? `${input.trim()} ` : "";

      rec.onresult = (ev: any) => {
        let transcript = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          transcript += ev.results[i][0].transcript;
        }
        setInput(`${basePrefix}${smartAutocorrectText(transcript.trim())}`);
      };

      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);

      speechRecognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const handleSend = async () => {
    if ((!input.trim() && attachments.length === 0) || generating) return;
    const cleanText = smartAutocorrectText(input.trim());
    const userMessage: ChatMessageItem = {
      role: "user",
      text: cleanText,
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setAttachments([]);
    setGenerating(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Stream from /api/corex
    try {
      const res = await fetch("/api/corex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.text,
          })),
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) throw new Error("Streaming error");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = "";

      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "" },
      ]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        assistantText += chunk;
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            text: assistantText,
          };
          return updated;
        });
      }

      // Persist conversation if not temporary
      if (!temporaryMode) {
        setChats((prev) => {
          const existing = prev.find((c) => c.id === activeChatId);
          const finalChat: ChatSessionItem = {
            id: activeChatId,
            title: existing?.title || cleanText.slice(0, 36) || "Conversation",
            messages: [...nextMessages, { role: "assistant", text: assistantText }],
            updatedAt: Date.now(),
          };
          const next = existing
            ? prev.map((c) => (c.id === activeChatId ? finalChat : c))
            : [finalChat, ...prev];
          try {
            localStorage.setItem("albabyte_chats_guest", JSON.stringify(next));
          } catch {}
          return next;
        });
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: "⚠️ Could not connect to AlbaByte. Please check your connection." },
        ]);
      }
    } finally {
      setGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setGenerating(false);
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#060a14] text-slate-100 font-sans">
      {/* Sidebar */}
      <AlbaByteSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => setActiveProjectId(id)}
        onCreateProject={handleCreateProject}
        user={user}
        onOpenProfileMenu={() => setActiveModal("profile")}
        onPinChat={handlePinChat}
        onRenameChat={handleRenameChat}
        onArchiveChat={handleArchiveChat}
        onLockChat={handleLockChat}
        onDeleteChat={handleDeleteChat}
        onAssignChatToProject={handleAssignChatToProject}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        <AlbaByteHeader
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((p) => !p)}
          temporaryMode={temporaryMode}
          onToggleTemporaryMode={() => setTemporaryMode((p) => !p)}
          onNewChat={handleNewChat}
        />

        {/* Temporary Chat Notice Banner (Strictly Preserved) */}
        {temporaryMode && (
          <div className="flex items-center justify-between gap-2 px-4 py-2 bg-amber-500/10 border-b border-amber-500/25 text-amber-300 text-xs shrink-0 select-none">
            <div className="flex items-center gap-2">
              <EyeOff className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Temporary chat: this conversation will not be saved to history or memory.</span>
            </div>
            <button
              type="button"
              onClick={() => setTemporaryMode(false)}
              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 font-semibold transition-colors"
            >
              Exit
            </button>
          </div>
        )}

        {/* Messages or Greeting */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-6 space-y-6 [scrollbar-width:thin] [scrollbar-color:rgba(139,92,246,0.3)_transparent]"
        >
          {messages.length === 0 ? (
            <AlbaByteGreeting />
          ) : (
            <div className="max-w-4xl mx-auto space-y-6">
              {messages.map((m, idx) => {
                const isUser = m.role === "user";
                const isCopied = copiedIdx === idx;
                return (
                  <div
                    key={idx}
                    className={`flex gap-3 sm:gap-4 ${isUser ? "justify-end" : "justify-start"} animate-fadeIn`}
                  >
                    {!isUser && (
                      <div className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-xl overflow-hidden ring-1 ring-violet-500/40 shrink-0 mt-0.5">
                        <Image src="/albabyte-logo.jpg" alt="AlbaByte" fill className="object-cover" />
                      </div>
                    )}
                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 text-white shadow-md rounded-tr-xs"
                          : "bg-[#0c1324] border border-white/10 text-slate-100 rounded-tl-xs shadow-sm"
                      }`}
                    >
                      <div className="prose prose-invert prose-sm max-w-none break-words">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]] as any}
                          rehypePlugins={[[rehypeKatex, { strict: false }]] as any}
                        >
                          {m.text}
                        </ReactMarkdown>
                      </div>

                      {/* Assistant Action Bar */}
                      {!isUser && m.text && (
                        <div className="flex items-center gap-2 mt-3 pt-2 border-t border-white/[0.08] text-xs text-slate-400">
                          <button
                            type="button"
                            onClick={() => handleCopy(idx, m.text)}
                            title="Copy message"
                            className="flex items-center gap-1 hover:text-white transition-colors"
                          >
                            {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{isCopied ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {generating && (
                <div className="flex items-center gap-2 text-xs text-cyan-300 animate-pulse pl-11">
                  <Sparkles className="h-4 w-4 text-cyan-400" />
                  <span>AlbaByte is thinking...</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Composer */}
        <AlbaByteComposer
          input={input}
          onChangeInput={setInput}
          onSend={handleSend}
          generating={generating}
          onStop={handleStop}
          attachments={attachments}
          onRemoveAttachment={(i) => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
          onAddAttachments={(files) => {
            const items: AttachmentItem[] = files.map((f) => ({
              name: f.name,
              size: f.size,
              mimeType: f.type,
            }));
            setAttachments((prev) => [...prev, ...items]);
          }}
          listening={listening}
          onToggleVoice={handleToggleVoice}
          temporaryMode={temporaryMode}
        />
      </div>

      {/* Dedicated Account & Profile Modals */}
      <AlbaByteModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        user={user}
        onLogout={() => {
          localStorage.removeItem("albabyte_user");
          setUser(null);
        }}
      />
    </div>
  );
}
