import { forwardRef } from "react";
import { ReportLayout } from "../ReportLayout";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";
import {
  asNumber,
  buildStatementRows,
  balanceStatus,
} from "@/lib/balanceSheetStatement";

/**
 * Printable / PDF Statement of Financial Position (balance sheet).
 *
 * Figures come from the general ledger as at a stated date. Equity includes
 * retained earnings, so total assets and total liabilities plus equity are
 * comparable and the balance check is meaningful.
 */

const Money = ({ value, formatCurrency, strong = false }) => {
  const amount = asNumber(value);
  const formatted = formatCurrency(Math.abs(amount));

  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        amount < 0 && "text-rose-700",
        strong && "font-bold"
      )}
    >
      {amount < 0 ? `(${formatted})` : formatted}
    </span>
  );
};

export const BalanceSheetStatement = forwardRef(function BalanceSheetStatement(
  { data, asAtLabel, compareLabel, branchName, userName, isPreview = false },
  ref
) {
  const { formatCurrency } = useAppSettings();
  const rows = buildStatementRows(data);
  const { difference, isBalanced } = balanceStatus(data);
  const comparing = Boolean(data?.comparison?.as_at);
  const columnCount = comparing ? 4 : 3;

  const rowClass = (type) => {
    switch (type) {
      case "section":
        return "bg-slate-100 font-bold uppercase tracking-wide text-slate-800";
      case "group":
        return "font-semibold text-slate-700";
      case "subtotal":
        return "font-semibold border-t border-slate-300 text-slate-900";
      case "total":
        return "font-bold bg-slate-900 text-white";
      default:
        return "text-slate-700";
    }
  };

  return (
    <div style={!isPreview ? { display: "none" } : {}}>
      <div
        ref={ref}
        className={cn(
          isPreview && "bg-white p-6 max-w-4xl mx-auto shadow-lg rounded-lg border border-slate-200 my-4"
        )}
      >
        <ReportLayout
          title="Statement of Financial Position"
          subtitle={asAtLabel ? `As at ${asAtLabel}` : undefined}
          filters={{
            "As at": asAtLabel || "—",
            ...(comparing ? { "Compared with": compareLabel || data.comparison.as_at } : {}),
            Branch: branchName || "All branches",
            "Accounting basis": "Accrual",
            Status: "Unaudited — management accounts",
          }}
        >
          <table className="w-full border-collapse text-[11px] report-table mt-2">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide bg-slate-100 text-slate-600">
                <th className="text-left py-2 px-2 font-bold">Account</th>
                <th className="text-right py-2 px-2 font-bold whitespace-nowrap">Code</th>
                <th className="text-right py-2 px-2 font-bold whitespace-nowrap">
                  {asAtLabel ? `As at ${asAtLabel}` : "Amount"}
                </th>
                {comparing && (
                  <th className="text-right py-2 px-2 font-bold whitespace-nowrap">
                    {compareLabel || data.comparison.as_at}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                if (row.type === "section") {
                  return (
                    <tr key={row.key} className={rowClass(row.type)}>
                      <td colSpan={columnCount} className="py-2 px-2 text-[10px]">
                        {row.label}
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={row.key} className={cn("border-b border-slate-100", rowClass(row.type))}>
                    <td
                      className={cn(
                        "py-1.5 px-2",
                        row.type === "line" && "pl-6",
                        row.type === "item" && "pl-6",
                        row.type === "subtotal" && "pl-4"
                      )}
                    >
                      {row.label}
                    </td>
                    <td className="py-1.5 px-2 text-right text-slate-500">{row.code || ""}</td>
                    <td className="py-1.5 px-2 text-right">
                      <Money
                        value={row.value}
                        formatCurrency={formatCurrency}
                        strong={row.type !== "line" && row.type !== "item"}
                      />
                    </td>
                    {comparing && (
                      <td className="py-1.5 px-2 text-right text-slate-500">
                        <Money
                          value={row.previous}
                          formatCurrency={formatCurrency}
                          strong={row.type !== "line" && row.type !== "item"}
                        />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p
            className={cn(
              "mt-3 text-[10px] font-semibold",
              isBalanced ? "text-emerald-700" : "text-rose-700"
            )}
          >
            {isBalanced
              ? "Balance check: assets equal liabilities plus equity."
              : `Balance check: OUT OF BALANCE by ${formatCurrency(Math.abs(difference))}. The ledger postings do not reconcile and this statement should not be relied on until they do.`}
          </p>

          <p className="mt-3 text-[9px] leading-relaxed text-slate-500">
            Prepared from the general ledger on the accrual basis as at the date shown.
            {data?.integrity && !data.integrity.isComplete
              ? ` ${data.integrity.notice}`
              : ""}
            {comparing
              ? ` The comparison column is prepared at ${compareLabel || data.comparison.as_at} on exactly the same basis.`
              : ""}{" "}
            Retained earnings are the revenue less expenses recorded up to that date and have not been
            transferred by a manual year-end closing entry. Inventories and fixed assets are carried
            at book value. This statement is unaudited and intended for management use only.
          </p>

          <div className="mt-12 grid grid-cols-3 gap-8 text-[10px] text-slate-600 break-inside-avoid">
            {["Prepared by", "Reviewed by", "Approved by"].map((role, index) => (
              <div key={role} className="pt-6 border-t border-slate-400">
                <p className="font-bold uppercase tracking-wide text-slate-700">{role}</p>
                <p className="mt-1 text-slate-500">
                  {index === 0 && userName ? userName : "Name / Signature"}
                </p>
              </div>
            ))}
          </div>
        </ReportLayout>
      </div>
    </div>
  );
});
