import React from "react";
import { format } from "@/lib/date-utils";
import { ReportLayout } from "../ReportLayout";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";

export const StockInventoryPrintTemplate = React.forwardRef(
  ({ data = [], branchName = "All Branches" }, ref) => {
    const { formatCurrency } = useAppSettings();

    const totalQty = data.reduce(
      (sum, item) => sum + (parseFloat(item.quantity) || 0),
      0
    );

    return (
      <div ref={ref}>
        {/* Landscape page style with professional high-clarity typography */}
        <style type="text/css" media="print">
          {`
            @page { size: landscape; margin: 8mm; }
            body { 
              -webkit-print-color-adjust: exact; 
              margin: 0; 
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
            }
            table { 
              width: 100% !important; 
              border-collapse: collapse !important; 
              font-variant-numeric: tabular-nums;
            }
            th, td { 
              word-break: break-word; 
              font-family: inherit !important;
            }
          `}
        </style>

        <ReportLayout
          title="Stock Inventory & Batch Valuation Report"
          subtitle="Official inventory ledger with product specifications, batch expiration dates, supplier details, and pricing"
          orientation="landscape"
          filters={{
            Branch: branchName,
            "Total Products": data.length,
            "Total Units": totalQty.toLocaleString(),
          }}
        >
          {/* Professional Industrial Table */}
          <div className="w-full mt-3">
            <table className="w-full text-[10.5px] text-left border border-slate-300 border-collapse">
              <thead>
                <tr className="bg-slate-100/90 border-b border-slate-300 text-slate-700 font-semibold uppercase tracking-wider text-[9.5px]">
                  <th className="py-2 px-2 text-center border-r border-slate-200 w-9">#</th>
                  <th className="py-2 px-3 border-r border-slate-200 min-w-[170px]">Product & Variant</th>
                  <th className="py-2 px-2.5 border-r border-slate-200 min-w-[95px]">SKU / Barcode</th>
                  <th className="py-2 px-2.5 border-r border-slate-200 min-w-[85px]">Branch</th>
                  <th className="py-2 px-2.5 border-r border-slate-200 min-w-[110px]">Batch No</th>
                  <th className="py-2 px-2 border-r border-slate-200 min-w-[85px]">Expiry Date</th>
                  <th className="py-2 px-2.5 border-r border-slate-200 min-w-[100px]">Supplier</th>
                  <th className="py-2 px-2.5 border-r border-slate-200 text-right min-w-[80px]">Cost Price</th>
                  <th className="py-2 px-2.5 border-r border-slate-200 text-right min-w-[85px]">Selling Price</th>
                  <th className="py-2 px-3 text-right min-w-[70px]">Stock Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700 font-normal">
                {data.map((item, itemIdx) => {
                  const batches = Array.isArray(item.batches) && item.batches.length > 0 ? item.batches : null;
                  const attributes = item.variant?.attribute_values
                    ?.map((av) => `${av.attribute?.name || ""}: ${av.value}`)
                    .filter(Boolean)
                    .join(", ");
                  const sku = item.variant?.sku || item.product?.code || "—";
                  const barcode = item.variant?.barcode || item.product?.barcode || "";
                  const branch = item.branch?.name || branchName;
                  const defaultSupplier =
                    item.supplier?.name ||
                    item.variant?.supplier?.name ||
                    item.product?.supplier?.name ||
                    "—";
                  const defaultCost = parseFloat(item.variant?.cost_price) || 0;
                  const defaultPrice = parseFloat(item.variant?.selling_price) || 0;
                  const itemTotalQty = parseFloat(item.quantity) || 0;
                  const unit = item.product?.unit?.short_name || "";

                  // Case 1: Single Batch or No Batches — Clean single row
                  if (!batches || batches.length <= 1) {
                    const singleBatch = batches?.[0];
                    const batchNumber = singleBatch?.batch_number || item.batch_number || "Direct / Default";
                    const expiry = singleBatch?.expiry_date || item.expiry_date
                      ? format(new Date(singleBatch?.expiry_date || item.expiry_date), "dd MMM yyyy")
                      : "No Expiry";
                    const supplier =
                      singleBatch?.Supplier?.name ||
                      singleBatch?.supplier?.name ||
                      singleBatch?.grn_items?.[0]?.grn?.supplier?.name ||
                      defaultSupplier;
                    const cost = parseFloat(singleBatch?.cost_price) || defaultCost;
                    const price = parseFloat(singleBatch?.selling_price) || defaultPrice;
                    const qty = singleBatch ? parseFloat(singleBatch.quantity) || itemTotalQty : itemTotalQty;

                    return (
                      <tr key={item.id || itemIdx} className="hover:bg-slate-50/50 border-b border-slate-200">
                        <td className="py-2 px-2 text-center text-slate-500 border-r border-slate-200 align-top">
                          {itemIdx + 1}
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 align-top">
                          <div className="text-slate-900 leading-tight">
                            {item.product?.name || "Unnamed Product"}
                          </div>
                          {item.variant?.name &&
                            item.variant.name !== "Default" &&
                            item.variant.name !== item.product?.name && (
                              <div className="text-[9.5px] text-slate-500 mt-0.5">
                                {item.variant.name}
                              </div>
                            )}
                          {attributes && (
                            <div className="text-[9px] text-slate-500 mt-0.5">
                              {attributes}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-[9.5px] text-slate-600 border-r border-slate-200 align-top">
                          <div>{sku}</div>
                          {barcode && <div className="text-[8.5px] text-slate-400">{barcode}</div>}
                        </td>
                        <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200 align-top">
                          {branch}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-[10px] text-slate-800 border-r border-slate-200 align-top">
                          {batchNumber}
                        </td>
                        <td className="py-2 px-2 text-slate-600 border-r border-slate-200 align-top">
                          {expiry}
                        </td>
                        <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200 align-top">
                          {supplier}
                        </td>
                        <td className="py-2 px-2.5 text-right text-slate-600 border-r border-slate-200 align-top">
                          {cost > 0 ? formatCurrency(cost) : "—"}
                        </td>
                        <td className="py-2 px-2.5 text-right text-slate-800 border-r border-slate-200 align-top">
                          {price > 0 ? formatCurrency(price) : "—"}
                        </td>
                        <td className="py-2 px-3 text-right align-top">
                          <span className={cn(qty <= 0 ? "text-rose-600" : "text-slate-800")}>
                            {Number.isInteger(qty) ? qty : qty.toFixed(2)}
                            {unit && <span className="text-[9px] text-slate-500 ml-1">{unit}</span>}
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  // Case 2: Multiple Batches (2 or more batches)
                  // Show main Product Summary Row first, followed by each individual batch row below
                  return (
                    <React.Fragment key={item.id || itemIdx}>
                      {/* Product Header Row with Total Stock */}
                      <tr className="bg-slate-50/80 border-t border-slate-300 font-medium">
                        <td className="py-2 px-2 text-center text-slate-600 border-r border-slate-200 align-top">
                          {itemIdx + 1}
                        </td>
                        <td className="py-2 px-3 border-r border-slate-200 align-top">
                          <div className="text-slate-900 leading-tight">
                            {item.product?.name || "Unnamed Product"}
                          </div>
                          {item.variant?.name &&
                            item.variant.name !== "Default" &&
                            item.variant.name !== item.product?.name && (
                              <div className="text-[9.5px] text-slate-500 mt-0.5">
                                {item.variant.name}
                              </div>
                            )}
                          {attributes && (
                            <div className="text-[9px] text-slate-500 mt-0.5">
                              {attributes}
                            </div>
                          )}
                          <div className="text-[9px] text-emerald-700 mt-0.5">
                            {batches.length} Batches Tracked Below ↓
                          </div>
                        </td>
                        <td className="py-2 px-2.5 font-mono text-[9.5px] text-slate-600 border-r border-slate-200 align-top">
                          <div>{sku}</div>
                          {barcode && <div className="text-[8.5px] text-slate-400">{barcode}</div>}
                        </td>
                        <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200 align-top">
                          {branch}
                        </td>
                        <td className="py-2 px-2.5 text-[9.5px] text-slate-400 italic border-r border-slate-200 align-top" colSpan={3}>
                          — See batch breakdown below —
                        </td>
                        <td className="py-2 px-2.5 text-right text-slate-500 border-r border-slate-200 align-top">
                          {defaultCost > 0 ? formatCurrency(defaultCost) : "—"}
                        </td>
                        <td className="py-2 px-2.5 text-right text-slate-500 border-r border-slate-200 align-top">
                          {defaultPrice > 0 ? formatCurrency(defaultPrice) : "—"}
                        </td>
                        <td className="py-2 px-3 text-right align-top text-slate-900">
                          Total: {Number.isInteger(itemTotalQty) ? itemTotalQty : itemTotalQty.toFixed(2)}
                          {unit && <span className="text-[9px] text-slate-500 ml-1">{unit}</span>}
                        </td>
                      </tr>

                      {/* Individual Batch Rows Below the Product */}
                      {batches.map((b, bIdx) => {
                        const bSupplier =
                          b.Supplier?.name ||
                          b.supplier?.name ||
                          b.grn_items?.[0]?.grn?.supplier?.name ||
                          defaultSupplier;
                        const bCost = parseFloat(b.cost_price) || defaultCost;
                        const bPrice = parseFloat(b.selling_price) || defaultPrice;
                        const bQty = parseFloat(b.quantity) || 0;
                        const bExpiry = b.expiry_date
                          ? format(new Date(b.expiry_date), "dd MMM yyyy")
                          : "No Expiry";

                        return (
                          <tr
                            key={b.id || `${itemIdx}-${bIdx}`}
                            className={cn(
                              "hover:bg-slate-50/50 bg-white",
                              bIdx === batches.length - 1 ? "border-b border-slate-300" : "border-b border-slate-100"
                            )}
                          >
                            <td className="py-1.5 px-2 text-center text-slate-300 border-r border-slate-200 align-middle">
                              ↳
                            </td>
                            <td className="py-1.5 px-3 border-r border-slate-200 align-middle text-slate-500 text-[10px] pl-5" colSpan={3}>
                              Batch #{bIdx + 1} Allocation
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-[10px] text-slate-800 border-r border-slate-200 align-middle">
                              {b.batch_number || "—"}
                            </td>
                            <td className="py-1.5 px-2 text-slate-600 border-r border-slate-200 align-middle">
                              {bExpiry}
                            </td>
                            <td className="py-1.5 px-2.5 text-slate-600 border-r border-slate-200 align-middle">
                              {bSupplier}
                            </td>
                            <td className="py-1.5 px-2.5 text-right text-slate-600 border-r border-slate-200 align-middle">
                              {bCost > 0 ? formatCurrency(bCost) : "—"}
                            </td>
                            <td className="py-1.5 px-2.5 text-right text-slate-800 border-r border-slate-200 align-middle">
                              {bPrice > 0 ? formatCurrency(bPrice) : "—"}
                            </td>
                            <td className="py-1.5 px-3 text-right align-middle">
                              <span className={cn(bQty <= 0 ? "text-rose-600" : "text-slate-800")}>
                                {Number.isInteger(bQty) ? bQty : bQty.toFixed(2)}
                                {unit && <span className="text-[9px] text-slate-500 ml-1">{unit}</span>}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ReportLayout>
      </div>
    );
  }
);

StockInventoryPrintTemplate.displayName = "StockInventoryPrintTemplate";
