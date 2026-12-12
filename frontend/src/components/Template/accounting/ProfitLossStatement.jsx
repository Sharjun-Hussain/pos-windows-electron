import { forwardRef } from "react";
import { ReportLayout } from "../ReportLayout";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";
import { buildStatementRows } from "@/lib/profitLossStatement";

/**
 * Printable/PDF Statement of Profit or Loss.
 *
 * Deliberately plain: it is a management-accounts statement, not an audited
 * financial statement. Revenue is net of sales tax, costs use historical cost,
 * and both periods are prepared on the same accrual basis.
 */

const Money = ({ value, formatCurrency, strong = false }) => {
  const amount = Number(value || 0);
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

export const ProfitLossStatement = forwardRef(function ProfitLossStatement(
  { data, periodLabel, previousLabel, branchName, userName, isPreview = false },
  ref
) {
  const { formatCurrency } = useAppSettings();
  const rows = buildStatementRows(data);

  const rowClass = (type) => {
    switch (type) {
      case "section":
        return "bg-slate-100 font-bold uppercase tracking-wide text-slate-700";
      case "subtotal":
        return "font-bold border-t border-slate-400 text-slate-900";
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
          title="Statement of Profit or Loss"
          subtitle={periodLabel ? `For the period ${periodLabel}` : undefined}
          filters={{
            Period: periodLabel || "—",
            Branch: branchName || "All branches",
            "Accounting basis": "Accrual",
            Status: "Unaudited — management accounts"
          }}
        >
          <table className="w-full border-collapse text-[11px] report-table mt-2">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide bg-slate-100 text-slate-600">
                <th className="text-left py-2 px-2 font-bold">Account</th>
                <th className="text-right py-2 px-2 font-bold whitespace-nowrap">
                  {periodLabel || "Current period"}
                </th>
                <th className="text-right py-2 px-2 font-bold whitespace-nowrap">
                  {previousLabel || "Previous period"}
                </th>
                <th className="text-right py-2 px-2 font-bold">Change</th>
                <th className="text-right py-2 px-2 font-bold">% of revenue</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                if (row.type === "section") {
                  return (
                    <tr key={row.key} className={rowClass(row.type)}>
                      <td colSpan={5} className="py-2 px-2 text-[10px]">
                        {row.label}
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={row.key} className={cn("border-b border-slate-100", rowClass(row.type))}>
                    <td className={cn("py-1.5 px-2", row.type === "line" && "pl-5")}>
                      {row.label}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      <Money value={row.current} formatCurrency={formatCurrency} strong={row.type !== "line"} />
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {row.previous === null ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <Money value={row.previous} formatCurrency={formatCurrency} />
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums">
                      {row.change === null || row.change === undefined
                        ? "—"
                        : `${row.change > 0 ? "+" : ""}${row.change.toFixed(1)}%`}
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums">
                      {row.share === null || row.share === undefined
                        ? "—"
                        : `${row.share.toFixed(1)}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p className="mt-4 text-[9px] leading-relaxed text-slate-500">
            Prepared on the accrual basis. Revenue is stated net of sales tax. Cost of sales uses the
            cost recorded on each sale line at the time of sale; sales returns are relieved at the
            original sale cost and reported in the period the return was made. This statement is
            unaudited and intended for management use only.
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
