import * as Print from "expo-print";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { COREX_CONFIG } from "./config";
import { ChatMessageItem } from "./workspaceApi";

export type ExportFormat = "pdf" | "docx" | "txt" | "md";

function sanitizeFileBase(title: string): string {
  return (
    title
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 42) || "albabyte_chat"
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function markdownToSimpleHtml(md: string): string {
  const blocks: string[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  const formatTextBlock = (chunk: string) => {
    for (const line of chunk.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) {
        blocks.push("<br/>");
        continue;
      }
      const h = /^(#{1,3})\s+(.+)$/.exec(trimmed);
      if (h) {
        const tag = h[1].length === 1 ? "h2" : h[1].length === 2 ? "h3" : "h4";
        blocks.push(`<${tag}>${escapeHtml(h[2])}</${tag}>`);
        continue;
      }
      const formatted = escapeHtml(line)
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/`([^`]+)`/g, "<code>$1</code>");
      blocks.push(`<p>${formatted}</p>`);
    }
  };

  while ((m = fenceRegex.exec(md)) !== null) {
    if (m.index > lastIdx) formatTextBlock(md.slice(lastIdx, m.index));
    const lang = escapeHtml(m[1] || "code");
    const code = escapeHtml(m[2].replace(/\n$/, ""));
    blocks.push(
      `<div class="code-wrap"><div class="code-lang">${lang}</div><pre><code>${code}</code></pre></div>`
    );
    lastIdx = fenceRegex.lastIndex;
  }
  if (lastIdx < md.length) formatTextBlock(md.slice(lastIdx));
  return blocks.join("\n");
}

function buildMarkdownText(title: string, messages: ChatMessageItem[]): string {
  const header = `# ${title}\n_Exported from AlbaByte • ${new Date().toLocaleString()}_\n\n---\n\n`;
  const body = messages
    .map((m) => {
      const speaker = m.role === "user" ? "### You" : "### AlbaByte";
      return `${speaker}\n\n${m.text}\n`;
    })
    .join("\n---\n\n");
  return header + body;
}

function buildPlainText(title: string, messages: ChatMessageItem[]): string {
  const header = `${title}\nExported from AlbaByte • ${new Date().toLocaleString()}\n${"=".repeat(48)}\n\n`;
  const body = messages
    .map((m) => {
      const speaker = m.role === "user" ? "YOU" : "ALBABYTE";
      return `[${speaker}]\n${m.text}\n`;
    })
    .join(`\n${"-".repeat(40)}\n\n`);
  return header + body;
}

export async function exportChatFile(params: {
  format: ExportFormat;
  title: string;
  messages: ChatMessageItem[];
  token: string | null;
}): Promise<void> {
  const { format, title, messages, token } = params;
  if (!messages.length) {
    throw new Error("Cannot export an empty conversation.");
  }

  const base = sanitizeFileBase(title);
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error("Native file sharing is not available on this device.");
  }

  if (format === "pdf") {
    const htmlBody = messages
      .map((m) => {
        const isUser = m.role === "user";
        return `
          <div class="msg ${isUser ? "user" : "ai"}">
            <div class="role">${isUser ? "You" : "AlbaByte"}</div>
            <div class="content">${markdownToSimpleHtml(m.text)}</div>
          </div>
        `;
      })
      .join("\n");

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #0f172a; }
            h1 { font-size: 20px; margin: 0 0 4px 0; color: #1e1b4b; }
            .sub { font-size: 12px; color: #64748b; margin-bottom: 20px; }
            .msg { border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; page-break-inside: avoid; }
            .msg.user { background: #eef2ff; border-color: #c7d2fe; }
            .msg.ai { background: #f8fafc; }
            .role { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; margin-bottom: 6px; }
            p { margin: 4px 0; font-size: 13px; line-height: 1.5; }
            h2, h3, h4 { margin: 10px 0 4px 0; color: #0f172a; }
            code { font-family: monospace; background: #e2e8f0; padding: 1px 4px; border-radius: 4px; font-size: 12px; }
            .code-wrap { background: #0f172a; color: #e2e8f0; border-radius: 8px; padding: 8px 10px; margin: 8px 0; }
            .code-lang { font-size: 10px; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px; }
            pre { margin: 0; white-space: pre-wrap; font-size: 11.5px; }
            .code-wrap code { background: transparent; color: #e2e8f0; padding: 0; }
          </style>
        </head>
        <body>
          <h1>${escapeHtml(title)}</h1>
          <div class="sub">Exported from AlbaByte • ${escapeHtml(new Date().toLocaleString())}</div>
          ${htmlBody}
        </body>
      </html>
    `;

    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: `Export ${title} (PDF)`,
      UTI: "com.adobe.pdf",
    });
    return;
  }

  if (format === "docx") {
    if (!token) {
      throw new Error("Please sign in to export DOCX files.");
    }
    const resp = await fetch(`${COREX_CONFIG.apiBaseUrl}/api/corex/export-docx`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ title, messages }),
    });
    if (!resp.ok) {
      throw new Error(`DOCX export failed (${resp.status})`);
    }
    const buf = await resp.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const b64 = btoa(binary);
    const dest = `${FileSystem.cacheDirectory}${base}.docx`;
    await FileSystem.writeAsStringAsync(dest, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    await Sharing.shareAsync(dest, {
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      dialogTitle: `Export ${title} (DOCX)`,
    });
    return;
  }

  const ext = format === "md" ? "md" : "txt";
  const content =
    format === "md"
      ? buildMarkdownText(title, messages)
      : buildPlainText(title, messages);
  const dest = `${FileSystem.cacheDirectory}${base}.${ext}`;
  await FileSystem.writeAsStringAsync(dest, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  await Sharing.shareAsync(dest, {
    mimeType: format === "md" ? "text/markdown" : "text/plain",
    dialogTitle: `Export ${title} (${ext.toUpperCase()})`,
  });
}
