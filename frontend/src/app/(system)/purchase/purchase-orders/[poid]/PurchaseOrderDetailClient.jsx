"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useReactToPrint } from "react-to-print";
import { toast } from "sonner";
import {
  Printer,
  Download,
  Edit,
  FileText,
  Upload,
  ClipboardCheck,
  Eye,
  FileIcon,
  X,
  Search,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  ChevronRight,
  Copy,
  Mail,
  XCircle,
  Building2,
  User,
  Calendar as CalendarIcon,
  Package,
  Clock,
  Sparkles,
  Phone,
  RefreshCw,
  AlertTriangle,
  FileSpreadsheet,
  Layers,
  Truck,
  Trash2,
  ExternalLink,
  Check,
  MoreHorizontal,
  ChevronDown,
  MapPin,
  Hash,
  Barcode,
} from "lucide-react";

import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AutoFitText } from "@/components/ui/auto-fit-text";
import { PurchaseOrderTemplate } from "@/components/Template/PurchaseOrderTemplate";
import { format } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

// --- API Helpers ---
async function fetchPO(id, token) {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_BASE_URL}/purchase-orders/${id}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!response.ok) throw new Error("Failed to fetch Purchase Order");
  const data = await response.json();
  return data.data;
}

// --- Attachment Item ---
const AttachmentItem = ({ file, onDelete, isDeleting }) => {
  const fileUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL.replace("/api/v1", "")}/${file.file_path.replace("./", "")}`;
  const isImage = file.file_type?.startsWith("image/");

  return (
    <div className="flex items-center justify-between p-3 border border-border/70 rounded-xl bg-card hover:bg-muted/30 transition-all group shadow-2xs">
      <div className="flex items-center gap-3 overflow-hidden min-w-0">
        <div className="h-10 w-10 rounded-lg bg-muted/50 shrink-0 overflow-hidden border border-border flex items-center justify-center">
          {isImage ? (
            <img
              src={fileUrl}
              alt={file.file_name}
              className="h-full w-full object-cover"
            />
          ) : (
            <FileIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground truncate max-w-[150px] sm:max-w-[220px]">
            {file.file_name}
          </p>
          <p className="text-[10px] text-muted-foreground uppercase font-medium">
            {(file.file_size / 1024).toFixed(1)} KB
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {isImage ? (
          <Dialog>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-emerald-600 rounded-lg"
                title="View Full Screen"
              >
                <Eye className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl w-full p-0 overflow-hidden bg-black border-none">
              <div className="relative w-full h-[80vh] flex items-center justify-center">
                <img
                  src={fileUrl}
                  alt={file.file_name}
                  className="max-w-full max-h-full object-contain"
                />
                <DialogClose className="absolute top-4 right-4 bg-card/10 hover:bg-card/20 p-2 rounded-full text-white cursor-pointer">
                  <X className="h-4 w-4" />
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-emerald-600 rounded-lg"
            title="View File"
            onClick={() => window.open(fileUrl, "_blank")}
          >
            <Eye className="h-4 w-4" />
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-emerald-600 rounded-lg"
          title="Download"
          onClick={() => {
            const link = document.createElement("a");
            link.href = fileUrl;
            link.download = file.file_name;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }}
        >
          <Download className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-red-600 rounded-lg"
          title="Delete"
          onClick={() => onDelete(file.id)}
          disabled={isDeleting}
        >
          {isDeleting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}
        </Button>
      </div>
    </div>
  );
};

export default function PurchaseOrderView() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();

  const [isLoading, setIsLoading] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);
  const [poData, setPoData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("items");
  const tabRefs = useRef({});
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0, opacity: 0 });

  const fileInputRef = useRef(null);
  const printComponentRef = useRef();

  // Search State
  const [searchQuery, setSearchQuery] = useState("");

  const handlePrint = useReactToPrint({
    contentRef: printComponentRef,
    documentTitle: poData ? `Purchase_Order_${poData.po_number}` : "PurchaseOrder",
  });

  // Calculate sliding tab indicator position
  useEffect(() => {
    const activeEl = tabRefs.current[activeTab];
    if (activeEl) {
      setIndicatorStyle({
        left: activeEl.offsetLeft,
        width: activeEl.offsetWidth,
        opacity: 1,
      });
    }
  }, [activeTab, poData]);

  // Recalculate on window resize
  useEffect(() => {
    const handleResize = () => {
      const activeEl = tabRefs.current[activeTab];
      if (activeEl) {
        setIndicatorStyle({
          left: activeEl.offsetLeft,
          width: activeEl.offsetWidth,
          opacity: 1,
        });
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [activeTab]);

  // Fetch Data
  const loadPO = async () => {
    if (!session?.accessToken || !params?.poid) return;
    setIsLoading(true);
    try {
      const data = await fetchPO(params.poid, session.accessToken);
      setPoData(data);
    } catch (error) {
      console.error("Error fetching PO:", error);
      toast.error("Failed to load Purchase Order details");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPO();
  }, [params?.poid, session?.accessToken]);

  const handleCopyPO = () => {
    if (copied || !poData?.po_number) return;
    try {
      navigator.clipboard?.writeText(poData.po_number);
    } catch {
      // fallback
    }
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 1800);
  };

  const handleApprove = async () => {
    if (!session?.accessToken || !poData?.id) return;
    setIsActionLoading(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/purchase-orders/${poData.id}/approve`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }
      );
      if (response.ok) {
        toast.success("Purchase Order approved successfully");
        const updated = await fetchPO(poData.id, session.accessToken);
        setPoData(updated);
      } else {
        const err = await response.json();
        toast.error(err.message || "Failed to approve Purchase Order");
      }
    } catch (error) {
      toast.error("An error occurred during approval");
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!session?.accessToken || !poData?.id) return;
    const toastId = toast.loading("Generating Purchase Order PDF...");
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/purchase-orders/${poData.id}/pdf`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }
      );
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `PO-${poData.po_number}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
        toast.success("PDF downloaded successfully", { id: toastId });
      } else {
        toast.error("Failed to generate PDF", { id: toastId });
      }
    } catch (error) {
      toast.error("Error downloading PDF", { id: toastId });
    }
  };

  const handleCancelConfirm = async () => {
    if (!session?.accessToken || !poData?.id) return;
    if (poData.status === "cancelled" || poData.status === "received") {
      toast.error(`Cannot cancel an order that is already ${poData.status}`);
      return;
    }

    setIsActionLoading(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/purchase-orders/${poData.id}/cancel`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }
      );
      if (response.ok) {
        toast.success("Purchase Order cancelled successfully");
        const updated = await fetchPO(poData.id, session.accessToken);
        setPoData(updated);
      } else {
        const err = await response.json();
        toast.error(err.message || "Failed to cancel Purchase Order");
      }
    } catch (error) {
      toast.error("An error occurred during cancellation");
    } finally {
      setIsActionLoading(false);
      setCancelDialogOpen(false);
    }
  };

  const handleEmail = async () => {
    if (!session?.accessToken || !poData?.id) return;

    const emailPromise = fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL}/purchase-orders/${poData.id}/email`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${session.accessToken}` },
      }
    ).then(async (response) => {
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || "Failed to send email");
      }
      return response;
    });

    toast.promise(emailPromise, {
      loading: "Sending Purchase Order to supplier...",
      success: () =>
        `Purchase Order sent to ${poData.supplier?.email || "Supplier"}`,
      error: (err) => err.message || "Error sending email",
    });
  };

  const handleDuplicate = () => {
    router.push(`/purchase/purchase-orders/create?duplicateId=${poData.id}`);
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setIsUploading(true);
    const formData = new FormData();
    files.forEach((file) => {
      formData.append("attachmentFiles", file);
    });

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/purchase-orders/${poData.id}/attachments`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: formData,
        }
      );

      if (response.ok) {
        toast.success("Attachments uploaded successfully");
        const updated = await fetchPO(params.poid, session.accessToken);
        setPoData(updated);
      } else {
        const err = await response.json();
        toast.error(err.message || "Failed to upload attachments");
      }
    } catch (error) {
      toast.error("Error uploading files");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    if (!window.confirm("Are you sure you want to delete this attachment?"))
      return;

    setDeletingAttachmentId(attachmentId);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/purchase-orders/${poData.id}/attachments/${attachmentId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
        }
      );

      if (response.ok) {
        toast.success("Attachment deleted");
        setPoData((prev) => ({
          ...prev,
          attachments: prev.attachments.filter((a) => a.id !== attachmentId),
        }));
      } else {
        const err = await response.json();
        toast.error(err.message || "Failed to delete attachment");
      }
    } catch (error) {
      toast.error("Error deleting attachment");
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  // Filter Items Logic
  const filteredItems = useMemo(() => {
    if (!poData?.items) return [];
    const query = searchQuery.toLowerCase().trim();
    if (!query) return poData.items;

    return poData.items.filter((item) => {
      const productName = item.product?.name || item.name || "";
      const productCode = item.product?.code || "";
      const variantSku = item.variant?.sku || "";
      const variantBarcode = item.variant?.barcode || "";

      return (
        productName.toLowerCase().includes(query) ||
        productCode.toLowerCase().includes(query) ||
        variantSku.toLowerCase().includes(query) ||
        variantBarcode.toLowerCase().includes(query)
      );
    });
  }, [poData?.items, searchQuery]);

  // Quantities & Progress
  const totalQtyOrdered = useMemo(
    () =>
      (poData?.items || []).reduce(
        (sum, item) => sum + Number(item.quantity || 0),
        0
      ),
    [poData?.items]
  );

  const isPoFullyReceived = poData?.status === "received" || poData?.status === "closed";

  const totalQtyReceived = useMemo(() => {
    return (poData?.items || []).reduce((sum, item) => {
      let rec = Number(item.quantity_received || 0);
      if (rec === 0 && isPoFullyReceived) {
        rec = Number(item.quantity || 0);
      }
      return sum + rec;
    }, 0);
  }, [poData?.items, isPoFullyReceived]);

  const receivingProgress = useMemo(() => {
    if (totalQtyOrdered === 0) return 0;
    return Math.min(100, Math.round((totalQtyReceived / totalQtyOrdered) * 100));
  }, [totalQtyOrdered, totalQtyReceived]);

  // Full chronological activity timeline (synthesizing AuditLogs, Direct GRNs, and Returns)
  const fullTimeline = useMemo(() => {
    if (!poData) return [];

    const events = [];

    // 1. Existing backend timeline logs
    if (Array.isArray(poData.timeline)) {
      poData.timeline.forEach((log) => {
        let cleanTitle = log.title || "Order Activity";
        cleanTitle = cleanTitle
          .replace(/^CREATE\s+PurchaseOrder\s*(\(ID:[^)]*\))?/i, "Order Created")
          .replace(/^UPDATE\s+PurchaseOrder\s*(\(ID:[^)]*\))?/i, "Order Updated")
          .replace(/^APPROVE\s+PurchaseOrder\s*(\(ID:[^)]*\))?/i, "Order Approved")
          .replace(/^RECEIVE\s+PurchaseOrder\s*(\(ID:[^)]*\))?/i, "Goods Received")
          .replace(/^CANCEL\s+PurchaseOrder\s*(\(ID:[^)]*\))?/i, "Order Cancelled");

        events.push({
          title: cleanTitle,
          by: log.by || poData.created_by_user?.name || "System Agent",
          dateStr: log.date,
          timestamp: log.date ? new Date(log.date).getTime() : 0,
        });
      });
    }

    // Ensure order creation exists
    const hasOrderCreated = events.some((e) =>
      e.title.toLowerCase().includes("order created") || e.title.toLowerCase().includes("order placed")
    );
    if (!hasOrderCreated) {
      const createdDate = poData.created_at || poData.order_date;
      events.push({
        title: "Order Created",
        by: poData.created_by_user?.name || "System Agent",
        dateStr: createdDate ? format(new Date(createdDate), "MMM dd, yyyy, hh:mm a") : "N/A",
        timestamp: createdDate ? new Date(createdDate).getTime() : 0,
      });
    }

    // 2. Direct GRN / Goods Inward steps
    if (Array.isArray(poData.grns)) {
      poData.grns.forEach((grn) => {
        const dateVal = grn.received_date || grn.created_at;
        events.push({
          title: `Goods Received (${grn.grn_number})`,
          by: grn.received_by_user?.name || poData.created_by_user?.name || "Receiving Clerk",
          dateStr: dateVal ? format(new Date(dateVal), "MMM dd, yyyy, hh:mm a") : "N/A",
          timestamp: dateVal ? new Date(dateVal).getTime() : 0,
        });
      });
    }

    // 3. Purchase Returns steps
    if (Array.isArray(poData.returns)) {
      poData.returns.forEach((ret) => {
        const dateVal = ret.return_date || ret.created_at;
        events.push({
          title: `Return Processed (${ret.return_number})`,
          by: ret.created_by_user?.name || "Inventory Agent",
          dateStr: dateVal ? format(new Date(dateVal), "MMM dd, yyyy, hh:mm a") : "N/A",
          timestamp: dateVal ? new Date(dateVal).getTime() : 0,
        });
      });
    }

    // Sort newest first
    events.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    // Deduplicate any repeated events with exact title and timestamp
    const uniqueEvents = [];
    const seen = new Set();
    for (const ev of events) {
      const key = `${ev.title}-${ev.dateStr}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueEvents.push(ev);
      }
    }

    return uniqueEvents;
  }, [poData]);

  // Loading View
  if (isLoading) {
    return (
      <div className="flex-1 space-y-6 p-4 sm:p-6 md:p-8 bg-background min-h-[90vh]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div>
              <Skeleton className="h-6 w-48 mb-2" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28 rounded-xl" />
            <Skeleton className="h-9 w-24 rounded-xl" />
          </div>
        </div>

        <Card className="border border-border/60 shadow-xs bg-card p-6">
          <Skeleton className="h-6 w-48 mb-6" />
          <div className="space-y-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="flex justify-between items-center py-3 border-b border-border/40"
              >
                <div className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <div className="flex gap-8">
                  <Skeleton className="h-4 w-12" />
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (!poData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4 p-8 text-center">
        <div className="p-4 rounded-2xl bg-muted/60 text-muted-foreground border border-border">
          <Package className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-foreground">Purchase Order Not Found</h2>
          <p className="text-xs text-muted-foreground max-w-sm">
            The requested order could not be located or may have been deleted.
          </p>
        </div>
        <Button
          onClick={() => router.push("/purchase/purchase-orders")}
          variant="outline"
          size="sm"
          className="rounded-xl mt-2"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Purchase Orders
        </Button>
      </div>
    );
  }

  const status = poData.status?.toLowerCase();
  const isPending = status === "pending";
  const isReceived = status === "received";
  const isPartiallyReceived = status === "partially_received";
  const isCancelled = status === "cancelled";
  const canReceive =
    !isCancelled && !isReceived && (status === "approved" || status === "ordered" || isPartiallyReceived);

  return (
    <div className="w-full min-w-0 space-y-5 p-3 sm:p-5 md:p-6 lg:p-8 bg-background font-sans overflow-x-hidden">
      {/* ── Action Header with Pipeline Stages ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-card border border-border/80 rounded-2xl p-4 sm:p-5 shadow-xs">
        {/* Left: Identifier, Badges, Dates */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
                {poData.po_number}
              </h1>

              {/* Seamless Copy Button with inline micro-interaction (Matches SaleDetailSheet) */}
              <button
                type="button"
                onClick={handleCopyPO}
                className={cn(
                  "group relative h-7 px-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border select-none transition-colors duration-200 will-change-transform active:scale-90",
                  copied
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-transparent text-muted-foreground hover:text-foreground border-transparent hover:border-border hover:bg-muted/60"
                )}
                title={copied ? "Copied to clipboard!" : "Copy PO Number"}
              >
                <div className="relative size-3.5 shrink-0">
                  <Copy
                    className={cn(
                      "absolute inset-0 size-3.5 transition-all duration-200 ease-out will-change-transform",
                      copied
                        ? "opacity-0 scale-50 rotate-12"
                        : "opacity-100 scale-100 rotate-0"
                    )}
                  />
                  <Check
                    className={cn(
                      "absolute inset-0 size-3.5 stroke-[2.5] text-emerald-600 dark:text-emerald-400 transition-all duration-200 ease-out will-change-transform",
                      copied
                        ? "opacity-100 scale-100 rotate-0"
                        : "opacity-0 scale-50 -rotate-12"
                    )}
                  />
                </div>
                <span
                  className={cn(
                    "overflow-hidden text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap transition-all duration-200 ease-out",
                    copied ? "max-w-[48px] opacity-100 ml-0.5" : "max-w-0 opacity-0"
                  )}
                >
                  Copied
                </span>
              </button>

              {/* Status Badge */}
              {isReceived && (
                <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-semibold px-2.5 py-0.5 text-xs">
                  Fully Received
                </Badge>
              )}
              {isPartiallyReceived && (
                <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-semibold px-2.5 py-0.5 text-xs">
                  Partially Received ({receivingProgress}%)
                </Badge>
              )}
              {isPending && (
                <Badge className="bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20 font-semibold px-2.5 py-0.5 text-xs">
                  Pending Approval
                </Badge>
              )}
              {status === "ordered" && (
                <Badge className="bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20 font-semibold px-2.5 py-0.5 text-xs">
                  Ordered
                </Badge>
              )}
              {status === "approved" && (
                <Badge className="bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20 font-semibold px-2.5 py-0.5 text-xs">
                  Approved
                </Badge>
              )}
              {isCancelled && (
                <Badge className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 font-semibold px-2.5 py-0.5 text-xs">
                  Cancelled
                </Badge>
              )}
            </div>

            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate flex items-center gap-1.5 flex-wrap">
              <span>
                Ordered:{" "}
                <strong className="font-semibold text-foreground">
                  {poData.order_date
                    ? format(new Date(poData.order_date), "MMM dd, yyyy")
                    : "N/A"}
                </strong>
              </span>
              <span>•</span>
              <span>
                Branch:{" "}
                <strong className="font-semibold text-foreground">
                  {poData.branch?.name || "Main Warehouse"}
                </strong>
              </span>
              {poData.expected_delivery_date && (
                <>
                  <span>•</span>
                  <span>
                    Expected:{" "}
                    <strong className="font-semibold text-foreground">
                      {format(new Date(poData.expected_delivery_date), "MMM dd, yyyy")}
                    </strong>
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Right: Stage Pipeline + Primary Action Buttons */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 w-full lg:w-auto pt-2 lg:pt-0 border-t lg:border-t-0 border-border/60">
          {/* Visual Order Workflow Pipeline */}
          <div className="flex items-center border border-border/80 rounded-xl overflow-hidden bg-muted/40 text-[10px] sm:text-[11px] font-medium shrink-0 shadow-2xs">
            <div
              className={cn(
                "px-2.5 sm:px-3 py-1 flex items-center gap-1 transition-colors",
                isPending
                  ? "bg-sky-600 text-white font-semibold"
                  : "text-muted-foreground"
              )}
            >
              <span>1. Draft / Pending</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div
              className={cn(
                "px-2.5 sm:px-3 py-1 flex items-center gap-1 transition-colors",
                status === "ordered" || status === "approved"
                  ? "bg-emerald-600 text-white font-semibold"
                  : status === "pending" || isCancelled
                  ? "text-muted-foreground/60"
                  : "text-emerald-600 font-semibold"
              )}
            >
              <ChevronRight className="w-3 h-3 -ml-0.5 opacity-60" />
              <span>2. Ordered</span>
            </div>
            <div className="w-[1px] h-4 bg-border/80" />
            <div
              className={cn(
                "px-2.5 sm:px-3 py-1 flex items-center gap-1 transition-colors",
                isReceived
                  ? "bg-emerald-600 text-white font-semibold"
                  : isPartiallyReceived
                  ? "bg-amber-600 text-white font-semibold"
                  : "text-muted-foreground/60"
              )}
            >
              <ChevronRight className="w-3 h-3 -ml-0.5 opacity-60" />
              <span>
                {isReceived
                  ? "3. Received"
                  : isPartiallyReceived
                  ? "3. Partially Rec."
                  : "3. Goods Inward"}
              </span>
            </div>
          </div>

          {/* Action Button Group */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Approve Order (If Pending) */}
            {isPending && (
              <Button
                onClick={handleApprove}
                disabled={isActionLoading}
                size="sm"
                className="h-9 px-3.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs"
              >
                {isActionLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>Approve Order</span>
              </Button>
            )}

            {/* Receive Goods Action */}
            {canReceive && (
              <Link href={`/purchase/grn/${poData.id}`}>
                <Button
                  size="sm"
                  className="h-9 px-3.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs transition-all active:scale-95"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>Receive Goods</span>
                </Button>
              </Link>
            )}

            {/* Print PO */}
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="h-9 px-3 text-xs font-semibold rounded-xl border-border bg-card hover:bg-muted gap-1.5 shadow-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Print PO</span>
            </Button>

            {/* Professional More Actions Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="group h-9 px-3 text-xs font-semibold rounded-xl border-border/80 bg-card hover:bg-muted/60 data-[state=open]:bg-muted data-[state=open]:border-emerald-500/40 gap-1.5 shadow-2xs transition-all duration-200 cursor-pointer"
                >
                  <MoreHorizontal className="size-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
                  <span>More Actions</span>
                  <ChevronDown className="size-3 text-muted-foreground transition-transform duration-200 ease-out group-data-[state=open]:rotate-180" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="w-56 rounded-2xl p-1.5 shadow-xl border-border/80 bg-popover/95 backdrop-blur-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 duration-200"
              >
                {!isCancelled && !isReceived && (
                  <Link href={`/purchase/purchase-orders/${poData.id}/edit`}>
                    <DropdownMenuItem className="cursor-pointer text-xs font-medium rounded-xl px-2.5 py-2 hover:bg-muted/80 focus:bg-muted/80 transition-colors">
                      <Edit className="size-3.5 mr-2 text-muted-foreground" />
                      <span>Edit Order</span>
                    </DropdownMenuItem>
                  </Link>
                )}

                <DropdownMenuItem
                  onClick={handleDownloadPDF}
                  className="cursor-pointer text-xs font-medium rounded-xl px-2.5 py-2 hover:bg-muted/80 focus:bg-muted/80 transition-colors"
                >
                  <Download className="size-3.5 mr-2 text-muted-foreground" />
                  <span>Download PDF</span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={handleDuplicate}
                  className="cursor-pointer text-xs font-medium rounded-xl px-2.5 py-2 hover:bg-muted/80 focus:bg-muted/80 transition-colors"
                >
                  <Copy className="size-3.5 mr-2 text-muted-foreground" />
                  <span>Duplicate PO</span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={handleEmail}
                  className="cursor-pointer text-xs font-medium rounded-xl px-2.5 py-2 hover:bg-muted/80 focus:bg-muted/80 transition-colors"
                >
                  <Mail className="size-3.5 mr-2 text-muted-foreground" />
                  <span>Email to Supplier</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="my-1 bg-border/60" />

                <DropdownMenuItem
                  onClick={() => setCancelDialogOpen(true)}
                  disabled={isCancelled || isReceived}
                  className="cursor-pointer text-xs font-medium text-red-600 focus:text-red-700 focus:bg-red-500/10 rounded-xl px-2.5 py-2 transition-colors disabled:opacity-50"
                >
                  <XCircle className="size-3.5 mr-2 text-red-600" />
                  <span>Cancel Order</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* ── Main Workspace: 2-Column Responsive Layout (Shopify Polaris ratio: 75% main / 25% sidebar) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Column (9 of 12 cols): Order Lines, GRN & Returns */}
        <div className="xl:col-span-8 2xl:col-span-9 space-y-6 min-w-0">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80">
              <div className="relative overflow-visible">
                <TabsList className="bg-transparent h-12 p-0 flex gap-6 sm:gap-8 justify-start rounded-none border-b-0 overflow-visible">
                  <TabsTrigger
                    ref={(el) => (tabRefs.current["items"] = el)}
                    value="items"
                    className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-400 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-colors border-0 text-muted-foreground hover:text-foreground cursor-pointer select-none"
                  >
                    <Package className="size-4" />
                    Order Items
                    {(poData.items?.length || 0) > 0 && (
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-muted text-[10px] font-bold text-muted-foreground border border-border">
                        {poData.items.length}
                      </span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger
                    ref={(el) => (tabRefs.current["grn"] = el)}
                    value="grn"
                    className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-400 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-colors border-0 text-muted-foreground hover:text-foreground cursor-pointer select-none"
                  >
                    <ClipboardCheck className="size-4" />
                    GRN History
                    {(poData.grns?.length || 0) > 0 && (
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-muted text-[10px] font-bold text-muted-foreground border border-border">
                        {poData.grns.length}
                      </span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger
                    ref={(el) => (tabRefs.current["returns"] = el)}
                    value="returns"
                    className="flex items-center gap-2 rounded-none bg-transparent data-[state=active]:bg-transparent data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-400 data-[state=active]:shadow-none font-semibold text-sm h-12 px-0 transition-colors border-0 text-muted-foreground hover:text-foreground cursor-pointer select-none"
                  >
                    <XCircle className="size-4" />
                    Returns
                    {(poData.returns?.length || 0) > 0 && (
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-muted text-[10px] font-bold text-muted-foreground border border-border">
                        {poData.returns.length}
                      </span>
                    )}
                  </TabsTrigger>
                </TabsList>

                {/* Smooth Animated Sliding Indicator Line */}
                <div
                  className="absolute bottom-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full transition-all duration-300 ease-out pointer-events-none"
                  style={{
                    left: `${indicatorStyle.left}px`,
                    width: `${indicatorStyle.width}px`,
                    opacity: indicatorStyle.opacity,
                  }}
                />
              </div>

              {/* In-table SKU / Product search */}
              {activeTab === "items" && (
                <div className="relative w-full sm:w-64 mb-2 sm:mb-0">
                  <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Filter line items..."
                    className="pl-8 h-9 text-xs bg-card border-border/80 rounded-xl"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* ── Tab 1: Line Items ── */}
            <TabsContent
              value="items"
              className="mt-4 focus-visible:outline-hidden animate-in fade-in-50 duration-300 slide-in-from-left-1"
            >
              <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/40 border-b border-border/80">
                      <TableRow className="border-none hover:bg-transparent">
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-muted-foreground min-w-[260px]">
                          Product & Identifiers
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-center w-24">
                          Ordered
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-center w-24">
                          Received
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-right w-28">
                          Unit Cost
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-right w-20">
                          Discount
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-muted-foreground text-right w-32">
                          Total
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-border/50">
                      {filteredItems.length > 0 ? (
                        filteredItems.map((item, idx) => {
                          const qty = Number(item.quantity || 0);
                          let qtyRec = Number(item.quantity_received || 0);
                          if (qtyRec === 0 && isPoFullyReceived) {
                            qtyRec = qty;
                          }
                          const isFullyRec = qtyRec >= qty && qty > 0;
                          const isPartRec = qtyRec > 0 && qtyRec < qty;
                          const skuVal = item.variant?.sku || item.product?.code || item.sku;
                          const barcodeVal = item.variant?.barcode || item.product?.barcode || item.barcode;
                          const discPercent = Number(item.discount_percentage || 0);

                          return (
                            <TableRow
                              key={item.id || idx}
                              className="border-border/50 hover:bg-muted/30 transition-colors"
                            >
                              {/* Product Details */}
                              <TableCell className="py-3 px-4">
                                <div className="space-y-1">
                                  <p className="font-medium text-xs text-foreground/90 leading-snug tracking-tight">
                                    {item.product?.name || item.name || "Unknown Product"}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    {item.variant?.name &&
                                      item.variant.name.toLowerCase() !== "default" && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/80">
                                          <span className="size-1.5 rounded-full bg-indigo-500" />
                                          {item.variant.name}
                                        </span>
                                      )}
                                    {skuVal && (
                                      <span
                                        className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-800 dark:text-sky-300 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/80"
                                        title={`SKU: ${skuVal}`}
                                      >
                                        <Hash className="size-3 text-sky-600 dark:text-sky-400 shrink-0" />
                                        <span>SKU: {skuVal}</span>
                                      </span>
                                    )}
                                    {barcodeVal && (
                                      <span
                                        className="inline-flex items-center gap-1 text-[11px] font-mono text-purple-800 dark:text-purple-300 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/80"
                                        title={`Barcode: ${barcodeVal}`}
                                      >
                                        <Barcode className="size-3 text-purple-600 dark:text-purple-400 shrink-0" />
                                        <span>Bar: {barcodeVal}</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </TableCell>

                              {/* Ordered Qty */}
                              <TableCell className="py-3 px-3 text-center align-middle">
                                <span className="inline-flex items-center justify-center min-w-8 px-2 py-0.5 rounded-md bg-muted/60 text-xs font-semibold text-foreground tabular-nums border border-border/40">
                                  {qty}
                                </span>
                              </TableCell>

                              {/* Received Qty */}
                              <TableCell className="py-3 px-3 text-center align-middle">
                                <span
                                  className={cn(
                                    "inline-flex items-center justify-center min-w-8 px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums border",
                                    isFullyRec
                                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                      : isPartRec
                                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                                      : "bg-muted/30 text-muted-foreground border-border/40"
                                  )}
                                >
                                  {qtyRec}
                                </span>
                              </TableCell>

                              {/* Unit Cost */}
                              <TableCell className="py-3 px-3 text-right align-middle">
                                <span className="text-xs font-medium text-foreground/80 tabular-nums">
                                  {formatCurrency(item.unit_cost || 0)}
                                </span>
                              </TableCell>

                              {/* Discount */}
                              <TableCell className="py-3 px-3 text-right align-middle">
                                <span
                                  className={cn(
                                    "text-xs tabular-nums font-medium",
                                    discPercent > 0
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-muted-foreground/60"
                                  )}
                                >
                                  {discPercent > 0 ? `${discPercent}%` : "—"}
                                </span>
                              </TableCell>

                              {/* Line Total */}
                              <TableCell className="py-3 px-4 text-right align-middle">
                                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  {formatCurrency(item.total_amount || 0)}
                                </span>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                        <TableRow>
                          <TableCell
                            colSpan={6}
                            className="py-12 text-center text-muted-foreground text-xs"
                          >
                            No products found matching "{searchQuery}"
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Subtotal & Grand Total Footer */}
                <div className="p-4 sm:p-5 bg-muted/20 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <FileText className="size-4 text-emerald-600" />
                    <span>
                      Total Units:{" "}
                      <strong className="text-foreground">
                        {totalQtyOrdered.toFixed(0)} ordered
                      </strong>{" "}
                      •{" "}
                      <strong className="text-foreground">
                        {totalQtyReceived.toFixed(0)} received
                      </strong>
                    </span>
                  </div>

                  <div className="w-full sm:w-auto flex flex-col sm:items-end space-y-1">
                    <div className="flex items-center justify-between sm:justify-end gap-6 text-xs text-muted-foreground">
                      <span>Discount:</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        -{formatCurrency(poData.discount_amount || 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-6 text-base font-bold text-foreground">
                      <span>Grand Total:</span>
                      <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(poData.total_amount || 0)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Notes */}
              {poData.notes && (
                <Card className="mt-4 border border-border/80 bg-muted/20 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground mb-2">
                    <FileText className="size-3.5 text-emerald-600" />
                    <span>Terms & Notes</span>
                  </div>
                  <p className="text-xs text-muted-foreground font-medium leading-relaxed italic bg-card p-3 rounded-xl border border-border">
                    "{poData.notes}"
                  </p>
                </Card>
              )}
            </TabsContent>

            {/* ── Tab 2: GRN (Goods Received Note) History ── */}
            <TabsContent
              value="grn"
              className="mt-4 focus-visible:outline-hidden animate-in fade-in-50 duration-300 slide-in-from-left-1"
            >
              <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-xs">
                {poData.grns && poData.grns.length > 0 ? (
                  <Table>
                    <TableHeader className="bg-muted/50 dark:bg-muted/20 border-b border-border/80">
                      <TableRow className="border-none hover:bg-transparent">
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-foreground/80">
                          GRN Number
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-foreground/80">
                          Received Date
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-foreground/80">
                          Status
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-foreground/80 text-right">
                          Action
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-border/60">
                      {poData.grns.map((grn) => (
                        <TableRow
                          key={grn.id}
                          className="border-border/60 hover:bg-muted/30"
                        >
                          <TableCell className="py-3.5 px-4 font-bold text-xs text-emerald-600 dark:text-emerald-400">
                            {grn.grn_number}
                          </TableCell>
                          <TableCell className="py-3.5 px-4 text-xs font-medium text-foreground">
                            {grn.received_date
                              ? format(new Date(grn.received_date), "dd MMM yyyy, hh:mm a")
                              : "-"}
                          </TableCell>
                          <TableCell className="py-3.5 px-4">
                            <Badge
                              variant="outline"
                              className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-semibold"
                            >
                              {grn.status || "Received"}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-3.5 px-4 text-right">
                            <Link href={`/purchase/grn/view/${grn.id}`}>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2.5 text-xs text-emerald-600 font-semibold gap-1 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg"
                              >
                                <Eye className="size-3.5" />
                                <span>View GRN</span>
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="py-12 px-4 text-center space-y-2">
                    <ClipboardCheck className="size-8 text-muted-foreground/40 mx-auto" />
                    <p className="text-xs font-medium text-muted-foreground">
                      No Goods Received Notes (GRN) recorded yet.
                    </p>
                    {canReceive && (
                      <Link href={`/purchase/grn/${poData.id}`}>
                        <Button
                          size="sm"
                          className="mt-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          Create First Inward GRN
                        </Button>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* ── Tab 3: Purchase Returns ── */}
            <TabsContent
              value="returns"
              className="mt-4 focus-visible:outline-hidden animate-in fade-in-50 duration-300 slide-in-from-left-1"
            >
              <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-xs">
                {poData.returns && poData.returns.length > 0 ? (
                  <Table>
                    <TableHeader className="bg-muted/50 dark:bg-muted/20 border-b border-border/80">
                      <TableRow className="border-none hover:bg-transparent">
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-foreground/80">
                          Return #
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-foreground/80">
                          Return Date
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-foreground/80 text-right">
                          Amount
                        </TableHead>
                        <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-foreground/80 text-right">
                          Action
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-border/60">
                      {poData.returns.map((ret) => (
                        <TableRow
                          key={ret.id}
                          className="border-border/60 hover:bg-muted/30"
                        >
                          <TableCell className="py-3.5 px-4 font-bold text-xs text-red-600">
                            {ret.return_number}
                          </TableCell>
                          <TableCell className="py-3.5 px-4 text-xs font-medium text-foreground">
                            {ret.return_date
                              ? format(new Date(ret.return_date), "dd MMM yyyy")
                              : "-"}
                          </TableCell>
                          <TableCell className="py-3.5 px-4 text-xs font-bold text-foreground text-right tabular-nums">
                            {formatCurrency(ret.total_amount || 0)}
                          </TableCell>
                          <TableCell className="py-3.5 px-4 text-right">
                            <Link href={`/purchase/returns/${ret.id}`}>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2.5 text-xs text-red-600 font-semibold gap-1 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                              >
                                <Eye className="size-3.5" />
                                <span>View Return</span>
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="py-12 px-4 text-center space-y-2">
                    <XCircle className="size-8 text-muted-foreground/40 mx-auto" />
                    <p className="text-xs font-medium text-muted-foreground">
                      No purchase return records for this order.
                    </p>
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right Column (Sidebar: 3 of 12 cols / compact width): Supplier, Timeline & Attachments */}
        <div className="xl:col-span-4 2xl:col-span-3 space-y-4 min-w-0">
          {/* Supplier Card (Shopify Polaris Compact Style) */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Building2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Supplier
              </span>
              {poData.supplier?.id && (
                <Link
                  href={`/purchase/suppliers?id=${poData.supplier.id}`}
                  className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-0.5"
                >
                  View Profile <ExternalLink className="size-3" />
                </Link>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <p className="font-bold text-foreground text-sm truncate">
                  {poData.supplier?.name || "Independent Supplier"}
                </p>
                {poData.supplier?.code && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Supplier Code: <strong className="text-foreground">{poData.supplier.code}</strong>
                  </p>
                )}
              </div>

              {poData.supplier?.contact && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                  <User className="size-3 text-muted-foreground/70 shrink-0" />
                  <span>Contact: <strong className="text-foreground">{poData.supplier.contact}</strong></span>
                </p>
              )}

              {poData.supplier?.phone && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                  <Phone className="size-3 text-muted-foreground/70 shrink-0" />
                  <a
                    href={`tel:${poData.supplier.phone}`}
                    className="text-foreground hover:text-emerald-600 hover:underline transition-colors"
                  >
                    {poData.supplier.phone}
                  </a>
                </p>
              )}

              {poData.supplier?.email && (
                <p className="text-muted-foreground flex items-center gap-1.5 text-xs break-all">
                  <Mail className="size-3 text-muted-foreground/70 shrink-0" />
                  <a
                    href={`mailto:${poData.supplier.email}`}
                    className="text-foreground hover:text-emerald-600 hover:underline transition-colors"
                  >
                    {poData.supplier.email}
                  </a>
                </p>
              )}

              {poData.supplier?.address && (
                <p className="text-muted-foreground flex items-start gap-1.5 text-xs">
                  <MapPin className="size-3 text-muted-foreground/70 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{poData.supplier.address}</span>
                </p>
              )}
            </div>
          </div>

          {/* Order Activity Timeline (Shopify Compact Style) */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Clock className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Activity Timeline
              </span>
            </div>

            <div className="relative border-l-2 border-border/70 ml-2 space-y-4 pt-1">
              {fullTimeline.map((event, idx) => (
                <div key={idx} className="relative pl-4">
                  <div
                    className={cn(
                      "absolute -left-[5px] top-1 size-2 rounded-full ring-2 ring-card",
                      idx === 0
                        ? "bg-emerald-600 dark:bg-emerald-400"
                        : "bg-muted-foreground/40"
                    )}
                  />
                  <div className="flex flex-col">
                    <p className="text-xs font-semibold text-foreground leading-snug">
                      {event.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      by <span className="font-medium text-foreground">{event.by}</span> • {event.dateStr}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Attached Files & Invoices (Shopify Compact Style) */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/70">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <FileText className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Attachments
              </span>
              {(poData.attachments?.length || 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-muted text-[10px] font-bold text-muted-foreground border border-border">
                  {poData.attachments.length}
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              {poData.attachments && poData.attachments.length > 0 ? (
                <div className="space-y-2">
                  {poData.attachments.map((file) => (
                    <AttachmentItem
                      key={file.id}
                      file={file}
                      onDelete={handleDeleteAttachment}
                      isDeleting={deletingAttachmentId === file.id}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-2">
                  No receipts or files attached yet.
                </p>
              )}

              <input
                type="file"
                multiple
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".pdf,.jpg,.jpeg,.png"
              />
              <Button
                variant="outline"
                className="w-full border-dashed border hover:bg-emerald-500/10 hover:border-emerald-500/40 text-xs font-semibold h-8 rounded-lg cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin mr-1.5" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="size-3.5 mr-1.5 text-muted-foreground" />
                    Upload Receipt or Invoice
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Cancel Order Confirmation Alert Dialog ── */}
      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent className="rounded-2xl max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-destructive/10 text-destructive rounded-full">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <AlertDialogTitle className="text-base font-bold">
                Cancel Purchase Order?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to cancel{" "}
              <strong className="text-foreground">#{poData.po_number}</strong>?
              This action marks the purchase order as cancelled and cannot be reversed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel
              disabled={isActionLoading}
              className="rounded-xl text-xs h-9"
            >
              Back
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelConfirm}
              disabled={isActionLoading}
              className="bg-destructive hover:bg-destructive/90 text-white rounded-xl text-xs h-9 font-bold"
            >
              {isActionLoading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                "Yes, Cancel Order"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Hidden Print Template ── */}
      <div style={{ display: "none" }}>
        {poData && (
          <PurchaseOrderTemplate ref={printComponentRef} data={poData} />
        )}
      </div>
    </div>
  );
}
