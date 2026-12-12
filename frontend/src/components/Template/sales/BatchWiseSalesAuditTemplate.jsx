import { BRAND } from "@/config/brand";
import React from "react";
import { format } from "@/lib/date-utils";
import { ReportLayout } from "../ReportLayout";
import { useAppSettings } from "@/app/hooks/useAppSettings";

export const BatchWiseSalesAuditTemplate = React.forwardRef(
  ({ data, dateRange, stats, formatCurrency }, ref) => {
    return (
      <div ref={ref}>
        <ReportLayout
          title="Batch-wise Sales Audit"
          subtitle="Detailed transaction analysis of batch sales, costs, and profit margins"
          filters={{
            Period: dateRange?.from
              ? dateRange.to
                ? `${format(dateRange.from, "PPP")} – ${format(dateRange.to, "PPP")}`
                : format(dateRange.from, "PPP")
              : "All Time",
          }}
        >
          {/* Summary Cards */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="p-3.5 border border-slate-200 rounded-lg bg-slate-50">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                Total Revenue
              </span>
              <div className="text-base font-bold mt-1 text-slate-900">
                {formatCurrency(stats.totalSales || 0)}
              </div>
            </div>
            <div className="p-3.5 border border-slate-200 rounded-lg bg-slate-50">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                Total Batch Cost
              </span>
              <div className="text-base font-bold mt-1 text-slate-900">
                {formatCurrency(stats.totalCost || 0)}
              </div>
            </div>
            <div className="p-3.5 border border-slate-200 rounded-lg bg-slate-50">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                Gross Profit
              </span>
              <div className="text-base font-bold mt-1 text-emerald-700">
                {formatCurrency(stats.totalProfit || 0)}
              </div>
            </div>
            <div className="p-3.5 border border-slate-200 rounded-lg bg-slate-50">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                Units Dispatched
              </span>
              <div className="text-base font-bold mt-1 text-slate-900">
                {stats.itemCount?.toLocaleString() || 0}
              </div>
            </div>
          </div>

          {/* Table */}
          <table className="w-full text-xs text-left border-collapse report-table">
            <thead>
              <tr className="bg-slate-100 border-y border-slate-300">
                <th className="py-2.5 px-2 font-bold uppercase text-slate-700">
                  Transaction
                </th>
                <th className="py-2.5 px-2 font-bold uppercase text-slate-700">
                  Product Details
                </th>
                <th className="py-2.5 px-2 font-bold uppercase text-slate-700">
                  Category
                </th>
                <th className="py-2.5 px-2 font-bold uppercase text-slate-700">
                  Batch & Supplier
                </th>
                <th className="py-2.5 px-2 text-right font-bold uppercase text-slate-700">
                  Total Cost
                </th>
                <th className="py-2.5 px-2 text-right font-bold uppercase text-slate-700">
                  Revenue
                </th>
                <th className="py-2.5 px-2 text-right font-bold uppercase text-slate-700">
                  Qty
                </th>
                <th className="py-2.5 px-2 text-right font-bold uppercase text-slate-700">
                  Gross Profit
                </th>
                <th className="py-2.5 px-2 text-right font-bold uppercase text-slate-700">
                  Margin
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((item, index) => {
                const margin =
                  item.total_sale > 0
                    ? ((item.profit / item.total_sale) * 100).toFixed(1)
                    : "0.0";
                return (
                  <tr
                    key={item.id || index}
                    className="border-b border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-2 px-2 align-top">
                      <div className="font-semibold text-slate-900">
                        #{item.invoice}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {item.date
                          ? format(new Date(item.date), "dd MMM yyyy, HH:mm")
                          : "-"}
                      </div>
                      {item.branch && (
                        <div className="text-[9px] text-slate-400 mt-0.5">
                          {item.branch}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-2 align-top max-w-[200px]">
                      <div className="font-semibold text-slate-900 leading-snug">
                        {item.product}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {item.variant}
                        {item.sku && item.sku !== "N/A" ? ` • ${item.sku}` : ""}
                      </div>
                    </td>
                    <td className="py-2 px-2 align-top text-slate-600">
                      {item.category || "General"}
                    </td>
                    <td className="py-2 px-2 align-top">
                      <div className="font-mono font-medium text-slate-900">
                        #{item.batch || "DEF-BATCH"}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {item.supplier || "Direct"}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right align-top tabular-nums text-slate-600">
                      {formatCurrency(item.total_cost)}
                    </td>
                    <td className="py-2 px-2 text-right align-top tabular-nums font-semibold text-slate-900">
                      {formatCurrency(item.total_sale)}
                    </td>
                    <td className="py-2 px-2 text-right align-top tabular-nums font-medium text-slate-900">
                      {parseFloat(item.quantity).toFixed(0)}
                    </td>
                    <td className="py-2 px-2 text-right align-top tabular-nums font-semibold text-emerald-700">
                      {formatCurrency(item.profit)}
                    </td>
                    <td className="py-2 px-2 text-right align-top tabular-nums text-slate-700 font-medium">
                      {margin}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ReportLayout>
      </div>
    );
  }
);

BatchWiseSalesAuditTemplate.displayName = "BatchWiseSalesAuditTemplate";
