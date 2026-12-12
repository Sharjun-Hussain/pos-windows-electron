import { BRAND } from "@/config/brand";
import React from "react";
import { format } from "@/lib/date-utils";
import { ReportLayout } from "../ReportLayout";

const TYPE_LABELS = {
  opening: "Opening Stock",
  grn: "GRN Received",
  adjustment: "Manual Adjustment",
  sale: "Sale",
  wastage: "Wastage",
  transfer: "Stock Transfer",
  sale_return: "Sale Return",
  purchase_return: "Purchase Return",
};

const fmtQty = (n) => {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "0";
  return Number(Number(n).toFixed(2)).toLocaleString();
};

export const ItemHistoryPrintTemplate = React.forwardRef(
  ({ item, dateRange }, ref) => {
    if (!item) return <div ref={ref} />;

    const unit = item.unit?.short_name || "";
    const events = [...(item.events || [])].sort(
      (a, b) => new Date(a.date) - new Date(b.date),
    );
    const openings = item.opening_entries || [];
    const t = item.totals || {};
    const totalIn = Number(t.total_in || 0);
    const totalOut = Number(t.total_out || 0);
    const net = totalIn - totalOut;

    return (
      <div ref={ref}>
        <ReportLayout
          title="Item History Statement"
          subtitle={`${item.name || "Item"}${item.code ? ` • ${item.code}` : ""}`}
          filters={{
            Period: dateRange?.from
              ? dateRange.to
                ? `${format(dateRange.from, "PPP")} - ${format(dateRange.to, "PPP")}`
                : format(dateRange.from, "PPP")
              : "All Time",
            Brand: item.brand?.name || "-",
            Category: item.main_category?.name || "-",
          }}
        >
          {/* Product identity */}
          <div className="border rounded mb-6 overflow-hidden">
            <div className="grid grid-cols-2 text-sm">
              <InfoRow label="Item Name" value={item.name || "-"} strong />
              <InfoRow label="Item Code" value={item.code || "-"} strong />
              <InfoRow label="Barcode" value={item.barcode || "-"} />
              <InfoRow label="Unit" value={item.unit?.short_name || "-"} />
              <InfoRow label="Brand" value={item.brand?.name || "-"} />
              <InfoRow
                label="Category"
                value={item.main_category?.name || "-"}
              />
              <InfoRow
                label="Sub Category"
                value={item.sub_category?.name || "-"}
              />
              <InfoRow
                label="Current Stock"
                value={`${fmtQty(item.current_stock ?? 0)} ${unit}`.trim()}
                strong
              />
            </div>
          </div>

          {/* Opening stock */}
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700 mb-2">
            Opening Stock
          </h3>
          {openings.length > 0 ? (
            <table className="report-table w-full text-sm text-left border-collapse mb-6">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300">
                  <th className="py-2 px-2 font-bold">Date</th>
                  <th className="py-2 px-2 font-bold">Reference</th>
                  <th className="py-2 px-2 font-bold">Batch</th>
                  <th className="py-2 px-2 font-bold">Branch</th>
                  <th className="py-2 px-2 font-bold text-right">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {openings.map((o, idx) => (
                  <tr key={idx} className="border-b border-slate-200">
                    <td className="py-2 px-2 whitespace-nowrap">
                      {o.date ? format(new Date(o.date), "yyyy-MM-dd") : "-"}
                    </td>
                    <td className="py-2 px-2 font-medium">
                      {o.reference || "-"}
                    </td>
                    <td className="py-2 px-2 text-slate-500">
                      {o.batch || "-"}
                    </td>
                    <td className="py-2 px-2 text-slate-500">
                      {o.branch || "-"}
                    </td>
                    <td className="py-2 px-2 text-right font-bold text-sky-700">
                      {fmtQty(o.quantity)} {unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-slate-400 mb-6">
              No opening stock recorded for this item.
            </p>
          )}

          {/* Summary cards */}
          <div className="grid grid-cols-4 gap-4 mb-8">
            <div className="p-4 border rounded bg-slate-50">
              <span className="text-xs text-slate-500 uppercase font-bold">
                Total In
              </span>
              <div className="text-xl font-bold mt-1 text-emerald-600">
                +{fmtQty(totalIn)} {unit}
              </div>
            </div>
            <div className="p-4 border rounded bg-slate-50">
              <span className="text-xs text-slate-500 uppercase font-bold">
                Total Out
              </span>
              <div className="text-xl font-bold mt-1 text-rose-600">
                -{fmtQty(totalOut)} {unit}
              </div>
            </div>
            <div className="p-4 border rounded bg-slate-50">
              <span className="text-xs text-slate-500 uppercase font-bold">
                Net Movement
              </span>
              <div className="text-xl font-bold mt-1">
                {net >= 0 ? "+" : "-"}
                {fmtQty(Math.abs(net))} {unit}
              </div>
            </div>
            <div className="p-4 border rounded bg-slate-50">
              <span className="text-xs text-slate-500 uppercase font-bold">
                Current Stock
              </span>
              <div className="text-xl font-bold mt-1 text-blue-700">
                {fmtQty(item.current_stock ?? 0)} {unit}
              </div>
            </div>
          </div>

          {/* Full movement timeline */}
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700 mb-2">
            Full Movement Timeline ({events.length} events)
          </h3>
          {events.length > 0 ? (
            <table className="report-table w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300">
                  <th className="py-2 px-2 font-bold">Date</th>
                  <th className="py-2 px-2 font-bold">Movement</th>
                  <th className="py-2 px-2 font-bold">Details</th>
                  <th className="py-2 px-2 font-bold text-right">In Qty</th>
                  <th className="py-2 px-2 font-bold text-right">Out Qty</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev, idx) => {
                  const label = TYPE_LABELS[ev.type] || ev.type;
                  const qty = Math.abs(Number(ev.quantity) || 0);
                  const isTransfer = ev.type === "transfer";
                  const incoming = !isTransfer && Number(ev.quantity) >= 0;
                  const details = [
                    ev.user ? `By ${ev.user}` : null,
                    ev.branch || null,
                    ev.supplier ? `Supplier: ${ev.supplier}` : null,
                    ev.notes || null,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <tr key={idx} className="border-b border-slate-200">
                      <td className="py-2 px-2 whitespace-nowrap leading-tight">
                        <div>
                          {ev.date
                            ? format(new Date(ev.date), "yyyy-MM-dd")
                            : "-"}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {ev.date ? format(new Date(ev.date), "HH:mm") : ""}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-semibold text-slate-800">
                          {label}
                        </div>
                        {ev.reference && (
                          <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                            {ev.reference}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 text-xs text-slate-500">
                        {details || "-"}
                      </td>
                      <td className="py-2 px-2 text-right font-bold">
                        {isTransfer ? (
                          <span className="text-violet-700">
                            ↔ {fmtQty(qty)}
                          </span>
                        ) : incoming ? (
                          <span className="text-emerald-600">
                            +{fmtQty(qty)}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-right font-bold">
                        {!isTransfer && !incoming ? (
                          <span className="text-rose-600">-{fmtQty(qty)}</span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-slate-400">
              No recorded movement for the selected period.
            </p>
          )}

          {/* Footer */}
          <div className="mt-12 pt-4 border-t border-slate-200 text-center text-xs text-slate-400">
            End of Report | Generated by {BRAND.name}
          </div>
        </ReportLayout>
      </div>
    );
  },
);

function InfoRow({ label, value, strong }) {
  return (
    <div className="flex border-b border-slate-100 last:border-b-0">
      <span className="w-32 shrink-0 py-2 px-3 text-xs font-bold uppercase text-slate-500 bg-slate-50">
        {label}
      </span>
      <span className={`py-2 px-3 text-slate-800 ${strong ? "font-bold" : ""}`}>
        {value}
      </span>
    </div>
  );
}

ItemHistoryPrintTemplate.displayName = "ItemHistoryPrintTemplate";
