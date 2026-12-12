"use client";

import { memo, forwardRef, useCallback, useRef, useImperativeHandle, useState, useEffect, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Calculator, Maximize, Minimize, X, Plus, Minus, Trash2, Weight, Ruler, Loader2, Edit2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { useTranslation } from "@/hooks/useTranslation";
import clsx from "clsx";
import { Badge } from "@/components/ui/badge";
import { useSettingsStore } from "@/store/useSettingsStore";

// ─── CartItemCard ──────────────────────────────────────────────────────────────
// Highlight is done with CSS :focus-within — zero re-renders for keyboard nav.
export const CartItemCard = memo(
  forwardRef(({ item, dispatch, onEnterPress, compactProductCol = false, isRestaurant = false, visibleColumns, isManufacturing = false, onManualQuantityChange, variantLabel = null }, ref) => {
    const netTotal = (item.price * item.quantity) - (((item.discount_amt || 0) * item.quantity) + (item.price * item.quantity * ((item.discount || 0) / 100)));

    const qtyRef = useRef(null);
    const discRef = useRef(null);
    const amtDiscRef = useRef(null);
    const { t } = useTranslation();

    useImperativeHandle(ref, () => ({
      focusQty: () => qtyRef.current?.focus(),
      focusDiscount: () => discRef.current?.focus(),
      focusAmountDiscount: () => amtDiscRef.current?.focus(),
    }));

    const handleQuantityChange = useCallback((valString) => {
      if (valString === "") return;
      const quantity = Math.max(0, Number(valString));

      if (!isManufacturing && item.stock !== undefined && item.stock !== null && quantity > item.stock) {
        if (onManualQuantityChange) {
          onManualQuantityChange(item, quantity);
          return;
        } else {
          toast.error(`Warning: Only ${item.stock} in stock!`, {
            id: `stock-warn-${item.id}`,
          });
        }
      }

      dispatch({ type: "UPDATE_ITEM", payload: { id: item.id, quantity } });
    }, [dispatch, item.id, item.stock, isManufacturing, onManualQuantityChange]);

    const handleDiscountChange = useCallback((val) => {
      const discount = Math.max(0, Math.min(100, Number(val) || 0));
      dispatch({ type: "UPDATE_ITEM", payload: { id: item.id, discount } });
      
      const currentCost = parseFloat(item.costPrice) || 0;
      if (currentCost > 0) {
        const finalPrice = item.price - (item.price * (discount / 100)) - (item.discount_amt || 0);
        const cur = useSettingsStore.getState().general?.localization?.currency || 'LKR';
        if (finalPrice < currentCost) {
          toast.warning(`Warning: Selling price (${cur} ${finalPrice.toFixed(2)}) is below Cost Price (${cur} ${currentCost.toFixed(2)})`, { id: `cost-warn-${item.id}` });
        } else {
          toast.dismiss(`cost-warn-${item.id}`);
        }
      }
    }, [dispatch, item.id, item.price, item.discount_amt, item.costPrice]);

    const handleDiscountAmtChange = useCallback((val) => {
      const discount_amt = Math.max(0, Number(val) || 0);
      dispatch({ type: "UPDATE_ITEM", payload: { id: item.id, discount_amt } });
      
      const currentCost = parseFloat(item.costPrice) || 0;
      if (currentCost > 0) {
        const finalPrice = item.price - (item.price * ((item.discount || 0) / 100)) - discount_amt;
        const cur = useSettingsStore.getState().general?.localization?.currency || 'LKR';
        if (finalPrice < currentCost) {
          toast.warning(`Warning: Selling price (${cur} ${finalPrice.toFixed(2)}) is below Cost Price (${cur} ${currentCost.toFixed(2)})`, { id: `cost-warn-${item.id}` });
        } else {
          toast.dismiss(`cost-warn-${item.id}`);
        }
      }
    }, [dispatch, item.id, item.price, item.discount, item.costPrice]);

    const isWeighted = ["kg", "g", "l", "m"].includes(item.unit?.toLowerCase());
    const [isWeighing, setIsWeighing] = useState(false);

    const formatWeight = (qty, unit) => {
      if (!qty || !unit) return "";
      const lowerWrap = unit.toLowerCase();
      
      if (lowerWrap === "kg") {
        if (qty > 0 && qty < 1) return `${(qty * 1000).toFixed(0)} g`;
        return `${qty.toFixed(3)} kg`;
      }
      if (lowerWrap === "l") {
        if (qty > 0 && qty < 1) return `${(qty * 1000).toFixed(0)} ml`;
        return `${qty.toFixed(3)} l`;
      }
      if (lowerWrap === "g" || lowerWrap === "m" || lowerWrap === "ml") return `${qty.toFixed(0)} ${unit}`;
      return `${qty} ${unit}`;
    };

    const hasProductInfo = visibleColumns.includes("name") || visibleColumns.includes("barcode");
    const finalPrice = item.quantity > 0 ? netTotal / item.quantity : item.price;
    const isBelowCost = item.costPrice > 0 && finalPrice < item.costPrice;

    return (
      <div className="group flex items-center gap-x-3 px-4 py-2 border-b border-border/30 transition-all duration-200 bg-card hover:bg-emerald-500/5 focus-within:bg-emerald-500/10">
        {/* Product Info */}
        {hasProductInfo && (
          <div className={compactProductCol ? "w-[200px] shrink-0" : "flex-1 min-w-[180px]"}>
            {visibleColumns.includes("name") && (
              <p className={compactProductCol 
                ? "font-medium text-sm text-foreground whitespace-normal line-clamp-3 leading-tight" 
                : "font-medium text-sm text-foreground wrap-break-word leading-tight"
              }>{item.name}</p>
            )}
            <p className="text-[10px] text-muted-foreground mt-0.5 flex flex-wrap gap-1.5 items-center">
              {variantLabel && (
                <span className="font-semibold px-1.5 py-0.5 rounded text-[9px] leading-none text-indigo-700 bg-indigo-500/10 border border-indigo-500/20">
                  {variantLabel}
                </span>
              )}
              {visibleColumns.includes("barcode") && <span>{item.barcode} {(item.size && item.size !== "Default" && item.size !== variantLabel) && `• ${item.size}`}</span>}
              {(item.stock !== undefined && item.stock !== null) && (
                <span className={clsx(
                  "font-bold px-1.5 py-0.5 rounded text-[9px] leading-none",
                  item.stock > 0 ? "text-emerald-600 bg-emerald-500/10" : "text-rose-600 bg-rose-500/10"
                )}>
                  {item.stock > 0 ? `${item.stock} in stock` : "Out of stock"}
                </span>
              )}
              {isWeighted && (
                <span className="text-emerald-600 font-medium bg-emerald-50 px-1 rounded">
                  {formatWeight(item.quantity, item.unit)}
                </span>
              )}
            </p>
            {item.serials?.length > 0 && (
              <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                {item.serials.map((code) => (
                  <span
                    key={code}
                    className="text-[10px] font-mono font-semibold text-cyan-700 dark:text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded px-1 py-0.5 leading-none"
                    title="IMEI / serial unit attached to this sale"
                  >
                    IMEI {code}
                  </span>
                ))}
              </div>
            )}
            {item.modifiers?.length > 0 && (
              <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                {item.modifiers.map((mod) => (
                  <span
                    key={mod.id || mod.name}
                    className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded px-1 py-0.5 leading-none"
                  >
                    + {mod.name}
                    {parseFloat(mod.price) > 0 ? ` (${parseFloat(mod.price).toFixed(2)})` : ""}
                  </span>
                ))}
              </div>
            )}
            {isRestaurant && (
              <div className="mt-1">
                <input
                  type="text"
                  placeholder="Cooking instructions (e.g. no onion, extra spicy)..."
                  value={item.cooking_notes || ""}
                  onChange={(e) => dispatch({ type: "UPDATE_ITEM", payload: { id: item.id, cooking_notes: e.target.value } })}
                  className="w-full bg-slate-50 dark:bg-[#1a1b1e] border border-slate-200 dark:border-[#2a2b2e] rounded-md px-2 py-0.5 text-[10px] font-medium text-foreground focus:outline-none focus:border-emerald-500 placeholder:text-muted-foreground/40 transition-colors"
                />
              </div>
            )}
          </div>
        )}

        {/* MRP */}
        {visibleColumns.includes("mrp") && (
          <div className="w-16 shrink-0 text-right">
            <p className="text-[12px] text-muted-foreground/60 line-through">{(item.mrp || item.price).toFixed(2)}</p>
          </div>
        )}

        {/* Price */}
        {visibleColumns.includes("price") && (
          <div className="w-16 shrink-0 flex flex-col items-center">
            <Input
              type="number"
              step="0.01"
              value={item.price === 0 ? "" : item.price}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const val = e.target.value === "" ? 0 : parseFloat(e.target.value);
                dispatch({ type: "UPDATE_ITEM", payload: { id: item.id, price: val, hasCustomPrice: true } });
              }}
              onWheel={(e) => e.target.blur()}
              className="h-8 w-full text-center text-[13px] font-medium bg-transparent border-transparent hover:border-border/30 focus:bg-white dark:focus:bg-[#0f0f11] focus:border-emerald-500/50 transition-all rounded-md shadow-none p-0"
            />
          </div>
        )}

        {/* Quantity */}
        {visibleColumns.includes("quantity") && (
          <div className="flex shrink-0 flex-col items-center w-14">
              <Input
                ref={qtyRef}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onEnterPress();
                  }
                }}
                onFocus={(e) => e.target.select()}
                type="number"
                step="0.001"
                value={item.quantity}
                onChange={(e) => handleQuantityChange(e.target.value)}
                onWheel={(e) => e.target.blur()}
                data-cart-qty="true"
                className="h-8 w-full text-center text-[13px] font-medium bg-transparent border-transparent hover:border-border/30 focus:bg-white dark:focus:bg-[#0f0f11] focus:border-emerald-500/50 transition-all rounded-md shadow-none p-0"
              />
            </div>
        )}
  
        {/* Discount (%) */}
        {visibleColumns.includes("discount_percent") && (
          <div className="w-14 shrink-0">
            <div className="relative group/disc">
              <Input
                ref={discRef}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    amtDiscRef.current?.focus();
                    amtDiscRef.current?.select?.();
                  }
                }}
                onFocus={(e) => e.target.select()}
                type="number"
                value={item.discount}
                onChange={(e) => handleDiscountChange(Number(e.target.value))}
                onWheel={(e) => e.target.blur()}
                className={clsx(
                  "h-8 w-full text-center text-[13px] p-0 transition-all rounded-md shadow-none pr-2.5",
                  isBelowCost
                    ? "bg-red-50 dark:bg-red-950/20 text-red-600 border-red-500 border focus:border-red-600 focus:bg-red-50"
                    : "bg-transparent border-transparent hover:border-border/30 focus:bg-white dark:focus:bg-[#0f0f11] focus:border-emerald-500/50"
                )}
              />
              <span className="absolute right-0.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground/40 pointer-events-none group-focus-within/disc:text-muted-foreground">%</span>
            </div>
          </div>
        )}
  
        {/* Manual Discount (Amt) */}
        {visibleColumns.includes("discount") && (
          <div className="w-16 shrink-0">
            <div className="relative">
              <Input
                ref={amtDiscRef}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onEnterPress();
                  }
                }}
                onFocus={(e) => e.target.select()}
                type="number"
                value={item.discount_amt}
                onChange={(e) => handleDiscountAmtChange(Number(e.target.value))}
                onWheel={(e) => e.target.blur()}
                className={clsx(
                  "h-8 w-full text-center text-[13px] p-0 transition-all rounded-md shadow-none",
                  isBelowCost
                    ? "bg-red-50 dark:bg-red-950/20 text-red-600 border-red-500 border focus:border-red-600 focus:bg-red-50"
                    : "bg-transparent border-transparent hover:border-border/30 focus:bg-white dark:focus:bg-[#0f0f11] focus:border-emerald-500/50"
                )}
                placeholder="0"
              />
            </div>
          </div>
        )}

        {/* Amount */}
        {visibleColumns.includes("total") && (
          <div className="w-24 shrink-0 text-right flex flex-col items-end">
            {["kg", "l"].includes(item.unit?.toLowerCase()) ? (
              <div className="relative group/amt w-full">
                <Input
                  type="number"
                  step="0.01"
                  value={Number(netTotal.toFixed(2))}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (isNaN(val)) return;
                    
                    // Calculate the inverse quantity
                    // netTotal = qty * (price - discount_amt - (price * discount / 100))
                    const unit_net_price = item.price - (item.discount_amt || 0) - (item.price * ((item.discount || 0) / 100));
                    
                    if (unit_net_price > 0) {
                      const newQty = val / unit_net_price;
                      dispatch({ type: "UPDATE_ITEM", payload: { id: item.id, quantity: newQty } });
                    }
                  }}
                  className="h-8 w-full text-right text-[14px] font-bold text-emerald-600 bg-emerald-500/5 hover:bg-emerald-500/10 border-b-2 border-b-emerald-500/30 border-t-0 border-l-0 border-r-0 border-dashed rounded-none shadow-none focus:bg-white dark:focus:bg-[#0f0f11] focus:border-b-emerald-500 transition-all p-0 pr-5"
                  title="Enter total amount to auto-calculate weight"
                />
                <Edit2 className="h-3 w-3 text-emerald-600/60 absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none group-hover/amt:text-emerald-600 transition-colors animate-pulse" />
              </div>
            ) : (
              <p className="font-bold text-[14px] text-emerald-600 pr-1 leading-8">{netTotal.toFixed(2)}</p>
            )}
          </div>
        )}

        {/* Delete */}
        <div className="w-6 shrink-0 flex justify-end">
          <Button size="icon" variant="ghost"
            className="h-6 w-6 text-red-500/40 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
            onClick={() => dispatch({ type: "REMOVE_ITEM", payload: item.id })}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      </div>
    );
  })
);
CartItemCard.displayName = "CartItemCard";

// ─── CartPanel ────────────────────────────────────────────────────────────────
export const CartPanel = memo(({
  cart,
  dispatch,
  cartItemRefs,
  terminalName,
  isWholesale,
  wholesaleDiscount,
  setWholesaleDiscount,
  onWholesaleToggle,
  onOpenCalculator,
  onToggleFullScreen,
  isFullScreen,
  onReset,
  onEnterPress,
  enableWholesale = true,
  isManufacturing = false,
  isRestaurant = false,
  compactProductCol = false,
  onManualQuantityChange,
  visibleColumns = ["barcode", "name", "quantity", "mrp", "price", "discount", "discount_percent", "total", "batch", "expire"],
  flattenedVariants = [],
}) => {
  const { t } = useTranslation();
  const scrollRef = useRef(null);

  // Variant lookup by id — resolves Color/Size labels even for items added
  // before attributes existed (old held sales, stale cache, any add path).
  const variantMap = useMemo(
    () => new Map((flattenedVariants || []).map((v) => [v.id, v])),
    [flattenedVariants]
  );

  const resolveVariantLabel = useCallback((item) => {
    const v = variantMap.get(item.variantId);
    const avs = v?.attribute_values;
    if (avs && avs.length > 0) {
      return avs.map((av) => (av.attribute?.name ? `${av.attribute.name}: ` : "") + (av.value || "")).join(" / ");
    }
    if (v?.variantName && v.variantName !== "Default") return v.variantName;
    if (item.size && item.size !== "Default") return item.size;
    return null;
  }, [variantMap]);
  
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [cart.length]);

  return (
    <main className="flex flex-col h-full overflow-hidden">
      {/* Redundant header hidden as requested */}

      <div ref={scrollRef} className="flex-1 pb-4 overflow-y-auto bg-background/60 custom-scrollbar">
        {cart.length > 0 ? (
          <div className="max-w-full mx-auto overflow-x-auto pb-4">
            <div className="min-w-[700px]">
              {/* Table Header */}
              <div className="flex items-center gap-x-3 px-4 py-2.5 sticky top-0 bg-amber-500/10 backdrop-blur-sm z-20 border-b border-amber-500/20 mb-1">
                {(visibleColumns.includes("name") || visibleColumns.includes("barcode")) && (
                  <div className={`${compactProductCol ? "w-[200px] shrink-0" : "flex-1 min-w-[180px]"} text-[12px] font-bold text-amber-700 uppercase tracking-tight`}>Product</div>
                )}
                {visibleColumns.includes("mrp") && (
                  <div className="w-16 text-right text-[12px] font-bold text-amber-700 uppercase tracking-tight">MRP</div>
                )}
                {visibleColumns.includes("price") && (
                  <div className="w-16 text-right text-[12px] font-bold text-amber-700 uppercase tracking-tight">Price</div>
                )}
                {visibleColumns.includes("quantity") && (
                  <div className="w-14 text-center text-[12px] font-bold text-amber-700 uppercase tracking-tight">Qty</div>
                )}
                {visibleColumns.includes("discount_percent") && (
                  <div className="w-14 text-center text-[12px] font-bold text-amber-700 uppercase tracking-tight">Disc %</div>
                )}
                {visibleColumns.includes("discount") && (
                  <div className="w-14 text-center text-[12px] font-bold text-amber-700 uppercase tracking-tight">Discount</div>
                )}
                {visibleColumns.includes("total") && (
                  <div className="w-24 text-right text-[12px] font-bold text-amber-700 uppercase tracking-tight">Amount</div>
                )}
                <div className="w-6" />
              </div>

              <div className="space-y-1">
                {cart.map((item) => (
                  <CartItemCard
                    key={item.id}
                    item={item}
                    variantLabel={resolveVariantLabel(item)}
                    dispatch={dispatch}
                    onEnterPress={onEnterPress}
                    isRestaurant={isRestaurant}
                    compactProductCol={compactProductCol}
                    visibleColumns={visibleColumns}
                    isManufacturing={isManufacturing}
                    onManualQuantityChange={onManualQuantityChange}
                    ref={(el) => {
                      if (el) cartItemRefs.current.set(item.id, el);
                      else cartItemRefs.current.delete(item.id);
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-start justify-start p-12 text-left text-muted-foreground animate-in fade-in slide-in-from-left-4 duration-700">
          <div className="bg-muted/30 p-6 rounded-full mb-6">
            <ShoppingCart className="h-12 w-12 opacity-20" />
          </div>
          <h2 className="text-2xl font-semibold text-foreground mb-2">{t("pos.cart_empty") || "Your cart is empty"}</h2>
          <p className="max-w-md text-base leading-relaxed opacity-70">
            {t("pos.cart_empty_desc") || "Scan a barcode or use the product search in the header to start adding items to this sale."}
          </p>
        </div>
        )}
      </div>
    </main>
  );
});

