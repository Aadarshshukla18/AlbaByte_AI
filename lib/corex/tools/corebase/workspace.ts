import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { corebaseFetch, getCoreBaseToken, parseJsonArg } from "../../../corebase-client";

export const corebaseWorkspaceTool = tool(
  async ({ action, member_id, notification_id, domain, data: rawData }, config) => {
    const token = getCoreBaseToken(config);
    const data = parseJsonArg(rawData);

    switch (action) {
      case "me":
        return JSON.stringify(await corebaseFetch(token, "/auth/me"));
      case "list_team":
        return JSON.stringify(await corebaseFetch(token, "/manager-dashboard/team"));
      case "onboard_team_member":
        if (!data) throw new Error("data is required");
        return JSON.stringify(
          await corebaseFetch(token, "/manager-dashboard/team/onboard", {
            method: "POST",
            body: data,
          })
        );
      case "update_team_member":
        if (!member_id || !data) throw new Error("member_id and data are required");
        return JSON.stringify(
          await corebaseFetch(token, `/manager-dashboard/team/${member_id}`, {
            method: "PATCH",
            body: data,
          })
        );
      case "list_notifications":
        return JSON.stringify(await corebaseFetch(token, "/notifications"));
      case "mark_notification_read":
        if (!notification_id) throw new Error("notification_id is required");
        return JSON.stringify(
          await corebaseFetch(token, `/notifications/${notification_id}/read`, {
            method: "PATCH",
          })
        );
      case "mark_all_notifications_read":
        return JSON.stringify(
          await corebaseFetch(token, "/notifications/read-all", { method: "POST" })
        );
      case "clear_notifications":
        return JSON.stringify(
          await corebaseFetch(token, "/notifications/clear", { method: "DELETE" })
        );
      case "get_settings":
        return JSON.stringify(await corebaseFetch(token, "/manager-dashboard/settings"));
      case "get_profile_details":
        return JSON.stringify(await corebaseFetch(token, "/manager-dashboard/profile-details"));
      case "update_profile_details":
        if (!data) throw new Error("data is required");
        return JSON.stringify(
          await corebaseFetch(token, "/manager-dashboard/profile-details", {
            method: "PATCH",
            body: data,
          })
        );
      case "get_website_config":
        return JSON.stringify(await corebaseFetch(token, "/website/config"));
      case "update_website_config":
        if (!data) throw new Error("data is required");
        return JSON.stringify(
          await corebaseFetch(token, "/website/config", { method: "PUT", body: data })
        );
      case "verify_website_domain":
        if (!domain) throw new Error("domain is required");
        return JSON.stringify(
          await corebaseFetch(token, "/website/verify-domain", {
            method: "POST",
            body: { domain },
          })
        );
      case "super_admin_companies":
        return JSON.stringify(await corebaseFetch(token, "/auth/super-admin/companies"));
      case "super_admin_register_company":
        if (!data) throw new Error("data is required");
        return JSON.stringify(
          await corebaseFetch(token, "/auth/super-admin/register", {
            method: "POST",
            body: data,
          })
        );
    }
  },
  {
    name: "corebase_workspace",
    description:
      "Manage CoreBase User Profile, Team Desk, Notifications, Organization Settings, Website Builder, and Super-Admin Companies. Actions: me, list_team, onboard_team_member, update_team_member, list_notifications, mark_notification_read, mark_all_notifications_read, clear_notifications, get_settings, get_profile_details, update_profile_details, get_website_config, update_website_config, verify_website_domain, super_admin_companies, super_admin_register_company.",
    schema: z.object({
      action: z.enum([
        "me",
        "list_team",
        "onboard_team_member",
        "update_team_member",
        "list_notifications",
        "mark_notification_read",
        "mark_all_notifications_read",
        "clear_notifications",
        "get_settings",
        "get_profile_details",
        "update_profile_details",
        "get_website_config",
        "update_website_config",
        "verify_website_domain",
        "super_admin_companies",
        "super_admin_register_company",
      ]),
      member_id: z.string().optional(),
      notification_id: z.string().optional(),
      domain: z.string().optional(),
      data: z.string().optional().describe("JSON string payload for create/update actions"),
    }),
  }
);
