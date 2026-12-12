import React from "react";
import { format } from "@/lib/date-utils";
import { ReportLayout } from "@/components/Template/ReportLayout";
import { useAppSettings } from "@/app/hooks/useAppSettings";

export const PaymentVoucherPrintTemplate = React.forwardRef(({ voucher }, ref) => {
  const { formatCurrency } = useAppSettings();

  if (!voucher) return null;

  const totalAmount = Number(voucher.total_amount || 0);
  const methods = voucher.methods || [];
  const isSupplier = voucher.type?.includes("Supplier") || voucher.entity_type === "supplier";

  return (
    <div style={{ display: "none" }}>
      <div ref={ref}>
        <ReportLayout
          title="Payment Voucher"
          subtitle={isSupplier ? "Supplier Disbursement Voucher" : "Expense Payment Voucher"}
          filters={{
            "Voucher #": voucher.voucher_number || "—",
            "Payment Date": voucher.date ? format(new Date(voucher.date), "MMM dd, yyyy") : "—",
            "Disbursement Type": voucher.type || (isSupplier ? "Supplier Settlement" : "Expense"),
            "Status": (voucher.status || "Completed").toUpperCase(),
          }}
        >
          {/* Payee Info */}
          <div className="grid grid-cols-2 gap-8 mb-6 mt-4 border-b border-slate-200 pb-5">
            <div>
              <h3 className="text-[10px] font-bold uppercase text-slate-500 tracking-widest pb-1 mb-1.5">
                Paid To (Payee)
              </h3>
              <p className="font-bold text-base text-slate-900">
                {voucher.payee || "—"}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Category / Classification: <span className="font-medium text-slate-800">{voucher.type || "General Payment"}</span>
              </p>
              {voucher.notes && (
                <p className="text-xs text-slate-500 italic mt-1.5">
                  Remarks: {voucher.notes}
                </p>
              )}
            </div>

            <div className="text-right flex flex-col justify-end">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Total Amount Paid
              </span>
              <span className="text-2xl font-bold text-slate-900 mt-1">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </div>

          {/* Breakdown / Methods Table */}
          <div className="mb-6">
            <h4 className="text-xs font-bold uppercase text-slate-700 tracking-wider mb-2">
              Payment Breakdown
            </h4>
            <table className="w-full text-left text-xs border border-slate-200 rounded">
              <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">Payment Mode</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {methods.length > 0 ? (
                  methods.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                      <td className="py-2 px-3 font-medium capitalize text-slate-800">
                        {m.method || "Cash"}
                      </td>
                      <td className="py-2 px-3 font-semibold text-right text-slate-900">
                        {formatCurrency(m.amount)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-2 px-3 text-slate-500">1</td>
                    <td className="py-2 px-3 font-medium text-slate-800">Direct Payment</td>
                    <td className="py-2 px-3 font-semibold text-right text-slate-900">
                      {formatCurrency(totalAmount)}
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-bold">
                <tr>
                  <td colSpan={2} className="py-2.5 px-3 text-slate-700 uppercase tracking-wide">
                    Total Disbursed
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-900 text-sm">
                    {formatCurrency(totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Authorization Signatures */}
          <div className="grid grid-cols-3 gap-8 mt-16 pt-8 border-t border-slate-200 text-center text-xs text-slate-600">
            <div>
              <div className="border-t border-dashed border-slate-300 pt-2 font-medium">Prepared By</div>
            </div>
            <div>
              <div className="border-t border-dashed border-slate-300 pt-2 font-medium">Checked & Verified By</div>
            </div>
            <div>
              <div className="border-t border-dashed border-slate-300 pt-2 font-medium">Receiver's Signature</div>
            </div>
          </div>
        </ReportLayout>
      </div>
    </div>
  );
});

PaymentVoucherPrintTemplate.displayName = "PaymentVoucherPrintTemplate";

