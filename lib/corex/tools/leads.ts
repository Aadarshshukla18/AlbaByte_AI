import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { supabase } from "../../supabase";
import { formatLeads } from "../formatter";

export const getLeadsTool = tool(
  async () => {
    console.log("GET LEADS TOOL CALLED");

    const { data, error } = await supabase
      .from("leads")
      .select("*");

    if (error) {
      throw new Error(error.message);
    }

    return formatLeads(data || []);
  },
  {
    name: "get_leads",

    description:
      "Get CRM LEADS only. Use this tool for lead lists, customer lists, showing leads, finding leads, or retrieving lead information. Do NOT use this tool for deals, tasks, meetings, invoices, emails, WhatsApp, or follow-ups.",

    schema: z.object({}),
  }
);