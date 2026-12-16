import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { corebaseFetch, getCoreBaseToken, parseJsonArg } from "../../../corebase-client";

async function resolveHrmsUserId(token: string, explicitUid: any, config: any): Promise<string> {
  let uid = String(explicitUid || config?.configurable?.user_id || "").trim();
  if (!uid || uid === "corebase-user") {
    try {
      const me = await corebaseFetch<any>(token, "/auth/me");
      uid = String(me?.id || me?.user?.id || uid || "").trim();
    } catch {}
  }
  return uid;
}

export const corebaseHrmsTool = tool(
  async ({ action, user_id, approval_id, month, year, date, data: rawData }, config) => {
    const token = getCoreBaseToken(config);
    const data = parseJsonArg(rawData);

    switch (action) {
      case "dashboard_summary":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/dashboard/summary", { params: { month, year } })
        );
      case "attendance_trend":
        return JSON.stringify(await corebaseFetch(token, "/hrms/dashboard/attendance-trend"));
      case "feeds":
        return JSON.stringify(await corebaseFetch(token, "/hrms/dashboard/feeds"));
      case "list_employees":
        return JSON.stringify(await corebaseFetch(token, "/hrms/employees"));
      case "employee_profile":
        if (!user_id) throw new Error("user_id is required");
        return JSON.stringify(
          await corebaseFetch(token, `/hrms/employees/${user_id}/profile-snapshot`)
        );
      case "list_attendance":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/attendance", { params: { date, user_id } })
        );
      case "daily_audit":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/attendance/daily-audit", { params: { date } })
        );
      case "monthly_attendance":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/attendance/monthly", { params: { month, year, user_id } })
        );
      case "my_attendance_summary":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/attendance/my-summary", { params: { month, year } })
        );
      case "mark_attendance": {
        const d = data || {};
        const resolvedUid = await resolveHrmsUserId(token, d.user_id || user_id, config);
        const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
        const resolvedDate = String(d.date || date || todayIST).trim();
        const resolvedStatus = String(d.status || "PRESENT")
          .trim()
          .toUpperCase()
          .replace(/[\s-]+/g, "_");
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/attendance/mark", {
            method: "POST",
            body: {
              ...d,
              user_id: resolvedUid,
              date: resolvedDate,
              status: resolvedStatus,
            },
          })
        );
      }
      case "list_leaves":
        return JSON.stringify(await corebaseFetch(token, "/hrms/leaves"));
      case "apply_leave": {
        const d = data || {};
        const resolvedUid = await resolveHrmsUserId(token, d.user_id || user_id, config);
        const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
        const startDate = String(d.start_date || d.date || date || todayIST).trim();
        const endDate = String(d.end_date || startDate).trim();
        const msDiff = Math.max(0, new Date(endDate).getTime() - new Date(startDate).getTime());
        const daysCount = Number(d.days_count) || Math.floor(msDiff / (24 * 60 * 60 * 1000)) + 1;
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/leaves", {
            method: "POST",
            body: {
              ...d,
              user_id: resolvedUid,
              leave_type: String(d.leave_type || "CASUAL").trim().toUpperCase(),
              start_date: startDate,
              end_date: endDate,
              days_count: daysCount,
              reason: String(d.reason || "Personal / Official leave request").trim(),
            },
          })
        );
      }
      case "list_regularizations":
        return JSON.stringify(await corebaseFetch(token, "/hrms/regularizations"));
      case "apply_regularization": {
        const d = data || {};
        const resolvedUid = await resolveHrmsUserId(token, d.user_id || user_id, config);
        const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
        const attDate = String(d.attendance_date || d.date || date || todayIST).trim();
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/regularizations", {
            method: "POST",
            body: {
              ...d,
              user_id: resolvedUid,
              attendance_date: attDate,
              reason: String(d.reason || "Attendance regularization requested via CoreX").trim(),
            },
          })
        );
      }
      case "approval_action":
        if (!approval_id || !data) throw new Error("approval_id and data (action, notes) required");
        return JSON.stringify(
          await corebaseFetch(token, `/hrms/approvals/${approval_id}/action`, {
            method: "POST",
            body: data,
          })
        );
      case "payroll_snapshot":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/payroll/snapshot", { params: { month, year } })
        );
      case "calculate_payroll":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/payroll/calculate", { params: { month, year } })
        );
      case "run_payroll":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/payroll/run", {
            method: "POST",
            body: { month, year },
          })
        );
      case "disburse_payroll":
        return JSON.stringify(
          await corebaseFetch(token, "/hrms/payroll/disburse", {
            method: "POST",
            body: data || { month, year },
          })
        );
      case "list_shifts":
        return JSON.stringify(await corebaseFetch(token, "/hrms/shifts"));
      case "list_roles":
        return JSON.stringify(await corebaseFetch(token, "/hrms/roles"));
      case "list_devices":
        return JSON.stringify(await corebaseFetch(token, "/hrms/devices"));
      case "my_portal_data":
        return JSON.stringify(await corebaseFetch(token, "/hrms/me/portal-data"));
      case "my_payslips":
        return JSON.stringify(await corebaseFetch(token, "/hrms/me/payslips"));
    }
  },
  {
    name: "corebase_hrms",
    description:
      "Manage CoreBase HRMS, Workforce, Attendance, Check-in, Leaves, Regularizations, Approvals, Payroll, Shifts, Roles, Biometric Devices, and Employee Self-Service (ESS). Actions: dashboard_summary, attendance_trend, feeds, list_employees, employee_profile, list_attendance, daily_audit, monthly_attendance, my_attendance_summary, mark_attendance, list_leaves, apply_leave, list_regularizations, apply_regularization, approval_action, payroll_snapshot, calculate_payroll, run_payroll, disburse_payroll, list_shifts, list_roles, list_devices, my_portal_data, my_payslips.",
    schema: z.object({
      action: z.enum([
        "dashboard_summary",
        "attendance_trend",
        "feeds",
        "list_employees",
        "employee_profile",
        "list_attendance",
        "daily_audit",
        "monthly_attendance",
        "my_attendance_summary",
        "mark_attendance",
        "list_leaves",
        "apply_leave",
        "list_regularizations",
        "apply_regularization",
        "approval_action",
        "payroll_snapshot",
        "calculate_payroll",
        "run_payroll",
        "disburse_payroll",
        "list_shifts",
        "list_roles",
        "list_devices",
        "my_portal_data",
        "my_payslips",
      ]),
      user_id: z.string().optional(),
      approval_id: z.string().optional(),
      month: z.number().optional(),
      year: z.number().optional(),
      date: z.string().optional().describe("YYYY-MM-DD"),
      data: z.string().optional().describe("JSON string payload for write actions"),
    }),
  }
);
