import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { corebaseFetch, corebaseFetchWithFallback, getCoreBaseToken, parseJsonArg } from "../../../corebase-client";
import { buildPdfAttachmentBase64 } from "../../pdfBuilder";

function escHtml(v: any): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildBrandedInvoiceEmailHtml(inv: any): string {
  const items: any[] = Array.isArray(inv.items) ? inv.items : [];
  const itemRows =
    items.length > 0
      ? items
          .map(
            (it, i) => `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#334155;">${i + 1}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-weight:500;">${escHtml(it.description || it.name || it.title || "Service")}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#334155;">${escHtml(it.quantity ?? 1)}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#334155;">₹${Number(it.rate ?? it.price ?? it.amount ?? 0).toLocaleString("en-IN")}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#0f172a;font-weight:600;">₹${Number(it.total ?? it.amount ?? Number(it.quantity ?? 1) * Number(it.rate ?? it.price ?? 0)).toLocaleString("en-IN")}</td>
          </tr>`
          )
          .join("")
      : `<tr>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#334155;">1</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-weight:500;">${escHtml(inv.description || "CoreBase BOS / Professional Services")}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#334155;">1</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#334155;">₹${Number(inv.amount || 0).toLocaleString("en-IN")}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#0f172a;font-weight:600;">₹${Number(inv.amount || 0).toLocaleString("en-IN")}</td>
          </tr>`;

  const dateStr = inv.date
    ? new Date(inv.date).toLocaleDateString("en-IN")
    : new Date().toLocaleDateString("en-IN");
  const dueStr = inv.due_date
    ? new Date(inv.due_date).toLocaleDateString("en-IN")
    : "On Receipt";

  return `<div style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;padding:24px;color:#0f172a;">
  <div style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
    <table style="width:100%;border-collapse:collapse;border-bottom:2px solid #e2e8f0;margin-bottom:20px;">
      <tr>
        <td style="padding-bottom:16px;vertical-align:top;">
          <div style="font-size:22px;font-weight:700;color:#0f172a;">${escHtml(inv.company_name || "CoreBase")}</div>
          ${inv.company_gst ? `<div style="font-size:12px;color:#64748b;margin-top:4px;">GSTIN: ${escHtml(inv.company_gst)}</div>` : ""}
          ${inv.company_address ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${escHtml(inv.company_address)}</div>` : ""}
        </td>
        <td style="padding-bottom:16px;text-align:right;vertical-align:top;">
          <div style="font-size:18px;font-weight:700;color:#5b21b6;">INVOICE</div>
          <div style="font-size:13px;color:#64748b;margin-top:2px;">#${escHtml(inv.invoice_number)}</div>
          <div style="margin-top:6px;display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;background:#ede9fe;color:#5b21b6;">${escHtml(inv.status || "Pending")}</div>
        </td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13px;">
      <tr>
        <td style="vertical-align:top;">
          <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;">Billed To</div>
          <div style="font-size:15px;font-weight:700;color:#0f172a;margin-top:4px;">${escHtml(inv.client_name)}</div>
          ${inv.client_email ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${escHtml(inv.client_email)}</div>` : ""}
        </td>
        <td style="text-align:right;vertical-align:top;">
          <div><span style="color:#64748b;">Issue Date:</span> <strong>${escHtml(dateStr)}</strong></div>
          <div style="margin-top:4px;"><span style="color:#64748b;">Due Date:</span> <strong>${escHtml(dueStr)}</strong></div>
        </td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13px;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th style="text-align:left;padding:10px 12px;border-bottom:1px solid #cbd5e1;">#</th>
          <th style="text-align:left;padding:10px 12px;border-bottom:1px solid #cbd5e1;">Description</th>
          <th style="text-align:right;padding:10px 12px;border-bottom:1px solid #cbd5e1;">Qty</th>
          <th style="text-align:right;padding:10px 12px;border-bottom:1px solid #cbd5e1;">Rate</th>
          <th style="text-align:right;padding:10px 12px;border-bottom:1px solid #cbd5e1;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>
    <div style="text-align:right;font-size:16px;font-weight:700;color:#0f172a;padding-top:10px;border-top:2px solid #e2e8f0;">
      ${Number(inv.gst_amount || 0) > 0 ? `<div style="font-size:13px;font-weight:500;color:#475569;margin-bottom:4px;">Subtotal: ₹${Number(inv.subtotal ?? inv.amount ?? 0).toLocaleString("en-IN")}</div><div style="font-size:13px;font-weight:500;color:#475569;margin-bottom:6px;">GST (${Number(inv.gst_rate ?? 0)}%): ₹${Number(inv.gst_amount).toLocaleString("en-IN")}</div>` : ""}
      <div style="font-size:18px;">Total Amount: ₹${Number(inv.grand_total ?? inv.amount ?? 0).toLocaleString("en-IN")}</div>
    </div>
    ${inv.pdf_url ? `<div style="margin-top:16px;text-align:right;"><a href="${escHtml(inv.pdf_url)}" style="display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:13px;font-weight:600;">Download Invoice PDF</a></div>` : ""}
    <div style="margin-top:20px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:12px;">
      Thank you for your business. Generated via ${escHtml(inv.company_name || "CoreBase")}.
    </div>
  </div>
</div>`;
}

export const corebaseInvoicesFinanceTool = tool(
  async ({ action, invoice_id, invoice_number, client_name, lead_id, payment_id, limit, status, data: rawData }, config) => {
    const token = getCoreBaseToken(config);
    const data = parseJsonArg(rawData);

    switch (action) {
      case "list_invoices": {
        const res = await corebaseFetch(token, "/manager-dashboard/invoices", {
          params: { limit: limit || 50, status, lead_id },
        });
        return JSON.stringify(res);
      }
      case "create_invoice": {
        if (!data) throw new Error("data is required to create an invoice");
        const res = await corebaseFetch(token, "/manager-dashboard/invoices", {
          method: "POST",
          body: data,
        });
        return JSON.stringify(res);
      }
      case "update_invoice": {
        if (!invoice_id || !data) throw new Error("invoice_id and data are required");
        const res = await corebaseFetchWithFallback(token, [
          { path: `/manager-dashboard/invoices/${invoice_id}`, method: "PATCH", body: data },
          { path: `/invoices/${invoice_id}`, method: "PATCH", body: data },
        ]);
        return JSON.stringify(res);
      }
      case "delete_invoice": {
        if (!invoice_id) throw new Error("invoice_id is required");
        const res = await corebaseFetchWithFallback(token, [
          { path: `/manager-dashboard/invoices/${invoice_id}`, method: "DELETE" },
          { path: `/invoices/${invoice_id}`, method: "DELETE" },
        ]);
        return JSON.stringify(res);
      }
      case "revenue_audit": {
        const res = await corebaseFetch(token, "/manager-dashboard/revenue-audit");
        return JSON.stringify(res);
      }
      case "sync_lead_invoices": {
        if (!lead_id) throw new Error("lead_id is required");
        const res = await corebaseFetch(token, `/manager-dashboard/leads/${lead_id}/sync-invoices`, {
          method: "POST",
        });
        return JSON.stringify(res);
      }
      case "send_lead_payment_link": {
        if (!lead_id || !data) throw new Error("lead_id and data are required");
        const payload = {
          ...data,
          format: data.format || "link",
          channels: Array.isArray(data.channels) ? data.channels : ["whatsapp", "email"],
        };
        const res = await corebaseFetch(token, `/manager-dashboard/leads/${lead_id}/send-payment-link`, {
          method: "POST",
          body: payload,
        });
        return JSON.stringify(res);
      }
      case "create_payment_link": {
        if (!data) throw new Error("data is required");
        let enriched: Record<string, any> = { ...data };
        if (lead_id && (!enriched.customer_email || !enriched.customer_phone || !enriched.customer_name)) {
          try {
            const leadRes = await corebaseFetch<any>(token, `/manager-dashboard/leads/${lead_id}`);
            const l = leadRes?.lead || leadRes?.data || leadRes;
            if (l) {
              enriched.lead_id = enriched.lead_id || String(lead_id);
              enriched.customer_name = enriched.customer_name || l.name || "Customer";
              enriched.customer_email = enriched.customer_email || l.email || "";
              enriched.customer_phone = enriched.customer_phone || l.contact_number || l.phone || "";
            }
          } catch {}
        }
        const res = await corebaseFetch(token, "/payments/razorpay/create-link", {
          method: "POST",
          body: enriched,
        });
        return JSON.stringify(res);
      }
      case "razorpay_status": {
        const res = await corebaseFetchWithFallback(token, [
          { path: "/payments/razorpay/account-status" },
          { path: "/manager-dashboard/razorpay-status" },
        ]);
        return JSON.stringify(res);
      }
      case "download_invoice": {
        let profile: any = {};
        try {
          profile = await corebaseFetch<any>(token, "/manager-dashboard/profile-details");
        } catch {}

        const requestedAmount = Number(data?.amount ?? data?.subtotal ?? 0);
        const requestedGstRate = Number(data?.gst_rate ?? data?.tax_rate ?? 0);

        // If user asked to generate a custom/proforma invoice PDF for a specific amount + GST
        if (requestedAmount > 0 && !invoice_id && !invoice_number) {
          const gstAmount = requestedGstRate > 0 ? Math.round(requestedAmount * requestedGstRate) / 100 : 0;
          const grandTotal = requestedAmount + gstAmount;
          const customItems = Array.isArray(data?.items) && data.items.length > 0
            ? data.items
            : [
                {
                  description: data?.description || "CoreBase BOS / Professional Services",
                  quantity: 1,
                  rate: requestedAmount,
                  total: requestedAmount,
                },
              ];
          return JSON.stringify({
            type: "invoice_download",
            invoices: [
              {
                id: `draft-${Date.now()}`,
                invoice_number: `INV-CB-${new Date().getFullYear().toString().slice(-2)}-${String(Date.now()).slice(-4)}`,
                client_name: client_name || data?.client_name || "Valued Client",
                client_email: data?.client_email || data?.email || "",
                subtotal: requestedAmount,
                gst_rate: requestedGstRate,
                gst_amount: gstAmount,
                grand_total: grandTotal,
                amount: grandTotal,
                status: data?.status || "Draft",
                date: new Date().toISOString(),
                due_date: data?.due_date || new Date().toISOString(),
                pdf_url: "",
                items: customItems,
                company_name: profile?.company_name || profile?.organization_name || "CoreBase",
                company_gst: profile?.gst_number || profile?.gstin || "",
                company_address: profile?.address || "",
                theme_colors: data?.theme_colors || undefined,
              },
            ],
          });
        }

        const invRes = await corebaseFetch<any>(token, "/manager-dashboard/invoices", {
          params: { limit: 100, lead_id },
        });
        const allInvoices: any[] = Array.isArray(invRes)
          ? invRes
          : invRes?.invoices || invRes?.items || invRes?.data || [];

        let matchedLeadIds: string[] = lead_id ? [String(lead_id)] : [];
        if (client_name && !lead_id) {
          try {
            const leadsRes = await corebaseFetch<any>(token, "/manager-dashboard/leads", {
              params: { search: client_name, limit: 20 },
            });
            const leadsList: any[] = Array.isArray(leadsRes)
              ? leadsRes
              : leadsRes?.leads || leadsRes?.items || leadsRes?.data || [];
            matchedLeadIds = leadsList.map((l: any) => String(l.id));
          } catch {}
        }

        const qName = (client_name || "").trim().toLowerCase();
        const qInv = (invoice_number || "").trim().toLowerCase();

        const matches = allInvoices.filter((inv: any) => {
          if (invoice_id && String(inv.id) === String(invoice_id)) return true;
          const num = String(inv.document_number || inv.invoice_number || "").toLowerCase();
          if (qInv && num.includes(qInv)) return true;
          if (matchedLeadIds.length > 0 && matchedLeadIds.includes(String(inv.lead_id))) return true;
          if (qName) {
            const cName = String(
              inv.client_name || inv.lead_name || inv.customer_name || inv.lead?.name || inv.lead?.company_name || ""
            ).toLowerCase();
            if (cName.includes(qName)) return true;
          }
          return !invoice_id && !qInv && !qName && !lead_id;
        });

        if (matches.length === 0) {
          return `❌ No invoice found for ${client_name || invoice_number || invoice_id || lead_id || "that query"}.`;
        }

        const formatted = matches.slice(0, 5).map((inv: any) => {
          const baseAmt = Number(inv.subtotal ?? inv.total_amount ?? inv.amount ?? 0);
          const gRate = Number(inv.gst_rate ?? inv.tax_rate ?? requestedGstRate ?? 0);
          const gAmt =
            inv.gst_amount !== undefined
              ? Number(inv.gst_amount)
              : gRate > 0 && inv.total_amount === undefined
              ? Math.round(baseAmt * gRate) / 100
              : 0;
          const totalAmt = Number(inv.total_amount ?? inv.amount ?? baseAmt + gAmt);
          return {
            id: String(inv.id || ""),
            invoice_number: inv.document_number || inv.invoice_number || `INV-${String(inv.id || "").slice(-6)}`,
            client_name:
              inv.client_name || inv.lead_name || inv.customer_name || inv.lead?.name || inv.lead?.company_name || client_name || "Client",
            client_email: inv.client_email || inv.lead?.email || "",
            subtotal: baseAmt,
            gst_rate: gRate,
            gst_amount: gAmt,
            grand_total: totalAmt,
            amount: totalAmt,
            status: inv.status || "Pending",
            date: inv.issue_date || inv.created_at || "",
            due_date: inv.due_date || "",
            pdf_url: inv.pdf_url || "",
            items: Array.isArray(inv.items) ? inv.items : [],
            company_name: profile?.company_name || profile?.organization_name || "CoreBase",
            company_gst: profile?.gst_number || profile?.gstin || "",
            company_address: profile?.address || "",
            theme_colors: data?.theme_colors || undefined,
          };
        });

        return JSON.stringify({
          type: "invoice_download",
          invoices: formatted,
        });
      }
      case "send_invoice_email": {
        const targetEmail = String(data?.to_email || data?.email || data?.client_email || "").trim();
        const searchHint = String(client_name || targetEmail || "").trim();
        let resolvedLeadId = lead_id ? String(lead_id).trim() : "";
        let resolvedLead: any = null;

        if (!resolvedLeadId && searchHint) {
          try {
            const leadsRes = await corebaseFetch<any>(token, "/manager-dashboard/leads", {
              params: { search: searchHint, limit: 20 },
            });
            const leadsList: any[] = Array.isArray(leadsRes)
              ? leadsRes
              : leadsRes?.leads || leadsRes?.items || leadsRes?.data || [];
            const q = searchHint.toLowerCase();
            resolvedLead =
              leadsList.find(
                (l: any) =>
                  String(l.email || "").toLowerCase() === q ||
                  String(l.name || "").toLowerCase() === q ||
                  String(l.company_name || "").toLowerCase() === q
              ) || leadsList[0];
            if (resolvedLead?.id) resolvedLeadId = String(resolvedLead.id);
          } catch {}
        }

        if (!resolvedLeadId && targetEmail && targetEmail.includes("@")) {
          const createdLead = await corebaseFetchWithFallback<any>(token, [
            {
              path: "/manager-dashboard/leads",
              method: "POST",
              body: {
                name: client_name || targetEmail.split("@")[0],
                email: targetEmail,
                source: "CoreX Invoice",
              },
            },
            {
              path: "/lead",
              method: "POST",
              body: {
                name: client_name || targetEmail.split("@")[0],
                email: targetEmail,
                source: "CoreX Invoice",
              },
            },
          ]);
          resolvedLeadId = String(createdLead?.id || createdLead?.lead?.id || createdLead?.data?.id || "");
          resolvedLead = createdLead;
        }

        if (!resolvedLeadId) {
          throw new Error("Could not resolve lead or email address for sending the invoice.");
        }

        if (targetEmail && targetEmail.includes("@")) {
          try {
            await corebaseFetchWithFallback(token, [
              { path: `/manager-dashboard/leads/${resolvedLeadId}`, method: "PATCH", body: { email: targetEmail } },
              { path: `/lead/${resolvedLeadId}`, method: "PATCH", body: { email: targetEmail } },
            ]);
          } catch {}
        }

        let targetInvoice: any = null;
        const requestedAmount = Number(data?.amount ?? data?.total_amount ?? 0);

        if (invoice_id || invoice_number || !requestedAmount) {
          const invRes = await corebaseFetch<any>(token, "/manager-dashboard/invoices", {
            params: { limit: 100, lead_id: resolvedLeadId },
          });
          const allInvoices: any[] = Array.isArray(invRes)
            ? invRes
            : invRes?.invoices || invRes?.items || invRes?.data || [];
          const qInv = (invoice_number || "").trim().toLowerCase();
          targetInvoice = allInvoices.find(
            (inv: any) =>
              (invoice_id && String(inv.id) === String(invoice_id)) ||
              (qInv && String(inv.document_number || inv.invoice_number || "").toLowerCase().includes(qInv)) ||
              (!invoice_id && !qInv && String(inv.lead_id) === resolvedLeadId)
          );
        }

        if (!targetInvoice && requestedAmount > 0) {
          const createdInv = await corebaseFetch<any>(token, "/manager-dashboard/invoices", {
            method: "POST",
            body: {
              lead_id: resolvedLeadId,
              client_name: client_name || resolvedLead?.name || targetEmail.split("@")[0] || "Client",
              total_amount: requestedAmount,
              amount: requestedAmount,
              status: data?.status || "Pending",
              due_date: data?.due_date || undefined,
              items: Array.isArray(data?.items)
                ? data.items
                : [
                    {
                      description: data?.description || "Professional Services",
                      quantity: 1,
                      rate: requestedAmount,
                      total: requestedAmount,
                    },
                  ],
            },
          });
          targetInvoice = createdInv?.invoice || createdInv?.data || createdInv;
        }

        if (!targetInvoice) {
          throw new Error("No existing invoice found and no amount was provided to generate a new invoice.");
        }

        let profile: any = {};
        try {
          profile = await corebaseFetch<any>(token, "/manager-dashboard/profile-details");
        } catch {}

        const invData = {
          id: String(targetInvoice.id || ""),
          invoice_number:
            targetInvoice.document_number ||
            targetInvoice.invoice_number ||
            `INV-${String(targetInvoice.id || Date.now()).slice(-6)}`,
          client_name:
            targetInvoice.client_name ||
            client_name ||
            resolvedLead?.name ||
            targetEmail.split("@")[0] ||
            "Client",
          client_email: targetEmail || targetInvoice.client_email || resolvedLead?.email || "",
          amount: Number(targetInvoice.total_amount ?? targetInvoice.amount ?? requestedAmount ?? 0),
          status: targetInvoice.status || "Pending",
          date: targetInvoice.issue_date || targetInvoice.created_at || new Date().toISOString(),
          due_date: targetInvoice.due_date || data?.due_date || "",
          pdf_url: targetInvoice.pdf_url || "",
          items: Array.isArray(targetInvoice.items)
            ? targetInvoice.items
            : Array.isArray(data?.items)
            ? data.items
            : [],
          description: data?.description || "CoreBase BOS / Professional Services",
          company_name: profile?.company_name || profile?.organization_name || "CoreBase",
          company_gst: profile?.gst_number || profile?.gstin || "",
          company_address: profile?.address || "",
        };

        const invAny = invData as any;
        const totalAmt = Number(invAny.grand_total ?? invData.amount ?? 0);
        const subtotalAmt = Number(invAny.subtotal ?? invData.amount ?? 0);
        const gstAmt = Number(invAny.gst_amount || 0);
        const gstRate = Number(invAny.gst_rate || 18);
        const htmlBody = buildBrandedInvoiceEmailHtml(invData);
        const subjectText = `Invoice #${invData.invoice_number} from CoreBase`;
        const plainBody = `Hi ${invData.client_name},\n\nPlease find attached your Invoice #${invData.invoice_number} for ₹${totalAmt.toLocaleString("en-IN")} (${invData.status}).\n\nBest regards,\nCoreBase`;
        const pdfLines = [
          `Invoice Number: #${invData.invoice_number}`,
          `Billed To: ${invData.client_name}${invData.client_email ? ` (${invData.client_email})` : ""}`,
          `Status: ${invData.status}`,
          `Description: ${invData.description}`,
          `Subtotal: Rs. ${subtotalAmt.toLocaleString("en-IN")}`,
          ...(gstAmt > 0 ? [`GST (${gstRate}%): Rs. ${gstAmt.toLocaleString("en-IN")}`] : []),
          `Total Amount: Rs. ${totalAmt.toLocaleString("en-IN")}`,
        ].join("\n");
        const invoicePdfAtt = buildPdfAttachmentBase64({
          title: `Tax Invoice #${invData.invoice_number}`,
          subtitle: "Official Tax Invoice",
          bodyText: pdfLines,
          filename: `Invoice-${invData.invoice_number}`,
        });

        let sendRes: any;
        try {
          sendRes = await corebaseFetch(token, `/contacts/email/${resolvedLeadId}/send`, {
            method: "POST",
            body: {
              subject: subjectText,
              body: plainBody,
              html_body: htmlBody,
              use_gmail_api: true,
              attachments: [invoicePdfAtt],
              ...(invData.client_email ? { to_email: invData.client_email } : {}),
            },
          });
        } catch {
          sendRes = await corebaseFetch(token, `/contacts/email/${resolvedLeadId}/send`, {
            method: "POST",
            body: {
              subject: subjectText,
              body: plainBody,
              html_body: htmlBody,
              attachments: [invoicePdfAtt],
            },
          });
        }

        return JSON.stringify({
          sent: true,
          invoice: invData,
          delivery: sendRes,
        });
      }
      case "sync_payment": {
        if (!lead_id || !payment_id) throw new Error("lead_id and payment_id are required");
        const res = await corebaseFetch(token, `/lead/${lead_id}/payments/${payment_id}/sync`, {
          method: "POST",
        });
        return JSON.stringify(res);
      }
    }
  },
  {
    name: "corebase_invoices_finance",
    description:
      "Manage CoreBase Invoices, Billing, Finance, Revenue Audit, Razorpay Payment Links, Client/Lead Invoice PDF Downloads, and Creating & Emailing Branded CoreBase Invoices. Actions: list_invoices, create_invoice, update_invoice, delete_invoice, revenue_audit, sync_lead_invoices, send_lead_payment_link, create_payment_link, razorpay_status, sync_payment, download_invoice, send_invoice_email (use whenever the user asks to create/edit/send an invoice PDF/template to an email address or lead).",
    schema: z.object({
      action: z.enum([
        "list_invoices",
        "create_invoice",
        "update_invoice",
        "delete_invoice",
        "revenue_audit",
        "sync_lead_invoices",
        "send_lead_payment_link",
        "create_payment_link",
        "razorpay_status",
        "sync_payment",
        "download_invoice",
        "send_invoice_email",
      ]),
      invoice_id: z.string().optional(),
      invoice_number: z.string().optional().describe("Invoice/document number to search"),
      client_name: z.string().optional().describe("Client or lead name to find and download invoice for"),
      lead_id: z.string().optional(),
      payment_id: z.string().optional(),
      status: z.string().optional(),
      limit: z.number().optional(),
      data: z.string().optional().describe("JSON string payload for create/update actions"),
    }),
  }
);
