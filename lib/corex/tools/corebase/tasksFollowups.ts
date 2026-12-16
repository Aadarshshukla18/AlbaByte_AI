import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { corebaseFetch, corebaseFetchWithFallback, getCoreBaseToken, parseJsonArg } from "../../../corebase-client";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveTaskLeadUuid(token: string, rawLeadId?: string, data?: Record<string, any>): Promise<string | undefined> {
  const candidate = String(rawLeadId || data?.lead_id || "").trim();
  if (candidate && UUID_RE.test(candidate)) return candidate;
  const hint = String(candidate || data?.lead_name || data?.client_name || "").trim();
  if (!hint) return undefined;
  try {
    const res = await corebaseFetch<any>(token, "/manager-dashboard/leads", { params: { search: hint, limit: 10 } });
    const list: any[] = Array.isArray(res) ? res : res?.leads || res?.items || res?.data || [];
    const q = hint.toLowerCase();
    const match = list.find((l) => String(l.name || "").toLowerCase() === q) || list[0];
    return match?.id ? String(match.id) : undefined;
  } catch {
    return undefined;
  }
}

export const corebaseTasksFollowupsTool = tool(
  async ({ action, id, status, lead_id, data: rawData }, config) => {
    const token = getCoreBaseToken(config);
    const data = parseJsonArg(rawData);

    switch (action) {
      case "list_tasks": {
        const res = await corebaseFetchWithFallback(token, [
          { path: "/manager-dashboard/tasks", params: { status, lead_id } },
          { path: "/tasks/", params: { status, lead_id } },
        ]);
        return JSON.stringify(res);
      }
      case "create_task": {
        if (!data) throw new Error("data is required to create a task");
        const resolvedLeadId = await resolveTaskLeadUuid(token, lead_id, data);
        const taskBody = { ...data, ...(resolvedLeadId ? { lead_id: resolvedLeadId } : {}) };
        const res = await corebaseFetchWithFallback(token, [
          { path: "/manager-dashboard/tasks", method: "POST", body: taskBody },
          { path: "/tasks/", method: "POST", body: taskBody },
        ]);
        return JSON.stringify(res);
      }
      case "update_task": {
        if (!id || !data) throw new Error("id and data are required to update a task");
        const res = await corebaseFetchWithFallback(token, [
          { path: `/manager-dashboard/tasks/${id}`, method: "PATCH", body: data },
          { path: `/manager-dashboard/tasks/${id}`, method: "PUT", body: data },
          { path: `/tasks/${id}`, method: "PATCH", body: data },
        ]);
        return JSON.stringify(res);
      }
      case "reschedule_task": {
        if (!id || !data) throw new Error("id and data are required to reschedule a task");
        const res = await corebaseFetchWithFallback(token, [
          { path: `/manager-dashboard/tasks/${id}/reschedule`, method: "POST", body: data },
          { path: `/tasks/${id}/reschedule`, method: "POST", body: data },
        ]);
        return JSON.stringify(res);
      }
      case "process_due_reminders": {
        const res = await corebaseFetch(token, "/tasks/reminders/process-due", {
          method: "POST",
          body: {},
        });
        return JSON.stringify(res);
      }
      case "list_followups": {
        const res = await corebaseFetchWithFallback(token, [
          { path: "/manager-dashboard/followups", params: { status, lead_id } },
          { path: "/followups/", params: { status, lead_id } },
        ]);
        return JSON.stringify(res);
      }
      case "create_followup": {
        if (!data) throw new Error("data is required to create a follow-up");
        const resolvedLeadId = await resolveTaskLeadUuid(token, lead_id, data);
        const fuBody = { ...data, ...(resolvedLeadId ? { lead_id: resolvedLeadId } : {}) };
        const res = await corebaseFetchWithFallback(token, [
          { path: "/manager-dashboard/followups", method: "POST", body: fuBody },
          { path: "/followups/", method: "POST", body: fuBody },
        ]);
        return JSON.stringify(res);
      }
      case "update_followup": {
        if (!id || !data) throw new Error("id and data are required to update a follow-up");
        const res = await corebaseFetchWithFallback(token, [
          { path: `/manager-dashboard/followups/${id}`, method: "PATCH", body: data },
          { path: `/followups/${id}`, method: "PATCH", body: data },
        ]);
        return JSON.stringify(res);
      }
      case "delete_followup": {
        if (!id) throw new Error("id is required to delete a follow-up");
        const res = await corebaseFetchWithFallback(token, [
          { path: `/manager-dashboard/followups/${id}`, method: "DELETE" },
          { path: `/followups/${id}`, method: "DELETE" },
        ]);
        return JSON.stringify(res);
      }
    }
  },
  {
    name: "corebase_tasks_followups",
    description:
      "Manage CoreBase Tasks and Follow-ups. Actions: list_tasks, create_task, update_task (e.g. status: Completed), reschedule_task, process_due_reminders, list_followups, create_followup, update_followup, delete_followup.",
    schema: z.object({
      action: z.enum([
        "list_tasks",
        "create_task",
        "update_task",
        "reschedule_task",
        "process_due_reminders",
        "list_followups",
        "create_followup",
        "update_followup",
        "delete_followup",
      ]),
      id: z.string().optional().describe("Task ID or Follow-up ID"),
      status: z.string().optional().describe("Optional status filter"),
      lead_id: z.string().optional().describe("Optional lead ID filter"),
      data: z.string().optional().describe("JSON string payload (e.g. '{\"title\":\"Call client\",\"status\":\"Completed\"}')"),
    }),
  }
);
