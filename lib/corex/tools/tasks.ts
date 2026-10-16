import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { supabase } from "../../supabase";
import { formatTasks } from "../formatter";

export const getTasksTool = tool(
  async () => {
    console.log("GET TASKS TOOL CALLED");

    const { data, error } = await supabase
      .from("tasks")
      .select("*");

    if (error) {
      throw new Error(error.message);
    }

    return formatTasks(data || []);
  },
  {
    name: "get_tasks",

    description:
      "Get CRM TASKS only. Use this tool when the user asks about tasks, today's tasks, pending tasks, completed tasks, overdue tasks, or work that needs to be done. Do NOT use this tool for leads, deals, meetings, invoices, emails, WhatsApp, or follow-ups.",

    schema: z.object({}),
  }
);
export const createTaskTool = tool(
  async ({ title, due_date }) => {
    const { data, error } = await supabase
      .from("tasks")
      .insert([
        {
          title,
          due_date,
          status: "Pending",
        },
      ])
      .select();

    if (error) {
      throw new Error(error.message);
    }

    const task = data?.[0];

    return `✅ Task created successfully.

📝 **Task:** ${task?.title || title}
📅 **Due:** ${
      task?.due_date
        ? new Date(task.due_date).toLocaleDateString("en-IN")
        : due_date
    }
🚦 **Status:** Pending
🆔 **Task ID:** ${task?.id || "N/A"}`;
  },
  {
    name: "create_task",
    description:
      "Create a new CRM task with a title and due date.",
    schema: z.object({
      title: z.string(),
      due_date: z.string(),
    }),
  }
);
export const completeTaskTool = tool(
  async ({ id }) => {
    const { data, error } = await supabase
      .from("tasks")
      .update({
        status: "Completed",
      })
      .eq("id", id)
      .select();

    if (error) {
      throw new Error(error.message);
    }

    if (!data || data.length === 0) {
      return `❌ Task with ID ${id} was not found.`;
    }

    const task = data[0];

    return `✅ Task completed successfully.

📝 **Task:** ${task.title || "Untitled Task"}
🆔 **Task ID:** ${task.id}
🚦 **Status:** Completed`;
  },
  {
    name: "complete_task",
    description:
      "Mark a CRM task as completed using its task ID.",
    schema: z.object({
      id: z.number(),
    }),
  }
);