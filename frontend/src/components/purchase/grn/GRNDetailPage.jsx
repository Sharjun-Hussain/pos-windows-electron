"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { format } from "@/lib/date-utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  FileText,
  Paperclip,
  Upload,
  Eye,
  X,
  FileIcon,
  Loader2,
  Package,
  Printer,
  Download,
  CheckCircle2,
  User,
  CalendarIcon,
  Building2,
  Settings2,
  Hash,
  Barcode,
  Copy,
  Check,
  ExternalLink,
  ChevronRight,
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Separator } from "@/components/ui/separator";
import { useReactToPrint } from "react-to-print";
import { GRNPrintTemplate } from "@/components/Template/GRNPrintTemplate";
import { Dialog, DialogContent, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// --- HELPER: Attachment Item ---
const AttachmentItem = ({ file, onDelete, isDeleting }) => {
  const fileUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL.replace('/api/v1', '')}/${file.file_path.replace('./', '')}`;
  const isImage = file.file_type?.startsWith("image/");

  return (
    <div className="flex items-center justify-between p-3 border rounded-lg bg-card hover:bg-muted/30 transition-colors group">
      <div className="flex items-center gap-3 overflow-hidden">
        <div className="h-10 w-10 rounded bg-muted/40 shrink-0 overflow-hidden border flex items-center justify-center">
          {isImage ? (
            <img
              src={fileUrl}
              alt={file.file_name}
              className="h-full w-full object-cover"
            />
          ) : (
            <FileIcon className="h-5 w-5 text-emerald-500" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate max-w-[150px]">
            {file.file_name}
          </p>
          <p className="text-[10px] text-muted-foreground uppercase">{(file.file_size / 1024).toFixed(1)} KB</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        {isImage ? (
          <Dialog>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground/50 hover:text-emerald-500"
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
                <DialogClose className="absolute top-4 right-4 bg-card/10 hover:bg-card/20 p-2 rounded-full text-white">
                  <X className="h-4 w-4" />
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground/50 hover:text-emerald-500"
            onClick={() => window.open(fileUrl, "_blank")}
          >
            <Eye className="h-4 w-4" />
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground/50 hover:text-emerald-500"
          onClick={() => {
            const link = document.createElement('a');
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
          className="h-8 w-8 text-muted-foreground/50 hover:text-red-500"
          onClick={() => onDelete(file.id)}
          disabled={isDeleting}
        >
          {isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
};

export default function GRNDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const [grn, setGrn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);
  const [copied, setCopied] = useState(false);
  const printRef = useRef();
  const fileInputRef = useRef();

  const handleCopyGRN = () => {
    if (copied || !grn?.grn_number) return;
    try {
      navigator.clipboard?.writeText(grn.grn_number);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const [columns, setColumns] = useState({
    mrp: false,
    wholesale: false,
    selling: false,
    previous_stock: true,
    total_stock: true,
  });
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const saved = localStorage.getItem("grnDetailColumns");
    if (saved) {
      try {
        setColumns(JSON.parse(saved));
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem("grnDetailColumns", JSON.stringify(columns));
    }
  }, [columns, isMounted]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: grn ? `GRN-${grn.grn_number}` : "GRN Receipt",
  });

  useEffect(() => {
    async function fetchGRNDetails() {
      if (!params.id || !session?.accessToken) {
        if (params.id === undefined || session?.accessToken === undefined) {
          // Still initializing
        } else {
          setLoading(false);
        }
        return;
      }
      try {
        setLoading(true);
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/grn/${params.id}`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        const result = await response.json();
        if (result.status === "success") {
          setGrn(result.data);
        } else {
          toast.error(result.message || "Failed to load GRN details");
        }
      } catch (error) {
        console.error("Failed to fetch GRN", error);
        toast.error("An error occurred");
      } finally {
        setLoading(false);
      }
    }
    fetchGRNDetails();
  }, [params.id, session]);

  if (loading) {
    return (
      <div className="p-6 space-y-6 bg-background min-h-screen">
        {/* GRN Record Header Skeleton */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-4">
            <Skeleton className="h-10 w-10 rounded-md" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-9 w-24 rounded-md" />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          {/* Main Details Skeleton */}
          <div className="xl:col-span-3 space-y-6">
            <Card className="border border-border/60 shadow-sm rounded-xl overflow-hidden">
              <CardHeader className="bg-card border-b border-border/60 px-6 py-5">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-12 w-12 rounded-lg" />
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-6 w-32" />
                        <Skeleton className="h-5 w-20 rounded-md" />
                      </div>
                      <Skeleton className="h-4 w-48" />
                    </div>
                  </div>
                  <div className="text-right space-y-2 flex flex-col items-end">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-7 w-32" />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="w-full">
                  <div className="flex justify-between px-6 py-4 border-b border-border/60 bg-muted/10">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex justify-between items-center px-6 py-4 border-b border-border/50">
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-40" />
                        <div className="flex gap-2">
                          <Skeleton className="h-4 w-16 rounded-md" />
                          <Skeleton className="h-4 w-24 rounded-md" />
                        </div>
                      </div>
                      <Skeleton className="h-5 w-8" />
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-5 w-24" />
                    </div>
                  ))}
                </div>
                <div className="p-6 bg-muted/20">
                  <div className="flex justify-between items-center bg-background p-5 rounded-xl border border-border shadow-sm">
                    <div className="flex items-center gap-4">
                      <Skeleton className="h-10 w-10 rounded-lg" />
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-48" />
                      </div>
                    </div>
                    <div className="flex flex-col items-end space-y-2">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-6 w-32" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar Skeleton */}
          <div className="space-y-6">
            {/* Details Card */}
            <Card className="border border-border/60 shadow-sm bg-background rounded-xl">
              <CardContent className="p-6 space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i}>
                    <div className="flex items-center gap-4">
                      <Skeleton className="h-10 w-10 rounded-md" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-4 w-3/4" />
                      </div>
                    </div>
                    {i < 2 && <Separator className="my-4 bg-border/60" />}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Badges Card */}
            <Card className="border border-border/60 shadow-sm bg-background rounded-xl">
              <CardContent className="p-6 space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i}>
                    <div className="flex justify-between items-center">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-5 w-20 rounded-md" />
                    </div>
                    {i < 2 && <Separator className="my-4 bg-border/60" />}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Attachments Card */}
            <Card className="border border-border/60 shadow-sm bg-background rounded-xl">
              <CardHeader className="p-4 pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <Skeleton className="h-24 w-full rounded-lg border-2 border-dashed" />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (!grn) {
    return (
      <div className="p-6 text-center py-20 bg-background min-h-screen">
        <h1 className="text-2xl font-bold text-foreground/90">GRN Not Found</h1>
        <Button variant="link" className="mt-4" onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }



  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setIsUploading(true);
    const formData = new FormData();
    files.forEach(file => {
      formData.append('attachmentFiles', file);
    });

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/grn/${grn.id}/attachments`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        toast.success("Attachments uploaded successfully");
        setGrn(prev => ({
          ...prev,
          attachments: [...(prev.attachments || []), ...result.data]
        }));
      } else {
        const err = await response.json();
        toast.error(err.message || "Failed to upload attachments");
      }
    } catch (error) {
      toast.error("Error uploading files");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    if (!window.confirm("Are you sure you want to delete this attachment?")) return;

    setDeletingAttachmentId(attachmentId);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/suppliers/grn/${grn.id}/attachments/${attachmentId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.accessToken}`
        }
      });

      if (response.ok) {
        toast.success("Attachment deleted");
        setGrn(prev => ({
          ...prev,
          attachments: prev.attachments.filter(a => a.id !== attachmentId)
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

  return (
    <div className="p-4 sm:p-6 space-y-6 bg-background min-h-screen print:p-0 print:bg-card">
      {/* ── SHOPIFY-STYLE COMPACT HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5 print:hidden">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
            <Package className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-foreground font-mono tracking-tight">
                {grn.grn_number}
              </h1>

              {/* Copy Micro-interaction */}
              <button
                onClick={handleCopyGRN}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium transition-all duration-200 cursor-pointer border select-none",
                  copied
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground border-border/60"
                )}
                title="Copy GRN Number"
              >
                {copied ? (
                  <>
                    <Check className="size-3 text-emerald-600 dark:text-emerald-400 animate-in zoom-in-50 duration-150" />
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Copied
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3 opacity-70" />
                    <span className="text-[11px]">Copy</span>
                  </>
                )}
              </button>

              <Badge
                variant="outline"
                className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-semibold text-xs px-2.5 py-0.5 rounded-md shadow-none"
              >
                Received
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Received on {format(new Date(grn.received_date), "MMM dd, yyyy")}
              {grn.branch?.name && ` • Branch: ${grn.branch.name}`}
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2">
          {grn.purchase_order && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/purchase/purchase-orders/${grn.purchase_order.id}`)}
              className="gap-1.5 text-xs h-9 border-border/80 hover:bg-muted/50"
            >
              <ExternalLink className="size-3.5" />
              View PO
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="gap-1.5 text-xs h-9 border-border/80 hover:bg-muted/50"
          >
            <Printer className="size-3.5" />
            Print Receipt
          </Button>
        </div>
      </div>

      {/* Hidden GRN Print Template */}
      <div className="hidden">
        <GRNPrintTemplate ref={printRef} data={grn} columns={columns} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Details (Shopify 9-column workspace) */}
        <div className="xl:col-span-8 2xl:col-span-9 space-y-6 min-w-0">
          <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-border/80 bg-muted/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="size-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-xs font-semibold text-foreground">
                  Received Items ({grn.items?.length || 0})
                </h3>
              </div>

              {isMounted && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-7 text-xs border-border/80 hover:bg-muted/50">
                      <Settings2 className="size-3.5 mr-1.5" />
                      Columns
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 text-xs">
                    <DropdownMenuLabel className="text-xs font-semibold">Toggle Columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem
                      checked={columns.previous_stock}
                      onCheckedChange={(c) => setColumns(prev => ({ ...prev, previous_stock: c }))}
                    >
                      Last Batch Stock
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={columns.total_stock}
                      onCheckedChange={(c) => setColumns(prev => ({ ...prev, total_stock: c }))}
                    >
                      Total Stock
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={columns.mrp}
                      onCheckedChange={(c) => setColumns(prev => ({ ...prev, mrp: c }))}
                    >
                      MRP Price
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={columns.wholesale}
                      onCheckedChange={(c) => setColumns(prev => ({ ...prev, wholesale: c }))}
                    >
                      Wholesale Price
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={columns.selling}
                      onCheckedChange={(c) => setColumns(prev => ({ ...prev, selling: c }))}
                    >
                      Selling Price
                    </DropdownMenuCheckboxItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            <div className="overflow-x-auto">
              <Table>
                {/* Table Header Row */}
                <TableHeader className="bg-muted/40 border-b border-border/80">
                  <TableRow className="border-none hover:bg-transparent">
                    <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-muted-foreground min-w-[260px]">
                      Product & Identifiers
                    </TableHead>
                    <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-center w-24">
                      Receipt Qty
                    </TableHead>
                    {columns.previous_stock && (
                      <TableHead
                        className="h-10 py-2.5 px-3 text-xs font-semibold text-amber-600 dark:text-amber-400 text-center w-28"
                        title="Remaining on-hand stock of the immediate previous batch before this GRN"
                      >
                        Last Batch Stock
                      </TableHead>
                    )}
                    {columns.total_stock && (
                      <TableHead
                        className="h-10 py-2.5 px-3 text-xs font-semibold text-sky-600 dark:text-sky-400 text-center w-28"
                        title="Total inventory of this product in this branch (Sum of all batches)"
                      >
                        Total Stock
                      </TableHead>
                    )}
                    <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-right w-28">
                      Unit Cost
                    </TableHead>
                    {columns.mrp && (
                      <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-right w-28">
                        MRP Price
                      </TableHead>
                    )}
                    {columns.wholesale && (
                      <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-right w-28">
                        Wholesale
                      </TableHead>
                    )}
                    {columns.selling && (
                      <TableHead className="h-10 py-2.5 px-3 text-xs font-semibold text-muted-foreground text-right w-28">
                        Selling Price
                      </TableHead>
                    )}
                    <TableHead className="h-10 py-2.5 px-4 text-xs font-semibold text-muted-foreground text-right w-32">
                      Total
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border/50">
                  {grn.items?.map((item) => {
                    const skuVal = item.variant?.sku || item.product?.code;
                    const barcodeVal = item.variant?.barcode || item.product?.barcode;

                    return (
                      <TableRow key={item.id} className="border-border/50 hover:bg-muted/30 transition-colors">
                        <TableCell className="py-3 px-4">
                          <div className="space-y-1">
                            <p className="font-medium text-xs text-foreground/90 leading-snug tracking-tight">
                              {item.product?.name || "Unknown Product"}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {item.variant && item.variant.name && 
                               !item.variant.is_default && 
                               item.variant.name !== 'Default' && 
                               item.variant.name !== item.product?.name &&
                               !(item.variant.barcode && item.variant.name.includes(item.variant.barcode)) &&
                               !(item.variant.sku && item.variant.name.includes(item.variant.sku)) && (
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
                              {item.batch_number && (
                                <span className="text-[10px] font-mono text-muted-foreground bg-muted/50 border border-border/50 px-1.5 py-0.5 rounded">
                                  BN: {item.batch_number}
                                </span>
                              )}
                              {item.expiry_date && (
                                <span className="text-[10px] font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 px-1.5 py-0.5 rounded">
                                  Exp: {format(new Date(item.expiry_date), "MMM yyyy")}
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 px-3 text-center align-middle">
                          <span className="inline-flex items-center justify-center min-w-8 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-semibold tabular-nums">
                            {parseFloat(item.quantity_received).toFixed(0)}
                          </span>
                        </TableCell>
                        {columns.previous_stock && (
                          <TableCell className="py-3 px-3 text-center align-middle">
                            {(() => {
                              // If backend provides previous_batch_stock, use it; otherwise compute from existing total minus received in this GRN
                              const lastStockVal = item.previous_batch_stock !== undefined && item.previous_batch_stock !== null
                                ? parseFloat(item.previous_batch_stock)
                                : Math.max(0, parseFloat(item.existing_stock || 0) - parseFloat(item.quantity_received || 0));

                              return (
                                <span
                                  className={cn(
                                    "inline-flex items-center justify-center min-w-8 px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums border",
                                    lastStockVal > 0
                                      ? "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20"
                                      : "text-muted-foreground/60 bg-muted/30 border-border/40"
                                  )}
                                  title={item.previous_batch_number ? `Batch: ${item.previous_batch_number}` : `Previous stock before this GRN: ${lastStockVal.toFixed(0)}`}
                                >
                                  {lastStockVal.toFixed(0)}
                                </span>
                              );
                            })()}
                          </TableCell>
                        )}
                        {columns.total_stock && (
                          <TableCell className="py-3 px-3 text-center align-middle">
                             <span className={cn(
                               "inline-flex items-center justify-center min-w-8 px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums border",
                               parseFloat(item.existing_stock || 0) > 0 
                                 ? "text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20" 
                                 : "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20"
                             )}>
                               {parseFloat(item.existing_stock || 0).toFixed(0)}
                             </span>
                          </TableCell>
                        )}
                        <TableCell className="py-3 px-3 text-right align-middle">
                          <span className="text-xs font-medium text-foreground/80 tabular-nums">
                            LKR {parseFloat(item.unit_cost).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </TableCell>
                        {columns.mrp && (
                          <TableCell className="py-3 px-3 text-right align-middle">
                            <span className="text-xs font-medium text-muted-foreground tabular-nums">
                              LKR {parseFloat(item.mrp_price || item.variant?.mrpPrice || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                          </TableCell>
                        )}
                        {columns.wholesale && (
                          <TableCell className="py-3 px-3 text-right align-middle">
                            <span className="text-xs font-medium text-muted-foreground tabular-nums">
                              LKR {parseFloat(item.wholesale_price || item.variant?.wholesalePrice || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                          </TableCell>
                        )}
                        {columns.selling && (
                          <TableCell className="py-3 px-3 text-right align-middle">
                            <span className="text-xs font-medium text-muted-foreground tabular-nums">
                              LKR {parseFloat(item.selling_price || item.retail_price || item.variant?.retailPrice || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                          </TableCell>
                        )}
                        <TableCell className="py-3 px-4 text-right align-middle">
                          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            LKR {parseFloat(item.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Footer Summary */}
            <div className="p-4 sm:p-5 bg-muted/20 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="size-4 text-emerald-600" />
                <span>
                  Total Received Units:{" "}
                  <strong className="text-foreground">
                    {(grn.items || []).reduce((sum, i) => sum + parseFloat(i.quantity_received || 0), 0).toFixed(0)} units
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-4 text-base font-bold text-foreground">
                <span className="text-sm font-medium text-muted-foreground">Total Valuation:</span>
                <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                  LKR {parseFloat(grn.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {grn.notes && (
            <div className="rounded-xl border border-border/80 bg-card p-4 space-y-1.5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <FileText className="size-3.5 text-emerald-600" />
                <span>Receiver Notes</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed pl-5.5">
                {grn.notes}
              </p>
            </div>
          )}
        </div>

        {/* Sidebar Details (Shopify 3-column) */}
        <div className="xl:col-span-4 2xl:col-span-3 space-y-5">
          {/* Supplier Card */}
          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="size-4 text-emerald-600" />
                <h3 className="text-xs font-semibold text-foreground">Supplier</h3>
              </div>
              {grn.supplier?.id && (
                <Link
                  href={`/purchase/suppliers?id=${grn.supplier.id}`}
                  className="text-[11px] font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-0.5"
                >
                  View Profile
                  <ExternalLink className="size-3" />
                </Link>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {grn.supplier?.name || "Unknown Supplier"}
              </p>
              {grn.supplier?.code && (
                <p className="text-xs text-muted-foreground">
                  Supplier Code: <span className="font-mono text-foreground font-medium">{grn.supplier.code}</span>
                </p>
              )}
            </div>

            {(grn.supplier?.contact_person || grn.supplier?.email || grn.supplier?.phone) && (
              <div className="pt-2 border-t border-border/60 space-y-1 text-xs text-muted-foreground">
                {grn.supplier.contact_person && (
                  <div className="flex items-center gap-2">
                    <User className="size-3.5 opacity-60" />
                    <span>{grn.supplier.contact_person}</span>
                  </div>
                )}
                {grn.supplier.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="size-3.5 opacity-60" />
                    <a href={`mailto:${grn.supplier.email}`} className="hover:text-foreground transition-colors truncate">
                      {grn.supplier.email}
                    </a>
                  </div>
                )}
                {grn.supplier.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="size-3.5 opacity-60" />
                    <a href={`tel:${grn.supplier.phone}`} className="hover:text-foreground transition-colors">
                      {grn.supplier.phone}
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Receiving Details Card */}
          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3 shadow-xs">
            <h3 className="text-xs font-semibold text-foreground">Receiving Information</h3>
            <div className="space-y-2 text-xs">
              {grn.purchase_order && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Purchase Order:</span>
                  <Link
                    href={`/purchase/purchase-orders/${grn.purchase_order.id}`}
                    className="font-mono text-emerald-600 hover:underline font-semibold"
                  >
                    {grn.purchase_order.po_number}
                  </Link>
                </div>
              )}
              {grn.invoice_number && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Invoice Number:</span>
                  <span className="font-mono text-foreground font-medium">{grn.invoice_number}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Destination Branch:</span>
                <span className="text-foreground font-medium">{grn.branch?.name || "Main Branch"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Received By:</span>
                <span className="text-foreground font-medium">{grn.received_by_user?.name || "System"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Received Date:</span>
                <span className="text-foreground font-medium">{format(new Date(grn.received_date), "MMM dd, yyyy")}</span>
              </div>
            </div>
          </div>

          {/* Documentary Evidence / Attachments */}
          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Paperclip className="size-4 text-emerald-600" />
                <h3 className="text-xs font-semibold text-foreground">
                  Attachments ({grn.attachments?.length || 0})
                </h3>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleFileUpload}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="h-7 text-xs border-border/80 hover:bg-muted/50 gap-1.5"
              >
                {isUploading ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />}
                Upload
              </Button>
            </div>

            {grn.attachments && grn.attachments.length > 0 ? (
              <div className="space-y-2 pt-1">
                {grn.attachments.map(file => (
                  <AttachmentItem
                    key={file.id}
                    file={file}
                    onDelete={handleDeleteAttachment}
                    isDeleting={deletingAttachmentId === file.id}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground py-2 text-center">
                No receipts or files attached yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}