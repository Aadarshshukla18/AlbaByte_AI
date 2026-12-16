function esc(v: any): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function POST(req: Request) {
  try {
    const inv = await req.json();
    const items: any[] = Array.isArray(inv.items) ? inv.items : [];

    const itemRows =
      items.length > 0
        ? items
            .map(
              (it, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>${esc(it.description || it.name || it.title || "Service")}</td>
            <td class="num">${esc(it.quantity ?? 1)}</td>
            <td class="num">₹${Number(it.rate ?? it.price ?? it.amount ?? 0).toLocaleString("en-IN")}</td>
            <td class="num">₹${Number(it.total ?? it.amount ?? (Number(it.quantity ?? 1) * Number(it.rate ?? it.price ?? 0))).toLocaleString("en-IN")}</td>
          </tr>`
            )
            .join("")
        : `<tr>
            <td>1</td>
            <td>CoreBase BOS / Professional Services</td>
            <td class="num">1</td>
            <td class="num">₹${Number(inv.amount || 0).toLocaleString("en-IN")}</td>
            <td class="num">₹${Number(inv.amount || 0).toLocaleString("en-IN")}</td>
          </tr>`;

    const dateStr = inv.date
      ? new Date(inv.date).toLocaleDateString("en-IN")
      : new Date().toLocaleDateString("en-IN");
    const dueStr = inv.due_date
      ? new Date(inv.due_date).toLocaleDateString("en-IN")
      : "-";

    const gstRate = Number(inv.gst_rate ?? inv.tax_rate ?? 0);
    const rawSubtotal =
      inv.subtotal !== undefined
        ? Number(inv.subtotal)
        : items.length > 0
        ? items.reduce(
            (sum, it) =>
              sum + Number(it.total ?? it.amount ?? Number(it.quantity ?? 1) * Number(it.rate ?? it.price ?? 0)),
            0
          )
        : Number(inv.amount || 0);
    const gstAmount =
      inv.gst_amount !== undefined
        ? Number(inv.gst_amount)
        : gstRate > 0
        ? Math.round(rawSubtotal * gstRate) / 100
        : 0;
    const grandTotal =
      inv.grand_total !== undefined
        ? Number(inv.grand_total)
        : rawSubtotal + gstAmount;

    const tc = inv.theme_colors || {};
    const primaryCol = esc(tc.primary || "#080D18");
    const secondaryCol = esc(tc.secondary || "#8B5CF6");
    const accentCol = esc(tc.accent || "#00D9FF");

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${esc(inv.invoice_number)}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; padding: 32px; background: #080d18; }
    .sheet { max-width: 780px; margin: 0 auto; background: #fff; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 50px rgba(0,217,255,0.12); }
    .top-bar { height: 6px; background: linear-gradient(90deg, ${secondaryCol}, ${accentCol}); }
    .top { display: flex; justify-content: space-between; align-items: flex-start; background: ${primaryCol}; color: #f8fafc; padding: 28px 36px; }
    .body-wrap { padding: 28px 36px 36px; }
    h1 { margin: 0; font-size: 26px; letter-spacing: -0.02em; color: #ffffff; }
    .muted-light { color: #94a3b8; font-size: 13px; margin-top: 4px; }
    .muted { color: #64748b; font-size: 13px; margin-top: 4px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; background: rgba(0,217,255,0.16); color: ${accentCol}; border: 1px solid rgba(0,217,255,0.35); }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 28px; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px; }
    th { text-align: left; background: ${primaryCol}; color: #f8fafc; padding: 11px 12px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { padding: 11px 12px; border-bottom: 1px solid #e2e8f0; }
    .num { text-align: right; }
    .total-box { display: flex; justify-content: flex-end; font-size: 18px; font-weight: 700; padding-top: 12px; border-top: 2px solid ${secondaryCol}; }
    .actions { max-width: 780px; margin: 0 auto 16px; display: flex; justify-content: flex-end; gap: 10px; }
    .btn { background: linear-gradient(90deg, ${secondaryCol}, ${accentCol}); color: #fff; border: none; padding: 10px 20px; border-radius: 10px; font-weight: 700; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: 1px solid #e2e8f0; box-shadow: none; } .actions { display: none; } }
  </style>
</head>
<body>
  <div class="actions">
    <button class="btn" onclick="window.print()">Download / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="top-bar"></div>
    <div class="top">
      <div>
        <h1>${esc(inv.company_name || "CoreBase")}</h1>
        ${inv.company_gst ? `<div class="muted-light">GSTIN: ${esc(inv.company_gst)}</div>` : ""}
        ${inv.company_address ? `<div class="muted-light">${esc(inv.company_address)}</div>` : ""}
      </div>
      <div style="text-align:right">
        <div style="font-size:20px;font-weight:800;color:${accentCol};letter-spacing:0.06em;">INVOICE</div>
        <div class="muted-light">#${esc(inv.invoice_number)}</div>
        <div style="margin-top:8px;"><span class="badge">${esc(inv.status)}</span></div>
      </div>
    </div>
    <div class="body-wrap">
    <div class="grid">
      <div>
        <div class="muted" style="text-transform:uppercase;font-weight:600;">Billed To</div>
        <div style="font-weight:700;margin-top:4px;">${esc(inv.client_name)}</div>
        ${inv.client_email ? `<div class="muted">${esc(inv.client_email)}</div>` : ""}
      </div>
      <div style="text-align:right">
        <div><span class="muted">Issue Date:</span> <strong>${esc(dateStr)}</strong></div>
        <div style="margin-top:4px;"><span class="muted">Due Date:</span> <strong>${esc(dueStr)}</strong></div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Description</th>
          <th class="num">Qty</th>
          <th class="num">Rate</th>
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="total-box" style="flex-direction:column;align-items:flex-end;gap:6px;">
      ${
        gstAmount > 0
          ? `<div style="font-size:14px;font-weight:500;color:#475569;">Subtotal: ₹${rawSubtotal.toLocaleString("en-IN")}</div>
             <div style="font-size:14px;font-weight:500;color:#475569;">GST (${gstRate}%): ₹${gstAmount.toLocaleString("en-IN")}</div>`
          : ""
      }
      <div>Total: ₹${grandTotal.toLocaleString("en-IN")}</div>
    </div>
    </div>
  </div>
  <script>setTimeout(() => window.print(), 350);</script>
</body>
</html>`;

    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (err: any) {
    return Response.json({ error: err?.message || "Failed to generate invoice." }, { status: 500 });
  }
}
