"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowLeftRight,
  Banknote,
  Calculator as CalcIcon,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Eye,
  FileText,
  Gem,
  Lock,
  Maximize,
  Minimize,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  ScanBarcode,
  Search,
  ShoppingCart,
  Sun,
  Tag as TagIcon,
  Trash2,
  UserMinus,
  Wifi,
  WifiOff,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import Calculator from "@/components/pos/components/Calculator";
import { AddCustomerForm } from "@/components/pos/components/CustomerForms";
import { PaymentDialog } from "@/components/pos/components/PosDialogs";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { usePermission } from "@/hooks/use-permission";
import { useBeep } from "@/hooks/use-beep";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { PERMISSIONS } from "@/lib/permissions";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import {
  useGoldApi,
  formatGrams,
  formatPavan,
  calcFineWeight,
  calcGoldValue,
  fetchOrgList,
  printDocumentHtml,
} from "./gold-api";

const PURITY_PRESETS = [
  { purity: 999, label: "24K" },
  { purity: 916, label: "22K" },
  { purity: 750, label: "18K" },
];

const GOLD_PAYMENT_METHODS = ["cash", "card", "online", "qr", "cheque"];
const GOLD_PAYMENT_SETTINGS = {
  enableExtraDiscount: false,
  exchangeEnabled: false,
  defaultPaymentMethod: "cash",
};

const UTILITY_ACTIONS = [
  { label: "Scan Tag", key: "scan", icon: ScanBarcode, color: "text-amber-500", bg: "bg-amber-500/10", shortcut: "F2" },
  { label: "Old Gold", key: "exchange", icon: ArrowLeftRight, color: "text-orange-500", bg: "bg-orange-500/10", shortcut: "F3" },
  { label: "Rate Locks", key: "locks", icon: Lock, color: "text-blue-500", bg: "bg-blue-500/10", shortcut: "F4" },
  { label: "Vault Check", key: "vault", icon: Scale, color: "text-purple-500", bg: "bg-purple-500/10", shortcut: "F6" },
  { label: "Sale List", key: "sales", icon: FileText, color: "text-emerald-500", bg: "bg-emerald-500/10", shortcut: "F7" },
  { label: "Calc", key: "calculator", icon: CalcIcon, color: "text-indigo-500", bg: "bg-indigo-500/10", shortcut: "F8" },
  { label: "Gold Rates", key: "rates", icon: Banknote, color: "text-rose-500", bg: "bg-rose-500/10", shortcut: "F9" },
  { label: "Pay Now", key: "pay", icon: ShoppingCart, color: "text-emerald-600", bg: "bg-emerald-600/15", shortcut: "F10" },
];

const karatLabel = (purity) => {
  const p = Number(purity);
  if (p >= 995) return "24K";
  if (p >= 910 && p <= 925) return "22K";
  if (p >= 745 && p <= 760) return "18K";
  return `${p}`;
};

const EMPTY_MANUAL = {
  description: "",
  hallmark: "",
  gross_weight: "",
  stone_weight: "0",
  purity: 916,
};

const EMPTY_CHECKOUT = {
  customer_id: "",
  rate_lock_id: "",
  seetharam_pct: "0",
  kooli_amount: "0",
  gold_tax_pct: "0",
  charge_tax_pct: "0",
  use_exchange: false,
  ex_gross: "",
  ex_stone: "0",
  ex_purity: 916,
  ex_kalivu: "0",
  use_credit: false,
  credit_mode: "fixed_money",
  installment_count: "4",
  paid_amount: "",
  payment_method: "cash",
};

const Clock = memo(() => {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="hidden md:flex flex-col items-end text-right">
      <p className="text-[11px] font-medium text-foreground leading-tight">
        {format(now, "EEE, MMM d")}
      </p>
      <p className="text-[10px] font-medium text-muted-foreground tabular-nums leading-none">
        {format(now, "hh:mm:ss a")}
      </p>
    </div>
  );
});
Clock.displayName = "Clock";

export default function GoldPos() {
  const { theme, setTheme } = useTheme();
  const { data: session } = useSession();
  const isOnline = useOnlineStatus();
  const { playBeep } = useBeep();
  const { request, branchId, token, ready } = useGoldApi();
  const { hasPermission } = usePermission();
  const { formatCurrency, business } = useAppSettings();
  const canManage = hasPermission(PERMISSIONS.GOLD_MANAGE);

  const scanRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rightTab, setRightTab] = useState("tags"); // 'tags' | 'recent'
  const [activeDialog, setActiveDialog] = useState(null); // 'calculator' | 'pay' | 'sales' | 'locks' | 'vault' | 'rates'
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  // Reference state
  const [ratesByPurity, setRatesByPurity] = useState({});
  const [vaultBalance, setVaultBalance] = useState(null);
  const [tags, setTags] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [locks, setLocks] = useState([]);
  const [recentSales, setRecentSales] = useState([]);

  // Customer popover state (reuses main POS AddCustomerForm)
  const [custOpen, setCustOpen] = useState(false);
  const [custSearch, setCustSearch] = useState("");
  const [custAddOpen, setCustAddOpen] = useState(false);

  // Scanner & tag filter
  const [scanText, setScanText] = useState("");
  const [purityFilter, setPurityFilter] = useState("all");

  // Cart & checkout
  const [cart, setCart] = useState([]);
  const [manual, setManual] = useState(EMPTY_MANUAL);
  const [checkout, setCheckout] = useState(EMPTY_CHECKOUT);
  const [paidTouched, setPaidTouched] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [balRes, tagRes, lockRes, saleRes, ...rateRes] = await Promise.all([
        request(`/ledger/balance${branchId ? `?branch_id=${branchId}` : ""}`).catch(() => null),
        request("/tags?status=available,reserved&limit=200").catch(() => ({ tags: [] })),
        request("/rate-locks?status=locked&limit=100").catch(() => ({ locks: [] })),
        request("/sales?limit=20").catch(() => ({ sales: [] })),
        ...PURITY_PRESETS.map((p) =>
          request(`/rates/current?purity=${p.purity}`)
            .then((r) => [p.purity, r])
            .catch(() => [p.purity, null])
        ),
      ]);
      setVaultBalance(balRes);
      setTags(tagRes.tags || []);
      setLocks(lockRes.locks || []);
      setRecentSales(saleRes.sales || []);
      const rMap = {};
      for (const [p, r] of rateRes) {
        if (r) rMap[p] = r;
      }
      setRatesByPurity(rMap);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, ready]);

  useEffect(() => {
    if (!ready) return;
    loadData();
  }, [ready, loadData]);

  useEffect(() => {
    if (!token) return;
    fetchOrgList(token, "/customers?size=200").then(setCustomers);
  }, [token]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const branchTags = useMemo(
    () =>
      tags.filter(
        (t) =>
          (t.status === "available" || t.status === "reserved") &&
          (!branchId || String(t.branch_id) === String(branchId))
      ),
    [tags, branchId]
  );

  const cartTagIds = useMemo(
    () => new Set(cart.filter((c) => c.tag_id).map((c) => c.tag_id)),
    [cart]
  );

  const filteredTags = useMemo(() => {
    const q = scanText.trim().toLowerCase();
    return branchTags.filter((t) => {
      if (purityFilter !== "all" && Math.round(Number(t.purity)) !== Number(purityFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        String(t.tag_code || "").toLowerCase().includes(q) ||
        String(t.description || "").toLowerCase().includes(q) ||
        String(t.huid || "").toLowerCase().includes(q)
      );
    });
  }, [branchTags, scanText, purityFilter]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c.id) === String(checkout.customer_id)) || null,
    [customers, checkout.customer_id]
  );

  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        String(c.name || "").toLowerCase().includes(q) ||
        String(c.phone || "").includes(q)
    );
  }, [customers, custSearch]);

  const eligibleLocks = useMemo(
    () =>
      locks.filter((l) => {
        if (branchId && String(l.branch_id) !== String(branchId)) return false;
        if (l.customer_id) {
          return (
            Boolean(checkout.customer_id) &&
            String(l.customer_id) === String(checkout.customer_id)
          );
        }
        return true;
      }),
    [locks, branchId, checkout.customer_id]
  );

  const selectedLock = useMemo(
    () => eligibleLocks.find((l) => l.id === checkout.rate_lock_id) || null,
    [eligibleLocks, checkout.rate_lock_id]
  );

  const getRateForPurity = useCallback(
    (purity) => {
      const rounded = Math.round(Number(purity));
      if (ratesByPurity[rounded]) return ratesByPurity[rounded];
      return ratesByPurity[916] || ratesByPurity[999] || ratesByPurity[750] || null;
    },
    [ratesByPurity]
  );

  const primaryPurity = cart.length > 0 ? Number(cart[0].purity) : Number(manual.purity) || 916;
  const effectiveRate = useMemo(() => {
    if (selectedLock) {
      return {
        rate_per_gram: Number(selectedLock.rate_per_gram),
        purity: Number(selectedLock.purity),
        locked: true,
        lock_number: selectedLock.lock_number,
      };
    }
    const r = getRateForPurity(primaryPurity);
    return r
      ? { rate_per_gram: Number(r.rate_per_gram), purity: Number(r.purity), locked: false }
      : null;
  }, [selectedLock, primaryPurity, getRateForPurity]);

  const totals = useMemo(() => {
    const rpg = effectiveRate?.rate_per_gram || 0;
    const rp = effectiveRate?.purity || 0;
    const grossWeight = cart.reduce((s, it) => s + Number(it.gross_weight || 0), 0);
    const stoneWeight = cart.reduce((s, it) => s + Number(it.stone_weight || 0), 0);
    const netGoldWeight = cart.reduce((s, it) => s + Number(it.net_gold_weight || 0), 0);
    const fineWeight = cart.reduce(
      (s, it) => s + calcFineWeight(it.net_gold_weight, it.purity),
      0
    );
    const avgPurity = netGoldWeight > 0 ? (fineWeight / netGoldWeight) * 1000 : 0;
    const goldValue =
      rpg > 0 && rp > 0 ? calcGoldValue(netGoldWeight, avgPurity, rpg, rp) : 0;
    const seethAmount = (goldValue * (Number(checkout.seetharam_pct) || 0)) / 100;
    const kooliAmount = Number(checkout.kooli_amount) || 0;
    const charges = seethAmount + kooliAmount;
    const taxAmount =
      (goldValue * (Number(checkout.gold_tax_pct) || 0)) / 100 +
      (charges * (Number(checkout.charge_tax_pct) || 0)) / 100;
    const grandTotal = goldValue + charges + taxAmount;

    let exchangeValue = 0;
    let exchangeFine = 0;
    if (checkout.use_exchange && Number(checkout.ex_gross) > 0 && rpg > 0 && rp > 0) {
      const exNet = Math.max(0, (Number(checkout.ex_gross) || 0) - (Number(checkout.ex_stone) || 0));
      const exGrossFine = calcFineWeight(exNet, checkout.ex_purity);
      exchangeFine = Math.max(0, exGrossFine - (Number(checkout.ex_kalivu) || 0));
      exchangeValue = Math.min(grandTotal, (exchangeFine * 1000 * rpg) / rp);
    }

    const netDue = Math.max(0, grandTotal - exchangeValue);
    const paid = paidTouched ? Math.max(0, Number(checkout.paid_amount) || 0) : netDue;
    const balanceDue = Math.max(0, netDue - paid);
    const change = Math.max(0, paid - netDue);
    const lockCapExceeded =
      selectedLock &&
      Number(selectedLock.gross_weight) > 0 &&
      grossWeight > Number(selectedLock.gross_weight) + 0.0000005;
    const vaultInsufficient =
      vaultBalance !== null &&
      fineWeight > Number(vaultBalance.weight || 0) + exchangeFine + 0.0000005;

    return {
      grossWeight,
      stoneWeight,
      netGoldWeight,
      fineWeight,
      goldValue,
      charges,
      taxAmount,
      grandTotal,
      exchangeValue,
      netDue,
      paid,
      balanceDue,
      change,
      lockCapExceeded,
      vaultInsufficient,
    };
  }, [cart, checkout, effectiveRate, paidTouched, selectedLock, vaultBalance]);

  const addTagToCart = useCallback(
    (tag) => {
      if (cartTagIds.has(tag.id)) {
        toast.info(`${tag.tag_code} is already on the bill`);
        return;
      }
      playBeep("success");
      setCart((prev) => {
        if (prev.length === 0) {
          setCheckout((c) => ({
            ...c,
            seetharam_pct:
              Number(c.seetharam_pct) === 0 && Number(tag.wastage_pct) > 0
                ? String(tag.wastage_pct)
                : c.seetharam_pct,
            kooli_amount:
              Number(c.kooli_amount) === 0 &&
              tag.making_charge_type === "flat" &&
              Number(tag.making_charge_value) > 0
                ? String(tag.making_charge_value)
                : c.kooli_amount,
          }));
        }
        return [
          ...prev,
          {
            key: `tag-${tag.id}`,
            tag_id: tag.id,
            tag_code: tag.tag_code,
            description: tag.description,
            hallmark: tag.huid || "",
            gross_weight: Number(tag.gross_weight),
            stone_weight: Number(tag.stone_weight) || 0,
            net_gold_weight: Number(tag.net_gold_weight),
            purity: Number(tag.purity),
          },
        ];
      });
      toast.success(`Added ${tag.tag_code}`);
    },
    [cartTagIds, playBeep]
  );

  const handleScanEnter = async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = scanText.trim();
    if (!code) return;
    const local = branchTags.find(
      (t) => String(t.tag_code).toLowerCase() === code.toLowerCase()
    );
    if (local) {
      addTagToCart(local);
      setScanText("");
      return;
    }
    try {
      const res = await request(`/tags/by-code/${encodeURIComponent(code)}`);
      const tag = res?.tag;
      if (!tag || (tag.status !== "available" && tag.status !== "reserved")) {
        toast.error(`Tag ${code} is not available`);
        return;
      }
      if (branchId && String(tag.branch_id) !== String(branchId)) {
        toast.error(`Tag ${code} belongs to another branch`);
        return;
      }
      addTagToCart(tag);
      setScanText("");
    } catch {
      if (filteredTags.length === 1) {
        addTagToCart(filteredTags[0]);
        setScanText("");
      } else {
        toast.error(`No available tag matching "${code}"`);
      }
    }
  };

  const addManualItem = (e) => {
    e.preventDefault();
    const gw = Number(manual.gross_weight) || 0;
    const sw = Number(manual.stone_weight) || 0;
    const purity = Number(manual.purity) || 0;
    if (gw <= 0) return toast.error("Enter gross weight > 0");
    if (sw < 0 || sw >= gw) return toast.error("Stone weight must be less than gross weight");
    if (purity <= 0 || purity > 1000) return toast.error("Purity must be 1–1000");

    playBeep("default");
    setCart((prev) => [
      ...prev,
      {
        key: `man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tag_id: null,
        description: manual.description.trim() || `${karatLabel(purity)} Gold Item`,
        hallmark: manual.hallmark.trim(),
        gross_weight: gw,
        stone_weight: sw,
        net_gold_weight: gw - sw,
        purity,
      },
    ]);
    setManual({ ...EMPTY_MANUAL, purity });
  };

  const resetBill = useCallback(() => {
    setCart([]);
    setCheckout(EMPTY_CHECKOUT);
    setPaidTouched(false);
    setScanText("");
    setActiveDialog(null);
    scanRef.current?.focus();
  }, []);

  const openPayDialog = useCallback(() => {
    if (cart.length === 0) return toast.error("Cart is empty — add gold items first");
    if (!effectiveRate) return toast.error("No active gold rate — set today's rate first");
    if (totals.lockCapExceeded) {
      return toast.error(`Weight exceeds lock cap (${formatGrams(selectedLock.gross_weight)})`);
    }
    setActiveDialog("pay");
  }, [cart.length, effectiveRate, totals.lockCapExceeded, selectedLock]);

  const handleUtilityAction = useCallback(
    (key) => {
      if (key === "scan") {
        scanRef.current?.focus();
        scanRef.current?.select();
      } else if (key === "exchange") {
        setCheckout((prev) => ({ ...prev, use_exchange: !prev.use_exchange }));
      } else if (key === "locks") {
        setActiveDialog("locks");
      } else if (key === "vault") {
        setActiveDialog("vault");
      } else if (key === "sales") {
        setActiveDialog("sales");
      } else if (key === "calculator") {
        setActiveDialog((prev) => (prev === "calculator" ? null : "calculator"));
      } else if (key === "rates") {
        setActiveDialog("rates");
      } else if (key === "pay") {
        openPayDialog();
      }
    },
    [openPayDialog]
  );

  // Main POS keyboard shortcuts (F2, F3, F4, F6, F7, F8, F9, F10, F12)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "F2") { e.preventDefault(); handleUtilityAction("scan"); }
      else if (e.key === "F3") { e.preventDefault(); handleUtilityAction("exchange"); }
      else if (e.key === "F4") { e.preventDefault(); handleUtilityAction("locks"); }
      else if (e.key === "F6") { e.preventDefault(); handleUtilityAction("vault"); }
      else if (e.key === "F7") { e.preventDefault(); handleUtilityAction("sales"); }
      else if (e.key === "F8") { e.preventDefault(); handleUtilityAction("calculator"); }
      else if (e.key === "F9") { e.preventDefault(); handleUtilityAction("rates"); }
      else if (e.key === "F10") { e.preventDefault(); handleUtilityAction("pay"); }
      else if (e.key === "F12") { e.preventDefault(); toggleFullscreen(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUtilityAction, toggleFullscreen]);

  const printSaleReceipt = (data) => {
    const s = data.sale;
    const rows = (data.items || [])
      .map(
        (it) => `<tr>
          <td>${it.item_description || "Gold item"}${it.hallmark ? ` (${it.hallmark})` : ""}</td>
          <td class="r">${formatGrams(it.gross_weight)}</td>
          <td class="r">${Number(it.stone_weight) > 0 ? formatGrams(it.stone_weight) : "—"}</td>
          <td class="r">${formatGrams(it.net_gold_weight ?? it.gross_weight)}</td>
          <td class="r">${it.purity}</td>
          <td class="r">${formatCurrency(it.net_amount)}</td>
        </tr>`
      )
      .join("");
    printDocumentHtml(
      `Invoice ${s.sale_number}`,
      `<h1>Gold Invoice ${s.sale_number}</h1>
       <div class="meta">Date: ${String(s.sale_date).slice(0, 10)} · Rate: ${formatCurrency(s.rate_per_gram)}/g (${s.rate_purity})${s.rate_lock_id ? " · Rate Locked" : ""}</div>
       <table>
         <thead><tr><th>Item</th><th class="r">Gross</th><th class="r">Stone</th><th class="r">Net Gold</th><th class="r">Purity</th><th class="r">Amount</th></tr></thead>
         <tbody>${rows}</tbody>
       </table>
       <div class="summary">
         <div><span>Gold Value</span><span>${formatCurrency(s.gross_value)}</span></div>
         <div><span>Charges (சேதாரம்/கூலி)</span><span>+${formatCurrency(s.total_deduction_amount)}</span></div>
         ${Number(s.tax_amount) > 0 ? `<div><span>Tax</span><span>+${formatCurrency(s.tax_amount)}</span></div>` : ""}
         <div class="total"><span>Invoice Total</span><span>${formatCurrency(s.net_amount)}</span></div>
         ${Number(s.exchange_amount) > 0 ? `<div><span>Old-Gold Exchange</span><span>−${formatCurrency(s.exchange_amount)}</span></div>` : ""}
         <div><span>Paid</span><span>${formatCurrency(s.paid_amount)}</span></div>
       </div>`
    );
  };

  const viewSaleDetail = async (id) => {
    try {
      const data = await request(`/sales/${id}`);
      printSaleReceipt(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const completeSale = async (paymentPayload = null) => {
    if (submitting) return;
    if (!canManage) return toast.error("gold:manage permission required");
    if (!branchId) return toast.error("No branch selected");
    if (cart.length === 0) return toast.error("Add at least one item");

    // Map payload from real main POS PaymentDialog when called via onConfirm
    let effectiveMethod = checkout.payment_method;
    let effectiveReceived = totals.paid;
    let effectivePaid = totals.paid;
    let effectiveUseCredit = checkout.use_credit;
    const shouldPrint = paymentPayload?.shouldPrint !== false;
    if (paymentPayload && Array.isArray(paymentPayload.payments)) {
      const list = paymentPayload.payments;
      const sum = list.reduce((s, p) => s + Number(p.received || 0), 0);
      if (list.length > 0) {
        const m = list[0].method;
        effectiveMethod = m === "online" ? "bank" : m === "qr" ? "upi" : m;
      }
      effectiveReceived = Math.max(0, sum);
      effectivePaid = Math.min(totals.netDue, effectiveReceived);
      if (effectivePaid < totals.netDue - 0.005 && checkout.customer_id) {
        effectiveUseCredit = true;
      }
    }

    const effectiveBalanceDue = Math.max(0, totals.netDue - effectivePaid);
    if (effectiveUseCredit && !checkout.customer_id) {
      return toast.error("Select a customer for credit / installment sales");
    }
    if (effectiveBalanceDue > 0.005 && !effectiveUseCredit) {
      return toast.error("Full payment required for walk-in customers, or select a customer for Gold Credit");
    }

    setSubmitting(true);
    try {
      const charges = [];
      if (Number(checkout.seetharam_pct) > 0) {
        charges.push({
          deduction_type: "setharam",
          label: "சேதாரம்",
          basis: "percent_of_value",
          basis_value: Number(checkout.seetharam_pct),
        });
      }
      if (Number(checkout.kooli_amount) > 0) {
        charges.push({
          deduction_type: "kooli",
          label: "கூலி",
          basis: "flat_amount",
          basis_value: Number(checkout.kooli_amount),
        });
      }

      const paidToSend = Math.min(totals.netDue, Math.max(0, effectivePaid));
      const body = {
        branch_id: branchId,
        ...(checkout.customer_id ? { customer_id: checkout.customer_id } : {}),
        ...(selectedLock ? { rate_lock_id: selectedLock.id } : {}),
        items: cart.map((it) =>
          it.tag_id
            ? { tag_id: it.tag_id }
            : {
                description: it.description,
                ...(it.hallmark ? { hallmark: it.hallmark } : {}),
                gross_weight: Number(it.gross_weight),
                stone_weight: Number(it.stone_weight) || 0,
                purity: Number(it.purity),
              }
        ),
        charges,
        gold_tax_pct: Number(checkout.gold_tax_pct) || 0,
        charge_tax_pct: Number(checkout.charge_tax_pct) || 0,
        ...(checkout.use_exchange && Number(checkout.ex_gross) > 0
          ? {
              exchange: {
                gross_weight: Number(checkout.ex_gross),
                stone_weight: Number(checkout.ex_stone) || 0,
                purity: Number(checkout.ex_purity) || primaryPurity,
                kalivu_weight: Number(checkout.ex_kalivu) || 0,
              },
            }
          : {}),
        paid_amount: Math.round(paidToSend * 100) / 100,
        payment_method: effectiveMethod,
        ...(effectiveUseCredit && effectiveBalanceDue > 0.005
          ? {
              credit: {
                mode: checkout.credit_mode,
                installments: {
                  count: Number(checkout.installment_count) || 4,
                  interval_days: 30,
                },
              },
            }
          : {}),
      };

      const res = await request("/sales", { method: "POST", body });
      const detail = await request(`/sales/${res.sale.id}`).catch(() => ({
        sale: res.sale,
        items: [],
      }));
      playBeep("success");
      setActiveDialog(null);
      if (shouldPrint) {
        setReceipt({
          ...detail,
          creditAccount: res.creditAccount,
          exchangePurchase: res.exchangePurchase,
          change: Math.max(0, effectiveReceived - totals.netDue),
        });
      }
      toast.success(`Sale ${res.sale.sale_number} completed`);
      resetBill();
      loadData();
    } catch (err) {
      playBeep("error");
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-full flex flex-col bg-background overflow-hidden">
      {/* ── Top POS Header (mirrors main PosHeader.jsx, h-[65px]) ─────────── */}
      <header className="h-[65px] shrink-0 px-3 md:px-4 border-b border-border/60 bg-card/95 backdrop-blur-xl flex items-center gap-3 z-50">
        <Button
          variant="outline"
          size="sm"
          asChild
          className="h-10 px-3 rounded-xl shrink-0 bg-slate-100 dark:bg-[#2e3035] hover:bg-slate-200 dark:hover:bg-[#3a3d44] border border-border/50 font-semibold text-xs"
        >
          <Link href="/" title="Back to Dashboard">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back
          </Link>
        </Button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Gem className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="hidden sm:block leading-tight">
            <p className="text-xs font-bold tracking-tight">
              {business?.name || "Gold POS"}
            </p>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              {isOnline ? (
                <Wifi className="h-2.5 w-2.5 text-emerald-500" />
              ) : (
                <WifiOff className="h-2.5 w-2.5 text-rose-500" />
              )}
              <span>{isOnline ? "Live Rate" : "Offline"}</span>
            </div>
          </div>
        </div>

        {/* Global tag barcode / search bar (main POS style) */}
        <div className="relative flex-1 max-w-md">
          <ScanBarcode className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-amber-600 dark:text-amber-400" />
          <Input
            ref={scanRef}
            id="gold-pos-search"
            autoFocus
            value={scanText}
            onChange={(e) => setScanText(e.target.value)}
            onKeyDown={handleScanEnter}
            placeholder="Scan tag barcode / HUID / name (F2)…"
            className="pl-9 pr-9 h-10 rounded-xl bg-muted/40 border-border/50 text-xs"
          />
          <Search className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        </div>

        {/* Customer Combobox (reuses main POS AddCustomerForm) */}
        <div className="hidden lg:block w-56 shrink-0">
          <Popover open={custOpen} onOpenChange={setCustOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                className="h-10 w-full justify-between px-3 rounded-xl bg-card border-border/60"
              >
                <div className="truncate text-left">
                  <p className="text-xs font-medium leading-tight truncate">
                    {selectedCustomer ? selectedCustomer.name : "Walk-in Customer"}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {selectedCustomer?.phone || "Select or add"}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 opacity-40 shrink-0 ml-1" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-64" align="start">
              {custAddOpen ? (
                <div className="p-2">
                  <AddCustomerForm
                    initialName={custSearch}
                    session={session}
                    onCancel={() => setCustAddOpen(false)}
                    onCustomerCreated={(newC) => {
                      setCustomers((prev) => [newC, ...prev]);
                      setCheckout((prev) => ({
                        ...prev,
                        customer_id: newC.id,
                        rate_lock_id: "",
                      }));
                      setCustAddOpen(false);
                      setCustOpen(false);
                    }}
                  />
                </div>
              ) : (
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder="Search customers…"
                    value={custSearch}
                    onValueChange={setCustSearch}
                    className="h-9"
                  />
                  <CommandList>
                    <CommandEmpty className="p-2 text-center text-xs text-muted-foreground">
                      No customer found
                    </CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        onSelect={() => {
                          setCheckout((prev) => ({ ...prev, customer_id: "", rate_lock_id: "" }));
                          setCustOpen(false);
                        }}
                        className="cursor-pointer gap-2"
                      >
                        <UserMinus className="h-3.5 w-3.5 opacity-60" />
                        <span className="text-xs">Walk-in Customer</span>
                        {!checkout.customer_id && <Check className="h-3 w-3 ml-auto" />}
                      </CommandItem>
                      {filteredCustomers.slice(0, 30).map((c) => (
                        <CommandItem
                          key={c.id}
                          onSelect={() => {
                            setCheckout((prev) => ({ ...prev, customer_id: c.id, rate_lock_id: "" }));
                            setCustOpen(false);
                          }}
                          className="cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs truncate">{c.name}</p>
                            {c.phone && <p className="text-[10px] text-muted-foreground">{c.phone}</p>}
                          </div>
                          {String(checkout.customer_id) === String(c.id) && (
                            <Check className="h-3 w-3 ml-auto" />
                          )}
                        </CommandItem>
                      ))}
                      <CommandItem
                        onSelect={() => setCustAddOpen(true)}
                        className="cursor-pointer gap-2 text-emerald-600 font-medium border-t mt-1"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span className="text-xs">New Customer</span>
                      </CommandItem>
                    </CommandGroup>
                  </CommandList>
                </Command>
              )}
            </PopoverContent>
          </Popover>
        </div>

        {/* Live rate mini-pills */}
        <div className="hidden xl:flex items-center gap-1.5 shrink-0">
          {PURITY_PRESETS.map((p) => {
            const r = ratesByPurity[p.purity];
            return (
              <div
                key={p.purity}
                className={cn(
                  "px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1",
                  r
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300"
                    : "bg-muted/40 border-border text-muted-foreground"
                )}
              >
                <span className="font-bold">{p.label}</span>
                <span className="font-semibold">
                  {r ? formatCurrency(r.rate_per_gram) : "—"}
                </span>
              </div>
            );
          })}
        </div>

        {/* Right utility controls */}
        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          <Clock />
          <NotificationDropdown />
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-xl"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-xl"
            onClick={toggleFullscreen}
            title="Fullscreen (F12)"
          >
            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-xl text-xs"
            onClick={resetBill}
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            Reset
          </Button>
        </div>
      </header>

      {/* ── Main Body (Left Cart Table + Right Panel + Fixed UtilitySidebar) ─ */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden pr-24">
        {/* LEFT: Cart Table + Inline Quick Weight Entry (mirrors CartPanel.jsx) */}
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-card border-r border-border/40">
          {/* Quick weight add bar */}
          <form
            onSubmit={addManualItem}
            className="px-4 py-3 border-b bg-muted/20 flex flex-wrap items-end gap-2"
          >
            <div className="flex-1 min-w-[130px]">
              <Label className="text-[10px] text-muted-foreground">Description</Label>
              <Input
                placeholder="e.g. Gold Chain"
                className="h-9 text-xs mt-0.5 bg-background"
                value={manual.description}
                onChange={(e) => setManual({ ...manual, description: e.target.value })}
              />
            </div>
            <div className="w-24">
              <Label className="text-[10px] text-muted-foreground">HUID</Label>
              <Input
                placeholder="Optional"
                className="h-9 text-xs mt-0.5 bg-background"
                value={manual.hallmark}
                onChange={(e) => setManual({ ...manual, hallmark: e.target.value })}
              />
            </div>
            <div className="w-24">
              <Label className="text-[10px] text-muted-foreground">Gross (g)</Label>
              <Input
                type="number"
                min="0.001"
                step="0.001"
                placeholder="0.000"
                className="h-9 text-xs mt-0.5 bg-background font-semibold"
                value={manual.gross_weight}
                onChange={(e) => setManual({ ...manual, gross_weight: e.target.value })}
                required
              />
            </div>
            <div className="w-20">
              <Label className="text-[10px] text-muted-foreground">Stone (g)</Label>
              <Input
                type="number"
                min="0"
                step="0.001"
                className="h-9 text-xs mt-0.5 bg-background"
                value={manual.stone_weight}
                onChange={(e) => setManual({ ...manual, stone_weight: e.target.value })}
              />
            </div>
            <div className="flex items-center gap-1">
              {PURITY_PRESETS.map((p) => (
                <button
                  type="button"
                  key={p.purity}
                  onClick={() => setManual({ ...manual, purity: p.purity })}
                  className={cn(
                    "h-9 px-2.5 rounded-md border text-[11px] font-bold transition-colors",
                    Number(manual.purity) === p.purity
                      ? "bg-amber-500 text-white border-amber-500"
                      : "bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <Button type="submit" size="sm" className="h-9 bg-amber-600 hover:bg-amber-700 text-white">
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
          </form>

          {/* Full-height Cart Table */}
          <div className="flex-1 overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-muted/60 backdrop-blur-sm border-b text-muted-foreground">
                <tr>
                  <th className="py-2.5 px-3 text-left w-8">#</th>
                  <th className="py-2.5 px-3 text-left">Tag / HUID</th>
                  <th className="py-2.5 px-3 text-left">Item Description</th>
                  <th className="py-2.5 px-3 text-right">Gross (g)</th>
                  <th className="py-2.5 px-3 text-right">Stone (g)</th>
                  <th className="py-2.5 px-3 text-right">Net Gold</th>
                  <th className="py-2.5 px-3 text-center">Purity</th>
                  <th className="py-2.5 px-3 text-right">Rate / g</th>
                  <th className="py-2.5 px-3 text-right">Gold Value</th>
                  <th className="py-2.5 px-2 w-9"></th>
                </tr>
              </thead>
              <tbody>
                {cart.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-24 text-center text-muted-foreground">
                      <Gem className="h-10 w-10 mx-auto mb-3 opacity-30 text-amber-500" />
                      <p className="text-sm font-semibold text-foreground">Ready for billing</p>
                      <p className="text-xs mt-1">
                        Scan a gold tag barcode (F2), click a piece on the right, or enter weight above.
                      </p>
                    </td>
                  </tr>
                ) : (
                  cart.map((it, idx) => {
                    const rpg = effectiveRate?.rate_per_gram || 0;
                    const rp = effectiveRate?.purity || 0;
                    const val =
                      rpg > 0 && rp > 0
                        ? calcGoldValue(it.net_gold_weight, it.purity, rpg, rp)
                        : 0;
                    return (
                      <tr key={it.key} className="border-b hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-3 text-muted-foreground">{idx + 1}</td>
                        <td className="py-3 px-3 tabular-nums text-[11px]">
                          {it.tag_code ? (
                            <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300">
                              {it.tag_code}
                            </Badge>
                          ) : (
                            it.hallmark || "—"
                          )}
                        </td>
                        <td className="py-3 px-3 font-medium">{it.description}</td>
                        <td className="py-3 px-3 text-right">{Number(it.gross_weight).toFixed(3)}</td>
                        <td className="py-3 px-3 text-right text-muted-foreground">
                          {Number(it.stone_weight) > 0 ? Number(it.stone_weight).toFixed(3) : "—"}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold">
                          {Number(it.net_gold_weight).toFixed(3)} g
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Badge variant="secondary" className="text-[10px]">
                            {karatLabel(it.purity)} ({it.purity})
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-right text-muted-foreground">
                          {rpg > 0 ? formatCurrency(rpg) : "—"}
                        </td>
                        <td className="py-3 px-3 text-right font-bold">{formatCurrency(val)}</td>
                        <td className="py-3 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => setCart((prev) => prev.filter((x) => x.key !== it.key))}
                            className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Cart Footer Summary Strip */}
          <div className="shrink-0 px-4 py-2.5 border-t bg-muted/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-4">
              <span>Items: <strong>{cart.length}</strong></span>
              <span>Gross: <strong>{formatGrams(totals.grossWeight)}</strong></span>
              <span>Stone: <strong>{formatGrams(totals.stoneWeight)}</strong></span>
              <span>Net Gold: <strong className="text-amber-700 dark:text-amber-300">{formatGrams(totals.netGoldWeight)} ({formatPavan(totals.netGoldWeight)})</strong></span>
              <span>Fine: <strong>{formatGrams(totals.fineWeight)}</strong></span>
            </div>
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <Scale className="h-3.5 w-3.5" />
              <span>Vault: <strong>{vaultBalance ? formatGrams(vaultBalance.weight) : "—"}</strong></span>
            </div>
          </div>
        </div>

        {/* RIGHT: Tagged Pieces / Recent Sales + Checkout Card (mirrors main-page aside) */}
        <aside className="w-full md:w-[36%] lg:w-[31%] flex flex-col h-full bg-muted/5 gap-3 p-3 overflow-hidden">
          {/* Top card: Tagged Pieces / Recent Sales */}
          <div className="flex-1 overflow-hidden bg-card rounded-2xl border border-border/50 shadow-sm flex flex-col">
            <div className="flex items-center justify-between px-3 py-2 border-b gap-2">
              <div className="inline-flex rounded-lg bg-muted/60 p-0.5">
                <button
                  type="button"
                  onClick={() => setRightTab("tags")}
                  className={cn(
                    "px-2.5 py-1 text-[11px] font-semibold rounded-md flex items-center gap-1",
                    rightTab === "tags" ? "bg-background shadow-sm" : "text-muted-foreground"
                  )}
                >
                  <TagIcon className="h-3 w-3" /> Tags ({branchTags.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab("recent")}
                  className={cn(
                    "px-2.5 py-1 text-[11px] font-semibold rounded-md flex items-center gap-1",
                    rightTab === "recent" ? "bg-background shadow-sm" : "text-muted-foreground"
                  )}
                >
                  <FileText className="h-3 w-3" /> Recent
                </button>
              </div>
              {rightTab === "tags" && (
                <div className="flex items-center gap-1">
                  {["all", "999", "916", "750"].map((pf) => (
                    <button
                      type="button"
                      key={pf}
                      onClick={() => setPurityFilter(pf)}
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-bold border",
                        purityFilter === pf
                          ? "bg-amber-500 text-white border-amber-500"
                          : "bg-background text-muted-foreground"
                      )}
                    >
                      {pf === "all" ? "All" : karatLabel(pf)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {rightTab === "tags" ? (
                loading ? (
                  <p className="text-xs text-muted-foreground text-center py-6">Loading tags…</p>
                ) : filteredTags.length === 0 ? (
                  <div className="text-center py-8 text-xs text-muted-foreground">
                    <p>No available tagged pieces.</p>
                    <Link href="/gold/tags" className="underline text-amber-600 mt-1 inline-block">
                      Add Gold Tags
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {filteredTags.map((tag) => {
                      const inCart = cartTagIds.has(tag.id);
                      const r = getRateForPurity(tag.purity);
                      const est = r
                        ? calcGoldValue(tag.net_gold_weight, tag.purity, r.rate_per_gram, r.purity)
                        : null;
                      return (
                        <button
                          type="button"
                          key={tag.id}
                          disabled={inCart}
                          onClick={() => addTagToCart(tag)}
                          className={cn(
                            "text-left rounded-xl border p-2.5 transition-all bg-background",
                            inCart
                              ? "opacity-50 border-emerald-500/40 bg-emerald-500/5"
                              : "hover:border-amber-500/60 hover:shadow-sm"
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-semibold tabular-nums text-amber-600 truncate">
                              {tag.tag_code}
                            </span>
                            <Badge
                              variant="secondary"
                              className={cn(
                                "text-[9px] px-1 py-0",
                                tag.status === "reserved" &&
                                  "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                              )}
                            >
                              {inCart
                                ? "In Bill"
                                : tag.status === "reserved"
                                  ? "On approval"
                                  : karatLabel(tag.purity)}
                            </Badge>
                          </div>
                          <p className="text-xs font-semibold truncate mt-0.5">{tag.description}</p>
                          <div className="flex items-center justify-between mt-1.5 text-[10px]">
                            <span className="text-muted-foreground">
                              {Number(tag.net_gold_weight).toFixed(3)}g
                            </span>
                            <span className="font-bold">
                              {est !== null ? formatCurrency(est) : "—"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : recentSales.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">No recent sales.</p>
              ) : (
                recentSales.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border p-2.5 text-xs bg-background"
                  >
                    <div>
                      <p className="font-semibold">{s.sale_number}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatGrams(s.gross_weight)} · {String(s.sale_date).slice(0, 10)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{formatCurrency(s.net_amount)}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => viewSaleDetail(s.id)}>
                        <Printer className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Bottom Checkout Card (mirrors CheckoutPanel.jsx) */}
          <div className="shrink-0 bg-card rounded-2xl border border-border/50 shadow-sm p-3.5 space-y-2.5">
            <div className="grid grid-cols-4 gap-1.5">
              <div>
                <Label className="text-[10px] text-muted-foreground">சேதாரம் %</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  className="h-8 text-xs mt-0.5"
                  value={checkout.seetharam_pct}
                  onChange={(e) => setCheckout({ ...checkout, seetharam_pct: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">கூலி</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  className="h-8 text-xs mt-0.5"
                  value={checkout.kooli_amount}
                  onChange={(e) => setCheckout({ ...checkout, kooli_amount: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">Gold Tax%</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  className="h-8 text-xs mt-0.5"
                  value={checkout.gold_tax_pct}
                  onChange={(e) => setCheckout({ ...checkout, gold_tax_pct: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">Mk Tax%</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  className="h-8 text-xs mt-0.5"
                  value={checkout.charge_tax_pct}
                  onChange={(e) => setCheckout({ ...checkout, charge_tax_pct: e.target.value })}
                />
              </div>
            </div>

            {selectedLock && (
              <div className="flex items-center justify-between text-[11px] bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1 text-amber-800 dark:text-amber-300">
                <span className="flex items-center gap-1">
                  <Lock className="h-3 w-3" /> {selectedLock.lock_number} @ {formatCurrency(selectedLock.rate_per_gram)}/g
                </span>
                <button
                  type="button"
                  onClick={() => setCheckout({ ...checkout, rate_lock_id: "" })}
                  className="underline text-[10px]"
                >
                  Clear
                </button>
              </div>
            )}

            {checkout.use_exchange && (
              <div className="grid grid-cols-4 gap-1.5 rounded-xl border bg-muted/30 p-2">
                <div>
                  <Label className="text-[9px] text-muted-foreground">Ex.Gross</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.001"
                    className="h-7 text-[11px] bg-background"
                    value={checkout.ex_gross}
                    onChange={(e) => setCheckout({ ...checkout, ex_gross: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[9px] text-muted-foreground">Ex.Stone</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.001"
                    className="h-7 text-[11px] bg-background"
                    value={checkout.ex_stone}
                    onChange={(e) => setCheckout({ ...checkout, ex_stone: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[9px] text-muted-foreground">Purity</Label>
                  <Input
                    type="number"
                    min="1"
                    max="1000"
                    className="h-7 text-[11px] bg-background"
                    value={checkout.ex_purity}
                    onChange={(e) => setCheckout({ ...checkout, ex_purity: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[9px] text-muted-foreground">Kalivu</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.001"
                    className="h-7 text-[11px] bg-background"
                    value={checkout.ex_kalivu}
                    onChange={(e) => setCheckout({ ...checkout, ex_kalivu: e.target.value })}
                  />
                </div>
              </div>
            )}

            {(totals.lockCapExceeded || totals.vaultInsufficient) && (
              <div className="flex items-center gap-1.5 text-[11px] text-destructive bg-destructive/10 border border-destructive/30 rounded-lg px-2.5 py-1">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {totals.lockCapExceeded
                    ? `Exceeds lock cap (${formatGrams(selectedLock.gross_weight)})`
                    : `Insufficient vault metal (${formatGrams(totals.fineWeight)} needed)`}
                </span>
              </div>
            )}

            <div className="space-y-0.5 text-xs pt-1 border-t">
              <div className="flex justify-between text-muted-foreground">
                <span>Gold Value</span>
                <span>{formatCurrency(totals.goldValue)}</span>
              </div>
              {totals.charges > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Charges</span>
                  <span>+{formatCurrency(totals.charges)}</span>
                </div>
              )}
              {totals.taxAmount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax</span>
                  <span>+{formatCurrency(totals.taxAmount)}</span>
                </div>
              )}
              {totals.exchangeValue > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Old-Gold Exchange</span>
                  <span>−{formatCurrency(totals.exchangeValue)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-1">
                <span className="text-sm font-bold">Net Payable</span>
                <span className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatCurrency(totals.netDue)}
                </span>
              </div>
            </div>

            <Button
              type="button"
              onClick={openPayDialog}
              disabled={cart.length === 0 || !canManage}
              className="w-full h-11 text-sm font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl"
            >
              PAY NOW (F10) · {formatCurrency(totals.netDue)}
            </Button>
          </div>
        </aside>
      </div>

      {/* ── Fixed Right UtilitySidebar (exact style of main POS) ─────────── */}
      <aside className="fixed right-0 bottom-0 top-[65px] z-40 w-24 flex flex-col items-center py-2 bg-card/95 backdrop-blur-2xl border-l border-border/40 shadow-[-15px_0_40px_-20px_rgba(0,0,0,0.15)] overflow-y-auto">
        <div className="flex-1 flex flex-col justify-center space-y-4 w-full px-2">
          <TooltipProvider delayDuration={0}>
            {UTILITY_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <div key={action.key} className="flex flex-col items-center gap-0.5 shrink-0">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleUtilityAction(action.key)}
                        className={cn(
                          "h-12 w-12 rounded-2xl transition-all active:scale-90 shadow-sm border border-transparent hover:border-border/50",
                          action.bg,
                          action.color
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="left" sideOffset={12} className="text-xs font-semibold">
                      {action.label} ({action.shortcut})
                    </TooltipContent>
                  </Tooltip>
                  <span className={cn("text-[9px] font-bold uppercase text-center leading-tight", action.color, "opacity-80")}>
                    {action.label}
                  </span>
                  <kbd className="px-1 py-0.5 bg-muted/60 border border-border/40 rounded text-[8px] font-black text-muted-foreground">
                    {action.shortcut}
                  </kbd>
                </div>
              );
            })}
          </TooltipProvider>
        </div>
      </aside>

      {/* ── Calculator (reuses main POS Calculator.jsx) ────────────────────── */}
      {activeDialog === "calculator" && (
        <Calculator onClose={() => setActiveDialog(null)} />
      )}

      {/* ── Real Main POS PaymentDialog ("Finalize sale" — direct reuse) ── */}
      <PaymentDialog
        isOpen={activeDialog === "pay"}
        onOpenChange={(v) => !v && setActiveDialog(null)}
        netTotal={totals.netDue}
        paymentMethods={GOLD_PAYMENT_METHODS}
        allCustomers={customers}
        selectedCustomer={selectedCustomer}
        onSelectCustomer={(c) =>
          setCheckout((prev) => ({ ...prev, customer_id: c?.id || "" }))
        }
        enableMultiplePayments={true}
        settings={GOLD_PAYMENT_SETTINGS}
        onConfirm={(payload) => completeSale(payload)}
        extraContent={
          <div className="space-y-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/60 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Switch
                  id="dlg_credit"
                  checked={checkout.use_credit}
                  onCheckedChange={(v) => setCheckout((prev) => ({ ...prev, use_credit: v }))}
                />
                <Label htmlFor="dlg_credit" className="cursor-pointer font-medium flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                  Convert remaining balance to Gold Credit
                </Label>
              </div>
            </div>
            {checkout.use_credit && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="grid gap-1">
                  <Label className="text-[11px] text-muted-foreground">Credit mode</Label>
                  <Select
                    value={checkout.credit_mode}
                    onValueChange={(v) => setCheckout((prev) => ({ ...prev, credit_mode: v }))}
                  >
                    <SelectTrigger className="h-9 text-xs font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed_money">Fixed Money (LKR)</SelectItem>
                      <SelectItem value="fixed_weight">Fixed Weight (பவுன் / g)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1">
                  <Label className="text-[11px] text-muted-foreground">Installments</Label>
                  <Input
                    type="number"
                    min="1"
                    max="360"
                    placeholder="4"
                    className="h-9 text-xs font-medium tabular-nums"
                    value={checkout.installment_count}
                    onChange={(e) => setCheckout((prev) => ({ ...prev, installment_count: e.target.value }))}
                  />
                </div>
              </div>
            )}
          </div>
        }
      />

      {/* ── Rate Locks Quick Dialog (F4) ───────────────────────────────────── */}
      <Dialog open={activeDialog === "locks"} onOpenChange={(v) => !v && setActiveDialog(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Eligible Rate Locks</DialogTitle>
          </DialogHeader>
          {eligibleLocks.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4">
              No active rate locks for this customer/branch.
            </p>
          ) : (
            <div className="space-y-2">
              {eligibleLocks.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => {
                    setCheckout({ ...checkout, rate_lock_id: l.id });
                    setActiveDialog(null);
                    toast.success(`Applied lock ${l.lock_number}`);
                  }}
                  className="w-full text-left rounded-xl border p-3 hover:border-amber-500/60 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold">{l.lock_number}</p>
                    <p className="text-muted-foreground">
                      {l.purity} · {Number(l.gross_weight) > 0 ? formatGrams(l.gross_weight) : "Open weight"}
                    </p>
                  </div>
                  <span className="font-bold text-amber-600">{formatCurrency(l.rate_per_gram)}/g</span>
                </button>
              ))}
            </div>
          )}
          <Button variant="outline" size="sm" asChild className="mt-2">
            <Link href="/gold/rate-locks">Manage Rate Locks</Link>
          </Button>
        </DialogContent>
      </Dialog>

      {/* ── Vault Balance Quick Dialog (F6) ────────────────────────────────── */}
      <Dialog open={activeDialog === "vault"} onOpenChange={(v) => !v && setActiveDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Vault Gold Balance</DialogTitle>
          </DialogHeader>
          <div className="rounded-xl border bg-muted/40 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fine Metal Held</span>
              <span className="font-bold">{vaultBalance ? formatGrams(vaultBalance.weight) : "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Moving-Avg Value</span>
              <span className="font-bold">{vaultBalance ? formatCurrency(vaultBalance.value) : "—"}</span>
            </div>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/gold/ledger">Open Full Ledger</Link>
          </Button>
        </DialogContent>
      </Dialog>

      {/* ── Sales List Quick Dialog (F7) ───────────────────────────────────── */}
      <Dialog open={activeDialog === "sales"} onOpenChange={(v) => !v && setActiveDialog(null)}>
        <DialogContent className="w-[95vw] max-w-2xl sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Recent Gold Sales</DialogTitle>
          </DialogHeader>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-2">Invoice #</th>
                <th className="py-2 pr-2">Date</th>
                <th className="py-2 pr-2 text-right">Weight</th>
                <th className="py-2 pr-2 text-right">Total</th>
                <th className="py-2 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {recentSales.map((s) => (
                <tr key={s.id} className="border-b last:border-0">
                  <td className="py-2 pr-2 font-semibold">{s.sale_number}</td>
                  <td className="py-2 pr-2">{String(s.sale_date).slice(0, 10)}</td>
                  <td className="py-2 pr-2 text-right">{formatGrams(s.gross_weight)}</td>
                  <td className="py-2 pr-2 text-right font-bold">{formatCurrency(s.net_amount)}</td>
                  <td className="py-2 text-right">
                    <Button variant="ghost" size="sm" onClick={() => viewSaleDetail(s.id)}>
                      <Eye className="h-3.5 w-3.5 mr-1" /> Print
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DialogContent>
      </Dialog>

      {/* ── Gold Rates Quick Dialog (F9) ───────────────────────────────────── */}
      <Dialog open={activeDialog === "rates"} onOpenChange={(v) => !v && setActiveDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Today&apos;s Gold Rates</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {PURITY_PRESETS.map((p) => {
              const r = ratesByPurity[p.purity];
              return (
                <div key={p.purity} className="flex items-center justify-between rounded-xl border p-3 text-sm">
                  <span className="font-bold">{p.label} ({p.purity})</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {r ? `${formatCurrency(r.rate_per_gram)} / g` : "Not set"}
                  </span>
                </div>
              );
            })}
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/gold/rates">Manage Gold Rates</Link>
          </Button>
        </DialogContent>
      </Dialog>

      {/* ── Completed Sale Receipt Modal ───────────────────────────────────── */}
      <Dialog open={!!receipt} onOpenChange={(v) => !v && setReceipt(null)}>
        <DialogContent className="max-w-md">
          {receipt?.sale && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                  Sale {receipt.sale.sale_number} Completed
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="rounded-xl border bg-muted/40 p-3.5 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Invoice Total</span>
                    <span className="font-semibold">{formatCurrency(receipt.sale.net_amount)}</span>
                  </div>
                  {Number(receipt.sale.exchange_amount) > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Old-Gold Exchange</span>
                      <span>−{formatCurrency(receipt.sale.exchange_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Paid</span>
                    <span className="font-semibold">{formatCurrency(receipt.sale.paid_amount)}</span>
                  </div>
                  {receipt.change > 0 && (
                    <div className="flex justify-between text-amber-600 font-bold border-t pt-1">
                      <span>Return Change</span>
                      <span>{formatCurrency(receipt.change)}</span>
                    </div>
                  )}
                  {receipt.creditAccount && (
                    <div className="flex justify-between text-blue-600 border-t pt-1">
                      <span>Credit Account</span>
                      <span className="font-semibold">{receipt.creditAccount.account_number}</span>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => printSaleReceipt(receipt)}>
                    <Printer className="h-4 w-4 mr-2" /> Print Receipt
                  </Button>
                  <Button className="flex-1 bg-amber-600 hover:bg-amber-700 text-white" onClick={() => setReceipt(null)}>
                    New Bill
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
