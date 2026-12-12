import React, { forwardRef } from "react";
import { format } from "@/lib/date-utils";
import { useTranslation } from "@/hooks/useTranslation";
import { QRCodeSVG } from 'qrcode.react';
import { generateZatcaQr } from "@/lib/zatca";

export const InvoiceClassicTemplate = forwardRef(({ sale, settings, business, branch }, ref) => {
  if (!sale) return null;
  const { t } = useTranslation();

  const {
    showLogo = true,
    showCustomer = true,
    showQrCode = true,
    showItemDiscount = true,
    showItemTax = true,
  } = settings || {};

  const getLogoUrl = (logoPath) => {
    if (!logoPath) return null;
    if (logoPath.startsWith("http")) return logoPath;
    const baseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace("/api/v1", "");
    return `${baseUrl}/${logoPath}`;
  };

  const businessLogo = getLogoUrl(business?.logo);
  const businessName = business?.name || "Company Name";
  const businessAddress = branch?.address || business?.address || "";
  const taxId = business?.tax_id || "";

  const isQuotation = sale.doc_type === 'quotation' || sale.source === 'quotation';
  const qrData = generateZatcaQr(
    businessName,
    taxId,
    sale.created_at || new Date().toISOString(),
    sale.payable_amount?.toString() || sale.net_total?.toString() || "0",
    sale.tax_amount?.toString() || "0"
  );

  return (
    <div
      ref={ref}
      className="bg-white text-black p-10 font-serif w-[210mm] min-h-[297mm] mx-auto print:p-0 flex flex-col border-4 border-double border-gray-800"
    >
      <style type="text/css" media="print">{`@page { size: A4; margin: 10mm; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } } * { font-family: "Times New Roman", Times, serif !important; }`}</style>
      
      <div className="text-center mb-8 border-b-2 border-gray-800 pb-6">
        {showLogo && businessLogo && (
          <img src={businessLogo} alt="Logo" className="h-16 mx-auto mb-4 grayscale object-contain" />
        )}
        <h1 className="text-3xl font-bold uppercase tracking-widest mb-2">{businessName}</h1>
        {businessAddress && <p className="text-sm text-gray-700">{businessAddress}</p>}
        {taxId && <p className="text-sm font-semibold mt-1">VAT No: {taxId}</p>}
      </div>

      <div className="flex justify-between items-start mb-8">
        <div className="border border-gray-800 p-4 w-1/2 rounded-sm shadow-sm">
          <h3 className="text-sm font-bold uppercase border-b border-gray-400 pb-2 mb-3">Bill To</h3>
          {showCustomer && (sale.customer || sale.distributor) ? (
            <div>
              <p className="font-bold text-lg">{sale.customer?.name || sale.distributor?.name}</p>
              {sale.customer?.address && <p className="text-sm mt-1">{sale.customer.address}</p>}
              {sale.customer?.phone && <p className="text-sm mt-1">{sale.customer.phone}</p>}
            </div>
          ) : <p className="text-sm italic text-gray-600">Walk-in Customer</p>}
        </div>
        <div className="w-5/12 ml-4 flex flex-col justify-between items-end">
          <div className="text-right w-full mb-4">
             <h2 className="text-2xl font-bold uppercase underline underline-offset-4 mb-3">{isQuotation ? "Quotation" : "Tax Invoice"}</h2>
             <p className="text-sm font-semibold">No: {sale.invoice_number || 'DRAFT'}</p>
             <p className="text-sm">Date: {sale.created_at ? format(new Date(sale.created_at), "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd")}</p>
          </div>
        </div>
      </div>

      <div className="flex-1">
        <table className="w-full border-collapse border border-gray-800">
          <thead>
            <tr className="bg-gray-200 text-gray-900 uppercase text-xs font-bold divide-x divide-gray-800">
              <th className="px-3 py-2 w-12 text-center border-b border-gray-800">SL</th>
              <th className="px-3 py-2 text-left border-b border-gray-800">Particulars</th>
              <th className="px-3 py-2 w-20 text-center border-b border-gray-800">Qty</th>
              <th className="px-3 py-2 w-24 text-right border-b border-gray-800">Rate</th>
              <th className="px-3 py-2 w-28 text-right border-b border-gray-800">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {(sale.items || sale.sale_items || []).map((item, idx) => (
              <tr key={idx} className="divide-x divide-gray-800">
                <td className="px-3 py-2 text-center text-sm">{idx + 1}</td>
                <td className="px-3 py-2 text-sm font-semibold">{item.product_name || item.product?.name || item.name}</td>
                <td className="px-3 py-2 text-center text-sm">{item.quantity}</td>
                <td className="px-3 py-2 text-right text-sm">{(item.unit_price || 0).toFixed(2)}</td>
                {showItemDiscount && <td className="px-3 py-2 text-right text-sm">{parseFloat(item.discount_amount || 0).toFixed(2)}</td>}
                {showItemTax && <td className="px-3 py-2 text-right text-sm">{parseFloat(item.tax_amount || 0).toFixed(2)}</td>}
                <td className="px-3 py-2 text-right text-sm font-semibold">{parseFloat(item.sub_total || item.total_amount || ((item.quantity || 1) * (item.unit_price || 0)) - (parseFloat(item.discount_amount || 0)) + (parseFloat(item.tax_amount || 0))).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 flex justify-end">
        <div className="w-72 border border-gray-800 p-4">
          <div className="flex justify-between border-b border-dashed border-gray-400 pb-2 mb-2">
            <span className="font-semibold text-sm">Subtotal</span>
            <span>{sale.sub_total || sale.total_amount || 0}</span>
          </div>
          <div className="flex justify-between border-b border-dashed border-gray-400 pb-2 mb-2">
            <span className="font-semibold text-sm">VAT Amount</span>
            <span>{sale.tax_amount || 0}</span>
          </div>
          <div className="flex justify-between mt-3 text-lg font-bold uppercase">
            <span>Total</span>
            <span className="border-t-2 border-double border-gray-800 pt-1">{sale.payable_amount || sale.net_total || 0}</span>
          </div>
        </div>
      </div>
      <div className="mt-10 pt-4 border-t border-gray-800 flex justify-between items-end">
        <div className="text-xs italic text-gray-600">
          Thank you for your business.
        </div>
        {showQrCode !== false && !isQuotation && (
          <div className="flex flex-col items-center gap-1">
            <div className="border border-gray-800 p-1.5 bg-white shadow-sm inline-block">
              <QRCodeSVG value={qrData} size={72} level="M" />
            </div>
            <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">ZATCA QR / رمز الاستجابة السريعة</p>
            <p className="text-[9px] font-semibold border-t border-gray-800 pt-1 mt-1">Authorized Signature / التوقيع المعتمد</p>
          </div>
        )}
        {(isQuotation || showQrCode === false) && (
          <p className="text-[9px] font-semibold border-t border-gray-800 pt-1">Authorized Signature / التوقيع المعتمد</p>
        )}
      </div>
    </div>
  );
});
