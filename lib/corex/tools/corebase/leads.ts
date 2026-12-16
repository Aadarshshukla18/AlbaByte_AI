import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { corebaseFetch, getCoreBaseToken, parseJsonArg } from "../../../corebase-client";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveLeadUuid(token: string, rawIdOrName?: string, data?: Record<string, any>): Promise<string> {
  if (rawIdOrName && UUID_RE.test(rawIdOrName.trim())) return rawIdOrName.trim();
  const hint = String(rawIdOrName || data?.lead_name || data?.client_name || data?.name || data?.email || "").trim();
  if (!hint) return "";
  try {
    const res = await corebaseFetch<any>(token, "/manager-dashboard/leads", { params: { search: hint, limit: 20 } });
    const list: any[] = Array.isArray(res) ? res : res?.leads || res?.items || res?.data || [];
    const q = hint.toLowerCase();
    const match =
      list.find((l) => String(l.name || "").toLowerCase() === q || String(l.email || "").toLowerCase() === q) ||
      list[0];
    return match?.id ? String(match.id) : "";
  } catch {
    return "";
  }
}

async function resolveEmployeeUuid(token: string, rawIdOrName?: string): Promise<string> {
  if (rawIdOrName && UUID_RE.test(rawIdOrName.trim())) return rawIdOrName.trim();
  const hint = String(rawIdOrName || "").trim();
  if (!hint) return "";
  try {
    const res = await corebaseFetch<any>(token, "/manager-dashboard/team");
    const list: any[] = Array.isArray(res) ? res : res?.team || res?.members || res?.users || res?.data || [];
    const q = hint.toLowerCase();
    const match =
      list.find(
        (u) =>
          String(u.full_name || u.name || "").toLowerCase() === q ||
          String(u.email || "").toLowerCase() === q
      ) ||
      list.find((u) => String(u.full_name || u.name || "").toLowerCase().includes(q));
    return match?.id ? String(match.id) : hint;
  } catch {
    return hint;
  }
}

export const corebaseLeadsTool = tool(
  async ({ action, lead_id, search, status, limit, data: rawData, note, employee_id, service_id, request_id }, config) => {
    const token = getCoreBaseToken(config);
    const data = parseJsonArg(rawData);

    switch (action) {
      case "list": {
        const res = await corebaseFetch(token, "/manager-dashboard/leads", {
          params: { limit: limit || 50, search, status },
        });
        return JSON.stringify(res);
      }
      case "metrics": {
        const res = await corebaseFetch(token, "/manager-dashboard/leads/metrics");
        return JSON.stringify(res);
      }
      case "get": {
        const resolvedId = await resolveLeadUuid(token, lead_id || search, data);
        if (!resolvedId) throw new Error("lead_id (or matching lead name/email) is required for get");
        const res = await corebaseFetch(token, `/manager-dashboard/leads/${resolvedId}`);
        return JSON.stringify(res);
      }
      case "create": {
        if (!data) throw new Error("data is required to create a lead");
        const res = await corebaseFetch(token, "/manager-dashboard/leads", {
          method: "POST",
          body: data,
        });
        return JSON.stringify(res);
      }
      case "update": {
        const resolvedId = await resolveLeadUuid(token, lead_id, data);
        if (!resolvedId || !data) throw new Error("lead_id and data are required");
        const res = await corebaseFetch(token, `/lead/${resolvedId}`, {
          method: "PATCH",
          body: data,
        });
        return JSON.stringify(res);
      }
      case "delete": {
        const resolvedId = await resolveLeadUuid(token, lead_id, data);
        if (!resolvedId) throw new Error("lead_id is required");
        const res = await corebaseFetch(token, `/manager-dashboard/leads/${resolvedId}`, {
          method: "DELETE",
        });
        return JSON.stringify(res);
      }
      case "add_note": {
        const resolvedId = await resolveLeadUuid(token, lead_id, data);
        const noteText = String(note || data?.note || "").trim();
        if (!resolvedId || !noteText) throw new Error("lead_id and note are required");
        const res = await corebaseFetch(token, `/lead/${resolvedId}/notes`, {
          method: "POST",
          body: { note: noteText },
        });
        return JSON.stringify(res);
      }
      case "assign": {
        const resolvedId = await resolveLeadUuid(token, lead_id, data);
        const resolvedEmpId = await resolveEmployeeUuid(token, employee_id || data?.employee_id || data?.assigned_to);
        if (!resolvedId || !resolvedEmpId) throw new Error("lead_id and employee_id are required");
        const res = await corebaseFetch(token, `/manager-dashboard/leads/${resolvedId}/assign`, {
          method: "PATCH",
          body: { assigned_to: resolvedEmpId },
        });
        return JSON.stringify(res);
      }
      case "pipelines": {
        const res = await corebaseFetch(token, "/lead/pipelines");
        return JSON.stringify(res);
      }
      case "update_working_stages": {
        if (!lead_id || !data) throw new Error("lead_id and data are required");
        const res = await corebaseFetch(token, `/lead/${lead_id}/working-stages`, {
          method: "PATCH",
          body: data,
        });
        return JSON.stringify(res);
      }
      case "update_service_stage": {
        if (!lead_id || !service_id || !data) {
          throw new Error("lead_id, service_id, and data are required");
        }
        const res = await corebaseFetch(
          token,
          `/lead/${lead_id}/services/${encodeURIComponent(service_id)}/stage`,
          { method: "PATCH", body: data }
        );
        return JSON.stringify(res);
      }
      case "service_requests": {
        if (!lead_id) throw new Error("lead_id is required");
        const res = await corebaseFetch(token, `/lead/${lead_id}/service-requests`);
        return JSON.stringify(res);
      }
      case "accept_service_request": {
        if (!lead_id || !request_id) throw new Error("lead_id and request_id are required");
        const res = await corebaseFetch(
          token,
          `/lead/${lead_id}/service-requests/${request_id}/accept`,
          { method: "POST", body: data || {} }
        );
        return JSON.stringify(res);
      }
      case "deny_service_request": {
        if (!lead_id || !request_id) throw new Error("lead_id and request_id are required");
        const res = await corebaseFetch(
          token,
          `/lead/${lead_id}/service-requests/${request_id}/deny`,
          { method: "POST", body: data || {} }
        );
        return JSON.stringify(res);
      }
      case "save_business_details": {
        if (!lead_id || !data) throw new Error("lead_id and data are required");
        const res = await corebaseFetch(token, `/lead/${lead_id}/business-details`, {
          method: "POST",
          body: data,
        });
        return JSON.stringify(res);
      }
    }
  },
  {
    name: "corebase_leads",
    description:
      "Manage CoreBase Leads, Clients, Pipelines, Notes, Assignments, Service Stages & Requests (also covers CA / GST & ITR / MSME client leads). Actions: list, metrics, get, create, update, delete, add_note, assign, pipelines, update_working_stages, update_service_stage, service_requests, accept_service_request, deny_service_request, save_business_details.",
    schema: z.object({
      action: z.enum([
        "list",
        "metrics",
        "get",
        "create",
        "update",
        "delete",
        "add_note",
        "assign",
        "pipelines",
        "update_working_stages",
        "update_service_stage",
        "service_requests",
        "accept_service_request",
        "deny_service_request",
        "save_business_details",
      ]),
      lead_id: z.string().optional().describe("Lead ID"),
      search: z.string().optional().describe("Search query for listing leads"),
      status: z.string().optional().describe("Filter by status/stage"),
      limit: z.number().optional().describe("Max leads to return (default 50)"),
      note: z.string().optional().describe("Note text for add_note"),
      employee_id: z.string().optional().describe("Employee/user ID for assign"),
      service_id: z.string().optional().describe("Service ID for update_service_stage"),
      request_id: z.string().optional().describe("Service request ID"),
      data: z.string().optional().describe("JSON string payload for create/update actions, e.g. '{\"name\":\"Acme\"}'"),
    }),
  }
);
