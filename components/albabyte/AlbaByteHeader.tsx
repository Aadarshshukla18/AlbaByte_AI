"use client";

import React from "react";
import Image from "next/image";
import { PanelLeft, Eye, EyeOff, Plus, Share2 } from "lucide-react";

type Props = {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  temporaryMode: boolean;
  onToggleTemporaryMode: () => void;
  onNewChat: () => void;
  onShareChat?: () => void;
  canShare?: boolean;
};

export default function AlbaByteHeader({
  sidebarOpen,
  onToggleSidebar,
  temporaryMode,
  onToggleTemporaryMode,
  onNewChat,
  onShareChat,
  canShare = false,
}: Props) {
  return (
    <header className="shrink-0 relative z-30 flex items-center justify-between px-3 sm:px-4 py-2.5 border-b border-white/[0.08] bg-[#060a14]/95 backdrop-blur-md">
      {/* Left: Sidebar Toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? "Close sidebar" : "Open sidebar"}
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
          className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-200 hover:text-white transition-all cursor-pointer"
        >
          <PanelLeft className="h-[18px] w-[18px]" />
        </button>
      </div>

      {/* Center: AlbaByte Branding */}
      <div className="flex items-center gap-2.5 select-none pointer-events-none">
        <div className="relative w-6 h-6 rounded-lg overflow-hidden ring-1 ring-violet-500/40">
          <Image
            src="/albabyte-logo.jpg"
            alt="AlbaByte Logo"
            fill
            className="object-cover"
          />
        </div>
        <span className="font-bold text-sm sm:text-base text-white tracking-tight">
          AlbaByte
        </span>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        {canShare && onShareChat && (
          <button
            type="button"
            onClick={onShareChat}
            title="Share conversation"
            aria-label="Share conversation"
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-200 hover:text-white transition-all cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
          </button>
        )}

        {/* Temporary Chat Eye Icon (Strictly Preserved) */}
        <button
          type="button"
          onClick={onToggleTemporaryMode}
          title={temporaryMode ? "Exit temporary chat" : "Turn on temporary chat"}
          aria-label="Toggle temporary chat"
          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            temporaryMode
              ? "bg-amber-500/15 border border-amber-500/40 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.25)]"
              : "bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-400 hover:text-slate-200"
          }`}
        >
          {temporaryMode ? (
            <EyeOff className="h-[18px] w-[18px] text-amber-300" />
          ) : (
            <Eye className="h-[18px] w-[18px]" />
          )}
        </button>

        {/* New Chat (+) Button */}
        <button
          type="button"
          onClick={onNewChat}
          title="Start new chat"
          aria-label="Start new chat"
          className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-200 hover:text-white transition-all cursor-pointer"
        >
          <Plus className="h-[18px] w-[18px]" />
        </button>
      </div>
    </header>
  );
}
