import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { GoogleGenAI } from "@google/genai";
import mammoth from "mammoth";
import * as XLSX from "xlsx";
import {
  MODEL_CANDIDATES,
  getOrderedModelCandidates,
  recordModelSuccess,
  recordModelFailure,
} from "@/lib/corex/agent";
import { createCorexAgent } from "@/lib/corex/graph";
import { detectExplicitFileIntent } from "@/lib/corex/fileIntent";

let _genaiClient: GoogleGenAI | null = null;
function getGenAIClient(): GoogleGenAI {
  if (!_genaiClient) {
    _genaiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || "",
    });
  }
  return _genaiClient;
}

const TOOL_LABELS: Record<string, string> = {
  calculate_math: "Calculating & Verifying Math",
  corebase_leads: "Accessing CoreBase Leads & Pipeline",
  corebase_tasks_followups: "Checking CoreBase Tasks & Follow-ups",
  corebase_invoices_finance: "Fetching Invoices & Finance Data",
  corebase_hrms: "Querying HRMS, Attendance & Leaves",
  corebase_documents: "Accessing Document Vault & Templates",
  corebase_reports_analytics: "Running Reports & Analytics",
  corebase_comms: "Connecting WhatsApp, Email & Meet",
  corebase_workspace: "Loading Workspace, Team & Settings",
  google_search: "Searching Live Web",
  fetch_website: "Opening & Reading Live Website",
  deep_research: "Conducting Deep Research",
  get_leads: "Fetching CRM Leads",
  get_tasks: "Fetching CRM Tasks",
  get_deals: "Fetching CRM Deals",
  get_dashboard: "Loading CRM Dashboard",
  read_gmail: "Reading Gmail Inbox",
  unread_emails: "Checking Unread Emails",
  create_calendar_event: "Scheduling Calendar Event",
};

function formatToolLabel(name: string, input?: any): string {
  const base = TOOL_LABELS[name] || `Running ${name.replace(/_/g, " ")}`;
  try {
    const parsed = typeof input === "string" ? JSON.parse(input) : input;
    const act = parsed?.action ? String(parsed.action).replace(/_/g, " ") : "";
    return act ? `${base} (${act})` : base;
  } catch {
    return base;
  }
}

function extractText(content: any): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((item: any) => item?.text || "").join("");
  }
  return "";
}

const CASUAL_ACK_RE =
  /^(?:hi+|hii+|hello+|hey+|helo+|namaste|good\s+(?:morning|afternoon|evening|night)|thank\s*you(?:\s+(?:so|very)\s+much)?|thanks(?:\s+(?:a\s+lot|so\s+much))?|thx|ty|shukriya|dhanyawad|ok(?:ay|ie|y)?|got\s+it|great|nice|awesome|cool|perfect|super|amazing|well\s+done|good\s+job|bye|goodbye|see\s+you|theek\s+hai|thik\s+hai|sahi\s+hai|mast|badhiya)(?:\s+(?:bro|bhai|sir|ma'?am|ji|albabyte|corex|ai|team|yaar|mate|friend|buddy|boss))?[!.,🙏👍👌❤️😊🚀\s]*$/i;

const PURE_EMOJI_RE = /^[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D\s!.,?]+$/u;

function isPureCasualAck(text: string): boolean {
  const cleaned = String(text || "").trim();
  if (!cleaned || cleaned.length > 60) return false;
  return CASUAL_ACK_RE.test(cleaned) || PURE_EMOJI_RE.test(cleaned);
}

export async function POST(req: Request) {
  try {
    const {
      message,
      userId,
      userEmail,
      corebaseToken,
      chatId,
      history,
      savedChatsContext,
      projectContext,
      attachment,
      attachments,
    } = await req.json();

    let formattedProjectContext = "";
    if (projectContext && typeof projectContext === "object" && projectContext.projectName) {
      const sections: string[] = [];
      sections.push(`ACTIVE PROJECT: "${String(projectContext.projectName).trim()}"`);
      if (projectContext.description) {
        sections.push(`PROJECT DESCRIPTION: ${String(projectContext.description).trim()}`);
      }
      if (Array.isArray(projectContext.files) && projectContext.files.length > 0) {
        const filesBlock = projectContext.files
          .slice(0, 8)
          .map(
            (f: any) =>
              `### Project File: ${f.name} (${f.mimeType || "file"})\n${String(f.textContent || "").slice(0, 6000)}`
          )
          .join("\n\n");
        sections.push(`PROJECT FILES & DOCUMENTS:\n${filesBlock}`);
      }
      if (Array.isArray(projectContext.conversations) && projectContext.conversations.length > 0) {
        const convBlock = projectContext.conversations
          .slice(0, 10)
          .map((c: any) => {
            const turns = Array.isArray(c.turns)
              ? c.turns
                  .map(
                    (t: any) =>
                      `  - ${t.role === "user" ? "User" : "AlbaByte"}: ${String(t.text || "").slice(0, 260)}`
                  )
                  .join("\n")
              : "";
            return `• Project Chat "${c.title || "Untitled"}":\n${turns}`;
          })
          .join("\n\n");
        sections.push(`PREVIOUS CONVERSATIONS IN THIS PROJECT:\n${convBlock}`);
      }
      formattedProjectContext = sections.join("\n\n");
    }
    const allAttachments: any[] = Array.isArray(attachments) && attachments.length > 0
      ? attachments.filter((a: any) => a && (a.data || a.textContent)).slice(0, 6)
      : attachment && (attachment.data || attachment.textContent)
      ? [attachment]
      : [];
    const effectiveUserId = userId || "corebase-user";
    const threadId = `${effectiveUserId}:${chatId || "default"}`;

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (obj: any) => {
          controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
        };

        const startedAt = Date.now();
        let lastError: any = null;
        let succeeded = false;
        let stepCounter = 0;

        // Instant tool-free fast-path for pure greetings, thanks, and short acknowledgments
        if (allAttachments.length === 0 && isPureCasualAck(message)) {
          const fastStepId = "fast-reply";
          const fastStart = Date.now();
          send({ type: "step_start", id: fastStepId, label: "Replying" });
          try {
            const recentSnippet = Array.isArray(history) && history.length > 0
              ? history
                  .slice(-2)
                  .map((h: any) => `${h.role === "user" ? "User" : "AlbaByte"}: ${String(h.text || "").slice(0, 140)}`)
                  .join("\n")
              : "";
            const fastModel = getOrderedModelCandidates()[0] || MODEL_CANDIDATES[0];
            const fastRes = await getGenAIClient().models.generateContent({
              model: fastModel,
              contents: `${recentSnippet ? `Recent context:\n${recentSnippet}\n\n` : ""}User said: "${String(message).trim()}"\nReply warmly, naturally, and concisely in 1-2 short sentences as AlbaByte, adding 1-2 natural emojis (like 😊, 🙌, or 🚀) where appropriate. Match the user's language (English, Hindi, or Hinglish). Do NOT mention CoreBase, your creator, or tools unless the user explicitly asked about them.`,
            });
            recordModelSuccess(fastModel, Date.now() - fastStart);
            const fastText = String(fastRes?.text || "").trim();
            send({ type: "step_end", id: fastStepId, durationMs: Date.now() - fastStart });
            if (fastText) {
              send({
                type: "final",
                reply: fastText,
                totalMs: Date.now() - startedAt,
              });
              controller.close();
              return;
            }
          } catch {
            send({ type: "step_end", id: fastStepId, durationMs: Date.now() - fastStart });
          }
        }

        for (const modelName of getOrderedModelCandidates()) {
          const modelAttemptStart = Date.now();
          let activeStepId: string | null = null;
          let stepStartedAt = Date.now();
          let usedTool = false;
          let finalReply = "";
          let structuredToolReply = "";

          const modelController = new AbortController();
          const onClientAbort = () => modelController.abort("client_aborted");
          req.signal?.addEventListener("abort", onClientAbort, { once: true });
          let modelTimeout = setTimeout(() => modelController.abort("model_timeout"), 18000);
          const resetModelWatchdog = () => {
            clearTimeout(modelTimeout);
            modelTimeout = setTimeout(() => modelController.abort("model_timeout"), 18000);
          };

          try {
            if (req.signal?.aborted) break;
            const fileIntent = detectExplicitFileIntent(message || "", allAttachments.length > 0);
            const candidateAgent = createCorexAgent(modelName, fileIntent.allowed);
            const runConfig = {
              version: "v2" as const,
              signal: modelController.signal,
              configurable: {
                thread_id: threadId,
                user_id: effectiveUserId,
                user_email: userEmail || "",
                corebase_token: corebaseToken || "",
              },
            };

            // Rehydrate recent chat history, active project memory, & cross-chat memory if thread memory is empty
            const inputMessages: any[] = [];
            try {
              const existingState = await candidateAgent.getState(runConfig);
              const existingLen = existingState?.values?.messages?.length || 0;
              if (existingLen === 0) {
                if (formattedProjectContext) {
                  inputMessages.push(
                    new HumanMessage(
                      `[ACTIVE PROJECT CONTEXT & MEMORY — HIGHEST PRIORITY]\nYou are currently working inside the user's dedicated project workspace. Prioritize this project's conversations, architecture, decisions, and uploaded project files over any unrelated global chat history.\n\n${formattedProjectContext}`
                    ),
                    new AIMessage(
                      `Understood. I am working inside the "${projectContext?.projectName}" project and will prioritize its project files and previous project conversations.`
                    )
                  );
                }
                if (typeof savedChatsContext === "string" && savedChatsContext.trim()) {
                  inputMessages.push(
                    new HumanMessage(
                      `[GLOBAL CROSS-CHAT MEMORY — Lower priority than active project; reference only if relevant]\n${savedChatsContext.trim()}`
                    ),
                    new AIMessage("Noted, I have the context of your saved chats.")
                  );
                }
                if (Array.isArray(history) && history.length > 0) {
                  for (const h of history.slice(-12)) {
                    if (!h?.text) continue;
                    inputMessages.push(
                      h.role === "user" ? new HumanMessage(h.text) : new AIMessage(h.text)
                    );
                  }
                }
              } else if (formattedProjectContext) {
                inputMessages.push(
                  new HumanMessage(
                    `[UPDATED PROJECT CONTEXT FOR "${projectContext?.projectName}"]\n${formattedProjectContext.slice(0, 12000)}`
                  ),
                  new AIMessage("Got it, I have the latest project files and conversations in mind.")
                );
              }
            } catch {}
            let userHumanMessage: HumanMessage;
            const fileNamesSummary = allAttachments.map((a: any) => a.name).filter(Boolean).join(", ");
            const userPromptText =
              (message || "").trim() ||
              `Carefully read and analyze ${allAttachments.length > 1 ? `these ${allAttachments.length} uploaded files (${fileNamesSummary})` : `this uploaded file (${fileNamesSummary || "file"})`}. Provide: 1) A clear executive summary of what it contains, 2) Key details/entities/numbers/data extracted, and 3) Specific, actionable suggestions or answers.`;

            if (allAttachments.length > 0) {
              const docSections: string[] = [];
              const imageParts: Array<{ type: "image_url"; image_url: { url: string } }> = [];

              for (const att of allAttachments) {
                const mime = att.mimeType || "application/octet-stream";
                const fname = att.name || "file";
                const isDocx =
                  /\.docx$/i.test(fname) ||
                  mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
                const isExcel =
                  /\.xlsx?$/i.test(fname) ||
                  mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
                  mime === "application/vnd.ms-excel";

                if (mime.startsWith("image/") && att.data) {
                  imageParts.push({
                    type: "image_url",
                    image_url: { url: `data:${mime};base64,${att.data}` },
                  });
                  docSections.push(`[Attached Image: ${fname}]`);
                } else if (att.textContent) {
                  docSections.push(
                    `[File: ${fname}]\n\`\`\`\n${String(att.textContent).slice(0, 30000)}\n\`\`\``
                  );
                } else if (isExcel && att.data) {
                  const fileStepId = `file-extract-${docSections.length + 1}`;
                  const fileStart = Date.now();
                  send({
                    type: "step_start",
                    id: fileStepId,
                    label: `Reading Excel spreadsheet (${fname})`,
                  });
                  let excelText = "";
                  try {
                    const buf = Buffer.from(att.data, "base64");
                    const wb = XLSX.read(buf, { type: "buffer" });
                    const sheetBlocks = wb.SheetNames.map((sheetName) => {
                      const sheet = wb.Sheets[sheetName];
                      const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim();
                      return `### Sheet: ${sheetName}\n${csv || "(empty sheet)"}`;
                    });
                    excelText = sheetBlocks.join("\n\n");
                  } catch (e: any) {
                    excelText = `[Could not parse Excel file: ${e?.message || "unknown error"}]`;
                  }
                  send({
                    type: "step_end",
                    id: fileStepId,
                    durationMs: Date.now() - fileStart,
                  });
                  docSections.push(`[Excel File: ${fname}]\n${excelText.slice(0, 35000)}`);
                } else if (isDocx && att.data) {
                  const fileStepId = `file-extract-${docSections.length + 1}`;
                  const fileStart = Date.now();
                  send({
                    type: "step_start",
                    id: fileStepId,
                    label: `Reading Word document (${fname})`,
                  });
                  let docxText = "";
                  try {
                    const buf = Buffer.from(att.data, "base64");
                    const parsed = await mammoth.extractRawText({ buffer: buf });
                    docxText = (parsed?.value || "").trim();
                  } catch (e: any) {
                    docxText = `[Could not parse DOCX file: ${e?.message || "unknown error"}]`;
                  }
                  send({
                    type: "step_end",
                    id: fileStepId,
                    durationMs: Date.now() - fileStart,
                  });
                  docSections.push(`[Word Document: ${fname}]\n${docxText.slice(0, 35000)}`);
                } else if (att.data) {
                  const fileStepId = `file-extract-${docSections.length + 1}`;
                  const fileStart = Date.now();
                  send({
                    type: "step_start",
                    id: fileStepId,
                    label: `Reading document (${fname})`,
                  });
                  let extracted = "";
                  for (const extractModel of MODEL_CANDIDATES) {
                    try {
                      const extractRes = await getGenAIClient().models.generateContent({
                        model: extractModel,
                        contents: [
                          {
                            role: "user",
                            parts: [
                              { inlineData: { mimeType: mime, data: att.data } },
                              {
                                text: "Read and extract ALL text, headings, sections, tables, names, emails, phone numbers, amounts, invoice numbers, dates, clauses, and key observations from this document accurately and completely.",
                              },
                            ],
                          },
                        ],
                      });
                      extracted = (extractRes.text || "").trim();
                      if (extracted) break;
                    } catch (e: any) {
                      const m = String(e?.message || "");
                      if (!m.includes("429") && !m.includes("503") && !m.includes("UNAVAILABLE")) {
                        extracted = `[Could not parse binary file automatically: ${m}]`;
                        break;
                      }
                    }
                  }
                  if (!extracted) {
                    extracted = "[Could not extract text from this file right now due to model availability.]";
                  }
                  send({
                    type: "step_end",
                    id: fileStepId,
                    durationMs: Date.now() - fileStart,
                  });
                  docSections.push(`[Extracted from ${fname}]\n${extracted.slice(0, 40000)}`);
                }
              }

              const combinedDocsText = `${userPromptText}\n\n${docSections.join("\n\n---\n\n").slice(0, 65000)}`;
              if (imageParts.length > 0) {
                userHumanMessage = new HumanMessage({
                  content: [{ type: "text", text: combinedDocsText }, ...imageParts],
                });
              } else {
                userHumanMessage = new HumanMessage(combinedDocsText);
              }
            } else {
              userHumanMessage = new HumanMessage(userPromptText);
            }

            const nowIST = new Date().toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            });
            if (typeof userHumanMessage.content === "string") {
              userHumanMessage = new HumanMessage(
                `[Real-time India (IST): ${nowIST}]\n${userHumanMessage.content}`
              );
            } else if (Array.isArray(userHumanMessage.content)) {
              const updatedParts = userHumanMessage.content.map((part: any, idx: number) =>
                idx === 0 && part?.type === "text"
                  ? { ...part, text: `[Real-time India (IST): ${nowIST}]\n${part.text || ""}` }
                  : part
              );
              userHumanMessage = new HumanMessage({ content: updatedParts });
            }
            inputMessages.push(userHumanMessage);

            const eventStream = candidateAgent.streamEvents(
              { messages: inputMessages },
              runConfig
            );

            for await (const ev of eventStream) {
              if (req.signal?.aborted) break;
              resetModelWatchdog();
              if (ev.event === "on_chat_model_start") {
                stepCounter += 1;
                activeStepId = `llm-${stepCounter}`;
                stepStartedAt = Date.now();
                send({
                  type: "step_start",
                  id: activeStepId,
                  label: usedTool
                    ? "Analyzing data & crafting response"
                    : "Understanding your request",
                });
              } else if (ev.event === "on_chat_model_end") {
                if (activeStepId) {
                  send({
                    type: "step_end",
                    id: activeStepId,
                    durationMs: Date.now() - stepStartedAt,
                  });
                  activeStepId = null;
                }
                const outMsg = ev.data?.output;
                const txt = extractText(outMsg?.content);
                if (txt) finalReply = txt;
              } else if (ev.event === "on_tool_start") {
                usedTool = true;
                stepCounter += 1;
                activeStepId = `tool-${stepCounter}`;
                stepStartedAt = Date.now();
                send({
                  type: "step_start",
                  id: activeStepId,
                  label: formatToolLabel(ev.name || "tool", ev.data?.input),
                });
              } else if (ev.event === "on_tool_end") {
                if (activeStepId) {
                  send({
                    type: "step_end",
                    id: activeStepId,
                    durationMs: Date.now() - stepStartedAt,
                  });
                  activeStepId = null;
                }
                const rawOut = ev.data?.output;
                const toolOutStr =
                  typeof rawOut === "string"
                    ? rawOut
                    : typeof rawOut?.content === "string"
                    ? rawOut.content
                    : extractText(rawOut?.content) ||
                      (typeof rawOut?.lc_kwargs?.content === "string"
                        ? rawOut.lc_kwargs.content
                        : "") ||
                      (typeof rawOut?.kwargs?.content === "string"
                        ? rawOut.kwargs.content
                        : "");
                if (
                  toolOutStr &&
                  (toolOutStr.includes('"generated_deliverable"') ||
                    toolOutStr.includes('"invoice_download"'))
                ) {
                  try {
                    const parsedOut = JSON.parse(toolOutStr.trim());
                    if (
                      parsedOut?.type === "generated_deliverable" ||
                      parsedOut?.type === "invoice_download"
                    ) {
                      structuredToolReply = JSON.stringify(parsedOut);
                    }
                  } catch {}
                }
              }
            }

            clearTimeout(modelTimeout);
            req.signal?.removeEventListener("abort", onClientAbort);

            if (req.signal?.aborted) {
              succeeded = true;
              break;
            }

            recordModelSuccess(modelName, Date.now() - modelAttemptStart);
            send({
              type: "final",
              reply: structuredToolReply || finalReply,
              totalMs: Date.now() - startedAt,
            });
            succeeded = true;
            break;
          } catch (err: any) {
            recordModelFailure(modelName);
            clearTimeout(modelTimeout);
            req.signal?.removeEventListener("abort", onClientAbort);
            if (req.signal?.aborted) {
              succeeded = true;
              break;
            }
            lastError = err;
            if (activeStepId) {
              send({
                type: "step_end",
                id: activeStepId,
                durationMs: Date.now() - stepStartedAt,
              });
            }
            const msg = String(err?.message || "");
            const isTimedOut = modelController.signal.aborted && modelController.signal.reason === "model_timeout";
            const isRetryable =
              isTimedOut ||
              msg.includes("404") ||
              msg.includes("no longer available") ||
              msg.includes("not found") ||
              msg.includes("429") ||
              msg.includes("503") ||
              msg.includes("UNAVAILABLE") ||
              msg.includes("high demand") ||
              msg.includes("overloaded") ||
              msg.includes("Failed to parse stream") ||
              msg.includes("quota") ||
              msg.includes("Too Many Requests") ||
              err?.status === 404 ||
              err?.status === 429 ||
              err?.status === 503;
            if (!isRetryable) break;
            console.warn(`Model ${modelName} failed (${isTimedOut ? "timeout 25s" : msg.slice(0, 60)}), trying next model...`);
          }
        }

        if (!succeeded) {
          const rawErr = String(lastError?.message || "AlbaByte Failed");
          const friendlyErr =
            rawErr.includes("503") || rawErr.includes("high demand") || rawErr.includes("UNAVAILABLE")
              ? "AI servers are temporarily busy right now (high demand). Please click Regenerate or try again in a few seconds! ⏳"
              : rawErr.includes("429") || rawErr.includes("quota")
              ? "AI rate limit reached temporarily. Please try again in a few seconds! ⏳"
              : rawErr;
          send({
            type: "error",
            error: friendlyErr,
          });
        }
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error: any) {
    console.error("FULL ERROR:", error);
    return Response.json(
      { error: error?.message || "AlbaByte Failed" },
      { status: 500 }
    );
  }
}
