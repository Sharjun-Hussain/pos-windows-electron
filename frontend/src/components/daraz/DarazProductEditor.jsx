import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Trash2, Plus, Minus, Search, ChevronsUpDown, Barcode, ShoppingCart } from "lucide-react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function DarazProductEditor({ isOpen, onOpenChange, sale, onSaveSuccess, activePaymentMethods }) {
  const { formatCurrency } = useAppSettings();
  const { data: session } = useSession();
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState([]);
  const [deliveryFees, setDeliveryFees] = useState(0);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const barcodeRef = useRef(null);

  useEffect(() => {
    if (isOpen && sale) {
        const initialItems = (sale.items || []).map(i => ({
            product_id: i.product_id,
            product_variant_id: i.product_variant_id,
            name: i.product?.name || "Unknown Product",
            barcode: i.product?.barcode || "",
            sku: i.product?.sku || "",
            unit: i.product?.unit?.short_name || "units",
            unit_price: parseFloat(i.unit_price || 0),
            quantity: parseFloat(i.quantity || 1),
            subtotal: parseFloat(i.total_amount || 0),
            discount_amount: parseFloat(i.discount_amount || 0),
            raw_original: i
        }));
        setItems(initialItems);
        setDeliveryFees(parseFloat(sale.delivery_fees || 0));
        // auto-focus barcode scanner after a small delay
        setTimeout(() => {
            if (barcodeRef.current) barcodeRef.current.focus();
        }, 300);
    }
  }, [isOpen, sale]);

  useEffect(() => {
    if (session?.accessToken && isOpen && products.length === 0) {
        fetchProducts();
    }
  }, [session, isOpen]);

  const fetchProducts = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products?limit=2000`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` },
      });
      const data = await res.json();
      if (data.status === "success") {
        const rawProducts = data.data?.data || data.data?.rows || (Array.isArray(data.data) ? data.data : []);
        setProducts(!Array.isArray(rawProducts) ? [] : rawProducts.map(p => {
            const v = p.variants?.[0] || {};
            const price = parseFloat(v.price || p.price || v.selling_price || p.selling_price || 0);

            let stock = 0;
            if (p.variants && p.variants.length > 0) {
              stock = p.variants.reduce((acc, vr) => acc + (vr.stocks?.reduce((sAcc, s) => sAcc + parseFloat(s.quantity || 0), 0) || parseFloat(vr.stock_quantity || 0)), 0);
            } else {
              stock = p.stocks?.reduce((acc, s) => acc + parseFloat(s.quantity || 0), 0) || parseFloat(p.stock_quantity || p.stock || 0);
            }

            return {
              ...p,
              sku: p.sku || v.sku || '',
              barcode: p.barcode || v.barcode || '',
              selling_price: price,
              cost_price: parseFloat(v.cost_price || p.cost_price || 0),
              product_variant_id: v.id || null,
              stock_quantity: stock,
              unit: p.unit?.short_name || p.unit?.name || v.unit?.short_name || v.unit?.name || 'units'
            };
        }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const filteredItems = useMemo(() => {
    const search = searchQuery.toLowerCase().trim();
    const inStockProducts = products.filter(p => (Number(p.stock_quantity) || 0) > 0);
    if (!search) return inStockProducts.slice(0, 100);
    return inStockProducts
      .filter(p =>
        (p.name || "").toLowerCase().includes(search) ||
        (p.sku || "").toLowerCase().includes(search) ||
        (p.barcode || "").toLowerCase().includes(search)
      )
      .slice(0, 100);
  }, [products, searchQuery]);

  const handleSelectProduct = (product) => {
    const existingIndex = items.findIndex(i => i.product_id === product.id);
    if (existingIndex > -1) {
        const newItems = [...items];
        newItems[existingIndex].quantity += 1;
        newItems[existingIndex].subtotal = newItems[existingIndex].quantity * newItems[existingIndex].unit_price;
        setItems(newItems);
        toast.success(`Increased ${product.name} quantity.`);
    } else {
        const price = parseFloat(product.selling_price || product.price || 0);
        setItems([...items, {
            product_id: product.id,
            product_variant_id: product.variant_id || null,
            barcode: product.barcode || "",
            sku: product.sku || "",
            unit: product.unit || "units",
            name: product.name,
            unit_price: price,
            quantity: 1,
            subtotal: price,
            discount_amount: 0
        }]);
        toast.success(`Added ${product.name} to order.`);
    }
  };

  const handleBarcodeKeyDown = (e) => {
     if (e.key === "Enter" && barcodeInput.trim()) {
         e.preventDefault();
         const code = barcodeInput.trim().toLowerCase();
         const match = products.find(p => (p.barcode || "").toLowerCase() === code || (p.sku || "").toLowerCase() === code);
         if (match) {
             handleSelectProduct(match);
         } else {
             toast.error(`Barcode "${barcodeInput}" not found in system.`);
         }
         setBarcodeInput("");
         setTimeout(() => { if (barcodeRef.current) barcodeRef.current.focus(); }, 50);
     }
  };

  const updateQuantity = (idx, val) => {
      const newQty = parseFloat(val) || 0;
      const newItems = [...items];
      newItems[idx].quantity = newQty;
      newItems[idx].subtotal = newQty * newItems[idx].unit_price;
      setItems(newItems);
  };

  const updatePrice = (idx, val) => {
      const newPrice = parseFloat(val) || 0;
      const newItems = [...items];
      newItems[idx].unit_price = newPrice;
      newItems[idx].subtotal = newItems[idx].quantity * newPrice;
      setItems(newItems);
  };
  
  const updateTotalPrice = (idx, val) => {
      const newTotal = parseFloat(val) || 0;
      const newItems = [...items];
      newItems[idx].subtotal = newTotal;
      if (newItems[idx].unit_price > 0) {
          newItems[idx].quantity = parseFloat((newTotal / newItems[idx].unit_price).toFixed(3));
      }
      setItems(newItems);
  };

  const removeItem = (idx) => {
    const newItems = [...items];
    newItems.splice(idx, 1);
    setItems(newItems);
  }

  const handleSave = async () => {
    if (items.length === 0) {
        toast.error("Order must have at least one product!");
        return;
    }
    try {
        setSaving(true);
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${sale.id}/daraz-products`, {
            method: "PUT",
            headers: { 
                "Content-Type": "application/json",
                Authorization: `Bearer ${session.accessToken}` 
            },
            body: JSON.stringify({
                items: items,
                delivery_fees: deliveryFees,
                paid_amount: parseFloat(sale.paid_amount || 0),
                global_discount_amount: parseFloat(sale.discount_amount || 0)
            })
        });
        const rs = await res.json();
        if (rs.status === "success") {
            toast.success("Products successfully updated and inventory reverted/deducted!");
            onOpenChange(false);
            if (onSaveSuccess) onSaveSuccess();
        } else {
            toast.error(rs.message || "Failed to update products.");
        }
    } catch(e) {
        toast.error("Network error while updating products.");
    } finally {
        setSaving(false);
    }
  };

  if (!sale) return null;

  const currentTotal = items.reduce((acc, i) => acc + (parseFloat(i.subtotal) - (i.discount_amount||0)), 0) + deliveryFees - parseFloat(sale.discount_amount || 0);
  const diff = currentTotal - parseFloat(sale.paid_amount || 0);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-[1400px] w-[95vw] h-[90vh] flex flex-col p-0 overflow-hidden bg-zinc-50 border-border">
        
        {/* HEADER */}
        <div className="px-6 py-4 border-b border-border/60 bg-white flex items-center justify-between shrink-0">
          <div>
              <DialogTitle className="text-xl flex items-center gap-2">
                 <ShoppingCart className="w-5 h-5 text-emerald-600" />
                 Edit Order Products: <span className="font-mono text-emerald-600">{sale.invoice_number}</span>
              </DialogTitle>
              <DialogDescription className="mt-1">
                Scanning or modifying items here will perform a complete Stock and Ledger reversal across your ERP.
              </DialogDescription>
          </div>
          <div className="flex flex-col text-right pr-8">
             <span className="text-sm font-semibold text-muted-foreground">Original Invoice Total</span>
             <span className="font-mono font-bold">{formatCurrency(sale.total_amount)}</span>
          </div>
        </div>

        {/* BODY SPLIT VIEW */}
        <div className="flex flex-1 overflow-hidden">
            
            {/* LEFT: PRODUCTS LIST & SCANNER */}
            <div className="w-[35%] flex flex-col border-r border-border/60 bg-white z-10 shrink-0">
               <div className="p-4 space-y-4 shadow-sm border-b border-border/40 pb-5 z-20 sticky top-0 bg-white">
                   <div className="relative">
                      <Barcode className="absolute left-3 top-2.5 h-5 w-5 text-orange-500" />
                      <Input 
                         ref={barcodeRef}
                         id="barcode-scanner-input"
                         placeholder="Scan barcode (Ctrl+B) or enter SKU and press enter..."
                         value={barcodeInput}
                         onChange={(e) => setBarcodeInput(e.target.value)}
                         onKeyDown={handleBarcodeKeyDown}
                         className="pl-10 h-11 border-orange-200 focus-visible:ring-orange-500 bg-orange-50/50 shadow-inner block w-full text-sm placeholder:text-muted-foreground"
                         autoComplete="off"
                      />
                   </div>
                   
                   <div className="relative">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search product directory..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 bg-zinc-50"
                      />
                   </div>
               </div>
               
               <ScrollArea className="flex-1 px-4 py-2">
                   {products.length === 0 ? (
                       <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                           <Loader2 className="w-8 h-8 animate-spin mb-4 text-emerald-500" />
                           <p>Loading Product Directory...</p>
                       </div>
                   ) : filteredItems.length === 0 ? (
                       <div className="text-center py-12 text-muted-foreground">
                           No products found matching "{searchQuery}"
                       </div>
                   ) : (
                       <div className="grid grid-cols-1 gap-2 pb-6 pt-2">
                           {filteredItems.map((product) => (
                               <div 
                                  key={product.id}
                                  onClick={() => handleSelectProduct(product)}
                                  className="group flex flex-col p-3 rounded border border-border/40 hover:border-emerald-300 hover:shadow-md cursor-pointer transition-all bg-white"
                               >
                                  <div className="flex justify-between items-start mb-1">
                                     <span className="font-semibold text-sm text-slate-800 line-clamp-1">{product.name}</span>
                                     <span className="font-bold text-sm text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded ml-2 whitespace-nowrap">
                                         {formatCurrency(product.selling_price || product.price)}
                                     </span>
                                  </div>
                                  <div className="flex justify-between items-center text-[11px] text-muted-foreground mt-1 font-medium">
                                     <span className="font-mono tracking-wider">{product.sku || product.barcode || 'No SKU'}</span>
                                     <span className={cn("px-1.5 py-0.5 rounded", (product.stock_quantity||0) <= 0 ? "bg-red-50 text-red-600" : "bg-zinc-100 text-slate-600")}>
                                        Stock: {product.stock_quantity||0}
                                     </span>
                                  </div>
                               </div>
                           ))}
                       </div>
                   )}
               </ScrollArea>
            </div>

            {/* RIGHT: CART & SUMMARY */}
            <div className="flex-1 flex flex-col bg-zinc-50/50">
               <div className="px-4 py-3 border-b border-border/40 bg-zinc-100/50 flex justify-between items-center z-10 shrink-0">
                  <h3 className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                      Order Cart <span className="text-xs bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">{items.length} items</span>
                  </h3>
               </div>
               
               <ScrollArea className="flex-1 p-0">
                  {items.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground opacity-60">
                         <ShoppingCart className="w-16 h-16 mb-4 animate-bounce" />
                         <p className="text-lg font-medium">Cart is Empty</p>
                         <p className="text-sm">Scan a barcode or select from the left.</p>
                      </div>
                  ) : (
                      <Table className="min-w-[500px]">
                        <TableHeader className="bg-muted/30 sticky top-0 z-10 bg-white">
                            <TableRow className="hover:bg-transparent">
                               <TableHead>Product</TableHead>
                               <TableHead className="w-[100px]">Quantity</TableHead>
                               <TableHead className="w-[120px]">Unit Price</TableHead>
                               <TableHead className="w-[120px] text-right">Total (LKR)</TableHead>
                               <TableHead className="w-[60px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.map((item, idx) => (
                              <TableRow key={idx} className="group">
                                 <TableCell>
                                    <div className="font-medium text-[13px] text-foreground leading-tight line-clamp-2">{item.name}</div>
                                    <div className="text-[11px] text-muted-foreground mt-0.5 tracking-wide font-mono">{item.barcode || item.sku || 'No Barcode'}</div>
                                    {(item.unit === 'kg' || item.unit === 'g') && item.quantity > 0 && (
                                        <div className="mt-1">
                                          <span className="text-[10px] bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded font-medium">
                                            {item.quantity} {item.unit}
                                          </span>
                                        </div>
                                    )}
                                 </TableCell>
                                 <TableCell>
                                    <Input
                                        type="number"
                                        min="0"
                                        step={(item.unit === 'kg' || item.unit === 'g') ? '0.001' : '1'}
                                        className="h-8 w-20 text-center bg-background"
                                        value={item.quantity === 0 ? '' : item.quantity}
                                        onFocus={(e) => e.target.select()}
                                        onChange={(e) => updateQuantity(idx, e.target.value)}
                                        onWheel={(e) => e.target.blur()}
                                    />
                                 </TableCell>
                                 <TableCell>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="h-8 w-full bg-background"
                                        value={item.unit_price}
                                        onFocus={(e) => e.target.select()}
                                        onChange={(e) => updatePrice(idx, e.target.value)}
                                        onWheel={(e) => e.target.blur()}
                                    />
                                 </TableCell>
                                 <TableCell>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        className="h-8 w-full text-right bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 font-bold border-emerald-200"
                                        value={item.subtotal === 0 ? '' : item.subtotal}
                                        onFocus={(e) => e.target.select()}
                                        onChange={(e) => updateTotalPrice(idx, e.target.value)}
                                        onWheel={(e) => e.target.blur()}
                                    />
                                 </TableCell>
                                 <TableCell className="text-right">
                                    <Button variant="ghost" size="icon" onClick={() => removeItem(idx)} className="h-8 w-8 text-red-500 hover:bg-red-50 hover:text-red-700 rounded-md">
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                 </TableCell>
                              </TableRow>
                            ))}
                        </TableBody>
                      </Table>
                  )}
               </ScrollArea>

               {/* CART TOTALS (BOTTOM RIGHT) */}
               <div className="mt-auto border-t border-border bg-white shadow-xl flex flex-col z-20 shrink-0">
                  <div className="p-4 space-y-2">
                      <div className="flex justify-between text-sm text-muted-foreground">
                          <span>Subtotal</span>
                          <span>{formatCurrency(items.reduce((acc, i) => acc + parseFloat(i.subtotal), 0))}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm font-medium">
                          <span className="text-muted-foreground">Delivery Fees</span>
                          <Input
                             type="number"
                             min="0"
                             step="0.01"
                             className="h-8 w-28 text-right bg-background"
                             value={deliveryFees === 0 ? '' : deliveryFees}
                             onChange={(e) => setDeliveryFees(parseFloat(e.target.value) || 0)}
                             onFocus={(e) => e.target.select()}
                             onWheel={(e) => e.target.blur()}
                          />
                      </div>
                      {parseFloat(sale.discount_amount || 0) > 0 && (
                          <div className="flex justify-between text-sm text-red-500">
                              <span>Global Discount</span>
                              <span>-{formatCurrency(sale.discount_amount || 0)}</span>
                          </div>
                      )}
                      
                      <div className="pt-3 border-t border-border/50 flex items-center justify-between mt-2">
                          <span className="font-black text-lg text-slate-800">New Invoice Total</span>
                          <div className="flex flex-col items-end">
                              <span className="font-black text-2xl text-emerald-600">{formatCurrency(currentTotal)}</span>
                              {diff !== 0 && (
                                  <span className={cn("text-xs font-bold mt-1 px-2 py-0.5 rounded-full inline-block", diff > 0 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700")}>
                                      {diff > 0 ? `Customer will OWE: ${formatCurrency(Math.abs(diff))}` : `Credit / REFUND: ${formatCurrency(Math.abs(diff))}`}
                                  </span>
                              )}
                          </div>
                      </div>
                  </div>
                  
                  <div className="p-4 bg-slate-50 border-t border-border/40 flex justify-end gap-3">
                      <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>Cancel</Button>
                      <Button size="lg" onClick={handleSave} disabled={saving || items.length === 0} className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md">
                        {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ShoppingCart className="w-4 h-4 mr-2" />}
                        {saving ? "Processing Reversal..." : "Save Product Swaps"}
                      </Button>
                  </div>
               </div>
            </div>

        </div>
      </DialogContent>
    </Dialog>
  );
}
