import React, { forwardRef } from "react";
import Barcode from "react-barcode";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";
import { format } from "@/lib/date-utils";

/**
 * Thermal Sales-Receipt-formatted Exchange Slip (80mm / 58mm).
 * Used as the browser/HTML fallback when raw ESC/POS QZ Tray printing is unavailable,
 * and as the printable receipt preview inside the return counter dialog.
 */
export const ExchangeSlipTemplate = forwardRef(
  ({ exchangeData, settings, business, branch, currency = "LKR" }, ref) => {
    if (!exchangeData) return null;

    const slip = exchangeData.exchange_slip || exchangeData.slip || exchangeData;
    const saleReturn = exchangeData.sale_return || exchangeData;
    const sale = exchangeData.sale || saleReturn?.sale || {};
    const items = exchangeData.items || saleReturn?.items || [];

    const {
      paperWidth = "80mm",
      showLogo = true,
      showHeader = false,
      headerText = "",
      showFooter = true,
      footerText = "",
      showBarcode = true,
      showDateTime = true,
      showUser = true,
      showCustomer = true,
    } = settings || {};

    const paperWidthClass = paperWidth === "58mm" ? "w-[58mm]" : "w-[80mm]";
    const getLogoUrl = (logoPath) => {
      if (!logoPath) return null;
      if (logoPath.startsWith("http") || logoPath.startsWith("data:")) return logoPath;
      const baseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace("/api/v1", "");
      return `${baseUrl}/${logoPath}`;
    };

    const origVal = parseFloat(slip.original_value ?? saleReturn.total_amount ?? 0) || 0;
    const balVal = parseFloat(slip.balance ?? origVal) || 0;
    const issuedAt = slip.issued_date || saleReturn.return_date || new Date().toISOString();
    const customerName =
      saleReturn.customer?.name ||
      sale.customer?.name ||
      saleReturn.distributor?.name ||
      sale.customer_name ||
      "WALK-IN";
    const cashierName = saleReturn.cashier?.name || exchangeData.cashierName || "";
    const branchName = branch?.name || saleReturn.branch?.name || "";

    const fmtMoney = (v) =>
      `${currency} ${Number(v || 0).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

    return (
      <div
        ref={ref}
        className={cn(
          "bg-white text-black p-4 print:py-2 print:px-3 mx-auto font-mono text-[10px] uppercase leading-snug",
          paperWidthClass
        )}
        style={{ fontFamily: "monospace" }}
      >
        <style type="text/css" media="print">
          {`@page { margin: 0; } * { font-family: monospace !important; }`}
        </style>

        {/* Store Header */}
        <div className="text-center space-y-0.5 mb-2">
          {showLogo && business?.logo && (
            <img
              src={getLogoUrl(business.logo)}
              alt="Logo"
              className="w-14 h-14 mx-auto mb-1 object-contain"
            />
          )}
          <h1 className="text-base font-black tracking-tight">
            {business?.name || BRAND.name}
          </h1>
          {(business?.address || branch?.address) && (
            <p className="font-bold">{business?.address || branch?.address}</p>
          )}
          {(business?.phone || branch?.phone) && (
            <p className="font-bold">TEL: {business?.phone || branch?.phone}</p>
          )}
          {business?.tax_id && <p className="font-bold">VAT/TIN: {business.tax_id}</p>}
          {showHeader && headerText && headerText !== "Sale Invoice" && (
            <p className="font-bold">{headerText}</p>
          )}
        </div>

        <div className="border-y-2 border-dashed border-black py-1 my-2 text-center font-black text-sm tracking-widest">
          EXCHANGE SLIP
        </div>

        {/* Slip & Return Metadata */}
        <div className="space-y-0.5 font-bold mb-2">
          <div className="flex justify-between gap-2">
            <span>SLIP NO:</span>
            <span className="font-black">{slip.slip_number || "N/A"}</span>
          </div>
          {saleReturn.return_number && (
            <div className="flex justify-between gap-2">
              <span>RETURN NO:</span>
              <span>{saleReturn.return_number}</span>
            </div>
          )}
          {sale.invoice_number && (
            <div className="flex justify-between gap-2">
              <span>ORIG INV:</span>
              <span>{sale.invoice_number}</span>
            </div>
          )}
          {showDateTime && (
            <div className="flex justify-between gap-2">
              <span>ISSUED:</span>
              <span>{format(new Date(issuedAt), "dd/MM/yyyy HH:mm")}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span>VALID UNTIL:</span>
            <span>
              {slip.expiry_date
                ? format(new Date(slip.expiry_date), "dd/MM/yyyy")
                : "NO EXPIRY"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span>STATUS:</span>
            <span>{String(slip.status || "open").replace(/_/g, " ")}</span>
          </div>
          {branchName && (
            <div className="flex justify-between gap-2">
              <span>BRANCH:</span>
              <span>{branchName}</span>
            </div>
          )}
          {showCustomer && (
            <div className="flex justify-between gap-2">
              <span>CUSTOMER:</span>
              <span className="truncate max-w-[60%] text-right">{customerName}</span>
            </div>
          )}
          {showUser && cashierName && (
            <div className="flex justify-between gap-2">
              <span>CASHIER:</span>
              <span className="truncate max-w-[60%] text-right">{cashierName}</span>
            </div>
          )}
        </div>

        {/* Returned Items */}
        <div className="border-t-2 border-b-2 border-black py-1 my-2">
          <div className="flex justify-between font-black border-b border-dashed border-black pb-1 mb-1">
            <span># DESCRIPTION</span>
            <span>AMOUNT</span>
          </div>
          <div className="space-y-1.5">
            {items.map((item, idx) => {
              const qty = parseFloat(item.return_qty ?? item.quantity ?? 0) || 0;
              const price = parseFloat(item.unit_price ?? item.price ?? 0) || 0;
              const lineTotal = parseFloat(item.total_amount ?? qty * price) || 0;
              const name = item.product_name || item.product?.name || item.name || "Item";
              const variant =
                item.variant?.name && item.variant.name !== "Default"
                  ? ` - ${item.variant.name}`
                  : "";
              return (
                <div key={idx} className="font-bold">
                  <div>
                    {idx + 1}. {name}
                    {variant}
                  </div>
                  <div className="flex justify-between pl-3">
                    <span>
                      {qty} x {price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                    <span>
                      {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  {item.tags_intact === true && (
                    <div className="pl-3 text-[9px]">[TAG INTACT CONFIRMED]</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Value & Balance */}
        <div className="space-y-1 font-bold border-b-2 border-black pb-2 mb-2">
          <div className="flex justify-between">
            <span>SLIP VALUE:</span>
            <span>{fmtMoney(origVal)}</span>
          </div>
          <div className="flex justify-between text-sm font-black pt-1 border-t border-dashed border-black">
            <span>BALANCE:</span>
            <span>{fmtMoney(balVal)}</span>
          </div>
        </div>

        <div className="space-y-0.5 font-bold text-[9px] border-b border-dashed border-black pb-2 mb-2">
          <div className="flex justify-between">
            <span>SETTLEMENT:</span>
            <span>EXCHANGE SLIP (NO CASH)</span>
          </div>
          <div className="flex justify-between">
            <span>REDEEMABLE:</span>
            <span>ANY BRANCH</span>
          </div>
        </div>

        {/* Terms & Barcode */}
        <div className="text-center space-y-1 text-[9px] font-bold">
          <p className="font-black">EXCHANGE TERMS & CONDITIONS</p>
          <p>
            PRESENT THIS SLIP AT CHECKOUT TO REDEEM AGAINST YOUR NEXT PURCHASE.
            PART-USE IS ALLOWED; REMAINING BALANCE STAYS ON THE SLIP UNTIL EXPIRY.
          </p>
          {showFooter && (
            <p className="pt-1 font-black">
              {footerText || "THANK YOU FOR SHOPPING WITH US!"}
            </p>
          )}
          <div className="pt-1 leading-tight">
            <p className="whitespace-nowrap">ERP SYSTEM FROM {BRAND.name.toUpperCase()}</p>
            <p>© {new Date().getFullYear()} {BRAND.domain.toUpperCase()}</p>
          </div>
        </div>

        {slip.slip_number && (
          <div className="mt-3 flex justify-center">
            <Barcode
              value={slip.slip_number}
              width={1.2}
              height={42}
              fontSize={10}
              margin={0}
              background="transparent"
              displayValue
            />
          </div>
        )}
      </div>
    );
  }
);

ExchangeSlipTemplate.displayName = "ExchangeSlipTemplate";

