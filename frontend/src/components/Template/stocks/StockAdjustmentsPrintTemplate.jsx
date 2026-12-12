import { BRAND } from "@/config/brand";
import React from "react";
import { format } from "@/lib/date-utils";
import { ReportLayout } from "../ReportLayout";
import { useAppSettings } from "@/app/hooks/useAppSettings";

export const StockAdjustmentsPrintTemplate = React.forwardRef(({ data, dateRange, stats, selectedColumns = {} }, ref) => {
  const { formatCurrency } = useAppSettings();
  return (
    <div ref={ref}>
      <ReportLayout
        title="Stock Adjustments Report"
        subtitle="Comprehensive audit of all inventory movements and adjustments"
        filters={{
          'Period': dateRange?.from ? (dateRange.to ? `${format(dateRange.from, "PPP")} - ${format(dateRange.to, "PPP")}` : format(dateRange.from, "PPP")) : "All Time",
        }}
      >

        {/* Summary Cards */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="p-4 border rounded bg-slate-50">
            <span className="text-xs text-slate-500 uppercase font-bold">Total Adjustments</span>
            <div className="text-xl font-bold mt-1">{stats.totalTransactions || 0}</div>
          </div>
          <div className="p-4 border rounded bg-slate-50">
            <span className="text-xs text-slate-500 uppercase font-bold">Total Additions</span>
            <div className="text-xl font-bold mt-1 text-emerald-600">+{stats.additions || 0}</div>
          </div>
          <div className="p-4 border rounded bg-slate-50">
            <span className="text-xs text-slate-500 uppercase font-bold">Total Subtractions</span>
            <div className="text-xl font-bold mt-1 text-rose-600">-{stats.subtractions || 0}</div>
          </div>
          <div className="p-4 border rounded bg-slate-50">
            <span className="text-xs text-slate-500 uppercase font-bold">Net Value Impact</span>
            <div className="text-xl font-bold mt-1">{formatCurrency(stats.netCostImpact || 0)}</div>
          </div>
        </div>

        {/* Table */}
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300">
              {selectedColumns.date !== false && <th className="py-2 px-2 font-bold">Date</th>}
              {selectedColumns.branch !== false && <th className="py-2 px-2 font-bold">Branch</th>}
              {selectedColumns.item_name !== false && <th className="py-2 px-2 font-bold">Item Details</th>}
              {selectedColumns.reason !== false && <th className="py-2 px-2 font-bold">Reason</th>}
              {selectedColumns.supplier !== false && <th className="py-2 px-2 font-bold">Supplier</th>}
              {selectedColumns.category !== false && <th className="py-2 px-2 font-bold">Category</th>}
              {selectedColumns.brand !== false && <th className="py-2 px-2 font-bold">Brand</th>}
              {selectedColumns.previous_stock !== false && <th className="py-2 px-2 font-bold text-center">Prev Stock</th>}
              {selectedColumns.adjust_qty !== false && <th className="py-2 px-2 font-bold text-center">Adjust Qty</th>}
              {selectedColumns.after_stock !== false && <th className="py-2 px-2 font-bold text-center">After Stock</th>}
              {selectedColumns.type !== false && <th className="py-2 px-2 font-bold text-center">Type</th>}
              {selectedColumns.cost_price !== false && <th className="py-2 px-2 text-right font-bold">Cost Price</th>}
              {selectedColumns.line_impact !== false && <th className="py-2 px-2 text-right font-bold">Value Impact</th>}
              {selectedColumns.sale_price !== false && <th className="py-2 px-2 text-right font-bold">Sale Price</th>}
              {selectedColumns.user !== false && <th className="py-2 px-2 font-bold text-right">User</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((item, index) => {
              const qty = Number(item.quantity) || 0;
              const cost = Number(item.cost_price) || 0;
              const impact = item.type === 'addition' ? (qty * cost) : item.type === 'subtraction' ? -(qty * cost) : 0;
              return (
                <tr key={item.id || index} className="border-b border-slate-200">
                  {selectedColumns.date !== false && (
                    <td className="py-2 px-2 whitespace-nowrap leading-tight">
                      <div>{item.date ? format(new Date(item.date), "yyyy-MM-dd") : "-"}</div>
                      <div className="text-[10px] text-slate-500">{item.date ? format(new Date(item.date), "HH:mm") : ""}</div>
                    </td>
                  )}
                  {selectedColumns.branch !== false && <td className="py-2 px-2 text-xs text-slate-600 font-medium">{item.branch || "-"}</td>}
                  {selectedColumns.item_name !== false && (
                    <td className="py-2 px-2">
                      <div className="font-semibold text-slate-800">{item.item_name || "-"}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{item.barcode || ""}</div>
                    </td>
                  )}
                  {selectedColumns.reason !== false && <td className="py-2 px-2 text-xs text-slate-600">{item.reason || item.reason_category || "-"}</td>}
                  {selectedColumns.supplier !== false && <td className="py-2 px-2 text-xs text-slate-500">{item.supplier || "-"}</td>}
                  {selectedColumns.category !== false && <td className="py-2 px-2 text-xs text-slate-500">{item.category || "-"}</td>}
                  {selectedColumns.brand !== false && <td className="py-2 px-2 text-xs text-slate-500">{item.brand || "-"}</td>}
                  {selectedColumns.previous_stock !== false && <td className="py-2 px-2 text-center text-orange-600 font-medium">{item.previous_stock !== null ? item.previous_stock : "-"}</td>}
                  {selectedColumns.adjust_qty !== false && (
                    <td className="py-2 px-2 text-center font-bold">
                      {item.type === 'addition' ? <span className="text-emerald-600">+{item.quantity}</span> :
                        item.type === 'subtraction' ? <span className="text-rose-600">-{item.quantity}</span> :
                          <span className="text-blue-600">{item.quantity}</span>}
                    </td>
                  )}
                  {selectedColumns.after_stock !== false && <td className="py-2 px-2 text-center font-medium">{item.after_stock !== null ? item.after_stock : "-"}</td>}
                  {selectedColumns.type !== false && (
                    <td className="py-2 px-2 text-center text-xs font-medium text-slate-700 capitalize">
                      {item.type === "addition"
                        ? "Addition"
                        : item.type === "subtraction"
                          ? "Subtraction"
                          : "Set To"}
                    </td>
                  )}
                  {selectedColumns.cost_price !== false && <td className="py-2 px-2 text-right">{formatCurrency(Number(item.cost_price) || 0)}</td>}
                  {selectedColumns.line_impact !== false && (
                    <td className="py-2 px-2 text-right font-medium">
                      <span className={impact > 0 ? "text-emerald-600" : impact < 0 ? "text-rose-600" : "text-slate-600"}>
                        {impact > 0 ? `+${formatCurrency(impact)}` : impact < 0 ? `-${formatCurrency(Math.abs(impact))}` : formatCurrency(0)}
                      </span>
                    </td>
                  )}
                  {selectedColumns.sale_price !== false && <td className="py-2 px-2 text-right">{formatCurrency(Number(item.sale_price) || 0)}</td>}
                  {selectedColumns.user !== false && <td className="py-2 px-2 text-right">{item.user || "-"}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Footer */}
        <div className="mt-12 pt-4 border-t border-slate-200 text-center text-xs text-slate-400">
          End of Report | Generated by {BRAND.name}
        </div>
      </ReportLayout>
    </div>
  );
});

StockAdjustmentsPrintTemplate.displayName = "StockAdjustmentsPrintTemplate";