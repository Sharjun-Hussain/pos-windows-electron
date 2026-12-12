import React from "react";
import { BRAND } from "@/config/brand";
import { format } from "@/lib/date-utils";
import { ReportLayout } from "../ReportLayout";

const fmtQty = (n) => {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "0";
  return Number(Number(n).toFixed(2)).toLocaleString();
};

const rangeLabel = (dateRange) => {
  if (!dateRange?.from) return "All Time";
  if (!dateRange?.to) return format(dateRange.from, "PPP");
  return `${format(dateRange.from, "PPP")} - ${format(dateRange.to, "PPP")}`;
};

export const ItemHistoryReportPrintTemplate = React.forwardRef(
  (
    {
      data = [],
      dateRange,
      filterLabels = {},
      visibleCols = {},
      periodType = "monthly",
    },
    ref,
  ) => {
    return (
      <div ref={ref}>
        <ReportLayout
          title="Full Item History"
          subtitle={`Stock movement summary by ${periodType} period`}
          filters={{
            Period: rangeLabel(dateRange),
            ...filterLabels,
          }}
        >
          {data.length > 0 ? (
            <table className="report-table w-full text-[10px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300">
                  <th className="py-2 px-2 font-bold">Item</th>
                  {visibleCols.barcode && (
                    <th className="py-2 px-2 font-bold">Code / Barcode</th>
                  )}
                  {visibleCols.brand && (
                    <th className="py-2 px-2 font-bold">Brand</th>
                  )}
                  {visibleCols.category && (
                    <th className="py-2 px-2 font-bold">Category</th>
                  )}
                  {visibleCols.sub_category && (
                    <th className="py-2 px-2 font-bold">Sub Category</th>
                  )}
                  <th className="py-2 px-2 font-bold text-right">
                    Opening Stock
                  </th>
                  <th className="py-2 px-2 font-bold text-right">Total In</th>
                  <th className="py-2 px-2 font-bold text-right">Total Out</th>
                  <th className="py-2 px-2 font-bold text-right">
                    Current Stock
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((item) => {
                  const unit = item.unit?.short_name || "";
                  const subline = [
                    visibleCols.barcode ? null : item.code,
                    unit ? `UOM: ${unit}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <tr key={item.id} className="border-b border-slate-200">
                      <td className="py-2 px-2 align-top">
                        <div className="font-semibold text-slate-800">
                          {item.name || "-"}
                        </div>
                        {subline && (
                          <div className="text-[9px] text-slate-500 mt-0.5">
                            {subline}
                          </div>
                        )}
                      </td>
                      {visibleCols.barcode && (
                        <td className="py-2 px-2 align-top">
                          <div className="font-medium text-slate-700">
                            {item.code || "-"}
                          </div>
                          <div className="text-[9px] text-slate-500 mt-0.5">
                            {item.barcode || "-"}
                          </div>
                        </td>
                      )}
                      {visibleCols.brand && (
                        <td className="py-2 px-2 align-top text-slate-600">
                          {item.brand?.name || "-"}
                        </td>
                      )}
                      {visibleCols.category && (
                        <td className="py-2 px-2 align-top text-slate-600">
                          {item.main_category?.name || "-"}
                        </td>
                      )}
                      {visibleCols.sub_category && (
                        <td className="py-2 px-2 align-top text-slate-600">
                          {item.sub_category?.name || "-"}
                        </td>
                      )}
                      <td className="py-2 px-2 align-top text-right whitespace-nowrap">
                        {item.opening ? (
                          <>
                            <div className="font-semibold text-sky-700">
                              {fmtQty(item.opening.quantity)} {unit}
                            </div>
                            <div className="text-[9px] text-slate-500 mt-0.5">
                              {format(
                                new Date(item.opening.date),
                                "yyyy-MM-dd",
                              )}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="py-2 px-2 align-top text-right font-semibold text-emerald-600 whitespace-nowrap">
                        +{fmtQty(item.totals?.total_in)} {unit}
                      </td>
                      <td className="py-2 px-2 align-top text-right font-semibold text-rose-600 whitespace-nowrap">
                        -{fmtQty(item.totals?.total_out)} {unit}
                      </td>
                      <td className="py-2 px-2 align-top text-right font-semibold text-blue-700 whitespace-nowrap">
                        {fmtQty(item.current_stock ?? 0)} {unit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-slate-400">
              No item history recorded for the selected scale and period.
            </p>
          )}

          {/* Legend */}
          <div className="mt-4 text-[9px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-1" />
              Stock In (+)
            </span>
            <span>
              <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mr-1" />
              Stock Out (-)
            </span>
            <span>
              <span className="inline-block w-2 h-2 rounded-full bg-sky-500 mr-1" />
              Opening Stock
            </span>
            <span>
              Totals cover the full selected period; the detailed period columns
              are available on screen.
            </span>
          </div>

          {/* Footer */}
          <div className="mt-12 pt-4 border-t border-slate-200 text-center text-xs text-slate-400">
            End of Report | Generated by {BRAND.name}
          </div>
        </ReportLayout>
      </div>
    );
  },
);

ItemHistoryReportPrintTemplate.displayName = "ItemHistoryReportPrintTemplate";
