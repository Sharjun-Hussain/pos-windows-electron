import { BRAND } from "@/config/brand";

const safe = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rs = (n) =>
  `Rs ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const STATUS = { paid: "Paid", unpaid: "To pay", cancelled: "Cancelled" };

/** The invoice as a page of its own: the same for looking, printing and PDF. */
export function invoiceHtml(invoice) {
  const { bill_to: to } = invoice;
  const facts = [
    ["Date", day(invoice.issued_at)],
    invoice.status === "unpaid" &&
      invoice.due_at && ["Pay by", day(invoice.due_at)],
    invoice.paid_at && ["Paid on", day(invoice.paid_at)],
    invoice.paid_at &&
      invoice.payment_method && ["Paid with", invoice.payment_method],
  ].filter(Boolean);
  const covers = invoice.period_start
    ? `${day(invoice.period_start)} to ${day(invoice.period_end)}`
    : invoice.period_end && `Until ${day(invoice.period_end)}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(invoice.number)}</title><style>
*{box-sizing:border-box}
body{margin:0;padding:32px;background:#fff;color:#111827;font:14px/1.55 Inter,system-ui,"Noto Sans Tamil","Noto Sans Sinhala",sans-serif}
h1,h2,p,dl,dd{margin:0}
header,.meta{display:flex;justify-content:space-between;gap:24px}
header{align-items:flex-start;padding-bottom:24px;border-bottom:1px solid #d1d5db}
h1{font-size:24px;line-height:1.2}
h2{font-size:13px;margin-bottom:4px}
.right{text-align:right}
.muted{color:#4b5563}
.status{font-weight:700}
.paid{color:#047857}.unpaid{color:#b45309}.cancelled{color:#b91c1c}
.meta{padding:24px 0}
.meta div{min-width:0;overflow-wrap:anywhere}
dl{display:grid;grid-template-columns:auto auto;gap:2px 16px;justify-content:end}
dt{color:#4b5563}dd{text-align:right}
table{width:100%;border-collapse:collapse}
th,td{padding:10px 0;border-bottom:1px solid #e5e7eb;text-align:left;vertical-align:top}
th{font-size:13px}
th+th,td+td{text-align:right;white-space:nowrap;padding-left:16px;font-variant-numeric:tabular-nums}
.total td{border:0;padding-top:14px;font-size:17px;font-weight:700}
.note{margin-top:24px;white-space:pre-line;overflow-wrap:anywhere}
@media(max-width:480px){body{padding:18px}.meta{flex-direction:column}dl{justify-content:start}dd{text-align:left}}
@page{margin:14mm}
@media print{body{padding:0}}
</style></head><body>
<header><div><h1>${invoice.status === "paid" ? "Receipt" : "Invoice"}</h1><p class="muted">${safe(invoice.number)}</p><p class="status ${safe(invoice.status)}">${STATUS[invoice.status] || ""}</p></div>
<div class="right"><h2>${safe(BRAND.name)}</h2><p class="muted">${safe(BRAND.companyLegalName)}<br>${safe(BRAND.supportEmail)}<br>+94 78 570 6441</p></div></header>
<section class="meta"><div><h2>Bill to</h2><p>${[to.name, to.address, to.phone, to.email].filter(Boolean).map(safe).join("<br>")}</p></div>
<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${safe(v)}</dd>`).join("")}</dl></section>
<table><thead><tr><th>${safe(invoice.plan_name)}, ${safe(invoice.billing_cycle.toLowerCase())}</th><th>Amount</th></tr></thead><tbody>
${invoice.lines.map((l) => `<tr><td>${safe(l.name)}${l.quantity > 1 ? ` x ${safe(l.quantity)}` : ""}</td><td>${l.amount ? rs(l.amount) : "Included"}</td></tr>`).join("")}
${invoice.discount > 0 ? `<tr><td>Discount</td><td>- ${rs(invoice.discount)}</td></tr>` : ""}
<tr class="total"><td>Total</td><td>${rs(invoice.total)}</td></tr></tbody></table>
${covers ? `<p class="note"><strong>Plan period:</strong> ${covers}</p>` : ""}
${invoice.pay_text ? `<div class="note"><h2>How to pay</h2>${safe(invoice.pay_text)}</div>` : ""}
</body></html>`;
}
