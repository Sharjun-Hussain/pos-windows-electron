import { BRAND } from "@/config/brand";
import React, { forwardRef } from "react";
import { format } from "@/lib/date-utils";
import { useTranslation } from "@/hooks/useTranslation";
import { QRCodeSVG } from "qrcode.react";
import { generateZatcaQr } from "@/lib/zatca";

export const InvoiceA4Template = forwardRef(
  ({ sale, settings, business, branch, terminalName }, ref) => {
    if (!sale) return null;

    const { t } = useTranslation();

    const {
      showLogo = true,
      showFooter = true,
      footerText = "",
      refundPolicy = "",
      showTax = true,
      showDiscount = true,
      showUser = true,
      showCustomer = true,
      showQrCode = true,
      showItemDiscount = true,
      showItemTax = true,
    } = settings || {};

    const getLogoUrl = (logoPath) => {
      if (!logoPath) return null;
      if (logoPath.startsWith("http")) return logoPath;

      const baseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(
        "/api/v1",
        ""
      );

      return `${baseUrl}/${logoPath}`;
    };

    const businessLogo = getLogoUrl(business?.logo);

    const businessName =
      business?.name || "Inzeedo Manufacturing";

    const businessAddress =
      branch?.address || business?.address || "";

    const businessPhone =
      branch?.phone || business?.phone || "";

    const businessEmail =
      branch?.email || business?.email || "";

    const taxId = business?.tax_id || "";

    const isQuotation =
      sale.doc_type === "quotation" ||
      sale.source === "quotation";

    const qrData = generateZatcaQr(
      businessName,
      taxId,
      sale.created_at || new Date().toISOString(),
      sale.payable_amount?.toString() ||
        sale.net_total?.toString() ||
        "0",
      sale.tax_amount?.toString() || "0"
    );

    const invoiceDate = sale.created_at
      ? format(new Date(sale.created_at), "yyyy-MM-dd")
      : format(new Date(), "yyyy-MM-dd");

    const items = sale.items || sale.sale_items || [];

    const subtotal = parseFloat(sale.total_amount || 0);
    const discount = parseFloat(sale.discount_amount || 0);
    const tax = parseFloat(sale.tax_amount || 0);
    const adjustment = parseFloat(sale.adjustment || 0);

    let deliveryFee = parseFloat(sale.delivery_fee || sale.delivery_charge || sale.deliveryFee || 0) || 0;
    if (!deliveryFee && sale.notes) {
      try {
        const parsedNotes = typeof sale.notes === "string" ? JSON.parse(sale.notes) : sale.notes;
        deliveryFee = parseFloat(parsedNotes?.delivery_fees || parsedNotes?.ecommerce_shipping_fee || 0) || 0;
      } catch {
        // ignore parse error
      }
    }

    const payableAmount = parseFloat(
      sale.payable_amount || sale.net_total || 0
    );

    const paidAmount = parseFloat(
      sale.paid_amount ||
        sale.payable_amount ||
        sale.net_total ||
        0
    );

    const changeDue =
      paidAmount > payableAmount
        ? paidAmount - payableAmount
        : 0;

    const customer =
      sale.customer || sale.distributor;

    return (
      <div
        ref={ref}
        className="
          bg-white
          text-[#111827]
          w-[210mm]
          min-h-[297mm]
          mx-auto
          px-[14mm]
          py-[12mm]
          font-sans
          text-[11px]
          leading-relaxed
          flex
          flex-col
        "
        style={{
          colorAdjust: "exact",
          WebkitPrintColorAdjust: "exact",
        }}
      >
        <style type="text/css" media="print">
          {`
            @page {
              size: A4;
              margin: 0;
            }

            @media print {
              html,
              body {
                margin: 0;
                padding: 0;
                background: #ffffff;
              }

              body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }

              * {
                font-family:
                  Arial,
                  Helvetica,
                  sans-serif !important;
              }
            }

            * {
              box-sizing: border-box;
            }

            table {
              border-collapse: collapse;
            }
          `}
        </style>

        {/* =========================================================
            HEADER
        ========================================================== */}

        <header className="border-b border-[#1f2937] pb-6">
          <div className="flex justify-between items-start gap-10">

            {/* COMPANY INFORMATION */}

            <div className="flex-1 min-w-0">
              <div className="flex items-start gap-4">

                {showLogo && businessLogo && (
                  <div className="w-[64px] h-[64px] shrink-0 flex items-center justify-center">
                    <img
                      src={businessLogo}
                      alt="Logo"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                )}

                <div className="min-w-0">

                  <h1 className="text-[20px] leading-tight font-semibold tracking-[-0.02em] text-[#111827]">
                    {businessName}
                  </h1>

                  <div className="mt-2 space-y-1 text-[10px] text-[#4b5563]">

                    {businessAddress && (
                      <div className="flex items-start gap-2">
                        <span className="font-semibold text-[#374151]">
                          Address:
                        </span>
                        <span>{businessAddress}</span>
                      </div>
                    )}

                    {businessPhone && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#374151]">
                          Phone:
                        </span>
                        <span>{businessPhone}</span>
                      </div>
                    )}

                    {businessEmail && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#374151]">
                          Email:
                        </span>
                        <span>{businessEmail}</span>
                      </div>
                    )}

                    {taxId && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#374151]">
                          VAT/TIN:
                        </span>
                        <span>{taxId}</span>
                      </div>
                    )}

                  </div>
                </div>
              </div>
            </div>

            {/* DOCUMENT INFORMATION */}

            <div className="w-[245px] shrink-0">

              <div className="text-right">

                <div className="text-[9px] uppercase tracking-[0.18em] text-[#6b7280] font-medium">
                  Commercial Document
                </div>

                <h2 className="mt-1 text-[25px] leading-none font-semibold tracking-[-0.03em] text-[#111827]">
                  {isQuotation
                    ? "QUOTATION"
                    : "TAX INVOICE"}
                </h2>

                <div
                  className="
                    mt-1
                    text-[11px]
                    text-[#6b7280]
                    font-medium
                  "
                  dir="rtl"
                >
                  {isQuotation
                    ? "عرض سعر"
                    : "فاتورة ضريبية"}
                </div>

              </div>

              <div className="mt-5 border border-[#d1d5db]">

                <div className="grid grid-cols-[92px_1fr] border-b border-[#e5e7eb]">

                  <div className="px-3 py-2 bg-[#f7f7f7] text-[9px] uppercase tracking-wide font-semibold text-[#4b5563]">
                    Document No.
                  </div>

                  <div className="px-3 py-2 text-right font-medium text-[#111827]">
                    {sale.invoice_number || "DRAFT"}
                  </div>

                </div>

                <div className="grid grid-cols-[92px_1fr]">

                  <div className="px-3 py-2 bg-[#f7f7f7] text-[9px] uppercase tracking-wide font-semibold text-[#4b5563]">
                    Date
                  </div>

                  <div className="px-3 py-2 text-right font-medium text-[#111827]">
                    {invoiceDate}
                  </div>

                </div>

              </div>
            </div>
          </div>
        </header>

        {/* =========================================================
            BILL TO / CUSTOMER
        ========================================================== */}

        <section className="mt-7">

          <div className="flex justify-between items-end mb-3">

            <div>
              <div className="text-[9px] uppercase tracking-[0.16em] font-semibold text-[#6b7280]">
                Customer Information
              </div>

              <h3 className="mt-0.5 text-[13px] font-semibold text-[#111827]">
                Bill To
              </h3>
            </div>

            <div
              className="text-[10px] text-[#6b7280]"
              dir="rtl"
            >
              فاتورة إلى
            </div>

          </div>

          <div className="border border-[#d1d5db]">

            {showCustomer && customer ? (
              <div className="grid grid-cols-[1fr_1fr]">

                <div className="px-4 py-3 border-r border-[#e5e7eb]">

                  <div className="text-[8px] uppercase tracking-wider font-semibold text-[#6b7280]">
                    Customer / Company
                  </div>

                  <div className="mt-1 text-[13px] font-semibold text-[#111827]">
                    {customer?.name}
                  </div>

                </div>

                <div className="px-4 py-3">

                  <div className="grid grid-cols-2 gap-x-6 gap-y-2">

                    {(customer?.phone) && (
                      <div>
                        <div className="text-[8px] uppercase tracking-wider font-semibold text-[#6b7280]">
                          Phone
                        </div>

                        <div className="mt-0.5 text-[10px] text-[#111827]">
                          {customer.phone}
                        </div>
                      </div>
                    )}

                    {(customer?.email) && (
                      <div>
                        <div className="text-[8px] uppercase tracking-wider font-semibold text-[#6b7280]">
                          Email
                        </div>

                        <div className="mt-0.5 text-[10px] text-[#111827]">
                          {customer.email}
                        </div>
                      </div>
                    )}

                  </div>

                  {customer?.address && (
                    <div className="mt-2">

                      <div className="text-[8px] uppercase tracking-wider font-semibold text-[#6b7280]">
                        Address
                      </div>

                      <div className="mt-0.5 text-[10px] text-[#374151]">
                        {customer.address}
                      </div>

                    </div>
                  )}

                </div>

              </div>
            ) : (
              <div className="px-4 py-3 text-[10px] text-[#6b7280]">
                Walk-in / No Distributor Selected
              </div>
            )}

          </div>
        </section>

        {/* =========================================================
            ITEMS TABLE
        ========================================================== */}

        <section className="mt-7">

          <div className="flex justify-between items-end mb-3">

            <div>
              <div className="text-[9px] uppercase tracking-[0.16em] font-semibold text-[#6b7280]">
                Line Items
              </div>

              <h3 className="mt-0.5 text-[13px] font-semibold text-[#111827]">
                Products / Services
              </h3>
            </div>

            <div
              className="text-[10px] text-[#6b7280]"
              dir="rtl"
            >
              المنتجات / الخدمات
            </div>

          </div>

          <table className="w-full border border-[#cfd4da]">

            <thead>

              <tr className="bg-[#f3f4f6] border-b border-[#9ca3af]">

                <th className="w-[40px] px-3 py-3 text-left text-[8px] uppercase tracking-wider font-semibold text-[#374151] border-r border-[#d1d5db]">
                  #
                </th>

                <th className="px-3 py-3 text-left text-[8px] uppercase tracking-wider font-semibold text-[#374151] border-r border-[#d1d5db]">
                  Description
                </th>

                <th className="w-[65px] px-3 py-3 text-center text-[8px] uppercase tracking-wider font-semibold text-[#374151] border-r border-[#d1d5db]">
                  Qty
                </th>

                <th className="w-[105px] px-3 py-3 text-right text-[8px] uppercase tracking-wider font-semibold text-[#374151] border-r border-[#d1d5db]">
                  Unit Price
                </th>

                {showItemDiscount && (
                  <th className="w-[85px] px-3 py-3 text-right text-[8px] uppercase tracking-wider font-semibold text-[#374151] border-r border-[#d1d5db]">
                    Discount
                  </th>
                )}

                {showItemTax && (
                  <th className="w-[85px] px-3 py-3 text-right text-[8px] uppercase tracking-wider font-semibold text-[#374151] border-r border-[#d1d5db]">
                    VAT
                  </th>
                )}

                <th className="w-[115px] px-3 py-3 text-right text-[8px] uppercase tracking-wider font-semibold text-[#374151]">
                  Amount
                </th>

              </tr>

            </thead>

            <tbody>

              {items.map((item, idx) => {

                const quantity = Number(item.quantity);

                const unitPrice = parseFloat(
                  item.unit_price || item.price || 0
                );

                const itemDiscount = parseFloat(item.discount_amount || 0);
                const itemTax = parseFloat(item.tax_amount || 0);
                const baseTotal = unitPrice * quantity;
                const lineTotal = item.sub_total || item.total_amount || (baseTotal - itemDiscount + itemTax);

                return (
                  <tr
                    key={idx}
                    className="border-b border-[#e5e7eb] last:border-b-0"
                  >

                    <td className="px-3 py-3 align-top text-[10px] text-[#4b5563] border-r border-[#e5e7eb]">
                      {idx + 1}
                    </td>

                    <td className="px-3 py-3 align-top border-r border-[#e5e7eb]">

                      <div className="text-[11px] font-medium text-[#111827]">
                        {item.product_name ||
                          item.product?.name ||
                          item.name ||
                          "Item"}
                      </div>

                      {(item.product_variant?.name ||
                        item.variant_name) && (
                        <div className="mt-0.5 text-[9px] text-[#6b7280]">
                          {item.product_variant?.name ||
                            item.variant_name}
                        </div>
                      )}

                      {item.serials?.length > 0 && (
                        <div className="mt-1 font-mono text-[9px] text-[#4b5563]">
                          {item.serials.map((s) => (typeof s === "string" ? s : s?.imei_1 || s?.serial_number)).filter(Boolean).map((code, i) => (
                            <div key={i}>IMEI/SN: {code}</div>
                          ))}
                        </div>
                      )}

                    </td>

                    <td className="px-3 py-3 text-center align-top text-[10px] text-[#111827] border-r border-[#e5e7eb]">
                      {quantity}
                    </td>

                    <td className="px-3 py-3 text-right align-top text-[10px] text-[#111827] border-r border-[#e5e7eb]">
                      {unitPrice.toLocaleString("en-LK", {
                        minimumFractionDigits: 2,
                      })}
                    </td>

                    {showItemDiscount && (
                      <td className="px-3 py-3 text-right align-top text-[10px] text-[#111827] border-r border-[#e5e7eb]">
                        {parseFloat(item.discount_amount || 0).toLocaleString("en-LK", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                    )}

                    {showItemTax && (
                      <td className="px-3 py-3 text-right align-top text-[10px] text-[#111827] border-r border-[#e5e7eb]">
                        {parseFloat(item.tax_amount || 0).toLocaleString("en-LK", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                    )}

                    <td className="px-3 py-3 text-right align-top text-[10px] font-medium text-[#111827]">
                      {lineTotal.toLocaleString("en-LK", {
                        minimumFractionDigits: 2,
                      })}
                    </td>

                  </tr>
                );
              })}

            </tbody>
          </table>
        </section>

        {/* =========================================================
            LOWER CONTENT
        ========================================================== */}

        <section className="mt-7 flex justify-between gap-10">

          {/* NOTES */}

          <div className="flex-1">

            {sale.notes && (
              <div>

                <div className="flex items-center gap-3">

                  <h3 className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#374151]">
                    Notes
                  </h3>

                  <div className="h-px flex-1 bg-[#d1d5db]" />

                  <span
                    className="text-[9px] text-[#6b7280]"
                    dir="rtl"
                  >
                    الملاحظات
                  </span>

                </div>

                <p className="mt-3 text-[10px] leading-[1.7] text-[#4b5563] whitespace-pre-wrap max-w-[290px]">
                  {sale.notes}
                </p>

              </div>
            )}

          </div>

          {/* TOTALS */}

          <div className="w-[270px] shrink-0">

            <div className="border border-[#d1d5db]">

              {/* SUBTOTAL */}

              <div className="flex justify-between px-4 py-2.5 border-b border-[#e5e7eb]">

                <span className="text-[9px] font-medium text-[#6b7280]">
                  Subtotal
                </span>

                <span className="text-[10px] font-medium text-[#111827]">
                  {subtotal.toLocaleString("en-LK", {
                    minimumFractionDigits: 2,
                  })}
                </span>

              </div>

              {/* DISCOUNT */}

              {showDiscount && discount > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-b border-[#e5e7eb]">

                  <span className="text-[9px] font-medium text-[#6b7280]">
                    Discount
                  </span>

                  <span className="text-[10px] font-medium text-[#111827]">
                    -{" "}
                    {discount.toLocaleString("en-LK", {
                      minimumFractionDigits: 2,
                    })}
                  </span>

                </div>
              )}

              {/* TAX */}

              {showTax && tax > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-b border-[#e5e7eb]">

                  <span className="text-[9px] font-medium text-[#6b7280]">
                    VAT
                  </span>

                  <span className="text-[10px] font-medium text-[#111827]">
                    {tax.toLocaleString("en-LK", {
                      minimumFractionDigits: 2,
                    })}
                  </span>

                </div>
              )}

              {/* DELIVERY */}

              {deliveryFee > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-b border-[#e5e7eb]">

                  <span className="text-[9px] font-medium text-[#6b7280]">
                    Delivery
                  </span>

                  <span className="text-[10px] font-medium text-[#111827]">
                    {deliveryFee.toLocaleString("en-LK", {
                      minimumFractionDigits: 2,
                    })}
                  </span>

                </div>
              )}

              {/* ADJUSTMENT */}

              {adjustment !== 0 && (
                <div className="flex justify-between px-4 py-2.5 border-b border-[#e5e7eb]">

                  <span className="text-[9px] font-medium text-[#6b7280]">
                    Adjustment
                  </span>

                  <span className="text-[10px] font-medium text-[#111827]">
                    {adjustment.toLocaleString("en-LK", {
                      minimumFractionDigits: 2,
                    })}
                  </span>

                </div>
              )}

              {/* TOTAL */}

              <div className="flex justify-between items-center px-4 py-4 bg-[#f3f4f6] border-t border-[#9ca3af]">

                <div>

                  <div className="text-[10px] uppercase tracking-wider font-semibold text-[#111827]">
                    Total Due
                  </div>

                  <div
                    className="mt-0.5 text-[8px] text-[#6b7280]"
                    dir="rtl"
                  >
                    الإجمالي المستحق
                  </div>

                </div>

                <div className="text-[17px] font-semibold tracking-[-0.02em] text-[#111827]">
                  {payableAmount.toLocaleString("en-LK", {
                    minimumFractionDigits: 2,
                  })}
                </div>

              </div>

            </div>

            {/* PAYMENT INFORMATION */}

            <div className="mt-4 border-t border-[#d1d5db] pt-3">

              <div className="flex justify-between items-center">

                <span className="text-[8px] uppercase tracking-wider font-semibold text-[#6b7280]">
                  Amount Paid
                </span>

                <span className="text-[10px] font-medium text-[#111827]">
                  {paidAmount.toLocaleString("en-LK", {
                    minimumFractionDigits: 2,
                  })}
                </span>

              </div>

              <div className="mt-2 flex justify-between items-center">

                <span className="text-[8px] uppercase tracking-wider font-semibold text-[#6b7280]">
                  Payment Method
                </span>

                <span className="text-[9px] font-medium uppercase text-[#111827]">
                  {sale.payments?.[0]?.payment_method ||
                    sale.payment_method ||
                    "CASH"}
                </span>

              </div>

              {changeDue > 0 && (
                <div className="mt-2 pt-2 border-t border-dashed border-[#d1d5db] flex justify-between items-center">

                  <span className="text-[8px] uppercase tracking-wider font-semibold text-[#6b7280]">
                    Change Due
                  </span>

                  <span className="text-[10px] font-semibold text-[#111827]">
                    {changeDue.toLocaleString("en-LK", {
                      minimumFractionDigits: 2,
                    })}
                  </span>

                </div>
              )}

            </div>

          </div>
        </section>

        {/* =========================================================
            TERMS + QR + SIGNATURE
        ========================================================== */}

        <section className="mt-8 border-t border-[#9ca3af] pt-6">

          <div className="grid grid-cols-[1fr_150px_180px] gap-8 items-end">

            {/* TERMS */}

            <div>

              {refundPolicy && (
                <>

                  <div className="flex items-center gap-3">

                    <h3 className="text-[9px] uppercase tracking-[0.14em] font-semibold text-[#374151]">
                      Terms & Conditions
                    </h3>

                    <div className="h-px flex-1 bg-[#d1d5db]" />

                  </div>

                  <p className="mt-2 max-w-[360px] text-[9px] leading-[1.6] text-[#6b7280]">
                    {refundPolicy}
                  </p>

                </>
              )}

              {showFooter && footerText ? (
                <p className="mt-4 text-[9px] text-[#6b7280]">
                  {footerText}
                </p>
              ) : (
                <p className="mt-4 text-[10px] font-medium text-[#374151]">
                  Thank you for your business.
                </p>
              )}

            </div>

            {/* QR CODE */}

            <div className="flex justify-center">

              {showQrCode !== false && !isQuotation && (
                <div className="text-center">

                  <div className="inline-flex p-2 border border-[#9ca3af] bg-white">

                    <QRCodeSVG
                      value={qrData}
                      size={82}
                      level="M"
                      fgColor="#111827"
                    />

                  </div>

                  <div className="mt-1.5 text-[7px] uppercase tracking-wider font-medium text-[#6b7280]">
                    ZATCA QR
                  </div>

                </div>
              )}

            </div>

            {/* SIGNATURE */}

            <div className="text-center">

              <div className="h-[42px] border-b border-[#6b7280]" />

              <div className="mt-2 text-[8px] uppercase tracking-wider font-semibold text-[#4b5563]">
                Authorized Signature
              </div>

              <div
                className="mt-0.5 text-[8px] text-[#9ca3af]"
                dir="rtl"
              >
                التوقيع المعتمد
              </div>

            </div>

          </div>

        </section>

        {/* =========================================================
            FOOTER
        ========================================================== */}

        <footer className="mt-auto pt-5">

          <div className="border-t border-[#d1d5db] pt-3 flex justify-between items-center">

            <div className="text-[8px] text-[#9ca3af]">
              {businessName}
            </div>

            <div className="text-[8px] text-[#9ca3af]">
              Generated by {BRAND.name}
            </div>

            <div className="text-[8px] text-[#9ca3af]">
              2026
            </div>

          </div>

        </footer>

      </div>
    );
  }
);

InvoiceA4Template.displayName = "InvoiceA4Template";