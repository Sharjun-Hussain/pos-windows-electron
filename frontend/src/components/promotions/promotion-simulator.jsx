"use client";

import {
  CheckCircle2,
  FlaskConical,
  Gift,
  Loader2,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { formatMoney, getPromotionTypeLabel } from "./promotion-constants";

const REASON_LABELS = {
  inactive: "Offer is deactivated / inactive",
  draft: "Campaign is still in draft mode",
  not_started: "Campaign start date is in the future",
  expired: "Campaign has expired",
  day_not_allowed: "Not valid on current weekday",
  outside_time_window: "Outside scheduled happy-hour window",
  channel_not_allowed: "Channel not permitted for this offer",
  branch_mismatch: "Configured for a different branch",
  min_cart_amount_not_met: "Cart minimum spend threshold not met",
  min_qty_not_met: "Minimum in-scope quantity not met",
  min_amount_not_met: "Minimum in-scope spend not met",
  usage_limit_reached: "Promotion redemption limit reached",
  coupon_required: "Missing valid coupon voucher code",
  customer_group_mismatch: "Customer group does not match criteria",
  walk_in_only: "Valid for walk-in retail customers only",
  registered_customers_only: "Requires registered customer profile",
  payment_method_mismatch: "Payment method not eligible for this offer",
  first_order_only: "Applies to customer's first order only",
  wholesale_mismatch: "Wholesale pricing mismatch",
  no_benefit: "Cart items already priced lower than offer",
  superseded_by_better_offer: "Superseded by higher-value winning offer",
  no_matching_items: "No cart items match the target scope",
};

function createMockLine(item, qty = 1) {
  return {
    key: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    itemKey: item?.key || "",
    customName: item?.label || "Custom Item",
    quantity: qty,
    unitPrice: item?.price || 500,
    itemData: item || null,
  };
}

export function PromotionSimulator({
  open,
  onOpenChange,
  items: propItems = [],
  token: propToken,
  accessToken,
  branches: propBranches = [],
  initialBranchId,
  initialCouponCode,
  promotion = null,
}) {
  const { data: session } = useSession();
  const token = propToken || accessToken || session?.accessToken;

  // Catalog items & branches fallback state
  const [loadedItems, setLoadedItems] = useState([]);
  const [loadedBranches, setLoadedBranches] = useState([]);
  const [_loadingCatalog, setLoadingCatalog] = useState(false);

  // Cart & simulation form
  const [lines, setLines] = useState([]);
  const [channel, setChannel] = useState("pos");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [branchId, setBranchId] = useState(initialBranchId || "");
  const [couponCode, setCouponCode] = useState(
    initialCouponCode || promotion?.code || "",
  );
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [itemSearchQuery, _setItemSearchQuery] = useState("");

  const items = useMemo(() => {
    return propItems.length > 0 ? propItems : loadedItems;
  }, [propItems, loadedItems]);

  const branches = useMemo(() => {
    return propBranches.length > 0 ? propBranches : loadedBranches;
  }, [propBranches, loadedBranches]);

  // Load catalog automatically if items were not passed
  useEffect(() => {
    if (!open || !token || propItems.length > 0) return;

    let isMounted = true;
    async function loadMasterData() {
      setLoadingCatalog(true);
      try {
        const [prodRes, branchRes] = await Promise.allSettled([
          fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/active/list`,
            { headers: { Authorization: `Bearer ${token}` } },
          ).then((r) => r.json()),
          fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/branches/active/list`,
            { headers: { Authorization: `Bearer ${token}` } },
          ).then((r) => r.json()),
        ]);

        if (!isMounted) return;

        if (prodRes.status === "fulfilled" && prodRes.value?.data) {
          const mapped = [];
          (prodRes.value.data || []).forEach((prod) => {
            const categoryId =
              prod.main_category_id || prod.main_category?.id || null;
            const brandId = prod.brand_id || prod.brand?.id || null;
            const subCategoryId =
              prod.sub_category_id || prod.sub_category?.id || null;

            if (Array.isArray(prod.variants) && prod.variants.length > 0) {
              prod.variants.forEach((v) => {
                mapped.push({
                  key: `v-${v.id}`,
                  label: `${prod.name} – ${v.name || v.sku || "Default"}`,
                  productId: prod.id,
                  variantId: v.id,
                  categoryId,
                  subCategoryId,
                  brandId,
                  price:
                    Number(v.selling_price || v.price || v.retail_price) || 500,
                });
              });
            } else {
              mapped.push({
                key: `p-${prod.id}`,
                label: prod.name,
                productId: prod.id,
                variantId: null,
                categoryId,
                subCategoryId,
                brandId,
                price:
                  Number(
                    prod.selling_price || prod.price || prod.retail_price,
                  ) || 500,
              });
            }
          });
          setLoadedItems(mapped);
        }

        if (branchRes.status === "fulfilled" && branchRes.value?.data) {
          setLoadedBranches(branchRes.value.data || []);
        }
      } catch (err) {
        console.warn("Failed to load simulator catalog:", err);
      } finally {
        if (isMounted) setLoadingCatalog(false);
      }
    }

    loadMasterData();
    return () => {
      isMounted = false;
    };
  }, [open, token, propItems.length]);

  const itemByKey = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      map.set(item.key, item);
    });
    return map;
  }, [items]);

  // Sync state on modal open or promotion change
  useEffect(() => {
    if (!open) return;

    if (promotion) {
      setCouponCode(promotion.code || "");
    } else if (initialCouponCode) {
      setCouponCode(initialCouponCode);
    }
    if (initialBranchId) {
      setBranchId(initialBranchId);
    }

    // Initialize with a starter line if cart is currently empty
    setLines((prev) => {
      if (prev.length > 0) return prev;
      if (items.length > 0) return [createMockLine(items[0], 2)];
      return [
        {
          key: `line-${Date.now()}`,
          itemKey: "custom-1",
          customName: "Demo Retail Item",
          quantity: 2,
          unitPrice: 1500,
          itemData: null,
        },
      ];
    });
  }, [open, promotion, initialCouponCode, initialBranchId, items]);

  // Cart operations
  const addLine = useCallback(
    (item = null) => {
      const selected = item || items[0];
      setLines((prev) => [
        ...prev,
        createMockLine(selected || { label: "Custom Item", price: 1000 }, 1),
      ]);
    },
    [items],
  );

  const addPresetCart = useCallback(() => {
    if (items.length >= 3) {
      setLines([
        createMockLine(items[0], 2),
        createMockLine(items[1], 1),
        createMockLine(items[2], 3),
      ]);
    } else {
      setLines([
        {
          key: `line-1-${Date.now()}`,
          itemKey: "sample-1",
          customName: "Bakery / Bread Loaf",
          quantity: 2,
          unitPrice: 450,
          itemData: null,
        },
        {
          key: `line-2-${Date.now()}`,
          itemKey: "sample-2",
          customName: "Beverage / Fruit Juice",
          quantity: 1,
          unitPrice: 350,
          itemData: null,
        },
        {
          key: `line-3-${Date.now()}`,
          itemKey: "sample-3",
          customName: "Snacks / Potato Chips",
          quantity: 3,
          unitPrice: 200,
          itemData: null,
        },
      ]);
    }
    toast.success("Loaded demo cart items");
  }, [items]);

  const updateLine = useCallback((key, patch) => {
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  }, []);

  const changeItem = useCallback(
    (key, itemKey) => {
      const item = itemByKey.get(itemKey);
      if (item) {
        updateLine(key, {
          itemKey,
          customName: item.label,
          unitPrice: item.price || 0,
          itemData: item,
        });
      } else {
        updateLine(key, { itemKey });
      }
    },
    [itemByKey, updateLine],
  );

  const removeLine = useCallback((key) => {
    setLines((prev) => prev.filter((line) => line.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setLines([]);
    setResult(null);
  }, []);

  // Compute live subtotal of cart lines before simulation
  const cartSubtotal = useMemo(() => {
    return lines.reduce((acc, line) => {
      const qty = Number(line.quantity) || 0;
      const price = Number(line.unitPrice) || 0;
      return acc + qty * price;
    }, 0);
  }, [lines]);

  const totalUnits = useMemo(() => {
    return lines.reduce((acc, line) => acc + (Number(line.quantity) || 0), 0);
  }, [lines]);

  // Execute Simulation
  const runSimulation = useCallback(async () => {
    if (!token) {
      toast.error("Session token expired or missing");
      return;
    }

    const cart = lines
      .map((line, index) => {
        const item = line.itemData || itemByKey.get(line.itemKey);
        const quantity = Number(line.quantity) || 0;
        const unitPrice = Number(line.unitPrice) || 0;
        if (!(quantity > 0)) return null;

        return {
          lineId: line.key || `line-${index}`,
          productId: item?.productId || `prod-custom-${index}`,
          variantId: item?.variantId || null,
          categoryId: item?.categoryId || null,
          subCategoryId: item?.subCategoryId || null,
          brandId: item?.brandId || null,
          quantity,
          unitPrice,
          amount: unitPrice * quantity,
        };
      })
      .filter(Boolean);

    if (!cart.length) {
      toast.error("Add at least one item to the cart to simulate");
      return;
    }

    setRunning(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/preview`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            branch_id: branchId || null,
            coupon_code: couponCode.trim()
              ? couponCode.trim().toUpperCase()
              : null,
            include_inactive: true,
            cart,
            context: {
              channel,
              paymentMethod,
              branchId: branchId || null,
              coupon_code: couponCode.trim()
                ? couponCode.trim().toUpperCase()
                : null,
            },
          }),
        },
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Simulation failed");
      }

      setResult(data.data || null);
      toast.success("Simulation completed");
    } catch (error) {
      toast.error(error.message || "Simulation failed");
    } finally {
      setRunning(false);
    }
  }, [token, lines, itemByKey, branchId, couponCode, channel, paymentMethod]);

  // Filtered dropdown items for search
  const filteredCatalogItems = useMemo(() => {
    if (!itemSearchQuery.trim()) return items.slice(0, 150);
    const q = itemSearchQuery.toLowerCase();
    return items.filter((i) => i.label.toLowerCase().includes(q)).slice(0, 150);
  }, [items, itemSearchQuery]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl md:max-w-6xl w-[96vw] max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden border-border/80 shadow-2xl">
        {/* Workstation Header */}
        <div className="px-6 py-4 border-b bg-card/80 backdrop-blur-md flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-xs">
              <FlaskConical className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold tracking-tight text-foreground flex items-center gap-2">
                Offer Pricing Simulator
                <Badge
                  variant="outline"
                  className="text-[10px] font-medium border-emerald-500/30 text-emerald-600"
                >
                  Engine v1.0
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Simulate shopping carts against live business rules, BOGO,
                combos, and vouchers.
              </DialogDescription>
            </div>
          </div>

          {promotion && (
            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-1.5 text-xs text-emerald-800 dark:text-emerald-300">
              <Sparkles className="size-3.5 text-emerald-600 shrink-0" />
              <span>
                Testing: <strong>{promotion.name}</strong>
              </span>
              {promotion.code && (
                <Badge
                  variant="secondary"
                  className="font-mono text-[10px] ml-1 bg-background"
                >
                  {promotion.code}
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* 2-Column Responsive Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border/70">
          {/* Left Column: Cart Builder & Context (7 cols) */}
          <div className="lg:col-span-7 p-5 space-y-4 flex flex-col overflow-y-auto">
            {/* Simulation Context Panel */}
            <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <SlidersHorizontal className="size-3.5 text-emerald-600" />
                  Cart Context & Conditions
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Simulates POS environment
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {/* Channel */}
                <div className="space-y-1">
                  <Label className="text-[11px] font-medium text-muted-foreground">
                    Channel
                  </Label>
                  <Select value={channel} onValueChange={setChannel}>
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="text-xs">
                      <SelectItem value="pos">POS / Retail</SelectItem>
                      <SelectItem value="b2b">B2B / Invoices</SelectItem>
                      <SelectItem value="online">Online Web Store</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Payment Method */}
                <div className="space-y-1">
                  <Label className="text-[11px] font-medium text-muted-foreground">
                    Payment Method
                  </Label>
                  <Select
                    value={paymentMethod}
                    onValueChange={setPaymentMethod}
                  >
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="text-xs">
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="card">Card (Visa/Master)</SelectItem>
                      <SelectItem value="online">Online Transfer</SelectItem>
                      <SelectItem value="credit">Customer Credit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Branch */}
                <div className="space-y-1">
                  <Label className="text-[11px] font-medium text-muted-foreground">
                    Branch
                  </Label>
                  <Select
                    value={branchId || "all"}
                    onValueChange={(val) =>
                      setBranchId(val === "all" ? "" : val)
                    }
                  >
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue placeholder="All Branches" />
                    </SelectTrigger>
                    <SelectContent className="text-xs">
                      <SelectItem value="all">All Branches</SelectItem>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Coupon Code */}
                <div className="space-y-1">
                  <Label className="text-[11px] font-medium text-muted-foreground flex items-center justify-between">
                    <span>Coupon Voucher</span>
                    {couponCode && (
                      <span className="text-emerald-600 font-semibold text-[10px]">
                        Active
                      </span>
                    )}
                  </Label>
                  <div className="relative">
                    <Input
                      value={couponCode}
                      className="h-8 text-xs uppercase font-mono font-medium pl-6 bg-background"
                      placeholder="e.g. SAVE20"
                      onChange={(e) =>
                        setCouponCode(e.target.value.toUpperCase())
                      }
                    />
                    <Ticket className="size-3 text-muted-foreground absolute left-2 top-2.5 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>

            {/* Test Cart Lines */}
            <div className="flex-1 flex flex-col space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="size-4 text-emerald-600" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Test Cart Items ({lines.length})
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground"
                    onClick={addPresetCart}
                  >
                    <Sparkles className="size-3 text-amber-500" />
                    Demo Cart
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/10 border-emerald-500/30"
                    onClick={() => addLine()}
                  >
                    <Plus className="size-3" />
                    Add Item
                  </Button>
                  {lines.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-rose-500 hover:text-rose-600"
                      onClick={clearCart}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>

              {/* Cart Table Container */}
              <div className="rounded-xl border border-border/70 overflow-hidden bg-card shadow-xs flex-1 min-h-[220px]">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="h-8 text-[11px] text-muted-foreground">
                      <TableHead className="w-[45%]">Product / Item</TableHead>
                      <TableHead className="w-[20%] text-center">
                        Quantity
                      </TableHead>
                      <TableHead className="w-[20%] text-right">
                        Unit Price
                      </TableHead>
                      <TableHead className="w-[15%] text-right">
                        Line Total
                      </TableHead>
                      <TableHead className="w-[36px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-44 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                            <Package className="size-8 stroke-1 text-muted-foreground/60" />
                            <p className="text-xs font-medium">
                              Your test cart is empty
                            </p>
                            <p className="text-[11px] text-muted-foreground max-w-xs">
                              Click &quot;+ Add Item&quot; or &quot;Demo
                              Cart&quot; to test your promotions.
                            </p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      lines.map((line) => {
                        const lineGross =
                          (Number(line.quantity) || 0) *
                          (Number(line.unitPrice) || 0);

                        return (
                          <TableRow key={line.key} className="h-11">
                            {/* Product Selector */}
                            <TableCell className="p-2">
                              {items.length > 0 ? (
                                <Select
                                  value={line.itemKey}
                                  onValueChange={(val) =>
                                    changeItem(line.key, val)
                                  }
                                >
                                  <SelectTrigger className="h-8 text-xs font-medium bg-background">
                                    <SelectValue placeholder="Select item..." />
                                  </SelectTrigger>
                                  <SelectContent className="max-h-56 text-xs">
                                    {filteredCatalogItems.map((item) => (
                                      <SelectItem
                                        key={item.key}
                                        value={item.key}
                                      >
                                        <div className="flex items-center justify-between gap-4 w-full">
                                          <span className="truncate">
                                            {item.label}
                                          </span>
                                          <span className="tabular-nums text-xs text-muted-foreground">
                                            {formatMoney(item.price)}
                                          </span>
                                        </div>
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Input
                                  value={line.customName}
                                  className="h-8 text-xs bg-background"
                                  placeholder="Item name"
                                  onChange={(e) =>
                                    updateLine(line.key, {
                                      customName: e.target.value,
                                    })
                                  }
                                />
                              )}
                            </TableCell>

                            {/* Quantity */}
                            <TableCell className="p-2">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="size-6 shrink-0"
                                  onClick={() =>
                                    updateLine(line.key, {
                                      quantity: Math.max(
                                        1,
                                        (Number(line.quantity) || 1) - 1,
                                      ),
                                    })
                                  }
                                >
                                  <Minus className="size-2.5" />
                                </Button>
                                <Input
                                  type="number"
                                  min={0.001}
                                  step="1"
                                  value={line.quantity}
                                  className="h-8 w-14 text-center text-xs tabular-nums p-1 bg-background font-medium"
                                  onChange={(e) =>
                                    updateLine(line.key, {
                                      quantity: e.target.value,
                                    })
                                  }
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="size-6 shrink-0"
                                  onClick={() =>
                                    updateLine(line.key, {
                                      quantity:
                                        (Number(line.quantity) || 0) + 1,
                                    })
                                  }
                                >
                                  <Plus className="size-2.5" />
                                </Button>
                              </div>
                            </TableCell>

                            {/* Unit Price */}
                            <TableCell className="p-2 text-right">
                              <Input
                                type="number"
                                min={0}
                                step="10"
                                value={line.unitPrice}
                                className="h-8 text-right text-xs tabular-nums bg-background w-24 ml-auto font-medium"
                                onChange={(e) =>
                                  updateLine(line.key, {
                                    unitPrice: e.target.value,
                                  })
                                }
                              />
                            </TableCell>

                            {/* Line Subtotal */}
                            <TableCell className="p-2 text-right tabular-nums text-[13px] font-medium text-foreground">
                              {formatMoney(lineGross)}
                            </TableCell>

                            {/* Delete Line */}
                            <TableCell className="p-1 text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10"
                                onClick={() => removeLine(line.key)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Cart Footer Bar */}
              {lines.length > 0 && (
                <div className="flex items-center justify-between text-xs px-2 py-1 text-muted-foreground">
                  <span>
                    Total Units:{" "}
                    <strong className="text-foreground">{totalUnits}</strong>
                  </span>
                  <span>
                    Gross Subtotal:{" "}
                    <strong className="text-foreground tabular-nums font-semibold">
                      {formatMoney(cartSubtotal)}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Engine Output & Breakdown (5 cols) */}
          <div className="lg:col-span-5 p-5 bg-muted/15 flex flex-col justify-between space-y-4">
            <div className="space-y-4 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Zap className="size-3.5 text-amber-500" />
                  Simulation Output
                </span>
                {result && (
                  <Badge
                    variant="success"
                    className="text-[10px] px-1.5 py-0 font-medium"
                  >
                    Engine Result Ready
                  </Badge>
                )}
              </div>

              {/* Result Receipt Summary Card */}
              <Card className="border border-border/80 bg-card overflow-hidden shadow-sm">
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Cart Gross Total</span>
                    <span className="tabular-nums text-foreground font-medium">
                      {formatMoney(result ? result.cartGross : cartSubtotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <Gift className="size-3.5" /> Total Offer Discount
                    </span>
                    <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                      {result?.orderPromotionDiscount
                        ? `−${formatMoney(result.orderPromotionDiscount)}`
                        : "0.00"}
                    </span>
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground font-medium">
                        Estimated Customer Pay
                      </p>
                      <p className="text-2xl font-bold tabular-nums tracking-tight text-foreground">
                        {formatMoney(
                          result ? result.netBeforeTax : cartSubtotal,
                        )}
                      </p>
                    </div>

                    {result?.orderPromotionDiscount > 0 && cartSubtotal > 0 && (
                      <Badge className="bg-emerald-600 text-white text-xs px-2 py-0.5 font-semibold tabular-nums">
                        {Math.round(
                          (result.orderPromotionDiscount / result.cartGross) *
                            100,
                        )}
                        % SAVINGS
                      </Badge>
                    )}
                  </div>
                </div>
              </Card>

              {/* Applied Promotions List */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Applied Promotions
                </p>

                {!result ? (
                  <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    Click &quot;Run Simulation&quot; to evaluate active offers.
                  </div>
                ) : (result.appliedPromotions || []).length === 0 ? (
                  <div className="rounded-lg border border-border/70 bg-card p-3.5 text-center text-xs text-muted-foreground">
                    No promotions were eligible for this cart combination.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {result.appliedPromotions.map((promo) => (
                      <div
                        key={promo.id}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                            <span>{promo.name}</span>
                          </div>
                          <p className="text-[11px] text-muted-foreground pl-5">
                            Type: {getPromotionTypeLabel(promo.type)}
                            {promo.free_qty > 0 &&
                              ` · Free Units: ${promo.free_qty}`}
                          </p>
                        </div>
                        <span className="tabular-nums text-sm font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          −{formatMoney(promo.discount_amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Rejected / Near-Miss Reasons */}
              {result?.rejected?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                    <span>
                      Ineligible / Rejected ({result.rejected.length})
                    </span>
                  </p>

                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {result.rejected.map((entry, idx) => (
                      <div
                        key={`${entry.id}-${idx}`}
                        className="rounded-lg border border-border/60 bg-card p-2 text-xs flex items-start gap-2"
                      >
                        <XCircle className="size-3.5 text-rose-500 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-foreground line-clamp-1">
                            {entry.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {(entry.reasons || [])
                              .map((r) => REASON_LABELS[r] || r)
                              .join(" · ")}
                            {entry.details?.missing && (
                              <span className="text-amber-600 dark:text-amber-400 font-medium ml-1">
                                (Need {entry.details.missing} more)
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Run Button Footer */}
            <div className="pt-3 border-t border-border/70 flex items-center justify-between gap-3">
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>

              <Button
                size="default"
                disabled={running || !lines.length}
                onClick={runSimulation}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-5 shadow-sm"
              >
                {running ? (
                  <Loader2 className="size-4 animate-spin mr-1.5" />
                ) : (
                  <Sparkles className="size-4 mr-1.5" />
                )}
                Run Simulation
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
