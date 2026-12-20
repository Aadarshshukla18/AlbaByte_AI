import { COREX_CONFIG } from "./config";

export type ThinkingStepItem = {
  id: string;
  label: string;
  status: "running" | "done";
  durationMs?: number;
};

export type StreamChatPayload = {
  message: string;
  userId?: string;
  userEmail?: string;
  corebaseToken?: string;
  chatId: string;
  temporaryMode?: boolean;
  history: Array<{ role: "user" | "assistant"; text: string }>;
  savedChatsContext?: string;
  projectContext?: {
    projectId: string;
    projectName: string;
    description?: string;
    files: Array<{ name: string; mimeType: string; textContent: string }>;
    conversations: Array<{
      title: string;
      turns: Array<{ role: string; text: string }>;
    }>;
  };
  attachments?: Array<{
    name: string;
    mimeType: string;
    data?: string;
    textContent?: string;
  }>;
};

export type StreamCallbacks = {
  onStepStart?: (step: ThinkingStepItem) => void;
  onStepEnd?: (id: string, durationMs?: number) => void;
  onFinal?: (reply: string, totalMs: number) => void;
  onError?: (error: Error) => void;
};

export function streamCoreXChat(
  payload: StreamChatPayload,
  callbacks: StreamCallbacks
): { abort: () => void } {
  const xhr = new XMLHttpRequest();
  let processedLength = 0;
  let lineBuffer = "";
  let settled = false;

  const processChunk = (fullText: string) => {
    if (fullText.length <= processedLength) return;
    const delta = fullText.slice(processedLength);
    processedLength = fullText.length;
    lineBuffer += delta;

    const lines = lineBuffer.split("\n");
    lineBuffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const ev = JSON.parse(trimmed);
        if (ev.type === "step_start") {
          callbacks.onStepStart?.({
            id: String(ev.id || Date.now()),
            label: String(ev.label || "Thinking"),
            status: "running",
          });
        } else if (ev.type === "step_end") {
          callbacks.onStepEnd?.(String(ev.id), ev.durationMs);
        } else if (ev.type === "final") {
          settled = true;
          callbacks.onFinal?.(String(ev.reply || ""), Number(ev.totalMs || 0));
        } else if (ev.type === "error") {
          settled = true;
          callbacks.onError?.(new Error(String(ev.error || "AlbaByte request failed")));
        }
      } catch {
        // Ignore partial JSON lines until newline arrives
      }
    }
  };

  xhr.open("POST", `${COREX_CONFIG.apiBaseUrl}/api/corex`, true);
  xhr.setRequestHeader("Content-Type", "application/json");

  xhr.onprogress = () => {
    processChunk(xhr.responseText || "");
  };

  xhr.onload = () => {
    processChunk((xhr.responseText || "") + "\n");
    if (!settled) {
      if (xhr.status >= 400) {
        callbacks.onError?.(new Error(`Server error (${xhr.status})`));
      } else {
        callbacks.onFinal?.("", 0);
      }
    }
  };

  xhr.onerror = () => {
    if (!settled) {
      settled = true;
      callbacks.onError?.(new Error("Network error while connecting to AlbaByte."));
    }
  };

  xhr.onabort = () => {
    settled = true;
  };

  xhr.send(JSON.stringify(payload));

  return {
    abort: () => {
      try {
        xhr.abort();
      } catch {}
    },
  };
}

export async function generateAutoChatTitle(params: {
  messages: Array<{ role: string; text: string }>;
  currentTitle?: string;
  allowUpdate?: boolean;
  projectName?: string;
}): Promise<{ title: string; changed: boolean } | null> {
  try {
    const res = await fetch(`${COREX_CONFIG.apiBaseUrl}/api/corex/title`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    return (await res.json()) as { title: string; changed: boolean };
  } catch {
    return null;
  }
}
