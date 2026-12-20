"use client";

import React, { useState } from "react";
import {
  X,
  User,
  Settings,
  LifeBuoy,
  LogOut,
  ArrowLeftRight,
  Sun,
  Moon,
  Volume2,
  Shield,
  Bell,
  Keyboard,
  Mail,
  Check,
  Download,
} from "lucide-react";
import { AlbaByteUser } from "@albabyte/shared";

type Props = {
  activeModal: "profile" | "settings" | "help" | "switch" | "logout" | null;
  onClose: () => void;
  user: AlbaByteUser | null;
  onLogout: () => void;
};

export default function AlbaByteModals({
  activeModal,
  onClose,
  user,
  onLogout,
}: Props) {
  const [settingsTab, setSettingsTab] = useState<"appearance" | "voice" | "privacy" | "notifications" | "shortcuts">("appearance");
  const [speechRate, setSpeechRate] = useState(1.0);
  const [autoSpeak, setAutoSpeak] = useState(false);

  if (!activeModal) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-[#0c1324] border border-white/15 p-6 shadow-2xl animate-scaleUp text-slate-100 flex flex-col max-h-[85vh] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            {activeModal === "profile" && <User className="h-5 w-5 text-cyan-400" />}
            {activeModal === "settings" && <Settings className="h-5 w-5 text-violet-400" />}
            {activeModal === "help" && <LifeBuoy className="h-5 w-5 text-emerald-400" />}
            {activeModal === "logout" && <LogOut className="h-5 w-5 text-rose-400" />}
            {activeModal === "switch" && <ArrowLeftRight className="h-5 w-5 text-amber-400" />}
            <h2 className="text-base sm:text-lg font-bold text-white capitalize">
              {activeModal === "settings" ? "AlbaByte Settings" : activeModal === "profile" ? "My Profile" : activeModal === "help" ? "Help Center" : activeModal === "switch" ? "Switch Account" : "Confirm Logout"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 [scrollbar-width:thin]">
          {/* PROFILE MODAL */}
          {activeModal === "profile" && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/10">
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-violet-600 to-cyan-500 flex items-center justify-center text-xl font-bold text-white shadow-md">
                  {(user?.full_name?.[0] || user?.email?.[0] || "U").toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{user?.full_name || "AlbaByte User"}</h3>
                  <p className="text-slate-400 text-xs">{user?.email || "No email registered"}</p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 text-[10px] font-semibold">
                    Free / Pro Plan
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    defaultValue={user?.full_name || ""}
                    placeholder="Your name"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/15 text-white outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    disabled
                    defaultValue={user?.email || ""}
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.02] border border-white/10 text-slate-400 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    defaultValue={user?.phone || ""}
                    placeholder="+91 9876543210"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/15 text-white outline-none focus:border-violet-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS MODAL */}
          {activeModal === "settings" && (
            <div className="space-y-4 text-xs">
              {/* Settings Tabs */}
              <div className="flex border-b border-white/10 pb-2 gap-2 overflow-x-auto text-xs">
                {(["appearance", "voice", "privacy", "notifications", "shortcuts"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSettingsTab(t)}
                    className={`px-3 py-1.5 rounded-xl font-medium capitalize transition-colors ${
                      settingsTab === t
                        ? "bg-violet-600/20 text-cyan-300 border border-violet-500/40"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {settingsTab === "appearance" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                    <div>
                      <div className="font-semibold text-white">Theme Mode</div>
                      <div className="text-[11px] text-slate-400">Dark Navy / AMOLED (Default)</div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-violet-600/30 text-violet-200 border border-violet-500/30 text-[11px] font-semibold">
                      Dark
                    </span>
                  </div>
                </div>
              )}

              {settingsTab === "voice" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                    <div>
                      <div className="font-semibold text-white">Live Voice Typing</div>
                      <div className="text-[11px] text-slate-400">Web Speech API + Gemini AI Speech Transcribe</div>
                    </div>
                    <span className="text-emerald-400 text-xs font-semibold">Enabled</span>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Speech Output Rate ({speechRate}x)
                    </label>
                    <input
                      type="range"
                      min="0.75"
                      max="1.5"
                      step="0.05"
                      value={speechRate}
                      onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>
              )}

              {settingsTab === "privacy" && (
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white">Temporary Chat Isolation</div>
                      <div className="text-[11px] text-slate-400">Never saved to cloud or local storage</div>
                    </div>
                    <span className="text-amber-400 font-semibold text-xs">Active</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white">Data Encryption</div>
                      <div className="text-[11px] text-slate-400">Supabase RLS + HTTPS Transport Encryption</div>
                    </div>
                    <span className="text-emerald-400 font-semibold text-xs">Encrypted</span>
                  </div>
                </div>
              )}

              {settingsTab === "shortcuts" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2 rounded-xl bg-white/[0.03]">
                    <span className="text-slate-300">Send message</span>
                    <kbd className="px-2 py-0.5 rounded bg-white/10 text-white font-mono text-[10px]">Enter</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-xl bg-white/[0.03]">
                    <span className="text-slate-300">New line</span>
                    <kbd className="px-2 py-0.5 rounded bg-white/10 text-white font-mono text-[10px]">Shift + Enter</kbd>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-xl bg-white/[0.03]">
                    <span className="text-slate-300">New chat</span>
                    <kbd className="px-2 py-0.5 rounded bg-white/10 text-white font-mono text-[10px]">Ctrl / Cmd + O</kbd>
                  </div>
                </div>
              )}

              {settingsTab === "notifications" && (
                <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                  <div className="font-semibold text-white">System Notifications</div>
                  <div className="text-[11px] text-slate-400">Receive alerts when long-running AI tasks finish.</div>
                </div>
              )}
            </div>
          )}

          {/* HELP CENTER MODAL */}
          {activeModal === "help" && (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
                <div className="font-semibold text-white mb-1">Frequently Asked Questions</div>
                <div className="space-y-2 text-slate-300 text-[11px]">
                  <div>
                    <strong className="text-cyan-300">Q: How does Temporary Chat work?</strong>
                    <p className="text-slate-400">Temporary chats are completely isolated and vanish immediately when you exit or close the tab.</p>
                  </div>
                  <div>
                    <strong className="text-cyan-300">Q: Can I access my chats on mobile?</strong>
                    <p className="text-slate-400">Yes! Sign in with the same account on the AlbaByte Android or iOS app to sync all chats and projects in real time.</p>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-white">Support & Inquiries</div>
                  <div className="text-[11px] text-slate-400">support@corex-ai.app</div>
                </div>
                <a
                  href="mailto:support@corex-ai.app?subject=AlbaByte%20Support%20Inquiry"
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-semibold"
                >
                  Contact
                </a>
              </div>
            </div>
          )}

          {/* LOGOUT CONFIRMATION */}
          {activeModal === "logout" && (
            <div className="space-y-4 text-xs">
              <p className="text-slate-300 leading-relaxed">
                Are you sure you want to log out of your AlbaByte session? Your synchronized chats, projects, and personal data will remain securely saved on the cloud.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                >
                  Confirm Logout
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {activeModal === "profile" && (
          <div className="pt-3 border-t border-white/10 flex justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-xs font-semibold"
            >
              Save Profile
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
