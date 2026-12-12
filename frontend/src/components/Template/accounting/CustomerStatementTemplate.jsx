import React, { forwardRef } from "react";
import { format } from "@/lib/date-utils";
import { ReportLayout } from "../ReportLayout";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";

/**
 * Statement of Account (SOA) Print Template
 * 
 * Fully follows the ERP system's /report-layout color patterns,
 * standard typography, and clean layout rules.
 */
export const CustomerStatementTemplate = forwardRef(({
  customer,
  ledger = [],
  openingBalance = 0,
  closingBalance = 0,
  periodDebits = 0,
  periodCredits = 0,
  dateRange = {},
  aging = {},
  isPreview = false,
}, ref) => {
  const { localization, report, formatCurrency } = useAppSettings();
  const currencySymbol = localization?.currency || "LKR";
  const themeColor = report?.primaryColor || "#10b981";

  const formatMoney = (val) => {
    if (typeof formatCurrency === "function") {
      try {
        return formatCurrency(val);
      } catch (_) {
        // Fallback to manual formatting below
      }
    }
    const num = Number(val || 0);
    return `${currencySymbol} ${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formattedStart = dateRange?.startDate
    ? format(new Date(dateRange.startDate), "dd MMM yyyy")
    : "Period Start";
  const formattedEnd = dateRange?.endDate
    ? format(new Date(dateRange.endDate), "dd MMM yyyy")
    : format(new Date(), "dd MMM yyyy");
  const statementDate = format(new Date(), "dd MMM yyyy");
  const accountRef = customer?.id ? `CUST-${customer.id.slice(0, 8).toUpperCase()}` : "CUST-0001";

  return (
    <div style={!isPreview ? { display: "none" } : {}}>
      <div
        ref={ref}
        className={cn(
          "bg-white text-slate-900 print:p-0 print:m-0 print:shadow-none print:border-none",
          isPreview && "shadow-xl rounded-xl border border-slate-200 my-4 max-w-4xl mx-auto"
        )}
      >
        <ReportLayout
          title="Statement of Account"
          subtitle={`Billing Period: ${formattedStart} to ${formattedEnd}`}
          filters={{
            "Customer": customer?.name || "Valued Customer",
            "Account Ref": accountRef,
            "Statement Date": statementDate,
            ...(customer?.credit_limit > 0 ? { "Credit Limit": formatMoney(customer.credit_limit) } : {}),
          }}
        >
          {/* ========================================================= */}
          {/* 1. CUSTOMER PROFILE & FINANCIAL POSITION SUMMARY */}
          {/* ========================================================= */}
          <div className="grid grid-cols-2 gap-8 mb-6 pb-6 border-b border-slate-200">
            {/* Left: Customer Info */}
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">
                Statement Issued To:
              </p>
              <h3 className="text-base font-bold text-slate-900 leading-tight">
                {customer?.name || "Valued Customer"}
              </h3>
              {customer?.source && (
                <p className="text-[10px] text-slate-500 uppercase font-medium mt-0.5">
                  Channel: {customer.source}
                </p>
              )}
              <div className="text-xs text-slate-600 mt-2 space-y-0.5">
                {customer?.phone && <p>Tel: {customer.phone}</p>}
                {customer?.email && <p>Email: {customer.email}</p>}
                {customer?.address && (
                  <p className="whitespace-pre-line text-slate-700 mt-1">{customer.address}</p>
                )}
              </div>
            </div>

            {/* Right: Executive Balance Box styled with ReportLayout color pattern */}
            <div className="flex flex-col justify-end items-end">
              <div className="w-full max-w-xs border rounded-md overflow-hidden" style={{ borderColor: themeColor }}>
                <div className="bg-slate-50 px-3.5 py-2 text-xs border-b border-slate-200 space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Balance Brought Forward:</span>
                    <span className="font-semibold text-slate-800 tabular-nums">{formatMoney(openingBalance)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Invoiced Charges (Debits):</span>
                    <span className="font-semibold text-slate-800 tabular-nums">{formatMoney(periodDebits)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Payments Received (Credits):</span>
                    <span className="font-semibold text-emerald-700 tabular-nums">({formatMoney(periodCredits)})</span>
                  </div>
                </div>

                <div className="text-white px-3.5 py-2.5 flex items-center justify-between" style={{ backgroundColor: themeColor }}>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-white">
                      Total Amount Due
                    </p>
                    <p className="text-[10px] text-white/90">As of {formattedEnd}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold tabular-nums text-white">
                      {formatMoney(closingBalance)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* 2. STATEMENT ACTIVITY TABLE (USES STANDARD REPORT-TABLE) */}
          {/* ========================================================= */}
          <div className="mb-6">
            <table className="w-full text-left border-collapse report-table">
              <thead>
                <tr className="text-[10px] uppercase">
                  <th className="font-bold w-[12%]">Date</th>
                  <th className="font-bold w-[8%] text-center">Type</th>
                  <th className="font-bold w-[18%]">Reference</th>
                  <th className="font-bold w-[26%]">Particulars / Description</th>
                  <th className="font-bold w-[12%] text-right">Debit (Due)</th>
                  <th className="font-bold w-[12%] text-right">Credit (Paid)</th>
                  <th className="font-bold w-[12%] text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="text-[11px] text-slate-800">
                {/* Opening Balance Row */}
                <tr className="bg-slate-50 font-semibold">
                  <td className="text-slate-600 tabular-nums">{formattedStart}</td>
                  <td className="text-center">
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                      B/F
                    </span>
                  </td>
                  <td className="text-slate-600">OPENING</td>
                  <td className="text-slate-700">
                    Opening Balance Brought Forward
                  </td>
                  <td className="text-right text-slate-400">—</td>
                  <td className="text-right text-slate-400">—</td>
                  <td className="text-right font-bold text-slate-900 tabular-nums">
                    {formatMoney(openingBalance)}
                  </td>
                </tr>

                {/* Transactions */}
                {ledger.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 text-xs">
                      No transactions recorded during this specific billing cycle.
                    </td>
                  </tr>
                ) : (
                  ledger.map((item, idx) => {
                    const isDebit = item.type === "debit";
                    const amt = parseFloat(item.amount || 0);
                    const bal = parseFloat(item.balance || 0);

                    return (
                      <tr
                        key={idx}
                        className={cn(
                          "break-inside-avoid",
                          idx % 2 === 1 ? "bg-slate-50/50" : "bg-white"
                        )}
                      >
                        <td className="text-slate-600 tabular-nums font-medium">
                          {format(new Date(item.transaction_date), "dd MMM yyyy")}
                        </td>
                        <td className="text-center">
                          <span
                            className={cn(
                              "text-[9px] uppercase font-bold px-1.5 py-0.5 rounded",
                              isDebit
                                ? "bg-slate-100 text-slate-800 border border-slate-300"
                                : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            )}
                          >
                            {isDebit ? "INV" : "RCPT"}
                          </span>
                        </td>
                        <td className="font-medium text-slate-900">
                          {item.reference_id || item.reference_type || `TXN-${idx + 1}`}
                        </td>
                        <td className="text-slate-700 font-medium">
                          {item.description || item.reference_type || "Financial Transaction"}
                        </td>
                        <td className="text-right tabular-nums font-semibold text-slate-900">
                          {isDebit ? formatMoney(amt) : "—"}
                        </td>
                        <td className="text-right tabular-nums font-semibold text-emerald-700">
                          {!isDebit ? formatMoney(amt) : "—"}
                        </td>
                        <td className="text-right tabular-nums font-bold text-slate-900">
                          {formatMoney(bal)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                {/* Closing Balance C/F Row */}
                <tr className="bg-slate-50 text-xs font-bold border-t-2 border-slate-300">
                  <td colSpan={4} className="py-2.5 px-2 text-slate-900 uppercase">
                    Closing Balance Carried Forward ({formattedEnd})
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums text-slate-900">
                    {formatMoney(periodDebits)}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums text-emerald-700">
                    {formatMoney(periodCredits)}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums font-bold text-slate-900 border-b-4 border-double border-slate-700">
                    {formatMoney(closingBalance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* ========================================================= */}
          {/* 3. A/R AGING ANALYSIS SCHEDULE (UNIFORM CLEAN COLUMNS) */}
          {/* ========================================================= */}
          {aging && (
            <div className="mb-6 break-inside-avoid">
              <p className="text-[10px] font-bold uppercase text-slate-600 mb-1.5">
                A/R Aging Schedule (Days Past Due)
              </p>
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-center border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-700 text-[10px] uppercase font-bold border-b border-slate-200">
                      <th className="py-2 px-3 w-1/5">Current (0–30 Days)</th>
                      <th className="py-2 px-3 w-1/5 border-l border-slate-200">31 – 60 Days</th>
                      <th className="py-2 px-3 w-1/5 border-l border-slate-200">61 – 90 Days</th>
                      <th className="py-2 px-3 w-1/5 border-l border-slate-200 text-rose-700">90+ Days Overdue</th>
                      <th className="py-2 px-3 w-1/5 border-l border-slate-200 font-bold text-slate-900">Total Outstanding</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="font-semibold text-slate-900 tabular-nums">
                      <td className="py-2 px-3">{formatMoney(aging.current)}</td>
                      <td className="py-2 px-3 border-l border-slate-200">{formatMoney(aging.days_31_60)}</td>
                      <td className="py-2 px-3 border-l border-slate-200">{formatMoney(aging.days_61_90)}</td>
                      <td className={cn(
                        "py-2 px-3 border-l border-slate-200",
                        Number(aging.days_90_plus || 0) > 0 ? "text-rose-700" : ""
                      )}>
                        {formatMoney(aging.days_90_plus)}
                      </td>
                      <td className="py-2 px-3 border-l border-slate-200 font-bold text-slate-900">
                        {formatMoney(closingBalance)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </ReportLayout>
      </div>
    </div>
  );
});

CustomerStatementTemplate.displayName = "CustomerStatementTemplate";
