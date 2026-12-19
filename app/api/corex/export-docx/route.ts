import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  ShadingType,
} from "docx";
import { extractBearerToken, verifyUserToken } from "@/lib/corex/authServer";

export const runtime = "nodejs";

type ExportMsg = {
  role: "user" | "assistant";
  text: string;
  timestamp?: number;
};

function buildParagraphsForMarkdown(text: string): Paragraph[] {
  const out: Paragraph[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  const pushLines = (chunk: string) => {
    for (const line of chunk.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const hMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
      if (hMatch) {
        const level =
          hMatch[1].length === 1
            ? HeadingLevel.HEADING_2
            : hMatch[1].length === 2
            ? HeadingLevel.HEADING_3
            : HeadingLevel.HEADING_4;
        out.push(
          new Paragraph({
            heading: level,
            spacing: { before: 140, after: 60 },
            children: [new TextRun({ text: hMatch[2] })],
          })
        );
        continue;
      }

      out.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [new TextRun({ text: line, size: 22 })],
        })
      );
    }
  };

  while ((m = fenceRegex.exec(text)) !== null) {
    if (m.index > lastIdx) {
      pushLines(text.slice(lastIdx, m.index));
    }
    const lang = m[1] || "code";
    const codeLines = m[2].replace(/\n$/, "").split(/\r?\n/);
    out.push(
      new Paragraph({
        spacing: { before: 100, after: 40 },
        children: [
          new TextRun({
            text: `[${lang.toUpperCase()}]`,
            bold: true,
            size: 18,
            color: "64748B",
          }),
        ],
      })
    );
    for (const cl of codeLines) {
      out.push(
        new Paragraph({
          shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
          spacing: { after: 20 },
          children: [
            new TextRun({
              text: cl || " ",
              font: "Courier New",
              size: 19,
            }),
          ],
        })
      );
    }
    lastIdx = fenceRegex.lastIndex;
  }

  if (lastIdx < text.length) {
    pushLines(text.slice(lastIdx));
  }

  return out;
}

export async function POST(req: Request) {
  const token = extractBearerToken(req);
  const verified = await verifyUserToken(token);
  if (!verified) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const title = String(body.title || "AlbaByte Conversation").trim().slice(0, 140);
  const rawMsgs: ExportMsg[] = Array.isArray(body.messages) ? body.messages : [];
  if (rawMsgs.length === 0) {
    return Response.json({ error: "No messages to export" }, { status: 400 });
  }

  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 120 },
      children: [new TextRun({ text: title, bold: true })],
    }),
    new Paragraph({
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: `Exported from AlbaByte • ${new Date().toLocaleString()}`,
          italics: true,
          color: "64748B",
          size: 20,
        }),
      ],
    }),
  ];

  for (const msg of rawMsgs) {
    const speaker = msg.role === "user" ? "You" : "AlbaByte";
    const timeLabel = msg.timestamp
      ? ` • ${new Date(msg.timestamp).toLocaleTimeString()}`
      : "";
    children.push(
      new Paragraph({
        spacing: { before: 180, after: 60 },
        children: [
          new TextRun({
            text: `${speaker}${timeLabel}`,
            bold: true,
            color: msg.role === "user" ? "4F46E5" : "0891B2",
            size: 24,
          }),
        ],
      })
    );
    children.push(...buildParagraphsForMarkdown(String(msg.text || "")));
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const buffer = await Packer.toBuffer(doc);
  const safeName =
    title.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 48) || "albabyte_chat";

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${safeName}.docx"`,
    },
  });
}
