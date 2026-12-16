import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { corebaseFetch, getCoreBaseToken, parseJsonArg } from "../../../corebase-client";

export const corebaseDocumentsTool = tool(
  async ({ action, document_id, template_id, category, status, text, target_tone, data: rawData }, config) => {
    const token = getCoreBaseToken(config);
    const data = parseJsonArg(rawData);

    switch (action) {
      case "list_templates":
        return JSON.stringify(
          await corebaseFetch(token, "/documents/templates", { params: { category } })
        );
      case "create_template":
        if (!data) throw new Error("data is required");
        return JSON.stringify(
          await corebaseFetch(token, "/documents/templates", { method: "POST", body: data })
        );
      case "list_vault":
        return JSON.stringify(
          await corebaseFetch(token, "/documents/vault", { params: { status } })
        );
      case "get_document":
        if (!document_id) throw new Error("document_id is required");
        return JSON.stringify(await corebaseFetch(token, `/documents/${document_id}`));
      case "generate_document":
        if (!data) throw new Error("data is required (template_id, lead_id, title, variables)");
        return JSON.stringify(
          await corebaseFetch(token, "/documents/generate", { method: "POST", body: data })
        );
      case "share_document":
        if (!document_id || !data) throw new Error("document_id and data are required");
        return JSON.stringify(
          await corebaseFetch(token, `/documents/${document_id}/share`, {
            method: "POST",
            body: data,
          })
        );
      case "delete_document":
        if (!document_id) throw new Error("document_id is required");
        return JSON.stringify(
          await corebaseFetch(token, `/documents/${document_id}`, { method: "DELETE" })
        );
      case "list_audits":
        return JSON.stringify(
          await corebaseFetch(token, "/documents/audits", { params: { document_id, template_id } })
        );
      case "grammar_check":
        if (!text) throw new Error("text (HTML/content) is required");
        return JSON.stringify(
          await corebaseFetch(token, "/documents/grammar-check", {
            method: "POST",
            body: { content_html: text },
          })
        );
      case "refine_text":
        if (!text) throw new Error("text is required");
        return JSON.stringify(
          await corebaseFetch(token, "/documents/refine-text", {
            method: "POST",
            body: { text, target_tone: target_tone || "professional" },
          })
        );
    }
  },
  {
    name: "corebase_documents",
    description:
      "Manage CoreBase Documents, Templates, Document Vault, Generation, Sharing, Audits, Grammar Check, and Tone Refinement. Actions: list_templates, create_template, list_vault, get_document, generate_document, share_document, delete_document, list_audits, grammar_check, refine_text.",
    schema: z.object({
      action: z.enum([
        "list_templates",
        "create_template",
        "list_vault",
        "get_document",
        "generate_document",
        "share_document",
        "delete_document",
        "list_audits",
        "grammar_check",
        "refine_text",
      ]),
      document_id: z.string().optional(),
      template_id: z.string().optional(),
      category: z.string().optional(),
      status: z.string().optional(),
      text: z.string().optional(),
      target_tone: z.string().optional(),
      data: z.string().optional().describe("JSON string payload for create/generate/share actions"),
    }),
  }
);
