import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { corebaseFetch, getCoreBaseToken } from "../../../corebase-client";

export const corebaseReportsAnalyticsTool = tool(
  async ({ action, start_date, end_date, query }, config) => {
    const token = getCoreBaseToken(config);
    const params = { start_date, end_date };

    switch (action) {
      case "manager_analytics":
        return JSON.stringify(await corebaseFetch(token, "/manager-dashboard/analytics"));
      case "report_overview":
        return JSON.stringify(await corebaseFetch(token, "/reports/overview", { params }));
      case "service_reports":
        return JSON.stringify(await corebaseFetch(token, "/reports/services", { params }));
      case "employee_reports":
        return JSON.stringify(await corebaseFetch(token, "/reports/employees", { params }));
      case "source_reports":
        return JSON.stringify(await corebaseFetch(token, "/reports/sources", { params }));
      case "agentic_query":
        if (!query) throw new Error("query is required for agentic_query");
        return JSON.stringify(
          await corebaseFetch(token, "/reports/agentic-query", {
            method: "POST",
            body: { query, start_date, end_date },
          })
        );
    }
  },
  {
    name: "corebase_reports_analytics",
    description:
      "Access CoreBase Reports, Analytics, Service Breakdown, Employee Performance, Lead Sources, and Agentic Report Queries (also powers CA/MSME/Marketing analytics). Actions: manager_analytics, report_overview, service_reports, employee_reports, source_reports, agentic_query.",
    schema: z.object({
      action: z.enum([
        "manager_analytics",
        "report_overview",
        "service_reports",
        "employee_reports",
        "source_reports",
        "agentic_query",
      ]),
      start_date: z.string().optional().describe("YYYY-MM-DD"),
      end_date: z.string().optional().describe("YYYY-MM-DD"),
      query: z.string().optional().describe("Natural language report query"),
    }),
  }
);
