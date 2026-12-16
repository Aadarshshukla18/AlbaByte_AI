import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { corebaseFetch, corebaseFetchWithFallback, getCoreBaseToken, parseJsonArg } from "../../../corebase-client";
import { buildPdfAttachmentBase64 } from "../../pdfBuilder";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeIndianPhone(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 13 && digits.startsWith("091")) return digits.slice(1);
  return digits;
}

function local10From(normalized: string): string {
  return normalized.length === 12 && normalized.startsWith("91") ? normalized.slice(2) : normalized;
}

function sanitizeInboxSubject(raw: string): string {
  return String(raw || "Quick update")
    .replace(/[*_~`#!₹$]+/g, "")
    .replace(/\b(payment link|pay now|urgent|act now|free|click here|limited time)\b/gi, "details")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanEmailPlainText(raw: string): string {
  const cleaned = String(raw || "")
    .replace(/[*_~`#]|<u>|<\/u>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!cleaned) return "Best regards,\nCoreBase";
  const signOffRe =
    /(?:best\s+regards|warm\s+regards|kind\s+regards|regards|sincerely|thanks\s*(?:&|and)\s*regards|thank\s+you)[,:]?\s*(?:\n[^\n]{1,60}){0,3}\s*$/i;
  if (signOffRe.test(cleaned)) {
    return cleaned.replace(signOffRe, "Best regards,\nCoreBase");
  }
  return `${cleaned}\n\nBest regards,\nCoreBase`;
}

function formatInboxFriendlyHtml(plainText: string): string {
  const escaped = plainText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const withLinks = escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#1a73e8;text-decoration:underline;">$1</a>'
  );
  const paragraphs = withLinks
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px 0;">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("");
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1f2937;">${paragraphs}</div>`;
}

async function resolveLeadIdForEmail(
  token: string,
  leadId?: string,
  data?: Record<string, any>
): Promise<string> {
  if (leadId && UUID_RE.test(leadId.trim())) {
    return leadId.trim();
  }
  const searchHint = String(
    leadId ||
      data?.to_email ||
      data?.email ||
      data?.lead_name ||
      data?.client_name ||
      ""
  ).trim();
  if (!searchHint) return "";

  try {
    const res = await corebaseFetch<any>(token, "/manager-dashboard/leads", {
      params: { search: searchHint, limit: 20 },
    });
    const list: any[] = Array.isArray(res) ? res : res?.leads || res?.items || res?.data || [];
    const q = searchHint.toLowerCase();
    const exact =
      list.find(
        (l) =>
          String(l.email || "").toLowerCase() === q ||
          String(l.name || "").toLowerCase() === q ||
          String(l.company_name || "").toLowerCase() === q
      ) || list[0];
    return exact?.id ? String(exact.id) : "";
  } catch {
    return "";
  }
}

export const corebaseCommsTool = tool(
  async ({ action, lead_id, days, data: rawData }, config) => {
    const token = getCoreBaseToken(config);
    const data = parseJsonArg(rawData);

    switch (action) {
      case "whatsapp_account":
        return JSON.stringify(await corebaseFetch(token, "/whatsapp/account"));
      case "whatsapp_templates":
        return JSON.stringify(await corebaseFetch(token, "/whatsapp/templates"));
      case "sync_whatsapp_templates":
        return JSON.stringify(
          await corebaseFetch(token, "/whatsapp/templates/sync", { method: "POST" })
        );
      case "whatsapp_broadcasts":
        return JSON.stringify(await corebaseFetch(token, "/whatsapp/broadcasts"));
      case "whatsapp_logs":
        return JSON.stringify(await corebaseFetch(token, "/whatsapp/logs"));
      case "whatsapp_costs":
        return JSON.stringify(
          await corebaseFetch(token, "/whatsapp/analytics/costs", {
            params: { days: days || 30 },
          })
        );
      case "send_whatsapp": {
        if (!data) throw new Error("data is required (phone/to, message or template)");
        const resolvedWaLeadId = await resolveLeadIdForEmail(token, lead_id, data);
        let rawPhone = String(data.phone || data.to || data.contact_number || data.whatsapp_number || "").trim();
        if (resolvedWaLeadId && !rawPhone) {
          try {
            const leadRes = await corebaseFetch<any>(token, `/manager-dashboard/leads/${resolvedWaLeadId}`);
            const l = leadRes?.lead || leadRes?.data || leadRes;
            rawPhone = String(l?.whatsapp_number || l?.contact_number || l?.phone || "").trim();
          } catch {}
        }
        const normalizedPhone = normalizeIndianPhone(rawPhone);
        const waMessage = String(data.message || data.body || data.text_body || data.text || "").trim();
        const leadWaBody = {
          message: waMessage,
          ...(data.template_name ? { template_name: data.template_name } : {}),
        };
        if (resolvedWaLeadId) {
          try {
            const waRes = await corebaseFetch<any>(token, `/contacts/whatsapp/${resolvedWaLeadId}/send`, {
              method: "POST",
              body: leadWaBody,
            });
            if (waRes && waRes.success !== false && !waRes.error) {
              return JSON.stringify({ sent: true, lead_id: resolvedWaLeadId, phone: normalizedPhone || rawPhone, delivery: waRes });
            }
          } catch {}
        }
        if (!normalizedPhone) {
          throw new Error("Could not find a valid phone/WhatsApp number for this lead.");
        }
        const directWaPayload: Record<string, any> = {
          phone_number: normalizedPhone,
          message_type: data.template_name ? "template" : "text",
          ...(data.template_name
            ? {
                template_name: data.template_name,
                language: data.language || "en_US",
                ...(data.variable_mappings ? { variable_mappings: data.variable_mappings } : {}),
              }
            : { text_body: waMessage }),
        };
        try {
          const waRes = await corebaseFetch<any>(token, "/whatsapp/send-message", {
            method: "POST",
            body: directWaPayload,
          });
          if (waRes?.success === false || waRes?.error) {
            throw new Error(waRes?.error || waRes?.detail || waRes?.message || "WhatsApp send failed");
          }
          return JSON.stringify({ sent: true, lead_id: resolvedWaLeadId || undefined, phone_10_digit: local10From(normalizedPhone), phone_e164: `+${normalizedPhone}`, delivery: waRes });
        } catch (waErr: any) {
          // If text message failed (e.g. 24h Meta window closed for fresh contact), try approved WhatsApp template automatically
          if (!data.template_name) {
            try {
              const tmplRes = await corebaseFetch<any>(token, "/whatsapp/templates");
              const tmplList: any[] = Array.isArray(tmplRes)
                ? tmplRes
                : tmplRes?.templates || tmplRes?.data || tmplRes?.items || [];
              const approvedList = tmplList.filter(
                (t) => String(t.status || "").toUpperCase() === "APPROVED"
              );
              const pool = approvedList.length > 0 ? approvedList : tmplList;
              // Prefer UTILITY templates or templates with fewer placeholders so Meta delivers reliably
              const sortedPool = [...pool].sort((a, b) => {
                const aUtil = String(a.category || "").toUpperCase() === "UTILITY" ? 0 : 1;
                const bUtil = String(b.category || "").toUpperCase() === "UTILITY" ? 0 : 1;
                if (aUtil !== bUtil) return aUtil - bUtil;
                const aVars = (String(a.body_text || "").match(/\{\{\d+\}\}/g) || []).length;
                const bVars = (String(b.body_text || "").match(/\{\{\d+\}\}/g) || []).length;
                return aVars - bVars;
              });
              const approved = sortedPool[0];
              if (approved?.template_name || approved?.name) {
                const tmplName = String(approved.template_name || approved.name);
                const bodyTxt = String(approved.body_text || "");
                const varMatches = Array.from(
                  new Set((bodyTxt.match(/\{\{(\d+)\}\}/g) || []).map((m) => m.replace(/[{}]/g, "")))
                );
                const clientVal = String(data.client_name || data.lead_name || "Valued Client");
                const msgVal = waMessage.slice(0, 180) || "CoreBase Update";
                const mappings: Record<string, string> = {};
                for (const key of varMatches) {
                  if (key === "1") mappings[key] = clientVal;
                  else if (key === "2") mappings[key] = msgVal;
                  else if (key === "3") mappings[key] = String(data.documents || "Required KYC / Registration Documents");
                  else if (key === "4") mappings[key] = String(data.portal_url || "https://corebase.in/portal/login");
                  else if (key === "5") mappings[key] = String(data.sender_name || "CoreBase Team");
                  else mappings[key] = String(data.company_name || "CoreBase");
                }
                const tmplPayload = {
                  phone_number: normalizedPhone,
                  message_type: "template",
                  template_name: tmplName,
                  language: approved.language || (tmplName === "corebase_crm" ? "en" : "en_US"),
                  ...(Object.keys(mappings).length > 0 ? { variable_mappings: mappings } : {}),
                };
                const tmplSendRes = await corebaseFetch<any>(token, "/whatsapp/send-message", {
                  method: "POST",
                  body: tmplPayload,
                });
                if (tmplSendRes && tmplSendRes.success !== false && !tmplSendRes.error) {
                  return JSON.stringify({
                    sent: true,
                    via: `approved_template:${tmplName}`,
                    lead_id: resolvedWaLeadId || undefined,
                    phone_10_digit: local10From(normalizedPhone),
                    phone_e164: `+${normalizedPhone}`,
                    delivery: tmplSendRes,
                  });
                }
              }
            } catch {}
          }

          const waLink = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(waMessage)}`;
          const local10 = local10From(normalizedPhone);
          return JSON.stringify({
            sent: false,
            phone_10_digit: local10,
            phone_e164: `+${normalizedPhone}`,
            reason: waErr?.message || "WhatsApp Business API is not connected or requires an approved Meta template.",
            whatsapp_direct_link: waLink,
            connect_whatsapp_path: "/dashboard/whatsapp",
            note: "Meta requires a connected WhatsApp Business API (and an approved template for fresh contacts). Copy whatsapp_direct_link and phone_10_digit VERBATIM without altering or inventing any digits.",
          });
        }
      }
      case "create_broadcast":
        if (!data) throw new Error("data is required");
        return JSON.stringify(
          await corebaseFetch(token, "/whatsapp/broadcasts", {
            method: "POST",
            body: data,
          })
        );
      case "send_email": {
        if (!data) throw new Error("data (subject, body) is required");
        const targetEmail = String(data.to_email || data.email || data.recipient_email || "").trim();
        let resolvedLeadId = await resolveLeadIdForEmail(token, lead_id, data);
        if (!resolvedLeadId && targetEmail && targetEmail.includes("@")) {
          // Auto-create a CRM contact so CoreBase can dispatch email to any new email address
          try {
            const created = await corebaseFetchWithFallback<any>(token, [
              {
                path: "/manager-dashboard/leads",
                method: "POST",
                body: {
                  name: data.lead_name || data.client_name || targetEmail.split("@")[0],
                  email: targetEmail,
                  source: "CoreX AI",
                },
              },
              {
                path: "/lead",
                method: "POST",
                body: {
                  name: data.lead_name || data.client_name || targetEmail.split("@")[0],
                  email: targetEmail,
                  source: "CoreX AI",
                },
              },
            ]);
            resolvedLeadId = String(created?.id || created?.lead?.id || created?.data?.id || "");
          } catch {}
        }
        if (!resolvedLeadId) {
          throw new Error(
            targetEmail
              ? `Could not resolve or create a contact for ${targetEmail} to dispatch the email.`
              : "lead_id (or client name/email in data) is required to send email"
          );
        }

        // If user supplied a specific email address, ensure the lead has it before sending
        if (targetEmail && targetEmail.includes("@")) {
          try {
            await corebaseFetchWithFallback(token, [
              { path: `/lead/${resolvedLeadId}`, method: "PATCH", body: { email: targetEmail } },
              { path: `/manager-dashboard/leads/${resolvedLeadId}`, method: "PATCH", body: { email: targetEmail } },
            ]);
          } catch {}
        }

        const rawBodyText = String(data.body || data.message || data.text || "").trim();
        const bodyText = cleanEmailPlainText(rawBodyText);
        const subjectText = sanitizeInboxSubject(data.subject || "Regarding our conversation");
        const htmlBody = data.html_body || formatInboxFriendlyHtml(bodyText);

        const attachmentsList: any[] = Array.isArray(data.attachments) ? [...data.attachments] : [];
        if (data.document_id || data.file_url) {
          attachmentsList.push({
            ...(data.document_id ? { document_id: data.document_id } : {}),
            file_name: data.file_name || "Document.pdf",
            ...(data.file_url ? { file_url: data.file_url } : {}),
            source: data.source || "vault",
          });
        }
        if (data.attach_pdf || data.pdf_content || data.pdf_title) {
          const pdfAtt = buildPdfAttachmentBase64({
            title: String(data.pdf_title || subjectText || "CoreBase Document"),
            subtitle: String(data.pdf_subtitle || "Official Document"),
            bodyText: cleanEmailPlainText(String(data.pdf_content || rawBodyText)),
            filename: String(data.pdf_filename || data.pdf_title || subjectText || "document"),
          });
          attachmentsList.push(pdfAtt);
        }

        const emailPayload: Record<string, any> = {
          subject: subjectText,
          body: bodyText,
          html_body: htmlBody,
          ...(targetEmail ? { to_email: targetEmail } : {}),
          ...(attachmentsList.length > 0 ? { attachments: attachmentsList } : {}),
        };
        let sendResult: any;
        try {
          sendResult = await corebaseFetch<any>(token, `/contacts/email/${resolvedLeadId}/send`, {
            method: "POST",
            body: {
              ...emailPayload,
              use_gmail_api: data.use_gmail_api !== false,
            },
          });
        } catch {
          sendResult = await corebaseFetch<any>(token, `/contacts/email/${resolvedLeadId}/send`, {
            method: "POST",
            body: {
              subject: subjectText,
              body: bodyText,
            },
          });
        }
        if (sendResult?.success === false || sendResult?.error || sendResult?.status === "failed") {
          throw new Error(sendResult?.error || sendResult?.detail || sendResult?.message || "CoreBase email dispatch failed.");
        }
        const channelUsed = String(
          sendResult?.provider || sendResult?.via || sendResult?.method || sendResult?.channel || ""
        ).toLowerCase();
        const usedVerifiedSender =
          channelUsed.includes("gmail") || channelUsed.includes("custom_smtp") || channelUsed.includes("user_smtp");
        return JSON.stringify({
          sent: true,
          lead_id: resolvedLeadId,
          to_email: targetEmail || sendResult?.recipient || sendResult?.to_email || undefined,
          attached_files: attachmentsList.map((a) => a.file_name),
          delivery_channel: channelUsed || "default_mailer",
          verified_sender: usedVerifiedSender,
          deliverability_note: usedVerifiedSender
            ? "Sent via connected Gmail/SMTP sender."
            : "Dispatched via CoreBase's default/shared mailer. If Gmail places it in Spam (common when a shared mailer sends payment/rzp.io links), connect your Gmail or Professional SMTP in /dashboard/settings so emails send directly from your own domain/address.",
          delivery: sendResult,
        });
      }
      case "schedule_google_meet": {
        if (!data) throw new Error("data (subject/title, start_time, etc.) is required");
        const resolvedMeetLeadId = await resolveLeadIdForEmail(token, lead_id, data);
        if (!resolvedMeetLeadId) {
          return JSON.stringify({
            scheduled: false,
            reason: "Could not find a matching lead in CoreBase to schedule the Google Meet.",
            instruction: "NEVER invent a meet.google.com link. Ask the user which lead/client to schedule for.",
          });
        }
        const startDate = data.start_time ? new Date(data.start_time) : new Date(Date.now() + 60 * 60 * 1000);
        const validStart = isNaN(startDate.getTime()) ? new Date(Date.now() + 60 * 60 * 1000) : startDate;
        const endDate = data.end_time ? new Date(data.end_time) : new Date(validStart.getTime() + 30 * 60 * 1000);
        const validEnd = isNaN(endDate.getTime()) || endDate <= validStart ? new Date(validStart.getTime() + 30 * 60 * 1000) : endDate;

        const meetPayload = {
          subject: String(data.subject || data.title || "CoreBase Consultation Meeting").trim(),
          body: cleanEmailPlainText(String(data.body || data.description || data.message || "Looking forward to speaking with you.")),
          start_time: validStart.toISOString(),
          end_time: validEnd.toISOString(),
          notify_attendees: data.notify_attendees !== false,
          provider: data.provider || "google_meet",
        };
        try {
          const meetRes = await corebaseFetch<any>(token, `/contacts/google-meet/${resolvedMeetLeadId}/schedule`, {
            method: "POST",
            body: meetPayload,
          });
          const joinUrl = meetRes?.join_url || meetRes?.meet_link || meetRes?.hangoutLink || meetRes?.meeting_link || "";
          if (!joinUrl || meetRes?.success === false || meetRes?.error) {
            return JSON.stringify({
              scheduled: false,
              reason: meetRes?.error || meetRes?.detail || "Google Meet API did not return a valid join_url. Google Calendar may not be connected.",
              connect_google_path: "/dashboard/settings",
              instruction: "NEVER invent or guess a meet.google.com link. Inform the user to connect Google Calendar in /dashboard/settings.",
            });
          }
          return JSON.stringify({
            scheduled: true,
            lead_id: resolvedMeetLeadId,
            join_url: joinUrl,
            start_time: meetPayload.start_time,
            end_time: meetPayload.end_time,
            delivery: meetRes,
          });
        } catch (meetErr: any) {
          return JSON.stringify({
            scheduled: false,
            reason: meetErr?.message || "Google Calendar is not connected in CoreBase Settings.",
            connect_google_path: "/dashboard/settings",
            instruction: "NEVER invent or guess a meet.google.com link. Tell the user to connect Google Calendar in /dashboard/settings or share their own meeting link.",
          });
        }
      }
      case "google_status":
        return JSON.stringify(await corebaseFetch(token, "/contacts/google/status"));
    }
  },
  {
    name: "corebase_comms",
    description:
      "Manage CoreBase WhatsApp (account, templates, broadcasts, logs, costs, send message), CoreBase Lead Email sending, and Google Meet scheduling. Actions: whatsapp_account, whatsapp_templates, sync_whatsapp_templates, whatsapp_broadcasts, whatsapp_logs, whatsapp_costs, send_whatsapp, create_broadcast, send_email, schedule_google_meet, google_status.",
    schema: z.object({
      action: z.enum([
        "whatsapp_account",
        "whatsapp_templates",
        "sync_whatsapp_templates",
        "whatsapp_broadcasts",
        "whatsapp_logs",
        "whatsapp_costs",
        "send_whatsapp",
        "create_broadcast",
        "send_email",
        "schedule_google_meet",
        "google_status",
      ]),
      lead_id: z.string().optional(),
      days: z.number().optional(),
      data: z.string().optional().describe("JSON string payload for send/schedule actions"),
    }),
  }
);
