import React, { forwardRef } from "react";
import { format } from "@/lib/date-utils";
import { QRCodeSVG } from 'qrcode.react';
import { generateZatcaQr } from "@/lib/zatca";

export const InvoiceModernTemplate = forwardRef(({ sale, settings, business, branch }, ref) => {
  if (!sale) return null;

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
      className="bg-white text-slate-800 p-12 font-sans w-[210mm] min-h-[297mm] mx-auto print:p-0 flex flex-col relative overflow-hidden"
    >
      <style type="text/css" media="print">{`@page { size: A4; margin: 0mm; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>
      
      {/* Decorative top shape */}
      <div className="absolute top-0 left-0 w-full h-4 bg-teal-500" />
      <div className="absolute top-4 left-0 w-1/3 h-2 bg-teal-300" />

      <div className="flex justify-between items-start mb-12 mt-4">
        <div>
          {showLogo && businessLogo ? (
            <img src={businessLogo} alt="Logo" className="h-10 mb-6 object-contain" />
          ) : (
             <h1 className="text-3xl font-black tracking-tighter text-teal-600 mb-4">{businessName}</h1>
          )}
          {businessAddress && <p className="text-sm text-slate-500 max-w-xs leading-relaxed">{businessAddress}</p>}
          {taxId && <p className="text-xs font-semibold text-slate-400 mt-2 uppercase tracking-widest">VAT: {taxId}</p>}
        </div>
        <div className="text-right">
          <h2 className="text-4xl font-black text-slate-200 tracking-tighter mb-2 uppercase">{isQuotation ? "Quotation" : "Invoice"}</h2>
          <div className="bg-slate-50 p-4 rounded-xl flex items-center justify-between gap-8 border border-slate-100">
             <div className="text-left">
               <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">No.</p>
               <p className="font-bold text-slate-700">{sale.invoice_number || 'DRAFT'}</p>
             </div>
             <div className="text-left">
               <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Date</p>
               <p className="font-bold text-slate-700">{sale.created_at ? format(new Date(sale.created_at), "MMM dd, yyyy") : format(new Date(), "MMM dd, yyyy")}</p>
             </div>
          </div>
        </div>
      </div>

      <div className="flex justify-between items-end mb-12">
        <div className="w-1/2">
          <p className="text-xs font-bold text-teal-500 uppercase tracking-widest mb-3">Invoice To</p>
          {showCustomer && (sale.customer || sale.distributor) ? (
            <div>
              <p className="font-bold text-xl text-slate-800 mb-1">{sale.customer?.name || sale.distributor?.name}</p>
              {sale.customer?.address && <p className="text-sm text-slate-500 leading-relaxed max-w-sm">{sale.customer.address}</p>}
              {sale.customer?.phone && <p className="text-sm text-slate-600 mt-2 font-medium">{sale.customer.phone}</p>}
            </div>
          ) : <p className="text-sm italic text-slate-400">Walk-in Customer</p>}
        </div>
      </div>

      <div className="flex-1">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b-2 border-slate-100">
              <th className="py-3 font-semibold text-slate-400 uppercase tracking-wider text-xs">Description</th>
              <th className="py-3 font-semibold text-slate-400 uppercase tracking-wider text-xs text-center w-20">Qty</th>
              <th className="py-3 font-semibold text-slate-400 uppercase tracking-wider text-xs text-right w-24">Price</th>
              {showItemDiscount && <th className="py-3 font-semibold text-slate-400 uppercase tracking-wider text-xs text-right w-20">Discount</th>}
              {showItemTax && <th className="py-3 font-semibold text-slate-400 uppercase tracking-wider text-xs text-right w-20">VAT</th>}
              <th className="py-3 font-semibold text-slate-400 uppercase tracking-wider text-xs text-right w-32">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {(sale.items || sale.sale_items || []).map((item, idx) => (
              <tr key={idx} className="group">
                <td className="py-4 font-medium text-slate-700">
                  {item.product_name || item.product?.name || item.name}
                  {item.serials?.length > 0 && (
                    <div className="font-mono text-[10px] font-normal text-slate-400">
                      {item.serials
                        .map((s) => (typeof s === "string" ? s : s?.imei_1 || s?.serial_number))
                        .filter(Boolean)
                        .join(" / ")}
                    </div>
                  )}
                </td>
                <td className="py-4 text-center text-slate-500">{item.quantity}</td>
                <td className="py-4 text-right text-slate-500">{(item.unit_price || 0).toFixed(2)}</td>
                {showItemDiscount && <td className="py-4 text-right text-slate-500">{parseFloat(item.discount_amount || 0).toFixed(2)}</td>}
                {showItemTax && <td className="py-4 text-right text-slate-500">{parseFloat(item.tax_amount || 0).toFixed(2)}</td>}
                <td className="py-4 text-right font-bold text-slate-700">{parseFloat(item.sub_total || item.total_amount || ((item.quantity || 1) * (item.unit_price || 0)) - (parseFloat(item.discount_amount || 0)) + (parseFloat(item.tax_amount || 0))).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 flex justify-end">
        <div className="w-80 bg-slate-50 p-6 rounded-2xl">
          <div className="flex justify-between items-center mb-3">
            <span className="text-sm font-medium text-slate-500">Subtotal</span>
            <span className="font-semibold text-slate-700">{sale.sub_total || sale.total_amount || 0}</span>
          </div>
          <div className="flex justify-between items-center mb-4">
            <span className="text-sm font-medium text-slate-500">VAT (15%)</span>
            <span className="font-semibold text-slate-700">{sale.tax_amount || 0}</span>
          </div>
          <div className="flex justify-between items-center pt-4 border-t border-slate-200">
            <span className="font-bold text-slate-800 uppercase tracking-wider">Total</span>
            <span className="text-2xl font-black text-teal-600">{sale.payable_amount || sale.net_total || 0}</span>
          </div>
        </div>
      </div>
      
      <div className="mt-16 flex justify-between items-end border-t border-slate-100 pt-6">
        <p className="text-sm font-medium text-slate-400">Thank you for your business!</p>
        {showQrCode !== false && !isQuotation && (
          <div className="flex flex-col items-center gap-1">
            <div className="bg-white p-2 rounded-xl shadow-sm border border-slate-100 inline-block">
              <QRCodeSVG value={qrData} size={74} level="M" fgColor="#0f172a" />
            </div>
            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">رمز زاتكا / ZATCA QR</p>
            <p className="text-[9px] font-semibold text-slate-500 border-t border-slate-300 pt-1 mt-1">Authorized Signature / التوقيع المعتمد</p>
          </div>
        )}
        {(isQuotation || showQrCode === false) && (
          <p className="text-[9px] font-semibold text-slate-500 border-t border-slate-300 pt-1">Authorized Signature / التوقيع المعتمد</p>
        )}
      </div>
    </div>
  );
});
