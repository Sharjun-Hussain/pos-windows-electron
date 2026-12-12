"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { toast } from "sonner";
import { 
  Loader2, 
  Plus, 
  Trash2, 
  PackagePlus, 
  X, 
  Search,
  AlertCircle,
  CheckCircle2,
  Package,
  CalendarIcon
} from "lucide-react";
import { format } from "@/lib/date-utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

// --- Product Selector with Search ---
const ProductCombobox = ({ value, onChange, products }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === value),
    [products, value]
  );

  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products.slice(0, 50);
    const q = search.toLowerCase();
    return products
      .filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.code?.toLowerCase().includes(q) ||
          p.barcode?.toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [products, search]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between h-8 text-left font-normal bg-card border-border hover:bg-muted/50 rounded-md px-2.5 shadow-none"
        >
          {selectedProduct ? (
            <div className="flex items-center gap-2 truncate">
              <span className="font-medium text-xs text-foreground truncate">
                {selectedProduct.name}
              </span>
              {selectedProduct.code && (
                <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.2 rounded border border-border/50">
                  {selectedProduct.code}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Select Product...</span>
          )}
          <Search className="ml-2 h-3.5 w-3.5 shrink-0 opacity-40" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] p-0 shadow-lg border-border rounded-lg" align="start">
        <div className="p-2 border-b border-border bg-muted/20">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search product or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-xs bg-background rounded-md"
              autoFocus
            />
          </div>
        </div>
        <div className="max-h-[220px] overflow-y-auto p-1 divide-y divide-border/40">
          {filteredProducts.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No matching products found.
            </div>
          ) : (
            filteredProducts.map((p) => {
              const isSelected = p.id === value;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onChange(p.id);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "w-full text-left p-2 rounded-md transition-colors flex items-center justify-between text-xs cursor-pointer hover:bg-muted",
                    isSelected && "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-medium"
                  )}
                >
                  <div className="flex flex-col min-w-0 pr-2">
                    <span className="truncate">{p.name}</span>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {p.code || p.barcode || "No code"}
                    </span>
                  </div>
                  {isSelected && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

// --- Memoized Row Component for Performance ---
const StockItemRow = React.memo(({ 
  item, 
  index, 
  products, 
  updateItem, 
  removeItem 
}) => {
  const productObj = useMemo(() => products.find(p => p.id === item.productId), [products, item.productId]);
  const variants = useMemo(() => productObj?.variants || [], [productObj]);

  return (
    <tr className="group border-b border-border/60 transition-colors hover:bg-slate-50/70 dark:hover:bg-[#1a1b1f]">
      {/* Product Details & Variant */}
      <td className="py-2.5 pl-4 pr-3 min-w-[280px] max-w-[340px] align-middle">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <ProductCombobox
              value={item.productId}
              onChange={(v) => updateItem(index, "productId", v)}
              products={products}
            />
          </div>

          {variants.length > 0 && (
            <div className="w-[110px] shrink-0">
              <Select 
                value={item.variantId} 
                onValueChange={(v) => updateItem(index, "variantId", v)}
              >
                <SelectTrigger className="h-8 text-xs bg-muted/40 border-border rounded-md px-2 shadow-none font-medium text-foreground">
                  <SelectValue placeholder="Variant" />
                </SelectTrigger>
                <SelectContent className="max-h-[220px]">
                  {variants.map(v => (
                    <SelectItem key={v.id} value={v.id} className="text-xs">
                      {v.name || v.sku || "Default"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {productObj?.track_serials && (
          <div className="space-y-1 pt-2">
            <Label className="text-xs font-medium text-muted-foreground">
              IMEI / Serial numbers (one per line)
            </Label>
            <Textarea
              rows={2}
              className="font-mono text-xs rounded-md border-border resize-none"
              placeholder="One identifier per physical unit"
              value={item.serials || ""}
              onChange={(e) => updateItem(index, "serials", e.target.value)}
            />
            {(() => {
              const count = (item.serials || "").split("\n").map(l => l.trim()).filter(Boolean).length;
              const qty = parseInt(item.quantity, 10) || 0;
              if (qty > 0 && count !== qty) {
                return (
                  <p className="text-xs font-medium text-amber-600">
                    {count} of {qty} identifiers entered — must match quantity exactly.
                  </p>
                );
              }
              if (qty > 0) {
                return <p className="text-xs font-medium text-emerald-600">All {qty} identifiers entered.</p>;
              }
              return null;
            })()}
          </div>
        )}
      </td>

      {/* Batch Number */}
      <td className="py-2.5 px-2 w-[125px] align-middle">
        <Input 
          className="h-8 text-xs shadow-none border-border rounded-md font-mono placeholder:font-sans" 
          placeholder="e.g. BT-001" 
          value={item.batchNumber}
          onChange={(e) => updateItem(index, "batchNumber", e.target.value)}
        />
      </td>

      {/* Expiry Date */}
      <td className="py-2.5 px-2 w-[140px] align-middle">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-full h-8 justify-start text-left font-normal border-border rounded-md shadow-none text-xs px-2.5",
                !item.expiryDate && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-1.5 h-3.5 w-3.5 opacity-60" />
              <span className="truncate">
                {item.expiryDate ? format(new Date(item.expiryDate), "dd MMM yyyy") : "Pick date"}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0 border-border rounded-lg" align="start">
            <Calendar
              mode="single"
              selected={item.expiryDate ? new Date(item.expiryDate) : undefined}
              onSelect={(date) => updateItem(index, "expiryDate", date ? format(date, "yyyy-MM-dd") : "")}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </td>

      {/* Quantity */}
      <td className="py-2.5 px-2 w-[85px] align-middle">
        <Input 
          type="number" 
          className="h-8 text-right font-semibold text-foreground border-border rounded-md text-xs shadow-none tabular-nums" 
          placeholder="0"
          value={item.quantity}
          onChange={(e) => updateItem(index, "quantity", e.target.value)}
        />
      </td>

      {/* Cost Price */}
      <td className="py-2.5 px-2 w-[110px] align-middle">
        <div className="relative">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground">
            RS
          </span>
          <Input 
            type="number" 
            className="h-8 pl-7 text-right text-xs border-border rounded-md shadow-none tabular-nums text-foreground font-medium" 
            placeholder="0.00"
            value={item.costPrice}
            onChange={(e) => updateItem(index, "costPrice", e.target.value)}
          />
        </div>
      </td>

      {/* Wholesale Price */}
      <td className="py-2.5 px-2 w-[110px] align-middle">
        <div className="relative">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground">
            RS
          </span>
          <Input 
            type="number" 
            className="h-8 pl-7 text-right text-xs border-border rounded-md shadow-none tabular-nums text-foreground font-medium" 
            placeholder="0.00"
            value={item.wholesalePrice}
            onChange={(e) => updateItem(index, "wholesalePrice", e.target.value)}
          />
        </div>
      </td>

      {/* Retail Price */}
      <td className="py-2.5 px-2 w-[115px] align-middle">
        <div className="relative">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
            RS
          </span>
          <Input 
            type="number" 
            className="h-8 pl-7 text-right font-semibold text-emerald-700 dark:text-emerald-400 border-border rounded-md text-xs shadow-none tabular-nums" 
            placeholder="0.00"
            value={item.sellingPrice}
            onChange={(e) => updateItem(index, "sellingPrice", e.target.value)}
          />
        </div>
      </td>

      {/* Remove Action */}
      <td className="py-2.5 pr-4 pl-2 text-center align-middle w-[44px]">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => removeItem(index)} 
          className="h-7 w-7 text-muted-foreground/60 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md transition-colors"
          title="Remove row"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </td>
    </tr>
  );
});

StockItemRow.displayName = "StockItemRow";

export function OpeningStockSheet({ open, onOpenChange, accessToken, initialProduct = null }) {
  const [loading, setLoading] = useState(false);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [items, setItems] = useState([
    { productId: "", variantId: "", quantity: "", costPrice: "", sellingPrice: "", wholesalePrice: "", batchNumber: "", expiryDate: "", serials: "" }
  ]);

  const fetchMetadata = useCallback(async () => {
    try {
      setMetadataLoading(true);
      const [branchRes, productRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products/active/list?branch_id=${selectedBranch || ""}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
      ]);

      const branchData = await branchRes.json();
      const productData = await productRes.json();

      if (branchData.status === "success") {
        const branchList = branchData.data || [];
        setBranches(branchList);
        setSelectedBranch(prev => prev || (branchList[0]?.id ? String(branchList[0].id) : ""));
      }
      if (productData.status === "success") setProducts(productData.data || []);
    } catch (error) {
      console.error("Failed to fetch metadata", error);
      toast.error("Failed to load metadata");
    } finally {
      setMetadataLoading(false);
    }
  }, [accessToken, selectedBranch]);

  useEffect(() => {
    if (open && accessToken) {
      fetchMetadata();
    }
  }, [open, accessToken, fetchMetadata]);

  // When initialProduct is passed, automatically populate it into the item list
  useEffect(() => {
    if (open && initialProduct) {
      const defaultVariant = initialProduct.variants?.[0];
      setItems([
        {
          productId: initialProduct.id,
          variantId: defaultVariant?.id || "",
          quantity: "",
          costPrice: defaultVariant?.cost_price || initialProduct.cost_price || "",
          sellingPrice: defaultVariant?.price || defaultVariant?.selling_price || initialProduct.selling_price || "",
          wholesalePrice: defaultVariant?.wholesale_price || initialProduct.wholesale_price || "",
          batchNumber: "",
          expiryDate: "",
          serials: "",
        },
      ]);
    } else if (open && !initialProduct) {
      setItems([
        { productId: "", variantId: "", quantity: "", costPrice: "", sellingPrice: "", wholesalePrice: "", batchNumber: "", expiryDate: "", serials: "" }
      ]);
    }
  }, [open, initialProduct]);

  const addItem = () => {
    setItems(prev => [...prev, { productId: "", variantId: "", quantity: "", costPrice: "", sellingPrice: "", wholesalePrice: "", batchNumber: "", expiryDate: "", serials: "" }]);
  };

  const removeItem = useCallback((index) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  }, []);

  const updateItem = useCallback((index, field, value) => {
    setItems(prev => {
      const newItems = [...prev];
      newItems[index] = { ...newItems[index], [field]: value };
      
      // If product changed, auto-fill prices from product / first variant
      if (field === "productId") {
        newItems[index].variantId = "";
        const prod = products.find(p => p.id === value);
        if (prod) {
          const v = prod.variants?.[0];
          newItems[index].variantId = v?.id || "";
          newItems[index].costPrice = v?.cost_price || prod.cost_price || "";
          newItems[index].sellingPrice = v?.price || v?.selling_price || prod.selling_price || "";
          newItems[index].wholesalePrice = v?.wholesale_price || prod.wholesale_price || "";
        }
      }

      // If variant changed, auto-fill prices from that variant
      if (field === "variantId") {
        const prod = products.find(p => p.id === newItems[index].productId);
        const v = prod?.variants?.find(v => v.id === value);
        if (v) {
          if (v.cost_price) newItems[index].costPrice = v.cost_price;
          if (v.price || v.selling_price) newItems[index].sellingPrice = v.price || v.selling_price;
          if (v.wholesale_price) newItems[index].wholesalePrice = v.wholesale_price;
        }
      }

      return newItems;
    });
  }, [products]);

  const handleSubmit = async () => {
    if (!selectedBranch) {
      toast.error("Please select a branch");
      return;
    }

    if (items.some(i => !i.productId || !i.quantity)) {
      toast.error("Required fields missing (Product/Quantity)");
      return;
    }

    // Serial-tracked products need exactly one IMEI/serial per unit
    for (const i of items) {
      const prod = products.find(p => p.id === i.productId);
      if (!prod?.track_serials) continue;
      const count = (i.serials || "").split("\n").map(l => l.trim()).filter(Boolean).length;
      const qty = parseInt(i.quantity, 10) || 0;
      if (count !== qty) {
        toast.error(`"${prod.name}" needs exactly ${qty} IMEI/serial number(s) — entered ${count}.`);
        return;
      }
    }

    try {
      setLoading(true);
      const payload = {
          branch_id: selectedBranch,
          items: items.map(i => ({
              product_id: i.productId,
              product_variant_id: i.variantId || null,
              quantity: parseFloat(i.quantity),
              cost_price: parseFloat(i.costPrice || 0),
              selling_price: parseFloat(i.sellingPrice || 0),
              wholesale_price: parseFloat(i.wholesalePrice || 0),
              batch_number: i.batchNumber || null,
              expiry_date: i.expiryDate || null,
              serials: (i.serials || "").split("\n").map(l => l.trim()).filter(Boolean)
          }))
      };

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products/opening-stock`, {
          method: "POST",
          headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (result.status === "success") {
          toast.success("Opening stock recorded!");
          onOpenChange(false);
          setItems([{ productId: "", variantId: "", quantity: "", costPrice: "", sellingPrice: "", wholesalePrice: "", batchNumber: "", expiryDate: "", serials: "" }]);
      } else {
          toast.error(result.message || "Failed to save stock");
      }
    } catch (error) {
      console.error(error);
      toast.error("An error occurred while saving");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-7xl p-0 flex flex-col bg-background border-l shadow-2xl">
        {/* HEADER */}
        <SheetHeader className="px-8 py-5 border-b border-border bg-background shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-lg">
                <PackagePlus className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <SheetTitle className="text-lg font-bold text-foreground">
                  Stock Opening
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                  Initialize inventory levels across your organization branches.
                </SheetDescription>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {branches.length > 1 ? (
                <div className="flex items-center gap-2">
                  <Label className="text-xs font-medium text-muted-foreground">Branch</Label>
                  <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                    <SelectTrigger className="w-[170px] h-8 text-xs font-medium">
                      <SelectValue placeholder="Select branch" />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map(b => (
                        <SelectItem key={b.id} value={b.id} className="text-xs">{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : branches.length === 1 ? (
                <div className="text-xs text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-md border border-border/50">
                  Branch: <span className="font-semibold text-foreground">{branches[0].name}</span>
                </div>
              ) : null}

              <div className="flex items-center gap-1.5 pl-2 border-l border-border">
                <span className="text-xs text-muted-foreground font-medium">
                  {items.length} {items.length === 1 ? "entry" : "entries"}
                </span>
                <Button 
                  size="sm"
                  variant="outline"
                  onClick={addItem} 
                  className="h-8 px-2.5 text-xs font-medium gap-1 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                >
                  <Plus className="size-3.5" />
                  Add row
                </Button>
              </div>
            </div>
          </div>
        </SheetHeader>

        {/* Optimized Content Area */}
        <div className="flex-1 overflow-y-auto px-8 py-6 thin-scrollbar">
          <div className="min-w-full inline-block align-middle">
            <div className="relative rounded-t-xl border-x border-t border-border overflow-hidden bg-background/50">
              {metadataLoading ? (
                <div className="flex flex-col items-center justify-center py-32 space-y-4">
                  <div className="size-16 rounded-full border-4 border-emerald-500/10 border-t-emerald-500 animate-spin" />
                  <p className="text-sm font-bold text-muted-foreground ">Warming engine...</p>
                </div>
              ) : (
                <table className="w-full border-separate border-spacing-0">
                  <thead className="sticky top-0 z-20 bg-slate-50/90 dark:bg-[#16171a] border-b border-border backdrop-blur-xs">
                    <tr className="text-xs font-medium text-muted-foreground border-b border-border/80">
                      <th className="py-2.5 pr-3 pl-4 text-left font-medium">Product &amp; Variant</th>
                      <th className="py-2.5 px-2 text-left font-medium">Batch #</th>
                      <th className="py-2.5 px-2 text-left font-medium">Expiry Date</th>
                      <th className="py-2.5 px-2 text-right font-medium">Qty</th>
                      <th className="py-2.5 px-2 text-right font-medium">Cost</th>
                      <th className="py-2.5 px-2 text-right font-medium">Wholesale</th>
                      <th className="py-2.5 px-2 text-right font-medium">Retail</th>
                      <th className="py-2.5 pl-2 pr-4 text-center font-medium w-[44px]"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <StockItemRow 
                        key={`${index}-${item.productId}`} 
                        item={item} 
                        index={index} 
                        products={products} 
                        updateItem={updateItem} 
                        removeItem={removeItem} 
                      />
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            
            {!metadataLoading && items.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 space-y-4 opacity-40">
                    <Package className="size-12" />
                    <p className="font-bold  text-xs">No entries recorded</p>
                </div>
            )}
          </div>
        </div>

        {/* FOOTER */}
        <SheetFooter className="px-8 py-5 border-t border-border bg-background flex flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            <span className="text-xs font-medium italic">Changes will update physical stock levels immediately.</span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="w-full sm:w-auto font-semibold"
            >
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>

            <Button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="w-full sm:w-auto min-w-[160px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Finalize Records
                </>
              )}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
