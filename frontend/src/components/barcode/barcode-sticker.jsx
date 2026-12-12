"use client";

import React from "react";
import Barcode from "react-barcode";
import { useCurrency } from "@/hooks/useCurrency";

// ── Sri Lanka Standard: Trilingual row labels ─────────────────────────
const SL_LABELS = {
  referPack: { en: "Refer the pack", si: "පෙළ බලන්න", ta: "பேக்கை பாருங்கள்" },
  weight: { en: "Weight", si: "බර", ta: "எடை" },
  mrp: { en: "M.R.P", si: "ව.ස.මිල", ta: "அம்.ரூ.சி.வி" },
  mfd: { en: "MFD", si: "නිෂ්.දිනය", ta: "தயா.தேதி" },
  expire: { en: "Expire", si: "කල් ඉකුත්", ta: "காலா.தேதி" },
  batchNo: { en: "B.No", si: "කණ්ඩ අංකය", ta: "தொகுதி எண்" },
  distrib: { en: "DISTRIBUTED BY:", si: "", ta: "" },
};

const TriLabel = ({ entry, style }) => (
  <span className="font-semibold" style={{ color: 'black', ...style }}>
    {entry.en}
    {entry.si && <span style={{ color: 'black' }}> / {entry.si}</span>}
    {entry.ta && <span style={{ color: 'black' }}> / {entry.ta}</span>}
  </span>
);

// ── SL Standard sticker layout ────────────────────────────────────────
const SlStandardLayout = ({ product, settings, fontSize }) => {
  const sl = settings.slFields || {};
  const FS = fontSize;

  return (
    <div
      className="flex flex-col justify-center w-full h-full bg-white text-black overflow-hidden"
      style={{ fontSize: `${FS}px`, fontFamily: "Arial, sans-serif" }}
    >
      {/* Product Name */}
      <div
        className="font-bold text-center px-0.5 border-b border-black uppercase text-black leading-none tracking-tighter shrink-0 pt-0.5 pb-px"
        style={{ fontSize: `${FS + 2}px` }}
      >
        {product.name || "Product Name"}
      </div>

      {/* MRP and Weight Combined Row */}
      <div className="flex border-b border-black">
        {/* Left Side: MRP */}
        <div className="flex flex-col items-start justify-center px-1 py-0.5 flex-1 min-w-0">
          <div
            className="w-full text-left leading-none truncate mb-0.5 font-bold"
            style={{ fontSize: `${FS - 2.5}px` }}
          >
            <TriLabel entry={SL_LABELS.mrp} />
          </div>
          <div className="w-full text-left leading-none">
            <span className="font-bold mr-1" style={{ fontSize: `${FS - 0.5}px` }}>
              Rs.
            </span>
            <span className="font-bold tracking-tight" style={{ fontSize: `${FS + 0.5}px` }}>
              {(() => {
                const pType = sl.priceType || 'price';
                let val = product[pType] || product.price || 0;
                
                if (sl.customPrice && sl.customPrice.trim() !== '') {
                  return Number(sl.customPrice).toFixed(2);
                }

                if (sl.weight) {
                  const weightMatch = sl.weight.trim().match(/^([\d.]+)\s*(g|kg|ml|l|m|cm|pcs)?$/i);
                  let baseUnitRaw = (product.unit || '').toString().toLowerCase();
                  
                  // Normalize DB unit spellings to exact 'kg' or 'l'
                  let baseUnit = '';
                  if (['kg', 'kgs', 'kilogram', 'kilograms', 'kilo'].includes(baseUnitRaw)) baseUnit = 'kg';
                  else if (['l', 'liter', 'litre', 'liters', 'litres'].includes(baseUnitRaw)) baseUnit = 'l';
                  else if (['g', 'grams', 'gram'].includes(baseUnitRaw)) baseUnit = 'g';
                  else if (['ml', 'milliliter', 'milliliters'].includes(baseUnitRaw)) baseUnit = 'ml';
                  else baseUnit = baseUnitRaw;
                  
                  if (weightMatch) {
                    const parsedValue = parseFloat(weightMatch[1]);
                    const inputUnit = (weightMatch[2] || "").toLowerCase();
                    
                    if (!baseUnit && (inputUnit === 'g' || inputUnit === 'kg')) {
                       baseUnit = 'kg';
                    } else if (!baseUnit && (inputUnit === 'ml' || inputUnit === 'l')) {
                       baseUnit = 'l';
                    }

                    let factor = null;
                    if (baseUnit === 'kg' && inputUnit === 'g') factor = parsedValue / 1000;
                    else if (baseUnit === 'g' && inputUnit === 'kg') factor = parsedValue * 1000;
                    else if (baseUnit === 'l' && inputUnit === 'ml') factor = parsedValue / 1000;
                    else if (baseUnit === 'ml' && inputUnit === 'l') factor = parsedValue * 1000;
                    else if (baseUnit === inputUnit || inputUnit === '') factor = parsedValue;
                    else factor = parsedValue;
                    
                    if (factor !== null && !isNaN(factor)) {
                      val = val * factor;
                    }
                  }
                }
                
                return val ? Number(val).toFixed(2) : "—";
              })()}
            </span>
          </div>
        </div>

        {/* Right Side: Weight */}
        {sl.weight && (
          <div className="flex flex-col items-center justify-center px-1 py-0.5 shrink-0 border-l border-black min-w-[30%]">
            <div className="w-full text-center leading-none truncate mb-0.5" style={{ fontSize: `${FS - 2.5}px` }}>
              <TriLabel entry={SL_LABELS.weight} />
            </div>
            <div className="w-full text-center leading-none">
              <span className="font-black tracking-tight" style={{ fontSize: `${FS + 1}px` }}>
                {(() => {
                  const raw = sl.weight.trim();
                  if (/^[\d.]+$/.test(raw)) {
                     const qty = parseFloat(raw);
                     let lowerWrap = '';
                     try {
                        lowerWrap = (product.unit || 'kg').toString().toLowerCase();
                     } catch(e) {}
                     
                     const isKg = ['kg', 'kgs', 'kilogram', 'kilograms', 'kilo'].includes(lowerWrap);
                     const isL = ['l', 'liter', 'litre', 'liters', 'litres'].includes(lowerWrap);
                     
                     // If base unit is missing, but QTY is a decimal LESS THAN 1, assume kg 
                     // (You can't sell 0.1 of a PC, so it's most likely a fractional kg)
                     const assumeKg = !lowerWrap || lowerWrap === 'null' || lowerWrap === 'undefined' || 
                                     (qty > 0 && qty < 1 && !['pcs', 'unit', 'box'].some(u => lowerWrap.includes(u)));

                     if (isKg || assumeKg) {
                       if (qty > 0 && qty < 1) return `${(qty * 1000).toFixed(0)}g`;
                       return `${qty}kg`;
                     }
                     if (isL) {
                         if (qty > 0 && qty < 1) return `${(qty * 1000).toFixed(0)}ml`;
                         return `${qty}L`;
                     }
                     return `${qty}`;
                  }
                  return raw;
                })()}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Data rows: MFD / Expire / Batch pointing to Refer the pack */}
      <div className="flex border-b border-black shrink-0 items-stretch overflow-hidden">
        {/* Left side: Dates */}
        <div className="flex-1 flex flex-col justify-center gap-px border-black pl-0.5 whitespace-nowrap leading-none">
          <div className="flex flex-col justify-center -mb-px">
            <TriLabel entry={SL_LABELS.mfd} style={{ fontSize: `${FS - 2.5}px` }} />
          </div>
          <div className="w-full border-b border-black my-px" />
          <div className="flex flex-col justify-center -mb-px">
            <TriLabel
              entry={SL_LABELS.expire}
              style={{ fontSize: `${FS - 2.5}px` }}
            />
          </div>
          <div className="w-full border-b border-black my-px" />
          <div className="flex flex-col justify-center">
            <TriLabel
              entry={{ en: "B.No", si: "කාණ්ඩය", ta: "தொகுதி" }}
              style={{ fontSize: `${FS - 2.5}px` }}
            />
          </div>
        </div>

        {/* The SVG curly brace */}
        <div
          className="flex items-center justify-center shrink-0 w-3 -mx-px"
          style={{ maxHeight: "28px" }}
        >
          <svg
            viewBox="0 0 30 100"
            preserveAspectRatio="none"
            className="w-full h-full fill-none stroke-black"
            style={{ strokeWidth: "4px" }}
          >
            <path d="M 4,4 Q 22,4 22,15 L 22,40 Q 22,50 30,50 Q 22,50 22,60 L 22,85 Q 22,96 4,96" />
          </svg>
        </div>

        {/* Right side: Refer the pack */}
        <div className="flex flex-col items-center justify-center flex-1 pr-1 shrink min-w-0">
          <div className="text-center leading-[0.9]">
            <TriLabel
              entry={SL_LABELS.referPack}
              style={{ fontSize: `${FS - 2.2}px` }}
            />
          </div>
        </div>
      </div>

      {/* Distributor — only shown when data exists */}
      {(product.supplier?.name || sl.distributor) && (
        <div
          className="px-1 pb-px w-full text-center leading-none shrink-0"
          style={{ fontSize: `${FS - 2.5}px` }}
        >
          <span className="font-semibold">
            {product.supplier?.name || sl.distributor}
          </span>
        </div>
      )}
    </div>
  );
};

// ── Expiry label helpers ──────────────────────────────────────────────
const EXPIRY_LABELS = {
  mfd: { en: "M.F.Date", si: "නිෂ්.දිනය", ta: "தயா.தேதி" },
  exp: { en: "E.X.P.Date", si: "කල් ඉකුත්", ta: "காலா.தேதி" },
};

const formatStickerDate = (dateStr) => {
  if (!dateStr) return "";
  const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

// ── Expiry date sticker layout (MFD / EXP 2 lines) ────────────────────
const ExpiryLabel = ({ product, settings, fontSize }) => {
  const FS = fontSize;
  const expSettings = settings.expiryDates || {};
  const mfd = expSettings.mfd || "";
  let exp = expSettings.exp || "";

  if (!exp && Array.isArray(product.batches)) {
    const dates = product.batches
      .map((b) => b.expiry_date)
      .filter(Boolean)
      .sort();
    exp = dates[0] || "";
  }

  return (
    <div
      className="flex flex-col w-full h-full bg-white overflow-hidden"
      style={{
        fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
        color: "#000",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {/* MFD / EXP stacked rows */}
      <div className="flex-1 flex flex-col justify-center px-[6%] py-[4%]">
        {[
          { key: "mfd", label: EXPIRY_LABELS.mfd, value: mfd },
          { key: "exp", label: EXPIRY_LABELS.exp, value: exp },
        ].map((row) => (
          <div
            key={row.key}
            className="flex-1 flex flex-col items-center justify-center leading-none whitespace-nowrap"
          >
            <div
              className="font-bold uppercase"
              style={{ fontSize: `${FS * 1.5}px`, letterSpacing: `${Math.max(FS * 0.22, 2)}px`, color: "#000" }}
            >
              {row.label.en}
            </div>
            <div
              className="tracking-tight mt-[2%]"
              style={{
                fontSize: `${FS * 2.1}px`,
                fontFamily: "'Arial Black', 'Helvetica Neue', Arial, sans-serif",
                fontWeight: 900,
                color: "#000",
              }}
            >
              {formatStickerDate(row.value) || "—"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Main BarcodeSticker component ─────────────────────────────────────
export const BarcodeSticker = React.memo(
  ({ product, settings, scale = 1, showRulers = false }) => {
    const widthPx = settings.labelWidth * 3.78 * scale;
    const heightPx = settings.labelHeight * 3.78 * scale;
    const fontSize = Math.max(8 * scale, 8);

    const { formatCurrency } = useCurrency();

    const isBarcodeEnabled = Boolean(settings.showFields?.barcodeImage);
    const skuText = `SKU: ${product.sku || ""}`;

    // Responsively scale SKU font size: reduces when barcode graphic is on, or when sticker size is small
    const skuFontSize = React.useMemo(() => {
      const width = Number(settings.labelWidth) || 50;
      const height = Number(settings.labelHeight) || 25;

      const availableWidthPx = Math.max((width * 3.78 - 14) * scale, 30);
      const maxFontByWidth = skuText.length > 0
        ? Math.floor(availableWidthPx / (skuText.length * 0.62))
        : 12;

      let size;
      if (isBarcodeEnabled) {
        // Barcode graphic takes vertical room: keep SKU compact and proportional
        if (height <= 22 || width <= 40) {
          size = 6 * scale;
        } else if (height <= 26) {
          size = 6.5 * scale;
        } else if (height <= 32) {
          size = 7 * scale;
        } else {
          size = Math.min(fontSize, 8.5 * scale);
        }
      } else {
        // Without barcode graphic, more vertical space is available
        if (width <= 40 || height <= 22) {
          size = 7.5 * scale;
        } else if (width <= 50) {
          size = 8.5 * scale;
        } else {
          size = Math.min(fontSize + 1.5, 11 * scale);
        }
      }

      const clamped = Math.max(5 * scale, Math.min(size, maxFontByWidth));
      return Math.round(clamped * 10) / 10;
    }, [settings.labelWidth, settings.labelHeight, isBarcodeEnabled, skuText.length, scale, fontSize]);

    // Combined title text to evaluate overall length
    const fullTitleText = React.useMemo(() => {
      const showName = settings.showFields?.name && product.name;
      const showVariant =
        settings.showFields?.variant &&
        product.variant &&
        product.variant.toLowerCase() !== "default";
      if (showName && showVariant) return `${product.name} - ${product.variant}`;
      if (showName) return product.name || "";
      if (showVariant) return product.variant || "";
      return "";
    }, [settings.showFields?.name, settings.showFields?.variant, product.name, product.variant]);

    // Responsively scale product name font size based on sticker size, text length, and barcode visibility
    const nameFontSize = React.useMemo(() => {
      const width = Number(settings.labelWidth) || 50;
      const height = Number(settings.labelHeight) || 25;
      const textLen = fullTitleText.length;

      let size;
      if (isBarcodeEnabled) {
        // Tighter vertical space when barcode graphic is on
        if (height <= 22 || width <= 40) {
          size = textLen > 25 ? 6.5 * scale : 7 * scale;
        } else if (height <= 26) {
          size = textLen > 30 ? 7 * scale : 7.5 * scale;
        } else if (height <= 32) {
          size = textLen > 35 ? 7.5 * scale : 8.5 * scale;
        } else {
          size = textLen > 40 ? 8.5 * scale : 9.5 * scale;
        }
      } else {
        // Without barcode graphic (e.g. Price Tag mode or text only)
        if (height <= 22 || width <= 40) {
          size = textLen > 30 ? 7 * scale : 8 * scale;
        } else if (height <= 26 || width <= 50) {
          size = textLen > 35 ? 7.5 * scale : 9 * scale;
        } else {
          size = textLen > 40 ? 9 * scale : 10.5 * scale;
        }
      }

      return Math.round(Math.max(6 * scale, size) * 10) / 10;
    }, [settings.labelWidth, settings.labelHeight, isBarcodeEnabled, fullTitleText, scale]);

    // Standard retail barcode height with strict limit based on label size
    const standardBarHeight = React.useMemo(() => {
      const height = Number(settings.labelHeight) || 25;
      const hasBarcodeText = Boolean(settings.showFields?.barcode);

      // Maximum allowable barcode line height (in px) so content never overflows
      let maxLimit;
      if (height <= 22) {
        maxLimit = hasBarcodeText ? 16 : 20;
      } else if (height <= 26) {
        maxLimit = hasBarcodeText ? 20 : 25;
      } else if (height <= 32) {
        maxLimit = hasBarcodeText ? 25 : 30;
      } else if (height <= 42) {
        maxLimit = hasBarcodeText ? 32 : 38;
      } else {
        maxLimit = hasBarcodeText ? 40 : 48;
      }

      const configured = Number(settings.barHeight) || maxLimit;
      return Math.round(Math.min(configured, maxLimit) * scale);
    }, [settings.labelHeight, settings.showFields?.barcode, settings.barHeight, scale]);

    const barTextFontSize = React.useMemo(() => {
      const height = Number(settings.labelHeight) || 25;
      const base = height <= 26 ? 7 : height <= 32 ? 8 : 9;
      return Math.round(base * scale);
    }, [settings.labelHeight, scale]);

    return (
      <div className="relative group">
        {/* VISUAL RULERS (Preview Only) */}
        {showRulers && (
          <>
            {/* Top Width Indicator */}
            <div className="absolute -top-5 left-0 w-full flex flex-col items-center opacity-50 group-hover:opacity-100 transition-opacity">
              <div className="text-[9px] font-mono text-emerald-600 font-bold bg-emerald-50 px-1 rounded">
                {settings.labelWidth}mm
              </div>
              <div className="w-full h-px bg-emerald-300 relative top-px">
                <div className="absolute left-0 -top-0.5 h-1.5 w-px bg-emerald-300"></div>
                <div className="absolute right-0 -top-0.5 h-1.5 w-px bg-emerald-300"></div>
              </div>
            </div>
            {/* Left Height Indicator */}
            <div className="absolute top-0 -left-6 h-full flex flex-row items-center opacity-50 group-hover:opacity-100 transition-opacity">
              <div className="text-[9px] font-mono text-emerald-600 font-bold bg-emerald-50 px-1 rounded -rotate-90 whitespace-nowrap">
                {settings.labelHeight}mm
              </div>
              <div className="h-full w-px bg-emerald-300 relative left-0.5">
                <div className="absolute top-0 -left-0.5 w-1.5 h-px bg-emerald-300"></div>
                <div className="absolute bottom-0 -left-0.5 w-1.5 h-px bg-emerald-300"></div>
              </div>
            </div>
          </>
        )}

        {/* Sticker Content */}
        <div
          className="bg-white flex flex-col items-center justify-center text-center overflow-hidden relative box-border transition-all duration-200"
          style={{
            width: `${widthPx}px`,
            height: `${heightPx}px`,
            outline: showRulers ? "1px dashed #10b981" : "none",
            padding:
              settings.layoutMode === "sl-standard" ? 0 : `${4 * scale}px`,
            pageBreakInside: "avoid",
          }}
        >
          {/* ── Expiry Date Layout ── */}
          {settings.layoutMode === "expiry" ? (
            <ExpiryLabel product={product} settings={settings} fontSize={fontSize} />
          ) : settings.layoutMode === "sl-standard" ? (
            <SlStandardLayout
              product={product}
              settings={settings}
              fontSize={fontSize}
            />
          ) : settings.layoutMode === "price-tag" &&
            settings.showFields.barcodeImage === false ? (
            <div className="flex flex-col items-center justify-center w-full h-full gap-2 px-2 py-1.5 text-center">
              <div className="flex flex-col w-full gap-0.5">
                {(() => {
                  const showName = settings.showFields.name && product.name;
                  const showVariant =
                    settings.showFields.variant &&
                    product.variant &&
                    product.variant.toLowerCase() !== "default";

                  if (!showName && !showVariant) return null;

                  return (
                    <div
                      className="font-normal text-black leading-tight whitespace-normal wrap-break-word w-full"
                      style={{ fontSize: `${nameFontSize}px` }}
                    >
                      {showName && product.name}
                      {showName && showVariant && " - "}
                      {showVariant && product.variant}
                    </div>
                  );
                })()}
              </div>

              {settings.showFields.price && (
                <div className="flex flex-col items-center justify-center shrink-0 border-2 border-black bg-white rounded-md px-4 py-1.5 min-w-[90px] text-center w-fit mx-auto" style={{ color: "#000" }}>
                  <span
                    className="text-black font-bold tracking-tight leading-none"
                    style={{ fontSize: `${fontSize + 4}px` }}
                  >
                    {formatCurrency(product.price)}
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-0.5 w-full">
                {settings.showFields.sku && (
                  <div
                    className="font-mono text-black font-semibold"
                    style={{ fontSize: `${skuFontSize}px` }}
                  >
                    SKU: {product.sku}
                  </div>
                )}
                {settings.showFields.barcode && (
                  <div
                    className="font-mono text-black font-semibold mt-0.5"
                    style={{ fontSize: `${skuFontSize}px` }}
                  >
                    ID: {product.barcode}
                  </div>
                )}
                {settings.showFields.customText &&
                  settings.customTextContent && (
                    <div
                      className="text-black italic truncate w-full"
                      style={{ fontSize: `${fontSize - 2}px` }}
                    >
                      {settings.customTextContent}
                    </div>
                  )}
                {settings.showFields.supplierCode && product.supplier_code && (
                  <div
                    className="text-black font-black tracking-tight mt-0.5"
                    style={{ fontSize: `${fontSize + 1}px` }}
                  >
                    {product.supplier_code}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`flex flex-col items-center w-full h-full ${!settings.showFields.barcodeImage ? "justify-center gap-1.5" : "justify-start gap-0.5"} px-1 py-1`}
            >
              {(
                settings.fieldOrder || [
                  "name",
                  "variant",
                  "barcodeImage",
                  "price",
                  "sku",
                  "barcode",
                  "supplierCode",
                  "customText",
                ]
              ).map((field) => {
                if (!settings.showFields[field] && field !== "customText")
                  return null;
                if (
                  field === "customText" &&
                  (!settings.showFields.customText ||
                    !settings.customTextContent)
                )
                  return null;

                switch (field) {
                  case "name": {
                    const hasVariantAppended =
                      settings.showFields.variant &&
                      product.variant &&
                      product.variant.toLowerCase() !== "default";
                    return (
                      <div
                        key="name"
                        className="font-normal text-black leading-tight w-full text-center whitespace-normal wrap-break-word"
                        style={{ fontSize: `${nameFontSize}px` }}
                      >
                        {product.name}
                        {hasVariantAppended && ` - ${product.variant}`}
                      </div>
                    );
                  }
                  case "variant":
                    // If name is displayed, variant is already formatted as "product name - variant"
                    if (settings.showFields.name) return null;
                    if (
                      !product.variant ||
                      product.variant.toLowerCase() === "default"
                    )
                      return null;
                    return (
                      <div
                        key="variant"
                        className="text-black font-normal leading-none w-full text-center"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {product.variant}
                      </div>
                    );
                  case "barcodeImage":
                    return (
                      <div
                        key="barcodeImage"
                        className="shrink-0 flex items-center justify-center w-full overflow-hidden my-0.5"
                      >
                        <div className="scale-100 transform transition-transform">
                          <Barcode
                            value={
                              product.barcode || product.sku || "000000000"
                            }
                            format={settings.barcodeFormat || "CODE128"}
                            width={settings.barThickness * scale}
                            height={standardBarHeight}
                            displayValue={settings.showFields.barcode}
                            fontSize={barTextFontSize}
                            margin={0}
                            background="transparent"
                          />
                        </div>
                      </div>
                    );
                  case "price":
                    return (
                      <div
                        key="price"
                        className="text-black font-bold w-full text-center"
                        style={{ fontSize: `${fontSize + 2}px` }}
                      >
                        {formatCurrency(product.price)}
                      </div>
                    );
                  case "sku":
                    return (
                      <div
                        key="sku"
                        className="font-mono font-semibold text-black w-full text-center"
                        style={{ fontSize: `${skuFontSize}px` }}
                      >
                        SKU: {product.sku}
                      </div>
                    );
                  case "supplierCode":
                    if (!product.supplier_code) return null;
                    return (
                      <div
                        key="supplierCode"
                        className="text-black font-extrabold w-full text-center"
                        style={{ fontSize: `${fontSize + 1}px` }}
                      >
                        {product.supplier_code}
                      </div>
                    );
                  case "customText":
                    return (
                      <div
                        key="customText"
                        className="text-black font-medium italic truncate w-full text-center"
                        style={{ fontSize: `${fontSize - 2}px` }}
                      >
                        {settings.customTextContent}
                      </div>
                    );
                  default:
                    return null;
                }
              })}
            </div>
          )}
        </div>
      </div>
    );
  },
);

BarcodeSticker.displayName = "BarcodeSticker";
