"use client";

import React, { useState, useMemo, useRef } from "react";
import Image from "next/image";
import {
  Plus,
  Search,
  MessageSquare,
  Pin,
  Pencil,
  Archive,
  Lock,
  Unlock,
  Trash2,
  FolderOpen,
  FolderInput,
  MoreHorizontal,
  FolderPlus,
  X,
  Check,
} from "lucide-react";
import { ChatSessionItem, ProjectItem, AlbaByteUser } from "@albabyte/shared";

type Props = {
  open: boolean;
  onClose: () => void;
  chats: ChatSessionItem[];
  activeChatId: string;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  projects: ProjectItem[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string) => void;
  user: AlbaByteUser | null;
  onOpenProfileMenu: () => void;
  onPinChat: (id: string) => void;
  onRenameChat: (id: string, newTitle: string) => void;
  onArchiveChat: (id: string) => void;
  onLockChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onAssignChatToProject: (chatId: string, projectId: string | null) => void;
};

export default function AlbaByteSidebar({
  open,
  onClose,
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  user,
  onOpenProfileMenu,
  onPinChat,
  onRenameChat,
  onArchiveChat,
  onLockChat,
  onDeleteChat,
  onAssignChatToProject,
}: Props) {
  const [search, setSearch] = useState("");
  const [contextMenuChat, setContextMenuChat] = useState<ChatSessionItem | null>(null);
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [renameModalChat, setRenameModalChat] = useState<ChatSessionItem | null>(null);
  const [renameInput, setRenameInput] = useState("");
  const [projectPickerChat, setProjectPickerChat] = useState<ChatSessionItem | null>(null);
  const [newProjectModal, setNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");

  const needle = search.trim().toLowerCase();

  const pinnedChats = useMemo(
    () =>
      chats.filter(
        (c) =>
          !c.archived &&
          c.pinned &&
          (!needle || c.title.toLowerCase().includes(needle))
      ),
    [chats, needle]
  );

  const recentChats = useMemo(
    () =>
      chats.filter(
        (c) =>
          !c.archived &&
          !c.pinned &&
          (!needle || c.title.toLowerCase().includes(needle))
      ),
    [chats, needle]
  );

  const handleContextMenu = (e: React.MouseEvent, chat: ChatSessionItem) => {
    e.preventDefault();
    setContextMenuChat(chat);
    setContextMenuPos({ x: Math.min(e.clientX, window.innerWidth - 220), y: Math.min(e.clientY, window.innerHeight - 300) });
  };

  const handleChatClick = (chat: ChatSessionItem) => {
    if (chat.locked) {
      if (confirm(`"${chat.title}" is protected with chat lock. Open conversation?`)) {
        onSelectChat(chat.id);
        if (window.innerWidth < 1024) onClose();
      }
      return;
    }
    onSelectChat(chat.id);
    if (window.innerWidth < 1024) onClose();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-72 bg-[#080d1a] border-r border-white/[0.08] flex flex-col transition-transform duration-300 ease-in-out ${
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Header & New Chat */}
        <div className="p-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 select-none">
            <div className="relative w-6 h-6 rounded-lg overflow-hidden ring-1 ring-violet-500/40">
              <Image src="/albabyte-logo.jpg" alt="AlbaByte" fill className="object-cover" />
            </div>
            <span className="font-bold text-sm text-white tracking-tight">AlbaByte</span>
          </div>

          <button
            type="button"
            onClick={onNewChat}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-violet-600/30 border border-white/10 hover:border-violet-500/40 text-xs font-medium text-slate-200 hover:text-white transition-all cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
        </div>

        {/* Search */}
        <div className="px-3 py-2">
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#0c1324] border border-white/10 text-xs text-slate-300 focus-within:border-violet-500/50">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats & projects..."
              className="bg-transparent border-none outline-none w-full text-xs text-white placeholder-slate-500"
            />
          </div>
        </div>

        {/* Scrollable Conversation List */}
        <div className="flex-1 overflow-y-auto px-2 py-1 space-y-4 [scrollbar-width:thin] [scrollbar-color:rgba(139,92,246,0.2)_transparent]">
          {/* Projects Section */}
          <div>
            <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Projects</span>
              <button
                type="button"
                onClick={() => setNewProjectModal(true)}
                title="Create Project"
                className="p-1 hover:text-white transition-colors"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </div>
            {projects.length === 0 ? (
              <p className="px-2 py-1 text-[11px] text-slate-500">No projects yet</p>
            ) : (
              projects.map((proj) => {
                const active = proj.id === activeProjectId;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => onSelectProject(proj.id)}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors text-left truncate cursor-pointer ${
                      active
                        ? "bg-violet-600/20 text-cyan-300 border border-violet-500/30"
                        : "text-slate-300 hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">{proj.name}</span>
                  </button>
                );
              })
            )}
          </div>

          {/* Pinned Chats */}
          {pinnedChats.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Pinned</span>
                <span className="text-[10px] text-slate-500">{pinnedChats.length}</span>
              </div>
              {pinnedChats.map((chat) => {
                const active = chat.id === activeChatId;
                return (
                  <div
                    key={chat.id}
                    onClick={() => handleChatClick(chat)}
                    onContextMenu={(e) => handleContextMenu(e, chat)}
                    className={`group relative flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-white/[0.08] text-white"
                        : "text-slate-300 hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate flex-1 min-w-0">
                      <Pin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">{chat.title}</span>
                      {chat.locked && <Lock className="h-3 w-3 text-amber-400 shrink-0" />}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleContextMenu(e, chat);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white/10 rounded transition-opacity"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Recent Chats */}
          <div>
            <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Recent Chats</span>
              <span className="text-[10px] text-slate-500">{recentChats.length}</span>
            </div>
            {recentChats.length === 0 ? (
              <p className="px-2 py-2 text-xs text-slate-500">No chats yet</p>
            ) : (
              recentChats.map((chat) => {
                const active = chat.id === activeChatId;
                return (
                  <div
                    key={chat.id}
                    onClick={() => handleChatClick(chat)}
                    onContextMenu={(e) => handleContextMenu(e, chat)}
                    className={`group relative flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-white/[0.08] text-white"
                        : "text-slate-300 hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate flex-1 min-w-0">
                      <MessageSquare className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{chat.title}</span>
                      {chat.locked && <Lock className="h-3 w-3 text-amber-400 shrink-0" />}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleContextMenu(e, chat);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white/10 rounded transition-opacity"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* User Profile Footer */}
        <div className="p-3 border-t border-white/[0.08] bg-[#060a14]">
          <button
            type="button"
            onClick={onOpenProfileMenu}
            className="w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-white/[0.06] transition-colors text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm">
              {(user?.full_name?.[0] || user?.email?.[0] || "U").toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {user?.full_name || "AlbaByte User"}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {user?.email || "Account & Settings"}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Floating ChatGPT-Style Contextual Menu */}
      {contextMenuChat && (
        <div
          onClick={() => setContextMenuChat(null)}
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[280px] rounded-2xl bg-[#111827] border border-white/15 p-2 shadow-2xl animate-scaleUp text-xs"
          >
            <div className="px-3 py-2 font-bold text-sm text-white truncate border-b border-white/10 mb-1 flex items-center justify-between">
              <span className="truncate">{contextMenuChat.title}</span>
              <button
                type="button"
                onClick={() => setContextMenuChat(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 1. Pin / Unpin */}
            <button
              type="button"
              onClick={() => {
                onPinChat(contextMenuChat.id);
                setContextMenuChat(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-100 hover:bg-white/10 transition-colors"
            >
              <Pin className="h-4 w-4 text-amber-400" />
              <span>{contextMenuChat.pinned ? "Unpin conversation" : "Pin conversation"}</span>
            </button>

            {/* 2. Rename */}
            <button
              type="button"
              onClick={() => {
                setRenameInput(contextMenuChat.title);
                setRenameModalChat(contextMenuChat);
                setContextMenuChat(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-100 hover:bg-white/10 transition-colors"
            >
              <Pencil className="h-4 w-4 text-cyan-400" />
              <span>Rename</span>
            </button>

            {/* 3. Add to Project */}
            <button
              type="button"
              onClick={() => {
                setProjectPickerChat(contextMenuChat);
                setContextMenuChat(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-100 hover:bg-white/10 transition-colors"
            >
              <FolderInput className="h-4 w-4 text-violet-400" />
              <span>{contextMenuChat.projectId ? "Change project" : "Add to project"}</span>
            </button>

            {/* 4. Archive */}
            <button
              type="button"
              onClick={() => {
                onArchiveChat(contextMenuChat.id);
                setContextMenuChat(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-100 hover:bg-white/10 transition-colors"
            >
              <Archive className="h-4 w-4 text-slate-300" />
              <span>{contextMenuChat.archived ? "Unarchive conversation" : "Archive conversation"}</span>
            </button>

            {/* 5. Lock Chat */}
            <button
              type="button"
              onClick={() => {
                onLockChat(contextMenuChat.id);
                setContextMenuChat(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-100 hover:bg-white/10 transition-colors"
            >
              {contextMenuChat.locked ? (
                <>
                  <Unlock className="h-4 w-4 text-amber-400" />
                  <span>Unlock conversation</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 text-slate-300" />
                  <span>Lock conversation</span>
                </>
              )}
            </button>

            <div className="h-px bg-white/10 my-1" />

            {/* 6. Delete */}
            <button
              type="button"
              onClick={() => {
                if (confirm(`Are you sure you want to permanently delete "${contextMenuChat.title}"?`)) {
                  onDeleteChat(contextMenuChat.id);
                }
                setContextMenuChat(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-400 hover:bg-rose-500/15 transition-colors font-medium"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      )}

      {/* Rename Dialog */}
      {renameModalChat && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#111827] border border-white/15 p-5 shadow-2xl animate-scaleUp">
            <h3 className="text-base font-bold text-white mb-2">Rename Conversation</h3>
            <input
              type="text"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              placeholder="Enter new conversation title"
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white outline-none mb-4 focus:border-violet-500"
              autoFocus
            />
            <div className="flex justify-end gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setRenameModalChat(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (renameInput.trim()) {
                    onRenameChat(renameModalChat.id, renameInput.trim());
                  }
                  setRenameModalChat(null);
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add To Project Dialog */}
      {projectPickerChat && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#111827] border border-white/15 p-5 shadow-2xl animate-scaleUp">
            <h3 className="text-base font-bold text-white mb-1">Add to Project</h3>
            <p className="text-xs text-slate-400 mb-3">Select a project workspace for this conversation.</p>
            <div className="max-h-48 overflow-y-auto space-y-1 mb-4">
              {projects.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No projects created yet.</p>
              ) : (
                projects.map((proj) => {
                  const active = projectPickerChat.projectId === proj.id;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => {
                        onAssignChatToProject(projectPickerChat.id, proj.id);
                        setProjectPickerChat(null);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-colors ${
                        active ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30" : "text-white hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FolderOpen className="h-4 w-4 text-cyan-400 shrink-0" />
                        <span className="truncate">{proj.name}</span>
                      </div>
                      {active && <Check className="h-4 w-4 text-cyan-400 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
            {projectPickerChat.projectId && (
              <button
                type="button"
                onClick={() => {
                  onAssignChatToProject(projectPickerChat.id, null);
                  setProjectPickerChat(null);
                }}
                className="w-full py-2 mb-3 text-xs text-amber-400 hover:text-amber-300 font-medium"
              >
                Remove from project
              </button>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setProjectPickerChat(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create New Project Dialog */}
      {newProjectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#111827] border border-white/15 p-5 shadow-2xl animate-scaleUp">
            <h3 className="text-base font-bold text-white mb-2">Create New Project</h3>
            <input
              type="text"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="Project Name (e.g., Marketing Q3)"
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white outline-none mb-4 focus:border-violet-500"
              autoFocus
            />
            <div className="flex justify-end gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setNewProjectName("");
                  setNewProjectModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (newProjectName.trim()) {
                    onCreateProject(newProjectName.trim());
                    setNewProjectName("");
                    setNewProjectModal(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
