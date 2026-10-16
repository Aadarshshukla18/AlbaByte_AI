import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { supabase } from "../../supabase";
import { formatDeals } from "../formatter";

export const getDealsTool = tool(
  async () => {
    console.log("GET DEALS TOOL CALLED");

    const { data, error } = await supabase
      .from("deals")
      .select("*");

    if (error) {
      throw new Error(error.message);
    }

    return formatDeals(data || []);
  },
  {
    name: "get_deals",

    description:
      "Get CRM deals only. Use this tool when the user asks about deals, open deals, sales opportunities, deal value, deal stage, sales pipeline, or active deals. Do NOT use this tool for leads, tasks, meetings, or follow-ups.",

    schema: z.object({}),
  }
);