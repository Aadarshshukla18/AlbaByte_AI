export type UserRole = "user" | "assistant" | "system";
export type AttachmentItem = {
    name: string;
    mimeType?: string;
    size?: number;
    previewUrl?: string;
    uri?: string;
    textSnippet?: string;
};
export type ThinkingStepItem = {
    label: string;
    detail?: string;
};
export type ChatMessageItem = {
    role: UserRole;
    text: string;
    attachments?: AttachmentItem[];
    model?: string;
    aborted?: boolean;
    steps?: ThinkingStepItem[];
    meta?: {
        latencyMs?: number;
        thinkingElapsedMs?: number;
        tokens?: number;
    };
};
export type ChatSessionItem = {
    id: string;
    title: string;
    titleSource?: "placeholder" | "auto" | "manual";
    titleUpdatedAtMsgCount?: number;
    createdAt?: number;
    updatedAt?: number;
    messages: ChatMessageItem[];
    pinned?: boolean;
    locked?: boolean;
    archived?: boolean;
    project?: string;
    projectId?: string;
};
export type ProjectItem = {
    id: string;
    name: string;
    description?: string;
    systemPrompt?: string;
    createdAt?: number;
    updatedAt?: number;
};
export type AlbaByteUser = {
    id: string;
    email: string;
    full_name?: string;
    phone?: string;
    avatar_url?: string;
};
export type ExportFormat = "md" | "txt" | "pdf" | "docx";
