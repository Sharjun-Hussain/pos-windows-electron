"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  HardDriveDownload,
  HardDriveUpload,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FeatureLockedCard, SettingsCard } from "./settings-primitives";

export function DataImportSettings({ platform = false }) {
  const { business, isLoading: isSettingsLoading } = useAppSettings();
  const isEssential = !platform && business?.subscription_tier === "Essential";
  const { data: session } = useSession();

  const [sqlFile, setSqlFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [restoreStage, setRestoreStage] = useState("idle"); // idle | confirm | restoring | success | error
  const [restoreError, setRestoreError] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const sqlFileRef = useRef(null);

  if (isSettingsLoading) {
    return (
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <div className="h-[300px] animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60" />
        <div className="h-[300px] animate-skeleton-shimmer rounded-xl border border-border/50 bg-muted/60" />
      </div>
    );
  }

  if (isEssential) {
    return (
      <div className="py-6 sm:py-10">
        <FeatureLockedCard
          title="Database backup & restore"
          description="Export full SQL dumps and safely restore your database with staged verification on the Professional plan and above."
          currentPlan="Essential Plan"
          requiredPlan="Professional & Enterprise"
          highlights={[
            "Full SQL archive export",
            "Staged restore confirmation",
            "Integrity verification",
            "Zero-downtime snapshots",
          ]}
          tiers={[
            {
              name: "Professional",
              description:
                "On-demand SQL export and guided database restoration.",
            },
            {
              name: "Enterprise",
              badge: "Managed",
              description:
                "Point-in-time recovery with automated off-site storage.",
            },
          ]}
        />
      </div>
    );
  }

  const handleExport = async () => {
    setIsExporting(true);
    try {
      toast.loading("Preparing backup…");
      const token = session?.user?.accessToken || session?.accessToken;
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/maintenance/db/export`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.message || "Export failed");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup_${new Date().toISOString().split("T")[0]}.sql`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      toast.dismiss();
      toast.success("Backup downloaded successfully!");
    } catch (err) {
      toast.dismiss();
      toast.error(err.message || "Export failed");
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileSelect = (file) => {
    if (!file || !file.name.endsWith(".sql")) {
      toast.error("Please select a valid .sql backup file.");
      return;
    }
    setSqlFile(file);
    setRestoreStage("confirm");
    setRestoreError("");
  };

  const cancelRestore = () => {
    setSqlFile(null);
    setRestoreStage("idle");
    setRestoreError("");
    if (sqlFileRef.current) sqlFileRef.current.value = "";
  };

  const confirmRestore = async () => {
    if (!sqlFile) return;
    setRestoreStage("restoring");
    try {
      const token = session?.user?.accessToken || session?.accessToken;
      const formData = new FormData();
      formData.append("sql", sqlFile);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/maintenance/db/import`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Restore failed");
      setRestoreStage("success");
      toast.success("Database restored! Backend is restarting…");
      setTimeout(() => window.location.reload(), 10000);
    } catch (err) {
      setRestoreError(
        err.message || "Restore failed. Please check the file and try again.",
      );
      setRestoreStage("error");
    }
  };

  return (
    <div className="space-y-3.5 animate-in fade-in duration-300">
      {/* Safety Strip */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-[12px] text-amber-800 dark:text-amber-300">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" />
        <p>
          <strong>Full database scope:</strong> Snapshots include data from{" "}
          <strong>every customer organization</strong>. Store exported{" "}
          <code className="rounded bg-amber-500/15 px-1 font-mono text-[11px]">
            .sql
          </code>{" "}
          files privately and always take a fresh backup before restoring.
        </p>
      </div>

      {/* Side-by-Side Action Cards */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        {/* EXPORT CARD */}
        <SettingsCard
          icon={HardDriveDownload}
          tint="emerald"
          title="Download Backup"
          description="Export a complete MySQL snapshot (.sql)"
          className="flex flex-col rounded-xl border-border/80"
          bodyClassName="flex flex-1 flex-col gap-4 p-4"
        >
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-[12px] leading-relaxed text-emerald-800 dark:text-emerald-300">
            Generates a downloadable <strong>.sql</strong> dump containing all
            tables, schemas, and tenant records in the live database.
          </div>

          <dl className="divide-y divide-border/50 rounded-lg border border-border/70 bg-muted/20 px-3.5 text-[12px]">
            {[
              ["File format", "MySQL Snapshot (.sql)"],
              ["Data scope", "All tenants (full database)"],
              [
                "Filename",
                `backup_${new Date().toISOString().split("T")[0]}.sql`,
              ],
            ].map(([label, val]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <dt className="font-medium text-muted-foreground">{label}</dt>
                <dd className="truncate font-mono text-[11.5px] font-semibold text-foreground">
                  {val}
                </dd>
              </div>
            ))}
          </dl>

          <Button
            onClick={handleExport}
            disabled={isExporting}
            className="mt-auto h-9.5 w-full gap-2 rounded-lg bg-emerald-600 text-[13px] font-semibold text-white hover:bg-emerald-700"
          >
            {isExporting ? (
              <>
                <RefreshCw className="size-4 animate-spin" />
                Preparing snapshot…
              </>
            ) : (
              <>
                <HardDriveDownload className="size-4" />
                Generate &amp; Download Backup
              </>
            )}
          </Button>
        </SettingsCard>

        {/* RESTORE CARD */}
        <SettingsCard
          icon={HardDriveUpload}
          tint="amber"
          title="Restore Database"
          description="Upload a .sql snapshot to rebuild live data"
          className="flex flex-col rounded-xl border-border/80"
          bodyClassName="flex flex-1 flex-col gap-3.5 p-4"
        >
          {restoreStage === "idle" && (
            <>
              <div className="rounded-lg border border-orange-500/20 bg-orange-500/10 p-3 text-[12px] leading-relaxed text-orange-800 dark:text-orange-300">
                Upload a previously exported <strong>.sql</strong> backup file.
                Restoring replaces current tables and triggers an automatic
                backend restart.
              </div>

              <button
                type="button"
                onClick={() => sqlFileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  handleFileSelect(e.dataTransfer.files[0]);
                }}
                className={cn(
                  "group flex min-h-[152px] flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all",
                  dragging
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-border bg-muted/20 hover:border-amber-500/50 hover:bg-muted/45",
                )}
              >
                <input
                  ref={sqlFileRef}
                  type="file"
                  accept=".sql"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files[0])}
                />
                <span className="mb-2.5 flex size-10 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors group-hover:border-amber-500/30 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                  <HardDriveUpload className="size-5" />
                </span>
                <p className="text-[13px] font-semibold text-foreground">
                  Click to choose or drag &amp; drop
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  Accepts MySQL backup files (`.sql`)
                </p>
              </button>
            </>
          )}

          {restoreStage === "confirm" && (
            <div className="flex flex-1 flex-col gap-3.5 animate-in fade-in duration-200">
              <div className="flex items-center gap-3 rounded-lg border border-border bg-background p-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                  <FileCode2 className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[12.5px] font-semibold text-foreground">
                    {sqlFile?.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {sqlFile
                      ? sqlFile.size >= 1024 * 1024
                        ? `${(sqlFile.size / (1024 * 1024)).toFixed(2)} MB`
                        : `${(sqlFile.size / 1024).toFixed(1)} KB`
                      : ""}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600"
                  onClick={cancelRestore}
                  aria-label="Remove file"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/25 bg-rose-500/10 p-3 text-[12px] text-rose-700 dark:text-rose-400">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <p className="leading-relaxed">
                  <strong>Destructive action:</strong> This permanently
                  overwrites live data for <strong>every customer</strong>. This
                  cannot be undone.
                </p>
              </div>

              <div className="mt-auto flex gap-2.5 pt-2">
                <Button
                  variant="outline"
                  onClick={cancelRestore}
                  className="h-9.5 flex-1 rounded-lg border-border text-[13px] font-medium"
                >
                  Cancel
                </Button>
                <Button
                  onClick={confirmRestore}
                  className="h-9.5 flex-1 gap-1.5 rounded-lg bg-rose-600 text-[13px] font-semibold text-white hover:bg-rose-700"
                >
                  <RotateCcw className="size-3.5" /> Start Restore
                </Button>
              </div>
            </div>
          )}

          {restoreStage === "restoring" && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-8 text-center animate-in fade-in duration-200">
              <RefreshCw className="size-9 animate-spin text-amber-500" />
              <div>
                <h4 className="text-[14px] font-semibold text-foreground">
                  Restoring database…
                </h4>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  Keep this tab open until completion
                </p>
              </div>
              <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-amber-500" />
              </div>
            </div>
          )}

          {restoreStage === "success" && (
            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-8 text-center animate-in zoom-in-95 duration-200">
              <span className="flex size-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-7" />
              </span>
              <h4 className="text-[14px] font-semibold text-foreground">
                Restoration successful
              </h4>
              <p className="text-[12px] text-muted-foreground">
                Backend is restarting — reloading in 10 seconds…
              </p>
            </div>
          )}

          {restoreStage === "error" && (
            <div className="flex flex-1 flex-col gap-3 animate-in fade-in duration-200">
              <div className="flex flex-1 flex-col items-center justify-center gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-6 text-center">
                <XCircle className="size-9 text-rose-600 dark:text-rose-400" />
                <div>
                  <h4 className="text-[14px] font-semibold text-rose-700 dark:text-rose-400">
                    Restoration failed
                  </h4>
                  <p className="mt-1 text-[12px] text-rose-600/90 dark:text-rose-300/90">
                    {restoreError}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                onClick={cancelRestore}
                className="h-9.5 w-full gap-1.5 rounded-lg border-rose-500/30 text-[13px] font-semibold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              >
                <RotateCcw className="size-3.5" /> Try Again
              </Button>
            </div>
          )}
        </SettingsCard>
      </div>
    </div>
  );
}
