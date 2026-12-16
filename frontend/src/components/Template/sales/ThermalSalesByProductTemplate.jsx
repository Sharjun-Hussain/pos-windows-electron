import { BRAND } from "@/config/brand";
import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { format } from "@/lib/date-utils";
import { useAppSettings } from "@/app/hooks/useAppSettings";

export const ThermalSalesByProductTemplate = forwardRef(({ data, filters, stats, dateRange }, ref) => {
  const { formatCurrency, business, branch, pos } = useAppSettings();

  const paperWidthClass = pos?.paperWidth === "58mm" ? "w-[58mm]" : "w-[80mm]";

  // Group items by category
  const groupedData = data.reduce((acc, item) => {
    const cat = item.category || "Uncategorized";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});

  return (
    <div ref={ref} className="bg-white">
      <div
        className={cn(
          "bg-white text-black p-4 print:p-0 mx-auto transition-all uppercase font-mono text-[12px] print:text-[12px]",
          paperWidthClass
        )}
        style={{ fontFamily: "monospace" }}
      >
        <style type="text/css" media="print">
          {`
            @page { margin: 0; }
            * {
              font-family: monospace !important;
              color: #000000 !important;
              font-weight: 800 !important;
              border-color: #000000 !important;
              background: transparent !important;
              -webkit-font-smoothing: none !important;
              text-rendering: optimizeSpeed !important;
            }
            .font-black, h1, h2, h3 {
              font-weight: 900 !important;
            }
          `}
        </style>

        {/* Header */}
        <div className="text-center space-y-1 mb-4">
          <h1 className="text-lg font-black">{business?.name || BRAND.name}</h1>
          <div className="leading-tight text-black font-bold">
            <p>{business?.address || branch?.address}</p>
            <p>TEL: {business?.phone || branch?.phone}</p>
          </div>
          <h2 className="mt-2 text-base font-bold border-t border-black pt-1">Cashier-Out Report</h2>
        </div>

        <div className="border-y border-dashed border-black py-2 mb-2 space-y-0.5">
          <div className="flex justify-between">
            <span>Sign In Time:</span>
            <span>{stats?.shiftStart ? format(new Date(stats.shiftStart), "MM/dd/yyyy hh:mm:ss a") : dateRange?.from ? format(new Date(dateRange.from), "MM/dd/yyyy hh:mm:ss a") : "-"}</span>
          </div>
          <div className="flex justify-between">
            <span>Sign Out Time:</span>
            <span>{stats?.shiftEnd ? format(new Date(stats.shiftEnd), "MM/dd/yyyy hh:mm:ss a") : dateRange?.to ? format(new Date(dateRange.to), "MM/dd/yyyy hh:mm:ss a") : format(new Date(), "MM/dd/yyyy hh:mm:ss a")}</span>
          </div>
          <div className="flex justify-between mt-1 pt-1 border-t border-dotted border-black">
            <span>Branch:</span>
            <span className="font-bold">{filters?.store || "-"}</span>
          </div>
          <div className="flex justify-between">
            <span>Categories:</span>
            <span className="text-right ml-2 line-clamp-1">{filters?.category || "-"}</span>
          </div>
        </div>

        {/* Cash In/Out */}
        <div className="border-b border-black pb-2 mb-2">
          <h3 className="font-bold border-b border-black mb-1">A. Cash In/Out</h3>
          <div className="flex justify-between">
            <span>Beginning Balance</span>
            <span>{(stats?.totalOpeningBalance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Cash Sales</span>
            <span>{(stats?.paymentAmounts?.Cash || stats?.paymentAmounts?.cash || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Cash In Register</span>
            <span>{((stats?.totalOpeningBalance || 0) + (stats?.paymentAmounts?.Cash || stats?.paymentAmounts?.cash || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-red-700">
            <span>Cashier Out</span>
            <span>{(stats?.totalCashExpense || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between font-bold border-t border-dashed border-black mt-1 pt-1">
            <span>Expected Cash In Reg.</span>
            <span>{(((stats?.totalOpeningBalance || 0) + (stats?.paymentAmounts?.Cash || stats?.paymentAmounts?.cash || 0)) - (stats?.totalCashExpense || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          {!!stats?.totalClosingCash && (
            <>
              <div className="flex justify-between font-bold mt-1">
                <span>Actual Cash Counted</span>
                <span>{(stats?.totalClosingCash || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between">
                <span>Cash Over / Short</span>
                <span>{(stats?.totalVariance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </>
          )}
        </div>

        {/* Sales Total */}
        <div className="border-b border-black pb-2 mb-2">
          <div className="flex justify-between font-bold mb-1">
            <span>B. Sales Total</span>
            <span>{(stats?.totalSales || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between">
            <span>Gross Sales</span>
            <span>{((stats?.totalSales || 0) + (stats?.totalDiscount || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between">
            <span>Discount</span>
            <span>{(stats?.totalDiscount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between">
            <span>Tax</span>
            <span>{(stats?.totalTax || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
        </div>

        {/* Tendered from Sales */}
        <div className="border-b border-black pb-2 mb-2">
          <div className="flex justify-between font-bold border-b border-black mb-1 pb-1">
            <span>C. Tendered from Sales</span>
            <span>{(stats?.totalSales || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <table className="w-full text-left table-fixed">
            <thead>
              <tr className="font-bold border-b border-dashed border-black">
                <th className="pb-1 w-6/12">Payment Type</th>
                <th className="pb-1 w-2/12 text-center">COUNT</th>
                <th className="pb-1 w-4/12 text-right">TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(stats?.paymentAmounts || {}).map(([method, amount], i) => (
                <tr key={i}>
                  <td className="truncate pr-1">{method.replace(/[_-]+/g, " ").toUpperCase()}</td>
                  <td className="text-center">{stats?.paymentCounts?.[method] || 0}</td>
                  <td className="text-right truncate">{(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Product Sales Details */}
        <div>
          <h3 className="font-bold border-b border-black mb-1 pb-1">F. Product Sales Details</h3>
          <table className="w-full text-left table-fixed">
            <thead>
              <tr className="border-b border-black font-bold">
                <th className="pb-1 w-7/12">Items</th>
                <th className="pb-1 w-2/12 text-center">Qty</th>
                <th className="pb-1 w-3/12 text-right">Amount</th>
              </tr>
            </thead>
            {Object.entries(groupedData).map(([cat, items], idx) => (
              <tbody key={idx}>
                <tr>
                  <td colSpan={3} className="pt-2 pb-1 font-bold text-[11px] underline truncate">
                    {cat.toUpperCase()}
                  </td>
                </tr>
                {items.map((item, i) => (
                  <tr key={i} className="leading-tight">
                    <td className="py-0.5 pr-1 align-top break-words">{item.name}</td>
                    <td className="text-center py-0.5 align-top">{item.sold}</td>
                    <td className="text-right py-0.5 align-top whitespace-nowrap">{(item.sales || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>

        <div className="mt-6 text-center border-t border-dashed border-black pt-2">
          <p className="font-bold text-lg">*** END OF REPORT ***</p>
        </div>

        {/* Spacer so physical cutter blade clears the last printed line */}
        <div className="hidden print:block print:h-8 w-full"></div>
      </div>
    </div>
  );
});

ThermalSalesByProductTemplate.displayName = "ThermalSalesByProductTemplate";
