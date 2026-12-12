"use client";

import {
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  ClipboardList,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Palette,
  Phone,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Save,
  Search,
  Tag,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { InvoiceA4Template } from "@/components/pos/InvoiceA4Template";
import { InvoiceClassicTemplate } from "@/components/pos/InvoiceClassicTemplate";
import { InvoiceModernTemplate } from "@/components/pos/InvoiceModernTemplate";
import { AddCustomerSheet } from "@/components/customers/AddCustomerSheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCurrency } from "@/hooks/useCurrency";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";

// ─── Helpers ────────────────────────────────────────────────────────────────

const DEFAULT_VAT = 15;

const emptyItem = () => ({
  _id: Math.random().toString(36).slice(2) + Date.now().toString(36),
  product_id: null,
  product_name: "",
  product_code: "",
  quantity: 1,
  unit_price: 0,
  vat_percent: DEFAULT_VAT,
  discount_amount: 0,
});

function calcLine(item) {
  const gross =
    (parseFloat(item.unit_price) || 0) * (parseFloat(item.quantity) || 0);
  const disc = parseFloat(item.discount_amount) || 0;
  const taxable = Math.max(0, gross - disc);
  const vat = taxable * ((parseFloat(item.vat_percent) || 0) / 100);
  return { gross, taxable, vat, total: taxable + vat };
}

function buildSaleForPrint({
  docType,
  customer,
  items,
  notes,
  invoiceNo,
  date,
  adjustment = 0,
}) {
  const saleItems = items.map((it) => ({
    product_name: it.product_name,
    product: { name: it.product_name, code: it.product_code },
    quantity: it.quantity,
    unit_price: it.unit_price,
    total_amount: calcLine(it).total,
    tax_amount: calcLine(it).vat,
    discount_amount: it.discount_amount,
  }));

  const subtotal = items.reduce((s, it) => s + calcLine(it).taxable, 0);
  const tax_amount = items.reduce((s, it) => s + calcLine(it).vat, 0);
  const payable_amount = Math.max(0, subtotal + tax_amount + (parseFloat(adjustment) || 0));

  return {
    invoice_number:
      invoiceNo || (docType === "quotation" ? "QUO-DRAFT" : "INV-DRAFT"),
    created_at: date || new Date().toISOString(),
    customer: customer
      ? {
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
          address: customer.address,
          tax_id: customer.tax_id,
        }
      : null,
    items: saleItems,
    total_amount: subtotal,
    tax_amount,
    discount_amount: items.reduce(
      (s, it) => s + (parseFloat(it.discount_amount) || 0),
      0,
    ),
    adjustment: parseFloat(adjustment) || 0,
    payable_amount,
    paid_amount: payable_amount,
    payment_method: "credit",
    doc_type: docType,
    notes,
  };
}

// ─── Product search combobox ─────────────────────────────────────────────────

function ProductSearchCell({ value, code, onSelect, token }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchProducts = useCallback(
    async (q) => {
      if (!q || q.length < 2) {
        setResults([]);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products?search=${encodeURIComponent(q)}&size=20`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const json = await res.json();
        const arr =
          json.data?.rows || json.data?.data || json.data || json || [];
        setResults(Array.isArray(arr) ? arr : []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "w-full text-left px-2.5 py-1.5 rounded-md border text-sm transition-all duration-150 flex items-center justify-between group",
            value
              ? "bg-transparent border-transparent hover:border-border/80 hover:bg-muted/30 text-foreground font-medium"
              : "border-dashed border-border/80 hover:border-primary/50 hover:bg-primary/5 text-muted-foreground",
          )}
        >
          <div className="flex flex-col min-w-0 pr-2">
            <span className="truncate">
              {value ||
                t("invoice_builder.search_product") ||
                "Select item / service..."}
            </span>
            {code && (
              <span className="text-[10px] text-muted-foreground font-mono">
                {code}
              </span>
            )}
          </div>
          <ChevronsUpDown className="w-3.5 h-3.5 shrink-0 opacity-40 group-hover:opacity-80 transition-opacity" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-0 shadow-xl border-border/80"
        align="start"
      >
        <Command>
          <CommandInput
            placeholder={
              t("invoice_builder.search_product") || "Search products..."
            }
            value={search}
            onValueChange={(v) => {
              setSearch(v);
              fetchProducts(v);
            }}
          />
          <CommandList>
            {loading && (
              <div className="flex items-center justify-center py-4 text-muted-foreground text-xs gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />{" "}
                {t("common.loading") || "Searching catalog..."}
              </div>
            )}
            <CommandEmpty className="py-4 text-center text-muted-foreground text-xs">
              {search.length < 2
                ? t("invoice_builder.type_at_least") ||
                  "Type at least 2 characters"
                : t("invoice_builder.no_products_found") || "No items found"}
            </CommandEmpty>
            <CommandGroup heading="Catalog Products">
              {results.map((p) => (
                <CommandItem
                  key={p.id}
                  value={p.name}
                  onSelect={() => {
                    onSelect(p);
                    setOpen(false);
                    setSearch("");
                  }}
                  className="cursor-pointer py-2 px-3 text-xs flex items-center justify-between"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-foreground truncate">
                      {p.name}
                    </span>
                    {p.code && (
                      <span className="text-[10px] text-muted-foreground font-mono mt-0.5">
                        {p.code}
                      </span>
                    )}
                  </div>
                  <Check
                    className={cn(
                      "ml-2 h-3.5 w-3.5 text-primary shrink-0",
                      value === p.name ? "opacity-100" : "opacity-0",
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ─── Customer search combobox ─────────────────────────────────────────────────

function CustomerSearch({ value, onChange, onAddNew, token }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchCustomers = useCallback(
    async (q) => {
      if (!q || q.length < 2) {
        setResults([]);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers?search=${encodeURIComponent(q)}&size=15`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const json = await res.json();
        const arr =
          json.data?.rows || json.data?.data || json.data || json || [];
        setResults(Array.isArray(arr) ? arr : []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="w-full justify-between h-9 text-xs font-normal border-border/70 bg-background/80 hover:bg-muted/30 hover:border-primary/40 transition-all duration-150"
        >
          {value ? (
            <span className="flex items-center gap-2 truncate">
              <User className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="font-medium text-foreground truncate">
                {value.name}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground flex items-center gap-2">
              <Search className="w-3.5 h-3.5 shrink-0 opacity-60" />{" "}
              {t("invoice_builder.search_customer") ||
                "Search or assign customer..."}
            </span>
          )}
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-50 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-0 shadow-xl border-border/80"
        align="start"
      >
        <Command>
          <CommandInput
            placeholder={
              t("invoice_builder.search_customer") ||
              "Search customer name, phone..."
            }
            value={search}
            onValueChange={(v) => {
              setSearch(v);
              fetchCustomers(v);
            }}
          />
          <CommandList>
            {loading && (
              <div className="flex items-center justify-center py-4 text-muted-foreground text-xs gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />{" "}
                {t("common.loading") || "Searching customers..."}
              </div>
            )}
            <CommandEmpty className="py-4 px-3 text-center text-muted-foreground text-xs space-y-2">
              <p>
                {search.length < 2
                  ? t("invoice_builder.type_at_least") ||
                    "Type at least 2 characters"
                  : t("invoice_builder.no_customer_selected") ||
                    "No customer found"}
              </p>
              {onAddNew && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setOpen(false);
                    onAddNew();
                  }}
                  className="h-7 text-xs w-full gap-1.5 text-primary border-primary/30 hover:bg-primary/10"
                >
                  <UserPlus className="w-3 h-3" /> Create "{search || "New Customer"}"
                </Button>
              )}
            </CommandEmpty>
            {results.length > 0 && (
              <CommandGroup heading="Existing Customers">
                {results.map((c) => (
                  <CommandItem
                    key={c.id}
                    value={c.name}
                    onSelect={() => {
                      onChange(c);
                      setOpen(false);
                      setSearch("");
                    }}
                    className="cursor-pointer py-2 px-3 text-xs"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">
                        {c.name}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {c.phone || c.email || "No contact"}
                      </span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function DirectInvoiceBuilder() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const { formatCurrency } = useCurrency();
  const { t } = useTranslation();
  const { useModularSettings } = useSettings();
  const { data: invoiceRes } = useModularSettings("invoice_builder");
  const invoiceSettings = invoiceRes?.data || {};

  // document mode
  const [docType, setDocType] = useState("invoice"); // "quotation" | "invoice"
  const [design, setDesign] = useState("Standard"); // "Standard" | "Classic" | "Modern"

  // Allow deep-linking straight into quotation mode (e.g. from Sales Orders).
  useEffect(() => {
    const type = new URLSearchParams(window.location.search).get("type");
    if (type === "quotation" || type === "invoice") setDocType(type);
  }, []);

  // customer
  const [customer, setCustomer] = useState(null);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);

  // line items
  const [items, setItems] = useState([emptyItem()]);

  // meta
  const [notes, setNotes] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("unpaid");
  const [paymentTerms, setPaymentTerms] = useState("Net 30");
  const [adjustment, setAdjustment] = useState("");

  // state
  const [saving, setSaving] = useState(false);
  const [savedSaleId, setSavedSaleId] = useState(null);
  const [converting, setConverting] = useState(false);

  // print ref
  const printRef = useRef(null);

  // ── print ──
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle:
      docType === "quotation"
        ? t("invoice_builder.quotation") || "Quotation"
        : t("invoice_builder.tax_invoice") || "Tax_Invoice",
  });

  // ── totals ──
  const grossSubtotal = items.reduce((s, it) => s + calcLine(it).gross, 0);
  const totalDiscount = items.reduce(
    (s, it) => s + (parseFloat(it.discount_amount) || 0),
    0,
  );
  const subtotal = items.reduce((s, it) => s + calcLine(it).taxable, 0);
  const totalVat = items.reduce((s, it) => s + calcLine(it).vat, 0);
  const numericAdjustment = parseFloat(adjustment) || 0;
  const rawGrandTotal = subtotal + totalVat;
  const grandTotal = Math.max(0, rawGrandTotal + numericAdjustment);

  // ── item helpers ──
  const updateItem = (id, field, value) => {
    setItems((prev) =>
      prev.map((it) => (it._id === id ? { ...it, [field]: value } : it)),
    );
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((it) => it._id !== id));
  };

  const addItem = () => setItems((prev) => [...prev, emptyItem()]);

  const handleProductSelect = (id, product) => {
    let price = 0;
    if (product.variants && product.variants.length > 0) {
      price =
        product.variants[0].price || product.variants[0].retail_price || 0;
    } else {
      price = product.price || 0;
    }

    setItems((prev) =>
      prev.map((it) =>
        it._id === id
          ? {
              ...it,
              product_id: product.id,
              product_name: product.name,
              product_code: product.code || "",
              unit_price: parseFloat(price),
            }
          : it,
      ),
    );
  };

  // ── save ──
  const handleSave = async () => {
    if (!items.some((it) => it.product_id)) {
      toast.error(
        t("invoice_builder.error_no_product") ||
          "Add at least one product before saving.",
      );
      return;
    }
    setSaving(true);
    try {
      const payload = {
        customer_id: customer?.id || null,
        source: docType === "quotation" ? "quotation" : "invoice",
        status: docType === "quotation" ? "draft" : "completed",
        notes,
        payment_terms:
          paymentStatus === "paid" ? "Due on receipt" : paymentTerms,
        payment_method: paymentStatus === "paid" ? "cash" : "credit",
        paid_amount: paymentStatus === "paid" ? grandTotal : 0,
        payments:
          paymentStatus === "paid"
            ? [{ payment_method: "cash", amount: grandTotal }]
            : [],
        items: items
          .filter((it) => it.product_id)
          .map((it) => ({
            product_id: it.product_id,
            quantity: parseFloat(it.quantity) || 1,
            unit_price: parseFloat(it.unit_price) || 0,
            discount_amount: parseFloat(it.discount_amount) || 0,
          })),
        payable_amount: grandTotal,
        adjustment: numericAdjustment,
      };

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Failed to save");
      setSavedSaleId(json.data?.id);
      toast.success(
        docType === "quotation"
          ? t("invoice_builder.quotation_saved") ||
              "Quotation saved successfully"
          : t("invoice_builder.invoice_created") ||
              "Invoice created successfully",
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── convert quotation → sales order (Order-to-Cash B2B pipeline) ──
  const [convertingToSO, setConvertingToSO] = useState(false);
  const handleConvertToSalesOrder = async () => {
    if (!savedSaleId) return;
    setConvertingToSO(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales-orders/convert-quotation/${savedSaleId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );
      const json = await res.json();
      if (!res.ok)
        throw new Error(json.message || "Conversion to Sales Order failed");
      toast.success(
        `Quotation converted to Sales Order: ${json.data?.order_number}`,
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setConvertingToSO(false);
    }
  };

  // ── convert quotation → invoice ──
  const handleConvert = async () => {
    if (!savedSaleId) return;
    setConverting(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/sales/${savedSaleId}/convert`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Conversion failed");
      toast.success(
        `${t("invoice_builder.success_converted") || "Quotation converted! Invoice:"} ${json.data?.invoice_number}`,
      );
      setDocType("invoice");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setConverting(false);
    }
  };

  // ── reset ──
  const handleReset = () => {
    setItems([emptyItem()]);
    setCustomer(null);
    setNotes("");
    setAdjustment("");
    setPaymentTerms("Net 30");
    setSavedSaleId(null);
    setPaymentStatus("unpaid");
    toast.info("Invoice builder reset");
  };

  const printSale = buildSaleForPrint({
    docType,
    customer,
    items,
    notes,
    adjustment: numericAdjustment,
    invoiceNo: null,
    date: new Date().toISOString(),
  });

  return (
    <div className="h-full flex flex-col bg-background text-foreground select-none overflow-hidden">
      {/* ── Top Bar: Header & Controls ─────────────────────────── */}
      <header className="border-b border-border/70 bg-card/60 backdrop-blur-md px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shrink-0 transition-colors">
        {/* Title & Badge */}
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary border border-primary/20 shadow-xs">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-semibold text-sm tracking-tight text-foreground">
                {t("invoice_builder.title") || "Invoice Builder"}
              </h1>
              <Badge
                variant="outline"
                className="text-[10px] font-normal px-1.5 py-0 border-border/60 text-muted-foreground uppercase"
              >
                {docType}
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {t("invoice_builder.description") ||
                "Draft, calculate, and issue invoices or quotations"}
            </p>
          </div>
        </div>

        {/* Document Type Segmented Pill */}
        <div className="flex items-center p-1 rounded-lg bg-muted/60 border border-border/60">
          <button
            type="button"
            onClick={() => setDocType("quotation")}
            className={cn(
              "px-3.5 py-1 rounded-md text-xs font-medium transition-all duration-200",
              docType === "quotation"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t("invoice_builder.quotation") || "Quotation"}
          </button>
          <button
            type="button"
            onClick={() => setDocType("invoice")}
            className={cn(
              "px-3.5 py-1 rounded-md text-xs font-medium transition-all duration-200",
              docType === "invoice"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t("invoice_builder.tax_invoice") || "Tax Invoice"}
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {savedSaleId && docType === "quotation" && (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs font-medium border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 gap-1.5 shadow-xs"
                onClick={handleConvertToSalesOrder}
                disabled={convertingToSO}
              >
                {convertingToSO ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ClipboardList className="w-3.5 h-3.5" />
                )}
                <span>Convert to Sales Order</span>
              </Button>
              <Button
                size="sm"
                className="h-8 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
                onClick={handleConvert}
                disabled={converting}
              >
                {converting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
                <span>
                  {t("invoice_builder.convert_to_invoice") ||
                    "Convert to Invoice"}
                </span>
              </Button>
            </>
          )}

          <Button
            size="sm"
            className="h-8 text-xs font-medium gap-1.5 shadow-xs"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {docType === "quotation"
                ? t("invoice_builder.save_quotation") || "Save Quotation"
                : t("invoice_builder.save_invoice") || "Create Invoice"}
            </span>
          </Button>
        </div>
      </header>

      {/* ── Main Canvas (Split View: Line Items + Live Summary) ───────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left/Center Workspace: Items Table */}
        <div className="flex-1 flex flex-col min-h-0 bg-background overflow-hidden border-r border-border/70">
          {/* Table Header Controls */}
          <div className="px-6 py-2.5 border-b border-border/60 bg-muted/20 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Line Items
              </span>
              <Badge
                variant="secondary"
                className="h-5 px-1.5 text-[10px] font-medium border-border/60"
              >
                {items.length} {items.length === 1 ? "Row" : "Rows"}
              </Badge>
            </div>

            <button
              type="button"
              onClick={addItem}
              className="text-[12px] font-medium text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add item row</span>
            </button>
          </div>

          {/* Interactive Line-items Table */}
          <div className="flex-1 overflow-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-muted/40 backdrop-blur-md z-10 border-b border-border/60">
                <tr className="text-[11px] font-medium text-muted-foreground">
                  <th className="text-center py-2.5 px-3 w-10">#</th>
                  <th className="text-left py-2.5 px-3">
                    {t("invoice_builder.product_description") ||
                      "Item / Service Description"}
                  </th>
                  <th className="text-center py-2.5 px-2 w-20">
                    {t("invoice_builder.qty") || "Qty"}
                  </th>
                  <th className="text-right py-2.5 px-2 w-28">
                    {t("invoice_builder.unit_price") || "Unit Price"}
                  </th>
                  <th className="text-right py-2.5 px-2 w-24">
                    {t("invoice_builder.discount") || "Disc (Rs)"}
                  </th>
                  <th className="text-center py-2.5 px-2 w-20">
                    {t("invoice_builder.vat_percent") || "VAT %"}
                  </th>
                  <th className="text-right py-2.5 px-4 w-32">
                    {t("invoice_builder.line_total") || "Amount"}
                  </th>
                  <th className="py-2.5 px-3 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {items.map((item, idx) => {
                  const line = calcLine(item);
                  return (
                    <tr
                      key={item._id}
                      className="group transition-colors duration-150 hover:bg-muted/20"
                    >
                      <td className="text-center py-2.5 px-3 text-muted-foreground font-mono text-[11px]">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3">
                        <ProductSearchCell
                          value={item.product_name}
                          code={item.product_code}
                          onSelect={(p) => handleProductSelect(item._id, p)}
                          token={token}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          type="number"
                          min={0}
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item._id, "quantity", e.target.value)
                          }
                          className="h-8 text-center text-xs tabular-nums border-border/60 focus:border-primary"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.unit_price}
                          onChange={(e) =>
                            updateItem(item._id, "unit_price", e.target.value)
                          }
                          className="h-8 text-right text-xs tabular-nums border-border/60 focus:border-primary"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.discount_amount}
                          onChange={(e) =>
                            updateItem(
                              item._id,
                              "discount_amount",
                              e.target.value,
                            )
                          }
                          className="h-8 text-right text-xs tabular-nums border-border/60 focus:border-primary"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={item.vat_percent}
                          onChange={(e) =>
                            updateItem(item._id, "vat_percent", e.target.value)
                          }
                          className="h-8 text-center text-xs tabular-nums border-border/60 focus:border-primary"
                        />
                      </td>
                      <td className="py-2 px-4 text-right font-medium text-[12px] tabular-nums text-foreground">
                        {formatCurrency(line.total)}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => removeItem(item._id)}
                          className="p-1 rounded text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-20 disabled:pointer-events-none"
                          disabled={items.length === 1}
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Quick Add Button Banner */}
            <div className="p-4 border-t border-dashed border-border/60">
              <button
                type="button"
                onClick={addItem}
                className="w-full flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground bg-muted/20 hover:bg-muted/40 border border-border/60 hover:border-border transition-all duration-150 rounded-lg py-2.5"
              >
                <Plus className="w-3.5 h-3.5 text-primary" />
                <span>
                  {t("invoice_builder.add_another_line") ||
                    "Add another line item"}
                </span>
              </button>
            </div>
          </div>

          {/* Sticky Bottom Note Bar */}
          <div className="border-t border-border/70 bg-card/40 px-6 py-2.5 flex items-center gap-3 shrink-0">
            <span className="text-[11px] font-medium text-muted-foreground shrink-0 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Notes / Terms:
            </span>
            <input
              type="text"
              placeholder={
                t("invoice_builder.notes_placeholder") ||
                "Add public invoice notes, payment terms, delivery instructions..."
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/50 border-none outline-none shadow-none h-7"
            />
          </div>
        </div>

        {/* Right Sidebar: Customer & Financial Summary */}
        <aside className="w-[340px] flex flex-col min-h-0 bg-muted/10 shrink-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Bill-To Customer Card */}
            <div className="rounded-xl border border-border/70 bg-card p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-border/50">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-primary" /> Client Details
                </span>
                {!customer ? (
                  <button
                    type="button"
                    onClick={() => setAddCustomerOpen(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium text-primary bg-primary/10 hover:bg-primary/20 border border-primary/20 hover:border-primary/40 transition-all duration-150 cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>New Customer</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCustomer(null)}
                    className="text-[11px] text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>

              {!customer ? (
                <div className="space-y-3 pt-1">
                  <CustomerSearch
                    value={customer}
                    onChange={setCustomer}
                    onAddNew={() => setAddCustomerOpen(true)}
                    token={token}
                  />
                  <div className="p-3 rounded-lg border border-dashed border-border/60 bg-muted/15 text-center">
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      No customer attached. Invoice will be recorded as general walk-in sale.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs pt-1">
                  <div>
                    <p className="font-semibold text-sm text-foreground">
                      {customer.name}
                    </p>
                    {customer.customer_group && (
                      <span className="text-[10px] text-muted-foreground">
                        Group: {customer.customer_group}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-muted-foreground">
                    {customer.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                        <span>{customer.phone}</span>
                      </div>
                    )}
                    {customer.email && (
                      <div className="flex items-center gap-2 truncate">
                        <Mail className="w-3 h-3 text-muted-foreground/70 shrink-0" />
                        <span className="truncate">{customer.email}</span>
                      </div>
                    )}
                    {customer.address && (
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3 h-3 text-muted-foreground/70 shrink-0 mt-0.5" />
                        <span className="leading-tight">
                          {customer.address}
                        </span>
                      </div>
                    )}
                  </div>

                  {customer.tax_number && (
                    <div className="pt-2 border-t border-border/40">
                      <span className="text-[10px] font-medium text-muted-foreground block">
                        VAT / Tax ID
                      </span>
                      <span className="font-mono text-xs text-foreground">
                        {customer.tax_number}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Financial Summary Bento Box */}
            <div className="rounded-xl border border-border/70 bg-card p-4 space-y-3.5 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-primary" /> Calculation
                Summary
              </span>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Gross Subtotal</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatCurrency(grossSubtotal)}
                  </span>
                </div>

                {totalDiscount > 0 && (
                  <div className="flex justify-between items-center text-rose-500">
                    <span className="flex items-center gap-1">
                      <Tag className="w-3 h-3" /> Discount
                    </span>
                    <span className="font-medium tabular-nums">
                      -{formatCurrency(totalDiscount)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Taxable Base</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatCurrency(subtotal)}
                  </span>
                </div>

                <div className="flex justify-between items-center text-muted-foreground">
                  <span>VAT ({DEFAULT_VAT}%)</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatCurrency(totalVat)}
                  </span>
                </div>

                {/* Round Off / Adjustment Row */}
                <div className="pt-1 space-y-1">
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span className="flex items-center gap-1">
                      Adjustment / Round Off
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        step="any"
                        placeholder="0.00"
                        value={adjustment}
                        onChange={(e) => setAdjustment(e.target.value)}
                        className="h-6 w-24 text-right text-xs font-mono px-1.5 py-0 border-border/70 bg-background"
                      />
                    </div>
                  </div>

                  {rawGrandTotal > 0 && (
                    <div className="flex items-center justify-end gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          const nearest1000 = Math.floor(rawGrandTotal / 1000) * 1000;
                          const diff = nearest1000 - rawGrandTotal;
                          setAdjustment(diff.toFixed(2));
                        }}
                        className="px-1.5 py-0.5 rounded bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Trim down to nearest 1,000"
                      >
                        Trim 1,000s
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nearestWhole = Math.round(rawGrandTotal) - rawGrandTotal;
                          setAdjustment(nearestWhole.toFixed(2));
                        }}
                        className="px-1.5 py-0.5 rounded bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Round to nearest whole number"
                      >
                        Round Whole
                      </button>
                      {numericAdjustment !== 0 && (
                        <button
                          type="button"
                          onClick={() => setAdjustment("")}
                          className="px-1.5 py-0.5 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors"
                          title="Clear adjustment"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="h-px bg-border/60 my-1" />

                <div className="flex justify-between items-baseline pt-1">
                  <span className="text-xs font-semibold text-foreground uppercase tracking-wide">
                    Grand Total
                  </span>
                  <div className="text-right">
                    <span className="text-lg font-bold tabular-nums text-foreground tracking-tight block">
                      {formatCurrency(grandTotal)}
                    </span>
                    {numericAdjustment !== 0 && (
                      <span className="text-[10px] text-muted-foreground font-mono block">
                        (Raw: {formatCurrency(rawGrandTotal)})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {savedSaleId && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Document saved successfully</span>
                </div>
              )}
            </div>

            {/* Payment & Terms Settings */}
            <div className="rounded-xl border border-border/70 bg-card p-4 space-y-3.5 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pb-2 border-b border-border/50">
                <Receipt className="w-3.5 h-3.5 text-primary" /> Invoice Conditions
              </span>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Payment Status
                  </label>
                  <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                    <SelectTrigger className="h-8 text-xs border-border/70 bg-background/80 hover:bg-muted/30">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unpaid" className="text-xs">
                        Unpaid (Credit Ledger)
                      </SelectItem>
                      <SelectItem value="paid" className="text-xs">
                        Paid in Full (Cash)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {paymentStatus !== "paid" && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Payment Terms
                    </label>
                    <Select value={paymentTerms} onValueChange={setPaymentTerms}>
                      <SelectTrigger className="h-8 text-xs border-border/70 bg-background/80 hover:bg-muted/30">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Due on receipt" className="text-xs">
                          Due on receipt
                        </SelectItem>
                        <SelectItem value="Net 7" className="text-xs">
                          Net 7 days
                        </SelectItem>
                        <SelectItem value="Net 15" className="text-xs">
                          Net 15 days
                        </SelectItem>
                        <SelectItem value="Net 30" className="text-xs">
                          Net 30 days
                        </SelectItem>
                        <SelectItem value="Net 60" className="text-xs">
                          Net 60 days
                        </SelectItem>
                        <SelectItem value="Net 90" className="text-xs">
                          Net 90 days
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* ── Hidden Print Rendering Engine ────────────────────────── */}
      <div style={{ position: "absolute", left: "-9999px", top: 0 }}>
        <div ref={printRef}>
          {design === "Classic" ? (
            <InvoiceClassicTemplate
              sale={printSale}
              settings={{
                ...invoiceSettings,
                showLogo: true,
                showFooter: true,
                showTax: true,
                showDiscount: true,
                showCustomer: true,
              }}
              business={session?.user?.business}
              branch={session?.user?.branch}
            />
          ) : design === "Modern" ? (
            <InvoiceModernTemplate
              sale={printSale}
              settings={{
                ...invoiceSettings,
                showLogo: true,
                showFooter: true,
                showTax: true,
                showDiscount: true,
                showCustomer: true,
              }}
              business={session?.user?.business}
              branch={session?.user?.branch}
            />
          ) : (
            <InvoiceA4Template
              sale={printSale}
              settings={{
                ...invoiceSettings,
                showLogo: true,
                showFooter: true,
                showTax: true,
                showDiscount: true,
                showCustomer: true,
              }}
              business={session?.user?.business}
              branch={session?.user?.branch}
            />
          )}
        </div>
      </div>

      {/* Quick Customer Creation Modal */}
      <AddCustomerSheet
        open={addCustomerOpen}
        onOpenChange={setAddCustomerOpen}
        onAdd={(newCustomer) => {
          setCustomer(newCustomer);
          toast.success(`Customer "${newCustomer?.name}" attached to invoice`);
        }}
        defaultSource="Invoice Builder"
      />
    </div>
  );
}
