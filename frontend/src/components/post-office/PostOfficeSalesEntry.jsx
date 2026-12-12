"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Store, Search, Plus, Trash2, ShoppingCart, CheckCircle2, Loader2, UserCheck, Check, ChevronsUpDown, Save, Settings, PackageSearch, PlusCircle, Edit, History } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from "@/components/ui/dialog";
import { DialogDescription } from "@radix-ui/react-dialog";
import { useSettingsStore } from "@/store/useSettingsStore";
import { OutOfStockWarningDialog, HoldListDialog } from "@/components/pos/components/PosDialogs";
import { useCurrency } from "@/hooks/useCurrency";

const ProductSelect = ({ products, onSelect, formatCurrency }) => {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredItems = useMemo(() => {
    const search = searchQuery.toLowerCase().trim();
    if (!search) return products.slice(0, 50);

    return products
      .filter(p =>
        (p.name || "").toLowerCase().includes(search) ||
        (p.sku || "").toLowerCase().includes(search) ||
        (p.barcode || "").toLowerCase().includes(search)
      )
      .slice(0, 50);
  }, [products, searchQuery]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between bg-transparent border-input rounded-md shadow-sm h-10 pl-3 font-normal"
        >
          <span className="text-muted-foreground">Select a product to add to order...</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[95vw] sm:w-[400px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search by name, SKU, or Barcode..."
            value={searchQuery}
            onValueChange={setSearchQuery}
          />
          <CommandList>
            <CommandEmpty className="py-6 flex flex-col items-center gap-3">
              <p className="text-sm text-muted-foreground">No product found.</p>
            </CommandEmpty>
            <CommandGroup>
              {filteredItems.map((product, idx) => (
                <CommandItem
                  key={`${product.id || product.product_id}-${idx}`}
                  value={`${product.name} ${product.sku || ''} ${product.barcode || ''}`}
                  onSelect={() => {
                    onSelect(product);
                    setOpen(false);
                    setSearchQuery("");
                  }}
                >
                  <div className="flex flex-col w-full">
                    <div className="flex justify-between items-center">
                      <span className="font-medium text-foreground text-sm">{product.name}</span>
                      <span className="text-[11px] text-muted-foreground/60">{product.barcode || product.sku || '-'}</span>
                    </div>
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-[11px] text-muted-foreground">
                        Stock:
                        <span
                          className={cn(
                            "ml-1 font-medium",
                            (product?.stock_quantity || 0) <= 0
                              ? "text-red-500"
                              : "text-emerald-500"
                          )}
                        >
                          {product?.stock_quantity ?? "0"} {product.unit || "units"}
                        </span>
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {formatCurrency(Number(product.selling_price) || 0)}
                      </span>
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};



export function PostOfficeSalesEntry() {
  const { data: session } = useSession();
  const { general } = useSettingsStore();
  const { formatCurrency } = useCurrency();
  
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [activeDialog, setActiveDialog] = useState(null);
  const [itemPendingOutStock, setItemPendingOutStock] = useState(null);
  const [isHoldListOpen, setIsHoldListOpen] = useState(false);
  const [salesData, setSalesData] = useState([]);
  const [isLoadingSales, setIsLoadingSales] = useState(false);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  
  // Cart state
  const [cart, setCart] = useState([]);
  
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedCustomerObj, setSelectedCustomerObj] = useState(null);
  const [isFinalizing, setIsFinalizing] = useState(false);

  const isNewCustomerMode = customerName.length > 0 && !selectedCustomerObj;
  const isUpdatingCustomer = selectedCustomerObj && selectedCustomerObj.id && customerPhone.trim() && customerPhone.trim() !== (selectedCustomerObj.phone || selectedCustomerObj.mobile || "").trim();

  // Barcode Scanner State
  const [barcodeInput, setBarcodeInput] = useState("");
  const [multipleMatches, setMultipleMatches] = useState([]);
  const [isMultipleMatchesOpen, setIsMultipleMatchesOpen] = useState(false);
  const [notFoundBarcode, setNotFoundBarcode] = useState(null);
  // Multi-store state
  const [postOfficeStores, setPostOfficeStores] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState("");
  const [editingStoreId, setEditingStoreId] = useState(null);
  const [editingStoreName, setEditingStoreName] = useState("");
  const [deliveryFees, setDeliveryFees] = useState(0);
  const [isAddingStore, setIsAddingStore] = useState(false);



  useEffect(() => {
    if (session?.accessToken) {
      fetchProducts();
      fetchPostOfficeStores();
      fetchCustomers();
    }
  }, [session]);

  const fetchCustomers = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/customers?size=10000`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success" && data.data?.data) {
        setCustomers(data.data.data);
      }
    } catch (error) {
      console.error("Failed to load customers:", error);
    }
  };
  
  const fetchPostOfficeStores = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/post-office-stores`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === 'success') {
        setPostOfficeStores(data.data || []);
        if (data.data && data.data.length > 0 && !selectedStoreId) {
          setSelectedStoreId(data.data[0].id);
        }
      }
    } catch (error) {
      console.error("Failed to fetch stores", error);
    }
  };

  const handleFinalizeProfile = async () => {
    if (!customerName) {
      toast.error("Customer name is required to create a profile.");
      return;
    }
    
    setIsFinalizing(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/customers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({ name: customerName, phone: customerPhone, source: 'post-office' })
      });
      
      const data = await res.json();
      if (data.status === 'success') {
         toast.success("Customer profile created successfully!");
         setSelectedCustomerObj(data.data);
         fetchCustomers();
      } else {
         toast.error(data.message || "Failed to create customer");
      }
    } catch (error) {
      toast.error("Network error while creating customer.");
    } finally {
      setIsFinalizing(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!selectedCustomerObj) return;
    setIsFinalizing(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${selectedCustomerObj.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({ ...selectedCustomerObj, phone: customerPhone })
      });
      
      const data = await res.json();
      if (data.status === 'success') {
         toast.success("Customer phone updated successfully!");
         setSelectedCustomerObj(data.data);
         fetchCustomers();
      } else {
         toast.error(data.message || "Failed to update customer");
      }
    } catch (error) {
      toast.error("Network error while updating customer.");
    } finally {
      setIsFinalizing(false);
    }
  };

  const handleAddStore = async () => {
    if(!newStoreName.trim()) return toast.warning("Store name is required");
    try {
      setIsAddingStore(true);
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/post-office-stores`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({ name: newStoreName })
      });
      const data = await res.json();
      if(data.status === 'success') {
        toast.success("Store added");
        setNewStoreName("");
        fetchPostOfficeStores();
      } else toast.error(data.message);
    } catch (e) {
      toast.error("Failed to add store");
    } finally {
      setIsAddingStore(false);
    }
  };

  const handleUpdateStore = async (id) => {
    if(!editingStoreName.trim()) return toast.warning("Store name is required");
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/post-office-stores/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({ name: editingStoreName })
      });
      const data = await res.json();
      if(data.status === 'success') {
        toast.success("Store updated");
        setEditingStoreId(null);
        fetchPostOfficeStores();
      } else toast.error(data.message);
    } catch (e) {
      toast.error("Failed to update store");
    }
  };

  const handleDeleteStore = async (id) => {
    if(!confirm("Are you sure?")) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/post-office-stores/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      if(res.ok) {
        toast.success("Store removed");
        if(selectedStoreId === id) setSelectedStoreId("");
        fetchPostOfficeStores();
      }
    } catch(e) {
      toast.error("Failed to remove store");
    }
  };

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products/active/list`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (data.status === "success") {
        const rawProducts = data.data || [];
        setProducts(rawProducts.map(p => {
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
            product_variant_id: v.id || null,      // ← stored so the sale payload can send it
            stock_quantity: stock,
            unit: p.unit?.short_name || p.unit?.name || v.unit?.short_name || v.unit?.name || 'units'
          };
        }));
      }
    } catch (error) {
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const fetchDraftSales = async () => {
    if (!session?.accessToken) return;
    setIsLoadingSales(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales?status=draft&size=150&source=post-office`, { 
        headers: { Authorization: `Bearer ${session.accessToken}` } 
      });
      const result = await res.json();
      if (result.status === "success") {
         setSalesData((result.data.data || []).filter(s => s.source === 'post-office'));
      }
    } catch { 
      toast.error("Failed to fetch held sales"); 
    } finally { 
      setIsLoadingSales(false); 
    }
  };

  // Fetch drafts when dialog opens
  useEffect(() => {
    if (isHoldListOpen) fetchDraftSales();
  }, [isHoldListOpen]);

  const removeDraftSale = async (id) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session?.accessToken}` },
      });
      if (res.ok) {
        toast.success("Held sale deleted");
        fetchDraftSales();
      } else {
         toast.error("Failed to delete hold sale");
      }
    } catch(e) {
      toast.error("Failed to delete sale");
    }
  };

  // Silent delete — used during resume so we don't show a misleading "deleted" toast
  const deleteDraftSilently = async (id) => {
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session?.accessToken}` },
      });
    } catch(e) {
      console.error("Silent delete failed", e);
    }
  };

  const resumeDraftSale = (sale) => {
    let parsedDeliveryFees = 0;
    let customTotals = {};
    try {
       const parsedNotes = JSON.parse(sale.notes);
       
       if (parsedNotes.original_notes) {
           const innerNotes = JSON.parse(parsedNotes.original_notes);
           customTotals = innerNotes.custom_totals || {};
           parsedDeliveryFees = parseFloat(innerNotes.delivery_fees || parsedNotes.delivery_fees || 0);
       } else {
           customTotals = parsedNotes.custom_totals || {};
           parsedDeliveryFees = parseFloat(parsedNotes.delivery_fees || 0);
       }
    } catch (e) {
       parsedDeliveryFees = 0;
       customTotals = {};
    }
    setDeliveryFees(parsedDeliveryFees);

    const restoredCart = sale.items.map(item => {
      const product = products.find(p => p.id === item.product_id);
      if (product) {
         return {
           ...product,
           quantity: parseFloat(item.quantity) || 1,
           selling_price: parseFloat(item.unit_price) || product.selling_price,
           total: customTotals[product.id] !== undefined 
                    ? customTotals[product.id] 
                    : ((parseFloat(item.quantity) || 1) * (parseFloat(item.unit_price) || product.selling_price))
         }
      }
      return null;
    }).filter(Boolean);

    if (restoredCart.length === 0) return toast.error("Could not match any products in this sale.");
    if (restoredCart.length < sale.items.length) toast.warning("Some products could not be restored.");

    setCart(restoredCart);

    if (restoredCart.length === 0) return toast.error("Could not match any products in this sale.");
    if (restoredCart.length < sale.items.length) toast.warning("Some products could not be restored.");

    setCart(restoredCart);

    const customer = customers.find(c => c.id === sale.customer_id);
    if (customer) {
       setSelectedCustomerObj(customer);
       setCustomerName(customer.name);
       setCustomerPhone(customer.phone || customer.mobile || "");
    } else {
       setSelectedCustomerObj(null);
       setCustomerName("");
       setCustomerPhone("");
    }
    
    if (sale.post_office_store_id) {
       setSelectedStoreId(sale.post_office_store_id.toString());
    } else {
       setSelectedStoreId("");
    }

    deleteDraftSilently(sale.id); 
    setIsHoldListOpen(false);
    toast.success("Order resumed");
  };

  // Ref to hold the barcode debounce timer so Enter key can cancel it immediately
  const barcodeDebounceRef = React.useRef(null);

  const performUpdateQuantity = (id, newQuantity) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, quantity: newQuantity, total: newQuantity * Number(item.selling_price || 0) };
      }
      return item;
    }));
  };

  const performCartUpdate = (product, initialQuantity = 1) => {
    setCart(prev => [...prev, { 
      ...product, 
      quantity: initialQuantity, 
      total: initialQuantity * Number(product.selling_price)
    }]);
  };

  const processBarcodeMatch = (product) => {
    const existing = cart.find(item => item.id === product.id);
    const totalRequestedQty = (existing ? existing.quantity : 0) + 1;

    if ((product.stock_quantity || 0) < totalRequestedQty) {
      setItemPendingOutStock({
        item: product,
        quantity: totalRequestedQty,
        isUpdate: !!existing,
        cartItemId: product.id,
        isFromBarcode: true
      });
      setActiveDialog("outOfStock");
      return;
    }

    if (existing) {
      performUpdateQuantity(product.id, totalRequestedQty);
    } else {
      performCartUpdate(product, 1);
    }
    
    setBarcodeInput("");
    setTimeout(() => {
      document.getElementById("barcode-scanner-input")?.focus();
    }, 50);
  };

  // Barcode Scanner Effect (Debounce match)
  // Stores the timer in a ref so handleBarcodeKeyDown can cancel it before it fires
  useEffect(() => {
    if (!barcodeInput) return;
    if (barcodeDebounceRef.current) clearTimeout(barcodeDebounceRef.current);
    barcodeDebounceRef.current = setTimeout(() => {
      barcodeDebounceRef.current = null;
      const code = barcodeInput.trim();
      if (!code) return;
      const matching = products.filter((p) =>
        String(p.barcode || "").trim() === code ||
        String(p.sku || "").trim() === code ||
        String(p.id).trim() === code
      );
      if (matching.length === 1) {
        processBarcodeMatch(matching[0]);
      } else if (matching.length > 1) {
        setMultipleMatches(matching);
        setIsMultipleMatchesOpen(true);
        setBarcodeInput("");
      } else {
        if (code.length >= 4) {
          setNotFoundBarcode(code);
          setBarcodeInput("");
        }
      }
    }, 400);
    return () => {
      if (barcodeDebounceRef.current) clearTimeout(barcodeDebounceRef.current);
    };
  }, [barcodeInput, products]);

  const handleBarcodeKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      // Cancel the debounce timer immediately so it doesn't fire a second time
      if (barcodeDebounceRef.current) {
        clearTimeout(barcodeDebounceRef.current);
        barcodeDebounceRef.current = null;
      }
      const code = barcodeInput.trim();
      if (!code) return;
      const matching = products.filter((p) =>
        String(p.barcode || "").trim() === code ||
        String(p.sku || "").trim() === code ||
        String(p.id).trim() === code
      );
      if (matching.length === 1) {
        processBarcodeMatch(matching[0]);
      } else if (matching.length > 1) {
        setMultipleMatches(matching);
        setIsMultipleMatchesOpen(true);
        setBarcodeInput("");
      } else {
        setNotFoundBarcode(code);
        setBarcodeInput("");
      }
    }
  };

  useEffect(() => {
    const handleGlobalKey = (e) => {
      if (e.ctrlKey && e.key === "b") {
        e.preventDefault();
        document.getElementById("barcode-scanner-input")?.focus();
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      document.getElementById("barcode-scanner-input")?.focus();
    }, 300);
    return () => clearTimeout(t);
  }, []);

  const handleProductSelect = (product) => {
    const existing = cart.find(item => item.id === product.id);
    const totalRequestedQty = (existing ? existing.quantity : 0) + 1;

    if ((product.stock_quantity || 0) < totalRequestedQty) {
      setItemPendingOutStock({
        item: product,
        quantity: totalRequestedQty,
        isUpdate: !!existing,
        cartItemId: product.id,
        isFromBarcode: false
      });
      setActiveDialog("outOfStock");
      return;
    }

    if (existing) {
      performUpdateQuantity(product.id, totalRequestedQty);
    } else {
      performCartUpdate(product, 1);
    }
  };

  // Weighted unit detection helper (matches retail POS pattern)
  const isWeightedUnit = (unit) => ['kg', 'g', 'l', 'ltr', 'ml', 'm', 'ft', 'lb'].includes((unit || '').toLowerCase());

  const formatWeight = (qty, unit) => {
    if (!qty || !unit) return '';
    const u = unit.toLowerCase();
    if (u === 'kg') {
      if (qty > 0 && qty < 1) return `${(qty * 1000).toFixed(0)} g`;
      return `${qty.toFixed(3)} kg`;
    }
    if (u === 'l' || u === 'ltr') {
      if (qty > 0 && qty < 1) return `${(qty * 1000).toFixed(0)} ml`;
      return `${qty.toFixed(3)} L`;
    }
    if (u === 'g' || u === 'ml' || u === 'm' || u === 'ft' || u === 'lb') return `${qty} ${unit}`;
    return `${qty} ${unit}`;
  };

  const updateQuantity = (id, newQuantity) => {
    const qty = parseFloat(newQuantity);
    if (isNaN(qty) || qty < 0) return;

    const product = cart.find(item => item.id === id);
    if (!product) return;

    if ((product.stock_quantity || 0) < newQuantity) {
      setItemPendingOutStock({
        item: product,
        quantity: newQuantity,
        isUpdate: true,
        cartItemId: id,
        isFromBarcode: false
      });
      setActiveDialog("outOfStock");
      return;
    }

    performUpdateQuantity(id, qty);
  };

  const updatePrice = (id, newPrice) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, selling_price: newPrice, total: item.quantity * newPrice };
      }
      return item;
    }));
  };

  // "Set Total" mode — user types a total amount; we back-calculate quantity
  const updateTotalPrice = (id, newTotal) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const unitPrice = parseFloat(item.selling_price) || 0;
        let newQty = 0;
        if (unitPrice > 0 && newTotal !== '') {
          newQty = parseFloat(newTotal) / unitPrice;
        } else if (newTotal === '') {
          newQty = '';
        }
        return { 
          ...item, 
          quantity: newQty !== '' ? parseFloat(newQty.toFixed(5)) : '', 
          total: newTotal 
        };
      }
      return item;
    }));
  };

  const removeItem = (id) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const productTotal = cart.reduce((sum, item) => sum + (parseFloat(item.total) || 0), 0);
  const finalAmount = productTotal + Number(deliveryFees || 0);

  const handleSubmit = async (isHold = false) => {
    if (cart.length === 0) return toast.warning("Order contains no items");
    if (!selectedStoreId) return toast.warning("Please select a PostOffice Store configuration");

    setProcessing(isHold ? 'hold' : 'submit');
    try {
      
      let finalCustomerId = null;
      if (selectedCustomerObj && selectedCustomerObj.id) {
         finalCustomerId = selectedCustomerObj.id;
      } else if (customers.find(c => c.name === customerName && c.phone === customerPhone)) {
         finalCustomerId = customers.find(c => c.name === customerName && c.phone === customerPhone).id;
      }

      const salePayload = {
        customer_id: finalCustomerId,
        post_office_store_id: selectedStoreId,
        source: 'post-office',
        payment_method: 'pending',
        payment_status: 'unpaid',
        status: isHold ? 'draft' : 'completed',
        is_wholesale: false,
        notes: JSON.stringify({
          delivery_fees: deliveryFees,
          custom_totals: cart.reduce((acc, item) => ({...acc, [item.id]: item.total}), {})
        }),
        
        // Calculated totals — backend will recalculate from items but these are hints
        total_amount: productTotal, 
        discount_amount: 0,
        tax_amount: 0,
        shipping_fee: Number(deliveryFees || 0),
        payable_amount: finalAmount,   // ← required so ledger entries and AR are correct
        paid_amount: 0,

        items: cart.map(item => ({
          product_id: item.id,
          product_variant_id: item.product_variant_id || null,   // ← was incorrectly `variant_id`
          quantity: item.quantity,
          unit_price: Number(item.selling_price),
          cost_price: Number(item.cost_price || item.purchase_price || 0),  // ← for COGS reports
          discount_amount: 0,
          tax_amount: 0,
        }))
      };

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify(salePayload)
      });

      const data = await response.json();
      
      if (data.status === "success") {
        toast.success(isHold ? "PostOffice order held successfully!" : "PostOffice order logged successfully!");
        setCart([]);
        setDeliveryFees(0);
        setCustomerName("");
        setCustomerPhone("");
        setCustomerEmail("");
      } else {
        toast.error(data.message || "Failed to log order");
      }
    } catch (error) {
      toast.error("Network error while submitting order");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex-1 space-y-4 mt-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 border border-blue-500/20 mt-1 self-start">
            <ShoppingCart className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">PostOffice Order Entry</h2>
            <p className="text-muted-foreground text-[13px] mt-0.5">Compact layout for rapid ecommerce attribution</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={() => setIsHoldListOpen(true)}
            className="gap-2 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 text-emerald-600"
          >
            <History className="w-4 h-4" /> Held Orders
          </Button>

          <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2 border-red-200 hover:bg-red-50 hover:text-red-700 text-red-600">
                <Settings className="w-4 h-4" /> Manage Stores
              </Button>
            </DialogTrigger>
            <DialogContent className="w-[95vw] sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <Store className="w-5 h-5 text-red-500" /> PostOffice Stores
              </DialogTitle>
              <DialogDescription>
                Manage your organization's attached PostOffice seller center profiles to map sales to specific storefronts.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6 my-2">
              <div className="flex gap-3 items-center">
                <div className="relative flex-1">
                  <Store className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder="e.g. Choice Mart" 
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)} 
                    className="pl-9 bg-background"
                  />
                </div>
                <Button disabled={isAddingStore} onClick={handleAddStore} className="gap-2 bg-red-500 hover:bg-red-600 text-white">
                  {isAddingStore ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />} Add Store
                </Button>
              </div>
              
              <div className="border border-border rounded-md bg-background">
                <div className="max-h-[350px] overflow-y-auto">
                  <Table>
                    <TableHeader className="bg-muted/50 sticky top-0 z-10 shadow-sm">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="font-semibold text-foreground">Store Name</TableHead>
                        <TableHead className="w-[100px] text-right font-semibold text-foreground">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {postOfficeStores.length === 0 ? (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={2} className="h-32 text-center">
                            <div className="flex flex-col items-center justify-center text-muted-foreground space-y-2">
                              <div className="h-12 w-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-1">
                                <Store className="h-6 w-6 text-red-500" />
                              </div>
                              <p className="text-sm font-medium text-foreground">No stores configured</p>
                              <p className="text-xs">Add your first PostOffice store above.</p>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : postOfficeStores.map(store => (
                        <TableRow key={store.id} className="group hover:bg-muted/30">
                          <TableCell className="font-medium">
                            {editingStoreId === store.id ? (
                              <Input 
                                value={editingStoreName} 
                                onChange={(e) => setEditingStoreName(e.target.value)}
                                className="h-8 bg-background border-primary w-full"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleUpdateStore(store.id);
                                  if (e.key === 'Escape') setEditingStoreId(null);
                                }}
                              />
                            ) : (
                              <div className="flex items-center gap-2 text-foreground">
                                <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></div>
                                <span className="truncate">{store.name}</span>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {editingStoreId === store.id ? (
                                <>
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    onClick={() => handleUpdateStore(store.id)}
                                    className="hover:bg-emerald-100 dark:hover:bg-emerald-900/30 hover:text-emerald-600 dark:hover:text-emerald-400 transition-all h-8 w-8"
                                  >
                                    <Check className="w-4 h-4" />
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    onClick={() => setEditingStoreId(null)}
                                    className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-all h-8 w-8"
                                  >
                                    <div className="text-muted-foreground text-xs font-bold w-4 h-4 flex items-center justify-center">X</div>
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    onClick={() => {
                                      setEditingStoreId(store.id);
                                      setEditingStoreName(store.name);
                                    }}
                                    className="hover:bg-blue-100 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 transition-all h-8 w-8"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleDeleteStore(store.id);
                                    }}
                                    className="hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-600 dark:hover:text-red-400 transition-all h-8 w-8"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
            <DialogFooter className="sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setIsSettingsOpen(false)}>
                Done
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        {/* Main Content: Table & Product Select */}
        <div className="xl:col-span-3 space-y-4">
          
          {/* Header Row: Store, Customer Form */}
          <Card className="shadow-sm">
            <CardContent className="p-4 flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2 col-span-1">
                  <label className="text-sm font-semibold flex items-center gap-2">
                    <Store className="w-4 h-4" /> PostOffice Store
                  </label>
                  <Select value={selectedStoreId} onValueChange={setSelectedStoreId}>
                    <SelectTrigger className="w-full bg-background border-red-200 focus:ring-red-500 dark:border-red-500/30">
                      <SelectValue placeholder="Select PostOffice Store..." />
                    </SelectTrigger>
                    <SelectContent>
                      {postOfficeStores.length === 0 && (
                        <SelectItem value="disabled" disabled>No stores configured</SelectItem>
                      )}
                      {postOfficeStores.map(store => (
                        <SelectItem key={store.id} value={store.id}>
                          {store.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                {/* Custom Inline Name & Suggestion */}
                <div className="space-y-2 col-span-1 relative">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <UserCheck className="w-4 h-4" /> Customer Name
                  </label>
                  <Input 
                    placeholder="e.g. John Doe"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      setShowSuggestions(true);
                      setSelectedCustomerObj(null); // Switch to manual editing mode
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    className="bg-background"
                  />
                  {showSuggestions && customerName && (
                    <div className="absolute top-[68px] left-0 z-50 w-[300px] max-h-[300px] overflow-y-auto bg-white dark:bg-slate-900 border border-border shadow-xl rounded-md p-1 animate-in fade-in zoom-in-95">
                      {customers.filter(c => (c.name || "").toLowerCase().includes(customerName.toLowerCase()) || (c.phone || "").includes(customerName)).slice(0, 20).map(c => (
                        <div 
                          key={c.id} 
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSelectedCustomerObj(c);
                            setCustomerName(c.name);
                            setCustomerPhone(c.phone || c.mobile || "");
                            setShowSuggestions(false);
                          }}
                          className="px-3 py-2 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-sm border-b border-transparent flex justify-between items-center"
                        >
                          <div>
                            <div className="font-medium text-sm text-foreground">{c.name}</div>
                            <div className="text-xs text-muted-foreground">{c.phone || c.mobile || 'No contact'}</div>
                          </div>
                          
                          <div className="flex flex-col items-end gap-0.5 mt-0.5">
                            <span className="text-[10px] text-muted-foreground font-medium">
                              Orders: {c.visits || 0}
                            </span>
                            <span className={cn(
                              "text-[10px] font-bold px-1.5 py-0.5 rounded",
                              Number(c.balance || c.current_balance || c.total_outstanding || 0) > 0 
                                ? "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10" 
                                : "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10"
                            )}>
                              Rs. {(Number(c.balance || c.current_balance || c.total_outstanding || 0)).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))}
                      {customers.filter(c => (c.name || "").toLowerCase().includes(customerName.toLowerCase()) || (c.phone || "").includes(customerName)).length === 0 && (
                        <div className="p-3 text-sm text-center text-muted-foreground italic">No completely matching customers.</div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2 col-span-1">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    Phone Number
                  </label>
                  <Input 
                    placeholder="e.g. 0771234567"
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      // Do NOT set selectedCustomerObj(null) so we can update missing numbers
                    }}
                    className="bg-background"
                  />
                </div>

                {/* Optional Status Button */}
                <div className="space-y-2 col-span-1">
                  <label className="text-sm font-semibold opacity-0 select-none hidden md:block">&nbsp;</label>
                  {isNewCustomerMode ? (
                    <Button 
                      onClick={handleFinalizeProfile} 
                      disabled={isFinalizing}
                      variant="outline" 
                      className="w-full gap-2 border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30 shadow-none h-10"
                    >
                      {isFinalizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} 
                      Create Customer
                    </Button>
                  ) : isUpdatingCustomer ? (
                    <Button 
                      onClick={handleUpdateProfile} 
                      disabled={isFinalizing}
                      variant="outline" 
                      className="w-full gap-2 border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 hover:text-blue-800 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/30 shadow-none h-10"
                    >
                      {isFinalizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Edit className="w-4 h-4" />} 
                      Update Phone
                    </Button>
                  ) : null}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Rapid Data Entry Table */}
          <Card className="shadow-sm">
            <CardContent className="p-0">
              <div className="p-4 border-b bg-muted/50 rounded-t-lg flex flex-col md:flex-row gap-4 items-center">
                <div className="flex-1 w-full flex items-center gap-2 bg-background border border-border/60 p-1.5 rounded-xl shadow-sm focus-within:ring-2 focus-within:ring-red-500/20 focus-within:border-red-500/50 transition-all">
                  <div className="bg-red-100/50 dark:bg-red-900/30 p-1.5 rounded-lg">
                    <Search className="w-4 h-4 text-red-600 dark:text-red-500" />
                  </div>
                  <Input 
                    id="barcode-scanner-input"
                    placeholder="Scan barcode, enter SKU, or focus and press Ctrl+B..." 
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    onKeyDown={handleBarcodeKeyDown}
                    className="flex-1 border-0 shadow-none h-8 focus-visible:ring-0 px-1 bg-transparent"
                    autoComplete="off"
                  />
                  <div className="hidden sm:flex items-center gap-1 mr-2 px-1.5 py-0.5 bg-muted rounded text-[10px] font-mono text-muted-foreground font-medium border border-border/40">
                    <kbd>Ctrl</kbd>+<kbd>B</kbd>
                  </div>
                </div>
                <div className="w-full md:w-1/3">
                  <ProductSelect products={products} onSelect={handleProductSelect} formatCurrency={formatCurrency} />
                </div>
              </div>
              
              <div className="overflow-x-hidden overflow-y-auto max-h-[500px] w-full">
                  
                  {/* --- DESKTOP TABLE VIEW --- */}
                  <div className="hidden md:block">
                    <Table className="min-w-[700px]">
                      <TableHeader className="bg-muted/30 sticky top-0 z-10 transition-colors">
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Product</TableHead>
                        <TableHead className="w-[120px]">Quantity</TableHead>
                        <TableHead className="w-[120px]">Cost Price</TableHead>
                        <TableHead className="w-[150px]">Unit Price</TableHead>
                        <TableHead className="w-[150px] text-right">Total Amount</TableHead>
                        <TableHead className="w-[60px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {cart.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                            No products added to the order yet.<br/>
                            Use the search bar above to begin.
                          </TableCell>
                        </TableRow>
                      ) : cart.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="font-medium text-sm text-foreground">{item.name}</div>
                            <div className="text-xs text-muted-foreground mt-0.5">{item.barcode || item.sku || 'No Barcode'}</div>
                            {item.stock_quantity !== undefined && (
                              <div className="text-[10px] sm:text-[11px] text-muted-foreground mt-0.5">
                                In Stock: <span className={item.stock_quantity <= 0 ? "text-red-500 font-medium" : "text-emerald-500 font-medium"}>{item.stock_quantity} {item.unit || "units"}</span>
                              </div>
                            )}
                            {isWeightedUnit(item.unit) && item.quantity > 0 && (
                              <div className="mt-1">
                                <span className="text-[10px] bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded font-medium">
                                  {formatWeight(item.quantity, item.unit)}
                                </span>
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Input 
                              type="number" 
                              min="0"
                              step={isWeightedUnit(item.unit) ? '0.001' : '1'}
                              className="h-8 w-20 text-center bg-background"
                              value={item.quantity}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => updateQuantity(item.id, e.target.value)}
                              onWheel={(e) => e.target.blur()}
                            />
                          </TableCell>
                          <TableCell className="font-medium text-slate-500">
                            {item.cost_price !== undefined ? parseFloat(item.cost_price).toLocaleString() : '0'}
                          </TableCell>
                          <TableCell>
                            <Input 
                              type="number" 
                              min="0"
                              step="0.01"
                              className="h-8 bg-background"
                              value={item.selling_price}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => updatePrice(item.id, parseFloat(e.target.value) || 0)}
                              onWheel={(e) => e.target.blur()}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            {isWeightedUnit(item.unit) ? (
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                className="h-8 w-full text-right bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 font-bold border-border"
                                value={item.total === 0 ? '' : item.total}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => updateTotalPrice(item.id, e.target.value)}
                                onWheel={(e) => e.target.blur()}
                              />
                            ) : (
                              <div className="font-medium text-foreground h-8 flex items-center justify-end">
                                {formatCurrency(item.total)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-500/20"
                              onClick={() => removeItem(item.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>

                  {/* --- MOBILE CARD VIEW --- */}
                  <div className="md:hidden flex flex-col gap-3 p-3">
                    {cart.length === 0 ? (
                      <div className="h-32 flex items-center justify-center text-center text-sm text-muted-foreground">
                        No products added to the order yet. Use the search bar above to begin.
                      </div>
                    ) : cart.map((item) => (
                      <div key={item.id} className="bg-card border border-border shadow-xs rounded-xl p-3 flex flex-col relative focus-within:ring-2 focus-within:ring-red-500/20">
                        <Button 
                          variant="destructive" 
                          size="icon" 
                          className="absolute -top-2.5 -right-2.5 h-6 w-6 rounded-full shadow-sm z-10"
                          onClick={() => removeItem(item.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                        <div className="pr-4 mb-2">
                          <div className="font-semibold text-sm text-foreground leading-tight line-clamp-2">{item.name}</div>
                          <div className="flex gap-2 items-center mt-1">
                            <span className="text-[11px] text-muted-foreground font-mono tracking-wider">{item.barcode || item.sku || 'No Barcode'}</span>
                            {item.cost_price !== undefined && (
                              <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded-sm font-medium leading-none flex items-center">
                                Cost: {item.cost_price.toLocaleString()}
                              </span>
                            )}
                            {item.stock_quantity !== undefined && (
                              <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded-sm font-medium leading-none flex items-center">
                                Stock: <span className={item.stock_quantity <= 0 ? "text-red-500 font-medium ml-1" : "text-emerald-500 font-medium ml-1"}>{item.stock_quantity} {item.unit || "units"}</span>
                              </span>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex items-start gap-2 pt-2 border-t border-border/50">
                          <div className="flex-1 space-y-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Qty {isWeightedUnit(item.unit) && <span className="text-amber-500">(decimal ok)</span>}</label>
                            <Input 
                              type="number" 
                              min="0"
                              step={isWeightedUnit(item.unit) ? '0.001' : '1'}
                              className="h-8 w-full text-center bg-muted/30 shadow-none font-medium border-border/60"
                              value={item.quantity}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => updateQuantity(item.id, e.target.value)}
                              onWheel={(e) => e.target.blur()}
                            />
                          </div>
                          <div className="flex-[1.5] space-y-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Unit Price</label>
                            <Input 
                              type="number" 
                              min="0"
                              step="0.01"
                              className="h-8 w-full bg-muted/30 shadow-none font-medium border-border/60"
                              value={item.selling_price}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => updatePrice(item.id, parseFloat(e.target.value) || 0)}
                              onWheel={(e) => e.target.blur()}
                            />
                          </div>
                          <div className="flex-[1.2] space-y-1 text-right">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Total</label>
                            {isWeightedUnit(item.unit) ? (
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                className="h-8 w-full text-right bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 font-bold border-border shadow-none pr-2"
                                value={item.total === 0 ? '' : item.total}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => updateTotalPrice(item.id, e.target.value)}
                                onWheel={(e) => e.target.blur()}
                              />
                            ) : (
                              <div className="h-8 flex flex-col items-end justify-center font-bold text-red-600 dark:text-red-400 text-sm">
                                {formatCurrency(item.total)}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar: Financials & Submission */}
        <div className="xl:col-span-1 space-y-4">
          <Card className="shadow-sm sticky top-4">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-lg flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-red-500" />
                Order Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              
              <div className="flex justify-between items-center text-sm font-medium">
                <span className="text-muted-foreground">Items Total:</span>
                <span className="text-foreground">{formatCurrency(productTotal)}</span>
              </div>

              <div className="space-y-1.5 pt-2">
                <label className="text-sm font-medium text-muted-foreground flex justify-between">
                  <span>Delivery Fees</span>
                  {deliveryFees > 0 && <span className="text-primary font-semibold">+{formatCurrency(Number(deliveryFees))}</span>}
                </label>
                <Input 
                  type="number" 
                  min="0" 
                  className="font-medium bg-background"
                  placeholder="0.00" 
                  value={deliveryFees || ""}
                  onChange={(e) => setDeliveryFees(parseFloat(e.target.value) || 0)}
                />
              </div>

              <div className="pt-3 border-t">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-base font-semibold text-foreground">Final Amount</span>
                </div>
                <div className="text-3xl font-bold text-foreground tracking-tight">
                  {formatCurrency(finalAmount)}
                </div>
              </div>

              <div className="flex gap-2 mt-6 border-t pt-4">
                <Button 
                  onClick={() => handleSubmit(true)} 
                  disabled={processing || cart.length === 0} 
                  variant="outline"
                  className="w-1/3 h-11 border-red-200 text-red-600 hover:bg-red-50 font-semibold shadow-sm"
                  size="lg"
                >
                  {processing === 'hold' ? <Loader2 className="w-5 h-5 animate-spin" /> : <><History className="w-4 h-4 mr-2" /> Hold</>}
                </Button>
                <Button 
                  onClick={() => handleSubmit(false)} 
                  disabled={processing || cart.length === 0}
                  className="w-2/3 h-11 bg-red-500 hover:bg-red-600 font-semibold text-white shadow-md shadow-red-500/20"
                  size="lg"
                >
                  {processing === 'submit' ? (
                    <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Processing...</>
                  ) : (
                    <><Save className="w-5 h-5 mr-2" /> Submit Sale</>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      
      {/* ── Multiple Barcode Matches Dialog ── */}
      <Dialog open={isMultipleMatchesOpen} onOpenChange={setIsMultipleMatchesOpen}>
        <DialogContent className="sm:max-w-md bg-background border-border shadow-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 text-lg">
              <PackageSearch className="w-5 h-5" /> Multiple Matches Found
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              The scanned code matches multiple products/variants. Please select the correct item to add to your PostOffice order.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[300px] mt-4 rounded-md border border-border p-2">
            <div className="space-y-2">
              {multipleMatches.map((product, idx) => (
                <div 
                  key={idx}
                  className="flex flex-col p-3 rounded-lg border border-border bg-card hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => {
                    processBarcodeMatch(product);
                    setIsMultipleMatchesOpen(false);
                    setMultipleMatches([]);
                  }}
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-semibold text-sm text-foreground">{product.name}</span>
                    <span className="text-xs font-bold text-muted-foreground ml-2">LKR {(Number(product.selling_price) || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-muted-foreground">
                    <span>SKU/Barcode: <span className="font-mono">{product.sku || product.barcode || '-'}</span></span>
                    <span className={cn(product.stock_quantity > 0 ? "text-emerald-500 font-medium" : "text-red-500 font-medium")}>
                      Stock: {product.stock_quantity || 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* ── Scanning Error / Not Found Dialog ── */}
      <Dialog open={!!notFoundBarcode} onOpenChange={(val) => { if(!val) setNotFoundBarcode(null) }}>
        <DialogContent className="sm:max-w-sm bg-background border-border shadow-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 text-lg">
              Not Found
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm pt-2">
              No product or variant could be found matching:
              <br />
              <span className="font-mono bg-muted p-1 mt-2 inline-block rounded text-foreground font-semibold">
                {notFoundBarcode}
              </span>
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end mt-4">
            <Button variant="outline" onClick={() => setNotFoundBarcode(null)}>
              Dismiss
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Out of Stock Dialog */}
      <OutOfStockWarningDialog
        isOpen={activeDialog === "outOfStock"}
        onOpenChange={(open) => setActiveDialog(open ? "outOfStock" : null)}
        product={{ 
          ...itemPendingOutStock?.item, 
          stock: itemPendingOutStock?.item?.stock_quantity 
        }}
        availableBatches={[]}
        onConfirm={() => {
          if (itemPendingOutStock?.isUpdate) {
            performUpdateQuantity(itemPendingOutStock.cartItemId, itemPendingOutStock.quantity);
          } else {
            performCartUpdate(itemPendingOutStock.item, itemPendingOutStock.quantity);
          }
          if (itemPendingOutStock?.isFromBarcode) {
            setBarcodeInput("");
            setTimeout(() => {
              document.getElementById("barcode-scanner-input")?.focus();
            }, 50);
          }
          setActiveDialog(null);
          setItemPendingOutStock(null);
        }}
        onBatchSelect={() => {}}
      />
      
      {/* Hold List Dialog */}
      <HoldListDialog 
        isOpen={isHoldListOpen} 
        onOpenChange={setIsHoldListOpen}
        salesData={salesData} 
        isLoadingSales={isLoadingSales}
        onResume={resumeDraftSale}
        onDelete={removeDraftSale} 
      />
    </div>
  );
}
