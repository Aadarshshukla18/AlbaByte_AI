"use client";

import React, { useRef, useState, useEffect } from "react";
import {
  Plus,
  Send,
  Square,
  Mic,
  Camera,
  Image as ImageIcon,
  FolderOpen,
  Paperclip,
  X as CloseIcon,
} from "lucide-react";
import { AttachmentItem } from "@albabyte/shared";

type Props = {
  input: string;
  onChangeInput: (val: string) => void;
  onSend: () => void;
  generating: boolean;
  onStop: () => void;
  attachments: AttachmentItem[];
  onRemoveAttachment: (idx: number) => void;
  onAddAttachments: (files: File[]) => void;
  listening: boolean;
  onToggleVoice: () => void;
  temporaryMode: boolean;
};

export default function AlbaByteComposer({
  input,
  onChangeInput,
  onSend,
  generating,
  onStop,
  attachments,
  onRemoveAttachment,
  onAddAttachments,
  listening,
  onToggleVoice,
  temporaryMode,
}: Props) {
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const photosInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const plusMenuRef = useRef<HTMLDivElement | null>(null);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "42px";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  // Click outside plus menu
  useEffect(() => {
    if (!showPlusMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setShowPlusMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showPlusMenu]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddAttachments(Array.from(e.target.files));
      e.target.value = "";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if ((input.trim() || attachments.length > 0) && !generating) {
        onSend();
      }
    }
  };

  return (
    <div className="shrink-0 relative z-20 px-3 sm:px-4 py-2 border-t border-white/[0.08] bg-[#060a14]/90 backdrop-blur-md">
      {/* Attachment Chips Bar */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2 max-w-4xl mx-auto">
          {attachments.map((att, idx) => (
            <div
              key={`${att.name}-${idx}`}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0c1324] border border-white/10 text-xs text-slate-200"
            >
              <Paperclip className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <span className="truncate max-w-[180px] font-medium">{att.name}</span>
              <button
                type="button"
                onClick={() => onRemoveAttachment(idx)}
                title="Remove attachment"
                className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Main Composer Box */}
      <div className="max-w-4xl mx-auto flex items-end gap-2 p-1.5 rounded-2xl bg-[#0c1324] border border-white/[0.12] focus-within:border-violet-500/50 focus-within:shadow-[0_0_24px_rgba(139,92,246,0.25)] transition-all">
        {/* Hidden File Inputs */}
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
          ref={filesInputRef}
          type="file"
          multiple
          accept=".pdf,.txt,.csv,.json,.md,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf,text/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* 1. Plus (+) Attachment Button & Popup */}
        <div ref={plusMenuRef} className="relative shrink-0">
          {showPlusMenu && (
            <div className="absolute left-0 bottom-full mb-2 w-48 rounded-2xl bg-[#141926] border border-white/15 p-1.5 shadow-2xl z-50 text-xs backdrop-blur-xl animate-scaleUp">
              <button
                type="button"
                onClick={() => {
                  setShowPlusMenu(false);
                  cameraInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/10 text-slate-100 transition-colors cursor-pointer"
              >
                <Camera className="h-4 w-4 text-cyan-400" />
                <span className="font-medium">Camera</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPlusMenu(false);
                  photosInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/10 text-slate-100 transition-colors cursor-pointer"
              >
                <ImageIcon className="h-4 w-4 text-violet-400" />
                <span className="font-medium">Photos</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPlusMenu(false);
                  filesInputRef.current?.click();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/10 text-slate-100 transition-colors cursor-pointer"
              >
                <FolderOpen className="h-4 w-4 text-emerald-400" />
                <span className="font-medium">Files</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowPlusMenu((p) => !p)}
            title="Attach documents, images, or files"
            aria-label="Add attachment"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* 2. Text Input Area */}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => onChangeInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            listening
              ? "Listening... speak now"
              : temporaryMode
              ? "Ask AlbaByte (temporary)..."
              : "Ask AlbaByte..."
          }
          rows={1}
          autoComplete="on"
          autoCorrect="on"
          spellCheck={true}
          className="flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder-slate-500 outline-none resize-none leading-relaxed min-h-[42px] max-h-40 overflow-y-auto"
        />

        {/* 3. Microphone Button */}
        <button
          type="button"
          onClick={onToggleVoice}
          title={listening ? "Stop voice recognition" : "Live voice typing"}
          aria-label="Voice input"
          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            listening
              ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/50 animate-pulse"
              : "text-slate-400 hover:text-white hover:bg-white/[0.08]"
          }`}
        >
          <Mic className="h-[18px] w-[18px]" />
        </button>

        {/* 4. Send / Stop Button */}
        {generating ? (
          <button
            type="button"
            onClick={onStop}
            title="Stop generating"
            aria-label="Stop generating"
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 ring-1 ring-rose-500/40 transition-all cursor-pointer"
          >
            <Square className="h-4 w-4 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSend}
            disabled={!input.trim() && attachments.length === 0}
            title="Send message"
            aria-label="Send message"
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-r from-violet-600 to-cyan-500 text-white disabled:opacity-40 hover:scale-[1.03] active:scale-[0.97] transition-all cursor-pointer disabled:cursor-not-allowed shadow-[0_2px_12px_rgba(139,92,246,0.35)]"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
