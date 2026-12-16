import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { 
  Check, 
  Clock, 
  X, 
  AlertCircle, 
  RotateCcw, 
  Info,
  Activity,
  Ban,
  CreditCard,
  Banknote,
  QrCode,
  Wallet,
  History,
  Globe
} from "lucide-react";

/**
 * Universal StatusBadge component for the Financial Workstation.
 * Standardizes business states across Sales, Purchase, and Customer modules.
 * 
 * @param {Object} props
 * @param {string|boolean} props.value - Raw status value from API
 * @param {string} props.className - Custom style overrides
 * @param {string} props.label - Explicit label override
 * @param {boolean} props.showIcon - Whether to display the micro-icon
 */
export function StatusBadge({ value, className, label, showIcon = true }) {
  if (value === undefined || value === null) return null;

  const val = String(value).toLowerCase().trim();
  
  // Define status categories
  const isSuccess = [
    "active", "true", "cleared", "completed", "received", 
    "approved", "success", "paid", "delivered"
  ].includes(val) || value === true;

  const isWarning = [
    "pending", "processing", "partial", "partially paid", 
    "due", "unpaid", "draft", "awaiting"
  ].includes(val);

  const isDanger = [
    "void", "cancelled", "bounced", "destructive", 
    "failed", "failure", "inactive", "revoked", "rejected"
  ].includes(val) || value === false;

  const isInfo = [
    "refunded", "partially refunded", "returned", 
    "shipped", "in transit", "hold"
  ].includes(val);

  // Default styles (Neutral)
  let config = {
    bg: "bg-muted/50",
    text: "text-muted-foreground border-border/60",
    icon: Info,
    label: label || (val.charAt(0).toUpperCase() + val.slice(1))
  };

  if (isSuccess) {
    config = {
      bg: "bg-emerald-500/10 dark:bg-emerald-500/15",
      text: "text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
      icon: val === "active" ? Activity : Check,
      label: label || (val === "true" ? "Active" : val.charAt(0).toUpperCase() + val.slice(1))
    };
  } else if (isWarning) {
    config = {
      bg: "bg-amber-500/10 dark:bg-amber-500/15",
      text: "text-amber-700 dark:text-amber-400 border-amber-500/20",
      icon: Clock,
      label: label || (val === "partial" ? "Partially Paid" : val.charAt(0).toUpperCase() + val.slice(1))
    };
  } else if (isDanger) {
    config = {
      bg: "bg-rose-500/10 dark:bg-rose-500/15",
      text: "text-rose-700 dark:text-rose-400 border-rose-500/20",
      icon: val === "inactive" ? Ban : X,
      label: label || (val === "false" ? "Inactive" : val.charAt(0).toUpperCase() + val.slice(1))
    };
  } else if (isInfo) {
    config = {
      bg: "bg-indigo-500/10 dark:bg-indigo-500/15",
      text: "text-indigo-700 dark:text-indigo-400 border-indigo-500/20",
      icon: val.includes("refund") || val.includes("return") ? RotateCcw : Info,
      label: label || val.charAt(0).toUpperCase() + val.slice(1)
    };
  } else if (val === "cash") {
    config = {
      bg: "bg-emerald-500/10 dark:bg-emerald-500/15",
      text: "text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
      icon: Banknote,
      label: label || "Cash"
    };
  } else if (val === "card") {
    config = {
      bg: "bg-blue-500/10 dark:bg-blue-500/15",
      text: "text-blue-700 dark:text-blue-400 border-blue-500/20",
      icon: CreditCard,
      label: label || "Card"
    };
  } else if (val === "online") {
    config = {
      bg: "bg-violet-500/10 dark:bg-violet-500/15",
      text: "text-violet-700 dark:text-violet-400 border-violet-500/20",
      icon: Globe,
      label: label || "Online"
    };
  } else if (val === "qr") {
    config = {
      bg: "bg-fuchsia-500/10 dark:bg-fuchsia-500/15",
      text: "text-fuchsia-700 dark:text-fuchsia-400 border-fuchsia-500/20",
      icon: QrCode,
      label: label || "QR"
    };
  } else if (val === "wallet") {
    config = {
      bg: "bg-orange-500/10 dark:bg-orange-500/15",
      text: "text-orange-700 dark:text-orange-400 border-orange-500/20",
      icon: Wallet,
      label: label || "Wallet"
    };
  } else if (val === "cheque") {
    config = {
      bg: "bg-cyan-500/10 dark:bg-cyan-500/15",
      text: "text-cyan-700 dark:text-cyan-400 border-cyan-500/20",
      icon: History,
      label: label || "Cheque"
    };
  } else if (val === "koko") {
    config = {
      bg: "bg-teal-500/10 dark:bg-teal-500/15",
      text: "text-teal-700 dark:text-teal-400 border-teal-500/20",
      icon: Wallet,
      label: label || "KoKo / Other"
    };
  } else if (val === "exchange_slip") {
    config = {
      bg: "bg-sky-500/10 dark:bg-sky-500/15",
      text: "text-sky-700 dark:text-sky-400 border-sky-500/20",
      icon: RotateCcw,
      label: label || "Exchange Slip"
    };
  }

  // Handle specific label mapping for business clarity
  if (val === "due") config.label = "Payment Due";
  if (val === "unpaid") config.label = "Unpaid";

  const Icon = config.icon;

  return (
    <Badge 
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium tracking-normal shadow-none transition-colors", 
        config.bg, 
        config.text, 
        className
      )}
    >
      {showIcon && <Icon className="h-3 w-3 shrink-0" />}
      <span>{config.label}</span>
    </Badge>
  );
}
