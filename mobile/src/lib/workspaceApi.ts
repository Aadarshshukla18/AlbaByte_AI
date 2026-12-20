import { apiRequest } from "./api";

export type ChatMessageItem = {
  role: "user" | "assistant";
  text: string;
  feedback?: "up" | "down";
  feedbackReason?: string;
  thinkingTotalMs?: number;
  thinkingSteps?: Array<{ id: string; label: string; durationMs?: number }>;
  aborted?: boolean;
  attachments?: Array<{
    name: string;
    mimeType: string;
  }>;
};

export type ChatSessionItem = {
  id: string;
  title: string;
  titleSource?: "placeholder" | "auto" | "manual";
  titleUpdatedAtMsgCount?: number;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessageItem[];
  pinned?: boolean;
  locked?: boolean;
  archived?: boolean;
  project?: string;
  projectId?: string;
};

export type ProjectFileItem = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  textContent: string;
  createdAt: number;
};

export type ProjectItem = {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  files: ProjectFileItem[];
};

export const workspaceApi = {
  fetchChats: (token: string) =>
    apiRequest<{ chats: ChatSessionItem[]; deleted: Record<string, number>; synced: boolean }>(
      "/api/corex/chats",
      { method: "GET", token }
    ),

  syncChats: (
    token: string,
    chats: ChatSessionItem[],
    deletedIds: string[] = [],
    deleted: Record<string, number> = {}
  ) =>
    apiRequest<{ chats: ChatSessionItem[]; deleted: Record<string, number>; synced: boolean }>(
      "/api/corex/chats",
      {
        method: "POST",
        token,
        body: JSON.stringify({ chats, deletedIds, deleted }),
      }
    ),

  fetchProjects: (token: string) =>
    apiRequest<{ projects: ProjectItem[]; deleted?: Record<string, number>; synced: boolean }>(
      "/api/corex/projects",
      { method: "GET", token }
    ),

  createProject: (token: string, name: string, description = "") =>
    apiRequest<{ project: ProjectItem; projects: ProjectItem[]; synced: boolean }>(
      "/api/corex/projects",
      {
        method: "POST",
        token,
        body: JSON.stringify({ action: "create", name, description }),
      }
    ),

  renameProject: (token: string, projectId: string, name: string) =>
    apiRequest<{ projects: ProjectItem[]; synced: boolean }>("/api/corex/projects", {
      method: "POST",
      token,
      body: JSON.stringify({ action: "rename", projectId, name }),
    }),

  deleteProject: (token: string, projectId: string) =>
    apiRequest<{ projects: ProjectItem[]; synced: boolean }>("/api/corex/projects", {
      method: "POST",
      token,
      body: JSON.stringify({ action: "delete", projectId }),
    }),

  addProjectFile: (
    token: string,
    projectId: string,
    file: { name: string; mimeType: string; sizeBytes?: number; data?: string; textContent?: string }
  ) =>
    apiRequest<{ file: ProjectFileItem; projects: ProjectItem[]; synced: boolean }>(
      "/api/corex/projects",
      {
        method: "POST",
        token,
        body: JSON.stringify({ action: "add_file", projectId, file }),
      }
    ),

  removeProjectFile: (token: string, projectId: string, fileId: string) =>
    apiRequest<{ projects: ProjectItem[]; synced: boolean }>("/api/corex/projects", {
      method: "POST",
      token,
      body: JSON.stringify({ action: "remove_file", projectId, fileId }),
    }),
};
