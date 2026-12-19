import { apiRequest } from "./api";
import { ChatMessageItem } from "./workspaceApi";

export type ShareLinkItem = {
  id: string;
  chat_id: string;
  title: string;
  scope: "full" | "selected";
  revoked: boolean;
  expires_at: string | null;
  created_at: string;
};

export type MessageFeedbackItem = {
  id: string;
  chat_id: string;
  message_index: number;
  message_excerpt: string;
  rating: "like" | "dislike";
  reason: string;
  updated_at: string;
};

export const phase4Api = {
  createShareLink: (
    token: string,
    payload: {
      chatId: string;
      title: string;
      messages: ChatMessageItem[];
      scope: "full" | "selected";
      expiresInDays?: number | null;
    }
  ) =>
    apiRequest<{ shareId: string; shareUrl: string; share: ShareLinkItem }>(
      "/api/corex/share",
      {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      }
    ),

  listSharedLinks: (token: string) =>
    apiRequest<{ shares: ShareLinkItem[] }>("/api/corex/share", {
      method: "GET",
      token,
    }),

  revokeShareLink: (token: string, shareId: string) =>
    apiRequest<{ ok: boolean; revoked: boolean }>(
      `/api/corex/share?id=${encodeURIComponent(shareId)}`,
      {
        method: "DELETE",
        token,
      }
    ),

  fetchFeedback: (token: string, chatId: string) =>
    apiRequest<{ feedback: MessageFeedbackItem[] }>(
      `/api/corex/feedback?chatId=${encodeURIComponent(chatId)}`,
      {
        method: "GET",
        token,
      }
    ),

  saveFeedback: (
    token: string,
    payload: {
      chatId: string;
      messageIndex: number;
      messageExcerpt: string;
      rating: "like" | "dislike";
      reason?: string;
    }
  ) =>
    apiRequest<{ ok: boolean; feedback: MessageFeedbackItem }>(
      "/api/corex/feedback",
      {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      }
    ),

  deleteFeedback: (token: string, chatId: string, messageIndex: number) =>
    apiRequest<{ ok: boolean }>(
      `/api/corex/feedback?chatId=${encodeURIComponent(chatId)}&messageIndex=${messageIndex}`,
      {
        method: "DELETE",
        token,
      }
    ),
};
