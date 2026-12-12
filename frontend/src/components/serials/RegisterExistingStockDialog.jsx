"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  ClipboardPaste,
  FileUp,
  Loader2,
  Package,
  QrCode,
  ScanLine,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * IMEI Luhn checksum (15 digits). Real IMEIs always satisfy it — a failing
 * check means a mistyped identifier that could never match a physical unit.
 */
const luhnCheck = (imei) => {
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let digit = parseInt(imei[14 - i], 10);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
};

const splitCodes = (text) =>
  (text || "")
    .split(/\r?\n|,|;/)
    .map((s) => s.trim())
    .filter(Boolean);

const shortBeep = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 900;
    gain.gain.value = 0.08;
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close();
    }, 120);
  } catch (e) {
    /* audio is best-effort feedback */
  }
};

/**
 * Register serial units for stock that already exists on hand (opened via
 * Stock Opening / product creation before serial capture existed).
 *
 * Simple flow: pick the product and branch, then scan / type / paste / import
 * the IMEIs. Registration never changes stock quantities.
 */
const RegisterExistingStockDialog = ({ open, onOpenChange, branches = [], defaultBranchId = "", onRegistered }) => {
  const { data: session } = useSession();
  const token = session?.accessToken || session?.user?.accessToken;
  const fileInputRef = useRef(null);
  const draftRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectorRef = useRef(null);
  const scanTimerRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [entries, setEntries] = useState([]);
  const [draft, setDraft] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [counts, setCounts] = useState(null); // { on_hand, tracked, untracked }
  const [countsLoading, setCountsLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState(null);
  const [lastScanned, setLastScanned] = useState(null);
  const [scanHitCount, setScanHitCount] = useState(0);
  const [saving, setSaving] = useState(false);

  const cameraSupported = typeof window !== "undefined" && "BarcodeDetector" in window;

  // Load serial-tracked products when the dialog opens
  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;
    setProductsLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products/active/list`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((body) => {
        if (cancelled) return;
        if (body.status === "success") {
          setProducts((body.data || []).filter((p) => p.track_serials));
        }
      })
      .catch(() => toast.error("Failed to load products"))
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, token]);

  // Reset state on open
  useEffect(() => {
    if (open) {
      setProductId("");
      setVariantId("");
      setBranchId(defaultBranchId || "");
      setEntries([]);
      setDraft("");
      setBulkOpen(false);
      setBulkText("");
      setCounts(null);
      setScanError(null);
      setLastScanned(null);
      setScanHitCount(0);
    }
  }, [open, defaultBranchId]);

  // Live untracked-unit counter for the current selection
  useEffect(() => {
    if (!open || !token || !productId || !branchId) {
      setCounts(null);
      return;
    }
    let cancelled = false;
    setCountsLoading(true);
    const params = new URLSearchParams({
      product_id: productId,
      branch_id: branchId,
    });
    if (variantId && variantId !== "none") params.set("product_variant_id", variantId);
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/serials/untracked-count?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((body) => {
        if (cancelled) return;
        if (body.status === "success") setCounts(body.data);
        else setCounts(null);
      })
      .catch(() => {
        if (!cancelled) setCounts(null);
      })
      .finally(() => {
        if (!cancelled) setCountsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, token, productId, variantId, branchId]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(productId)) || null,
    [products, productId]
  );
  const variants = selectedProduct?.variants || [];

  /** Per-unit validation: IMEI checksum + duplicates within the list. */
  const parsed = useMemo(() => {
    const seen = new Set();
    return entries.map((code, index) => {
      const isImei = /^\d{15}$/.test(code);
      const checksumValid = isImei ? luhnCheck(code) : true;
      const duplicate = seen.has(code.toLowerCase());
      seen.add(code.toLowerCase());
      return { key: `${index}-${code}`, code, isImei, checksumValid, duplicate };
    });
  }, [entries]);

  const issueCount = parsed.filter((r) => r.duplicate || !r.checksumValid).length;
  const overCount = counts ? entries.length - counts.untracked : 0;
  const progressPct = counts && counts.untracked > 0 ? Math.min(100, Math.round((entries.length / counts.untracked) * 100)) : 0;

  const stopScan = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    detectorRef.current = null;
    setScanning(false);
  }, []);

  // Always release the camera when the dialog closes
  useEffect(() => {
    if (!open) stopScan();
  }, [open, stopScan]);

  /** Append identifiers (from any channel), skipping duplicates. */
  const addEntries = useCallback((codes, { feedback = false } = {}) => {
    const clean = codes.map((c) => String(c || "").replace(/\s+/g, "")).filter(Boolean);
    if (clean.length === 0) return;
    setEntries((prev) => {
      const existing = new Set(prev.map((c) => c.toLowerCase()));
      const added = [];
      for (const code of clean) {
        const key = code.toLowerCase();
        if (!existing.has(key)) {
          existing.add(key);
          added.push(code);
        }
      }
      if (added.length > 0 && feedback) {
        setScanHitCount((n) => n + added.length);
        shortBeep();
        if (navigator.vibrate) navigator.vibrate(60);
      }
      return added.length > 0 ? [...prev, ...added] : prev;
    });
  }, []);

  const commitDraft = () => {
    if (!draft.trim()) return;
    addEntries(splitCodes(draft));
    setDraft("");
    draftRef.current?.focus();
  };

  const handleDraftPaste = (event) => {
    const text = event.clipboardData?.getData("text") || "";
    if (/[\r\n,;]/.test(text)) {
      event.preventDefault();
      addEntries(splitCodes(text));
    }
  };

  const removeEntry = (key) => setEntries((prev) => prev.filter((_, i) => `${i}-${prev[i]}` !== key));

  const handleImportFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.split(",")[0].trim())
        .filter(Boolean);
      addEntries(lines);
      toast.success(`${lines.length} identifier(s) imported from ${file.name}`);
    };
    reader.onerror = () => toast.error("Could not read the file");
    reader.readAsText(file);
    event.target.value = "";
  };

  const handleScannedCode = useCallback(
    (raw) => {
      const code = String(raw || "").replace(/\s+/g, "");
      if (!code) return;
      setLastScanned(code);
      addEntries([code], { feedback: true });
    },
    [addEntries]
  );

  const startScan = async () => {
    if (!cameraSupported) {
      setScanError("Camera scanning is not supported in this browser. Use Chrome/Edge, a USB scanner, or paste the list.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanError(null);
      setScanHitCount(0);
      setLastScanned(null);
      setScanning(true);
      // Give the <video> a tick to mount before attaching the stream
      setTimeout(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          videoRef.current.play?.().catch(() => {});
        }
        try {
          const detector = new window.BarcodeDetector({
            formats: ["code_128", "code_39", "ean_13", "ean_8", "upc_a", "upc_e", "itf", "qr_code"],
          });
          detectorRef.current = detector;
          scanTimerRef.current = setInterval(async () => {
            try {
              const video = videoRef.current;
              if (!video || video.readyState < 2) return;
              const found = await detector.detect(video);
              if (found && found.length > 0) {
                handleScannedCode(found[0].rawValue);
              }
            } catch (e) {
              /* transient decode errors are ignored */
            }
          }, 350);
        } catch (e) {
          setScanError("This device cannot decode barcodes with the camera. Use a USB scanner or paste the list.");
          stopScan();
        }
      }, 100);
    } catch (err) {
      setScanning(false);
      if (err?.name === "NotAllowedError") {
        setScanError("Camera permission denied. Allow camera access in your browser settings.");
      } else if (err?.name === "NotFoundError") {
        setScanError("No camera found on this device.");
      } else {
        setScanError("Could not start the camera.");
      }
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!productId || !branchId) {
      toast.error("Select a product and a branch");
      return;
    }
    if (entries.length === 0) {
      toast.error("Add at least one IMEI / serial number");
      return;
    }
    if (issueCount > 0) {
      toast.error(`Fix ${issueCount} invalid / duplicate identifier(s) before registering`);
      return;
    }
    if (counts && entries.length > counts.untracked) {
      toast.error(`Only ${counts.untracked} unit(s) awaiting serials — remove the extra ${entries.length - counts.untracked} unit(s)`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/serials/register-existing`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          product_id: productId,
          product_variant_id: variantId && variantId !== "none" ? variantId : null,
          branch_id: branchId,
          entries,
        }),
      });
      const body = await res.json();
      if (!res.ok || body.status !== "success") throw new Error(body.message || "Failed to register serials");
      toast.success(body.message || "Serial units registered");
      onOpenChange(false);
      if (onRegistered) onRegistered();
    } catch (error) {
      toast.error(error.message || "Failed to register serials");
    } finally {
      setSaving(false);
    }
  };

  const canSubmit =
    productId && branchId && entries.length > 0 && issueCount === 0 && (!counts || entries.length <= counts.untracked);

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !saving) onOpenChange(false); }}>
      <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle className="flex items-center gap-3 text-base">
            <div className="flex size-9 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
              <QrCode className="size-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <span className="block">Register existing stock serials</span>
              <span className="mt-0.5 block text-[13px] font-normal text-muted-foreground">
                Add IMEI/serial identity to units you already have. Stock quantities are not changed.
              </span>
            </div>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="max-h-[64vh] space-y-5 overflow-y-auto px-6 py-4">
            {/* Product, branch, variant */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-[13px] font-medium">Product</Label>
                  <Popover open={productOpen} onOpenChange={setProductOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={productOpen}
                        className="h-9 w-full justify-between px-3 text-[13px] font-normal shadow-sm"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Package className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="truncate">
                            {selectedProduct
                              ? `${selectedProduct.name}${selectedProduct.sku ? ` (${selectedProduct.sku})` : ""}`
                              : productsLoading
                                ? "Loading products..."
                                : "Search serial-tracked product..."}
                          </span>
                        </span>
                        <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[380px] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search by name, SKU or code..." className="text-[13px]" />
                        <CommandList>
                          <CommandEmpty>No serial-tracked product found.</CommandEmpty>
                          <CommandGroup>
                            {products.map((p) => (
                              <CommandItem
                                key={p.id}
                                value={`${p.name} ${p.sku || ""} ${p.code || ""}`}
                                onSelect={() => {
                                  setProductId(String(p.id));
                                  setVariantId("");
                                  setProductOpen(false);
                                }}
                                className="cursor-pointer text-[13px]"
                              >
                                <Check
                                  className={cn(
                                    "mr-2 size-3.5 shrink-0 text-emerald-500",
                                    String(p.id) === String(productId) ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                <span className="truncate">{p.name}</span>
                                {p.sku && (
                                  <span className="ml-auto font-mono text-[11px] text-muted-foreground">{p.sku}</span>
                                )}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[13px] font-medium">Branch</Label>
                  <Select value={branchId} onValueChange={setBranchId}>
                    <SelectTrigger className="w-full h-9 text-[13px]">
                      <SelectValue placeholder="Select branch" />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)} className="text-[13px]">{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {variants.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-[13px] font-medium">
                    Variant <span className="font-normal text-muted-foreground">(optional — links the serials to one variant)</span>
                  </Label>
                  <Select value={variantId || "none"} onValueChange={(v) => setVariantId(v === "none" ? "" : v)}>
                    <SelectTrigger className="w-full h-9 text-[13px]">
                      <SelectValue placeholder="All variants / no variant" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="text-[13px]">All variants / no variant</SelectItem>
                      {variants.map((v) => (
                        <SelectItem key={v.id} value={String(v.id)} className="text-[13px]">{v.name || v.sku}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Untracked counter + progress */}
              <div className="rounded-lg border border-border bg-muted/30 px-4 py-2.5">
                {countsLoading ? (
                  <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" /> Counting units on hand...
                  </span>
                ) : counts ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px]">
                      <span className="flex items-center gap-4">
                        <span className="text-muted-foreground">On hand <b className="text-foreground tabular-nums">{counts.on_hand}</b></span>
                        <span className="text-muted-foreground">Registered <b className="text-foreground tabular-nums">{counts.tracked}</b></span>
                      </span>
                      <span className={cn("font-medium", entries.length > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
                        {counts.untracked > 0
                          ? `${entries.length} of ${counts.untracked} units added`
                          : "All units already registered"}
                      </span>
                    </div>
                    {counts.untracked > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            entries.length > counts.untracked ? "bg-amber-500" : "bg-emerald-500"
                          )}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-[13px] text-muted-foreground">Select a product and branch to see how many units need serials.</span>
                )}
              </div>
            </div>

            {/* Capture row */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-[13px] font-medium">IMEI / Serial numbers</Label>
                <div className="flex items-center gap-1.5">
                  <input ref={fileInputRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleImportFile} />
                  <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 px-2.5 text-xs" onClick={() => fileInputRef.current?.click()}>
                    <FileUp className="size-3.5" /> Import CSV
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn("h-8 gap-1.5 px-2.5 text-xs", bulkOpen && "border-emerald-500/40 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400")}
                    onClick={() => setBulkOpen((v) => !v)}
                  >
                    <ClipboardPaste className="size-3.5" /> Paste list
                  </Button>
                  {cameraSupported && !scanning && (
                    <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 px-2.5 text-xs text-emerald-700 dark:text-emerald-400" onClick={startScan}>
                      <Camera className="size-3.5" /> Scan camera
                    </Button>
                  )}
                  {scanning && (
                    <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 px-2.5 text-xs text-amber-700 dark:text-amber-400" onClick={stopScan}>
                      <CameraOff className="size-3.5" /> Stop camera
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <ScanLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60" />
                  <Input
                    ref={draftRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitDraft();
                      }
                    }}
                    onPaste={handleDraftPaste}
                    placeholder="Scan or type an IMEI / serial, then press Enter"
                    className="h-10 pl-9 font-mono text-[13px]"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>
                <Button type="button" variant="outline" className="h-10 shrink-0 px-4 text-[13px] font-medium" onClick={commitDraft} disabled={!draft.trim()}>
                  Add
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                A USB or Bluetooth scanner types the code and presses Enter automatically. Pasting several lines adds them all.
              </p>

              {bulkOpen && (
                <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                  <Textarea
                    rows={4}
                    autoFocus
                    placeholder={"One per line, or comma separated\n356938035643809\n356938035643810"}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    className="bg-background font-mono text-[13px]"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" className="h-8 px-2.5 text-xs" onClick={() => { setBulkOpen(false); setBulkText(""); }}>
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 px-3 text-xs"
                      disabled={!splitCodes(bulkText).length}
                      onClick={() => {
                        addEntries(splitCodes(bulkText));
                        setBulkText("");
                        setBulkOpen(false);
                      }}
                    >
                      Add {splitCodes(bulkText).length || ""} unit(s)
                    </Button>
                  </div>
                </div>
              )}

              {scanning && (
                <div className="overflow-hidden rounded-lg border border-emerald-500/30 bg-emerald-500/5">
                  <div className="relative">
                    <video ref={videoRef} muted playsInline className="max-h-56 w-full bg-black object-cover" />
                    <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-emerald-400/70 shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    {lastScanned ? (
                      <span className="flex min-w-0 items-center gap-1.5 font-mono text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-3.5 shrink-0" />
                        <span className="truncate">{lastScanned}</span>
                        {scanHitCount > 0 && <span className="ml-1 font-sans font-medium">+{scanHitCount}</span>}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Hold the barcode steady — units are added automatically.</span>
                    )}
                  </div>
                </div>
              )}
              {scanError && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="size-3.5" /> {scanError}
                </p>
              )}
            </div>

            {/* Added units */}
            {entries.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Label className="text-[13px] font-medium">Added units ({entries.length})</Label>
                    <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" /> {entries.length - issueCount} ready
                    </span>
                    {issueCount > 0 && (
                      <span className="flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                        <AlertTriangle className="size-3.5" /> {issueCount} need fixing
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEntries([])}
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-600"
                  >
                    <X className="size-3.5" /> Clear all
                  </button>
                </div>

                <div className="max-h-56 overflow-y-auto rounded-lg border border-border">
                  <table className="w-full text-[13px]">
                    <thead className="sticky top-0 z-10 bg-muted/60 backdrop-blur">
                      <tr className="text-xs font-medium text-muted-foreground">
                        <th className="w-16 py-2 pl-4 text-left">Type</th>
                        <th className="py-2 text-left">Identifier</th>
                        <th className="py-2 text-left">Status</th>
                        <th className="w-10 py-2 pr-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y bg-card">
                      {parsed.map((row, index) => {
                        const invalid = row.duplicate || !row.checksumValid;
                        return (
                          <tr key={row.key} className={cn("group", invalid && "bg-rose-500/5")}>
                            <td className="py-2 pl-4">
                              <Badge variant="secondary" className="px-2 py-0 text-[11px] font-medium">
                                {row.isImei ? "IMEI" : "Serial"}
                              </Badge>
                            </td>
                            <td className="py-2 font-mono text-[12.5px]">
                              <span className="mr-2 text-[11px] tabular-nums text-muted-foreground/60">{String(index + 1).padStart(2, "0")}</span>
                              {row.code}
                            </td>
                            <td className="py-2">
                              {row.duplicate ? (
                                <Badge variant="outline" className="border-rose-500/30 bg-rose-500/10 text-[11px] text-rose-600 dark:text-rose-400">Duplicate</Badge>
                              ) : !row.checksumValid ? (
                                <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-[11px] text-amber-600 dark:text-amber-400">Checksum invalid</Badge>
                              ) : (
                                <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-600 dark:text-emerald-400">Ready</Badge>
                              )}
                            </td>
                            <td className="py-2 pr-3 text-right">
                              <button
                                type="button"
                                onClick={() => removeEntry(row.key)}
                                className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-rose-600 group-hover:opacity-100"
                                title="Remove this unit"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {overCount > 0 && counts && (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="size-3.5" />
                    {overCount} unit(s) more than the {counts.untracked} needing serials — remove the extras or receive more stock.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <DialogFooter className="items-center justify-between gap-3 border-t border-border bg-muted/20 px-6 py-3 sm:justify-between">
            <span className="hidden text-xs text-muted-foreground sm:block">
              {issueCount > 0
                ? "Fix the flagged identifiers to continue."
                : counts && counts.untracked > 0
                  ? `${entries.length} of ${counts.untracked} units ready to register.`
                  : "Only serial identity is added — stock quantities stay the same."}
            </span>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <Button type="button" variant="outline" className="flex-1 text-[13px] sm:flex-none" disabled={saving} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !canSubmit} className="flex-1 gap-2 text-[13px] sm:flex-none">
                {saving ? <Loader2 className="size-3.5 animate-spin" /> : <QrCode className="size-3.5" />}
                {saving ? "Registering..." : `Register ${entries.length || ""} unit${entries.length === 1 ? "" : "s"}`}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RegisterExistingStockDialog;
