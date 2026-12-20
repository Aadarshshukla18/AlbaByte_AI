import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { AppState } from "react-native";
import { useAuth } from "./AuthContext";
import {
  workspaceApi,
  ChatSessionItem,
  ChatMessageItem,
  ProjectItem,
} from "../lib/workspaceApi";
import {
  streamCoreXChat,
  generateAutoChatTitle,
  ThinkingStepItem,
} from "../lib/chatStream";

type WorkspaceContextValue = {
  chats: ChatSessionItem[];
  projects: ProjectItem[];
  activeChatId: string;
  activeProjectId: string | null;
  projectWorkspaceOpen: boolean;
  setProjectWorkspaceOpen: (open: boolean) => void;
  temporaryMode: boolean;
  setTemporaryMode: (enabled: boolean) => void;
  pendingDraft: string;
  setPendingDraft: (text: string) => void;
  messages: ChatMessageItem[];
  generating: boolean;
  liveSteps: ThinkingStepItem[];
  thinkingElapsedMs: number;
  loadingWorkspace: boolean;
  refreshWorkspace: () => Promise<void>;
  selectChat: (chatId: string) => void;
  startNewChat: (projectId?: string | null) => void;
  openProject: (projectId: string) => void;
  createProject: (name: string, description?: string) => Promise<void>;
  renameProject: (projectId: string, name: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  addProjectFile: (
    projectId: string,
    file: { name: string; mimeType: string; sizeBytes?: number; data?: string; textContent?: string }
  ) => Promise<void>;
  removeProjectFile: (projectId: string, fileId: string) => Promise<void>;
  pinChat: (chatId: string) => Promise<void>;
  renameChat: (chatId: string, newTitle: string) => Promise<void>;
  archiveChat: (chatId: string) => Promise<void>;
  lockChat: (chatId: string) => Promise<void>;
  deleteChat: (chatId: string) => Promise<void>;
  assignChatToProject: (chatId: string, projectId: string | null) => Promise<void>;
  sendMessage: (
    text: string,
    attachments?: Array<{
      name: string;
      mimeType: string;
      data?: string;
      textContent?: string;
    }>
  ) => Promise<void>;
  stopGeneration: () => void;
  regenerateLastResponse: () => Promise<void>;
  editAndResendMessage: (messageIndex: number, newText: string) => Promise<void>;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeChatId(): string {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { token, user, refreshToken } = useAuth();
  const [chats, setChats] = useState<ChatSessionItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeChatId, setActiveChatId] = useState<string>(makeChatId);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectWorkspaceOpen, setProjectWorkspaceOpen] = useState<boolean>(false);
  const [temporaryMode, setTemporaryModeState] = useState<boolean>(false);
  const [pendingDraft, setPendingDraft] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [generating, setGenerating] = useState<boolean>(false);
  const [liveSteps, setLiveSteps] = useState<ThinkingStepItem[]>([]);
  const [thinkingElapsedMs, setThinkingElapsedMs] = useState<number>(0);
  const [loadingWorkspace, setLoadingWorkspace] = useState<boolean>(false);

  const abortRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const requestIdRef = useRef<number>(0);
  const chatsRef = useRef<ChatSessionItem[]>([]);
  const projectsRef = useRef<ProjectItem[]>([]);
  const activeChatIdRef = useRef<string>(activeChatId);
  const activeProjectIdRef = useRef<string | null>(activeProjectId);
  const temporaryModeRef = useRef<boolean>(temporaryMode);
  const liveStepsRef = useRef<ThinkingStepItem[]>([]);
  const generatingRef = useRef<boolean>(false);

  useEffect(() => {
    liveStepsRef.current = liveSteps;
  }, [liveSteps]);
  useEffect(() => {
    generatingRef.current = generating;
  }, [generating]);

  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);
  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);
  useEffect(() => {
    activeProjectIdRef.current = activeProjectId;
  }, [activeProjectId]);
  useEffect(() => {
    temporaryModeRef.current = temporaryMode;
  }, [temporaryMode]);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopGeneration = useCallback(() => {
    requestIdRef.current += 1;
    if (abortRef.current) {
      abortRef.current();
      abortRef.current = null;
    }
    stopTimer();
    setGenerating(false);
    setLiveSteps([]);
    setThinkingElapsedMs(0);
    setMessages((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      if (last.role === "user") {
        return [
          ...prev,
          {
            role: "assistant",
            text: "_Generation stopped._",
            aborted: true,
          },
        ];
      }
      return prev;
    });
  }, []);

  const persistChats = useCallback(
    async (nextChats: ChatSessionItem[]) => {
      if (!token) return;
      try {
        await workspaceApi.syncChats(token, nextChats);
      } catch (err: any) {
        if (String(err?.message || "").includes("401")) {
          const fresh = await refreshToken();
          if (fresh) {
            await workspaceApi.syncChats(fresh, nextChats).catch(() => {});
          }
        }
      }
    },
    [token, refreshToken]
  );

  const refreshWorkspace = useCallback(async () => {
    if (!token || !user) {
      setChats([]);
      setProjects([]);
      setMessages([]);
      return;
    }
    setLoadingWorkspace(true);
    try {
      let activeTok = token;
      try {
        const [chatsRes, projectsRes] = await Promise.all([
          workspaceApi.fetchChats(activeTok),
          workspaceApi.fetchProjects(activeTok),
        ]);
        const nextChats = Array.isArray(chatsRes.chats) ? chatsRes.chats : [];
        setChats(nextChats);
        setProjects(Array.isArray(projectsRes.projects) ? projectsRes.projects : []);
        const current = nextChats.find((c) => c.id === activeChatIdRef.current);
        if (current && Array.isArray(current.messages)) {
          setMessages((curr) =>
            current.messages.length > curr.length ? current.messages : curr
          );
        }
      } catch (err: any) {
        if (String(err?.message || "").includes("401")) {
          activeTok = await refreshToken();
          if (activeTok) {
            const [chatsRes, projectsRes] = await Promise.all([
              workspaceApi.fetchChats(activeTok),
              workspaceApi.fetchProjects(activeTok),
            ]);
            setChats(Array.isArray(chatsRes.chats) ? chatsRes.chats : []);
            setProjects(Array.isArray(projectsRes.projects) ? projectsRes.projects : []);
          }
        }
      }
    } catch {
    } finally {
      setLoadingWorkspace(false);
    }
  }, [token, user, refreshToken]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  // Real-time cloud sync when returning to app from background (matching Web focus sync)
  useEffect(() => {
    if (!token || !user) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && !generatingRef.current) {
        void refreshWorkspace();
      }
    });
    return () => sub.remove();
  }, [token, user, refreshWorkspace]);

  const setTemporaryMode = useCallback((enabled: boolean) => {
    if (abortRef.current) {
      abortRef.current();
      abortRef.current = null;
    }
    stopTimer();
    setGenerating(false);
    setLiveSteps([]);
    setTemporaryModeState(enabled);
    setActiveProjectId(null);
    setActiveChatId(enabled ? `temp-${Date.now()}` : makeChatId());
    setMessages([]);
  }, []);

  const selectChat = useCallback(
    (chatId: string) => {
      if (abortRef.current) {
        abortRef.current();
        abortRef.current = null;
      }
      stopTimer();
      setGenerating(false);
      setLiveSteps([]);
      setTemporaryModeState(false);
      const found = chatsRef.current.find((c) => c.id === chatId);
      setActiveChatId(chatId);
      setActiveProjectId(found?.projectId || null);
      setProjectWorkspaceOpen(false);
      setMessages(found?.messages || []);
    },
    []
  );

  const startNewChat = useCallback((projectId: string | null = null) => {
    if (abortRef.current) {
      abortRef.current();
      abortRef.current = null;
    }
    stopTimer();
    setGenerating(false);
    setLiveSteps([]);
    setActiveChatId(
      temporaryModeRef.current ? `temp-${Date.now()}` : makeChatId()
    );
    setActiveProjectId(temporaryModeRef.current ? null : projectId);
    setProjectWorkspaceOpen(false);
    setMessages([]);
  }, []);

  const openProject = useCallback((projectId: string) => {
    if (abortRef.current) {
      abortRef.current();
      abortRef.current = null;
    }
    stopTimer();
    setGenerating(false);
    setLiveSteps([]);
    setTemporaryModeState(false);
    setActiveProjectId(projectId);
    setProjectWorkspaceOpen(true);
    setActiveChatId(makeChatId());
    setMessages([]);
  }, []);

  const createProject = useCallback(
    async (name: string, description = "") => {
      if (!token || !name.trim()) return;
      const res = await workspaceApi.createProject(token, name.trim(), description.trim());
      if (Array.isArray(res.projects)) setProjects(res.projects);
      if (res.project?.id) {
        setActiveProjectId(res.project.id);
        setProjectWorkspaceOpen(true);
      }
    },
    [token]
  );

  const renameProject = useCallback(
    async (projectId: string, name: string) => {
      if (!token || !name.trim()) return;
      const res = await workspaceApi.renameProject(token, projectId, name.trim());
      if (Array.isArray(res.projects)) setProjects(res.projects);
    },
    [token]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      if (!token) return;
      const res = await workspaceApi.deleteProject(token, projectId);
      if (Array.isArray(res.projects)) setProjects(res.projects);
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
        setProjectWorkspaceOpen(false);
      }
    },
    [token, activeProjectId]
  );

  const addProjectFile = useCallback(
    async (
      projectId: string,
      file: { name: string; mimeType: string; sizeBytes?: number; data?: string; textContent?: string }
    ) => {
      if (!token) return;
      const res = await workspaceApi.addProjectFile(token, projectId, file);
      if (Array.isArray(res.projects)) setProjects(res.projects);
    },
    [token]
  );

  const removeProjectFile = useCallback(
    async (projectId: string, fileId: string) => {
      if (!token) return;
      const res = await workspaceApi.removeProjectFile(token, projectId, fileId);
      if (Array.isArray(res.projects)) setProjects(res.projects);
    },
    [token]
  );

  const commitMessagesAndMaybeTitle = useCallback(
    async (
      chatId: string,
      nextMessages: ChatMessageItem[],
      projId: string | null
    ) => {
      const now = Date.now();
      const projObj = projId
        ? projectsRef.current.find((p) => p.id === projId)
        : undefined;

      let updatedList: ChatSessionItem[] = [];
      let existingChat: ChatSessionItem | undefined;

      setChats((prev) => {
        existingChat = prev.find((c) => c.id === chatId);
        if (existingChat) {
          updatedList = prev.map((c) =>
            c.id === chatId
              ? {
                  ...c,
                  projectId: c.projectId || projId || undefined,
                  project: c.project || projObj?.name,
                  updatedAt: now,
                  messages: nextMessages,
                }
              : c
          );
        } else {
          updatedList = [
            {
              id: chatId,
              title: "New Chat",
              titleSource: "placeholder",
              titleUpdatedAtMsgCount: 0,
              projectId: projId || undefined,
              project: projObj?.name,
              createdAt: now,
              updatedAt: now,
              messages: nextMessages,
            },
            ...prev,
          ];
        }
        return updatedList;
      });

      void persistChats(updatedList);

      // AI Automatic Chat Title Generation
      const hasAssistant = nextMessages.some(
        (m) => m.role === "assistant" && m.text.trim() && !m.aborted
      );
      if (!hasAssistant) return;

      const target = existingChat;
      if (target?.titleSource === "manual") return;

      const needsInitial =
        !target ||
        !target.title ||
        target.title === "New Chat" ||
        target.titleSource === "placeholder" ||
        !target.titleSource;
      const lastCount = target?.titleUpdatedAtMsgCount || 0;
      const needsShiftCheck = !needsInitial && nextMessages.length - lastCount >= 6;
      if (!needsInitial && !needsShiftCheck) return;

      const titleRes = await generateAutoChatTitle({
        messages: nextMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        currentTitle: needsInitial ? "" : target?.title,
        allowUpdate: needsShiftCheck,
        projectName: projObj?.name || target?.project || "",
      });

      if (titleRes?.title) {
        setChats((prev) => {
          const renamed = prev.map((c) =>
            c.id === chatId && c.titleSource !== "manual"
              ? {
                  ...c,
                  title: titleRes.changed || needsInitial ? titleRes.title : c.title,
                  titleSource: "auto" as const,
                  titleUpdatedAtMsgCount: nextMessages.length,
                  updatedAt: Date.now(),
                }
              : c
          );
          void persistChats(renamed);
          return renamed;
        });
      }
    },
    [persistChats]
  );

  const sendMessage = useCallback(
    async (
      rawText: string,
      overrideBaseMessages?: ChatMessageItem[],
      attachments?: Array<{
        name: string;
        mimeType: string;
        data?: string;
        textContent?: string;
      }>
    ) => {
      const trimmed = rawText.trim();
      if (!trimmed && (!attachments || attachments.length === 0)) return;
      const displayText =
        trimmed ||
        (attachments && attachments.length === 1
          ? `Analyze ${attachments[0].name}`
          : `Analyze ${attachments?.length || 0} files`);

      if (abortRef.current) {
        abortRef.current();
        abortRef.current = null;
      }
      stopTimer();

      const reqId = ++requestIdRef.current;
      const isTemp = temporaryModeRef.current;
      const chatId = activeChatIdRef.current;
      const projId = isTemp ? null : activeProjectIdRef.current;

      const base = overrideBaseMessages ?? messages;
      const withUser: ChatMessageItem[] = overrideBaseMessages
        ? overrideBaseMessages
        : [...base, { role: "user", text: displayText }];

      setProjectWorkspaceOpen(false);
      setMessages(withUser);
      setGenerating(true);
      setLiveSteps([]);
      setThinkingElapsedMs(0);

      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        if (requestIdRef.current !== reqId) {
          stopTimer();
          return;
        }
        setThinkingElapsedMs(Date.now() - startedAt);
      }, 120);

      const projObj = projId
        ? projectsRef.current.find((p) => p.id === projId)
        : undefined;

      const projectContext = projObj
        ? {
            projectId: projObj.id,
            projectName: projObj.name,
            description: projObj.description || "",
            files: (projObj.files || []).slice(0, 8).map((f) => ({
              name: f.name,
              mimeType: f.mimeType,
              textContent: f.textContent,
            })),
            conversations: chatsRef.current
              .filter(
                (c) =>
                  !c.archived &&
                  c.id !== chatId &&
                  (c.projectId === projObj.id || c.project === projObj.name)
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

      const otherChats = chatsRef.current.filter(
        (c) =>
          !c.archived &&
          c.id !== chatId &&
          (!projObj || (c.projectId !== projObj.id && c.project !== projObj.name))
      );
      const savedChatsContext = isTemp
        ? ""
        : otherChats
            .slice(0, 8)
            .map((c) => {
              const turns = (c.messages || [])
                .slice(-2)
                .map(
                  (m) =>
                    `  - ${m.role === "user" ? "User" : "AlbaByte"}: ${String(m.text || "")
                      .replace(/\s+/g, " ")
                      .slice(0, 140)}`
                )
                .join("\n");
              return `• "${c.title}":\n${turns}`;
            })
            .join("\n");

      const handle = streamCoreXChat(
        {
          message: displayText,
          userId: user?.id,
          userEmail: user?.email,
          corebaseToken: token,
          chatId,
          temporaryMode: isTemp || undefined,
          history: withUser.slice(0, -1).slice(-12).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          savedChatsContext: savedChatsContext || undefined,
          projectContext,
          attachments: attachments && attachments.length > 0 ? attachments : undefined,
        },
        {
          onStepStart: (step) => {
            if (requestIdRef.current !== reqId) return;
            setLiveSteps((prev) => [...prev, step]);
          },
          onStepEnd: (id, durationMs) => {
            if (requestIdRef.current !== reqId) return;
            setLiveSteps((prev) =>
              prev.map((s) =>
                s.id === id ? { ...s, status: "done", durationMs } : s
              )
            );
          },
          onFinal: (reply, totalMs) => {
            if (requestIdRef.current !== reqId) return;
            stopTimer();
            abortRef.current = null;
            setGenerating(false);
            const capturedSteps = liveStepsRef.current.map((s) => ({
              id: s.id,
              label: s.label,
              durationMs: s.durationMs,
            }));
            setLiveSteps([]);

            const assistantMsg: ChatMessageItem = {
              role: "assistant",
              text: reply || "Done.",
              thinkingTotalMs: totalMs || Date.now() - startedAt,
              thinkingSteps: capturedSteps.length > 0 ? capturedSteps : undefined,
            };
            const finalMsgs = [...withUser, assistantMsg];
            setMessages(finalMsgs);
            if (!isTemp) {
              void commitMessagesAndMaybeTitle(chatId, finalMsgs, projId);
            }
          },
          onError: (err) => {
            if (requestIdRef.current !== reqId) return;
            stopTimer();
            abortRef.current = null;
            setGenerating(false);
            setLiveSteps([]);
            const finalMsgs: ChatMessageItem[] = [
              ...withUser,
              {
                role: "assistant",
                text: `⚠️ ${err.message || "Could not reach AlbaByte."}`,
              },
            ];
            setMessages(finalMsgs);
          },
        }
      );

      abortRef.current = handle.abort;
    },
    [messages, token, user, commitMessagesAndMaybeTitle]
  );

  const regenerateLastResponse = useCallback(async () => {
    if (generating || messages.length === 0) return;
    const lastUserIdx = [...messages]
      .reverse()
      .findIndex((m) => m.role === "user");
    if (lastUserIdx < 0) return;
    const actualIdx = messages.length - 1 - lastUserIdx;
    const userMsg = messages[actualIdx];
    const baseMsgs = messages.slice(0, actualIdx + 1);
    await sendMessage(userMsg.text, baseMsgs);
  }, [generating, messages, sendMessage]);

  const editAndResendMessage = useCallback(
    async (messageIndex: number, newText: string) => {
      const clean = newText.trim();
      if (generating || !clean || messageIndex < 0 || messageIndex >= messages.length) return;
      const baseMsgs: ChatMessageItem[] = [
        ...messages.slice(0, messageIndex),
        { ...messages[messageIndex], role: "user", text: clean },
      ];
      await sendMessage(clean, baseMsgs);
    },
    [generating, messages, sendMessage]
  );

  const pinChat = useCallback(
    async (chatId: string) => {
      let next: ChatSessionItem[] = [];
      setChats((prev) => {
        next = prev.map((c) =>
          c.id === chatId ? { ...c, pinned: !c.pinned, updatedAt: Date.now() } : c
        );
        return next;
      });
      await persistChats(next);
    },
    [persistChats]
  );

  const renameChat = useCallback(
    async (chatId: string, newTitle: string) => {
      const clean = newTitle.trim();
      if (!clean) return;
      let next: ChatSessionItem[] = [];
      setChats((prev) => {
        next = prev.map((c) =>
          c.id === chatId
            ? { ...c, title: clean, titleSource: "manual", updatedAt: Date.now() }
            : c
        );
        return next;
      });
      await persistChats(next);
    },
    [persistChats]
  );

  const archiveChat = useCallback(
    async (chatId: string) => {
      let next: ChatSessionItem[] = [];
      setChats((prev) => {
        next = prev.map((c) =>
          c.id === chatId ? { ...c, archived: !c.archived, updatedAt: Date.now() } : c
        );
        return next;
      });
      await persistChats(next);
    },
    [persistChats]
  );

  const lockChat = useCallback(
    async (chatId: string) => {
      let next: ChatSessionItem[] = [];
      setChats((prev) => {
        next = prev.map((c) =>
          c.id === chatId ? { ...c, locked: !c.locked, updatedAt: Date.now() } : c
        );
        return next;
      });
      await persistChats(next);
    },
    [persistChats]
  );

  const deleteChat = useCallback(
    async (chatId: string) => {
      let next: ChatSessionItem[] = [];
      setChats((prev) => {
        next = prev.filter((c) => c.id !== chatId);
        return next;
      });
      if (token) {
        await workspaceApi.syncChats(token, next, [chatId]).catch(() => {});
      }
      if (activeChatIdRef.current === chatId) {
        startNewChat();
      }
    },
    [token, startNewChat]
  );

  const assignChatToProject = useCallback(
    async (chatId: string, projectId: string | null) => {
      const proj = projectId ? projectsRef.current.find((p) => p.id === projectId) : null;
      let next: ChatSessionItem[] = [];
      setChats((prev) => {
        next = prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                projectId: proj ? proj.id : undefined,
                project: proj ? proj.name : undefined,
                updatedAt: Date.now(),
              }
            : c
        );
        return next;
      });
      await persistChats(next);
    },
    [persistChats]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        chats,
        projects,
        activeChatId,
        activeProjectId,
        projectWorkspaceOpen,
        setProjectWorkspaceOpen,
        temporaryMode,
        setTemporaryMode,
        pendingDraft,
        setPendingDraft,
        messages,
        generating,
        liveSteps,
        thinkingElapsedMs,
        loadingWorkspace,
        refreshWorkspace,
        selectChat,
        startNewChat,
        openProject,
        createProject,
        renameProject,
        deleteProject,
        addProjectFile,
        removeProjectFile,
        pinChat,
        renameChat,
        archiveChat,
        lockChat,
        deleteChat,
        assignChatToProject,
        sendMessage: (
          t: string,
          atts?: Array<{
            name: string;
            mimeType: string;
            data?: string;
            textContent?: string;
          }>
        ) => sendMessage(t, undefined, atts),
        stopGeneration,
        regenerateLastResponse,
        editAndResendMessage,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
