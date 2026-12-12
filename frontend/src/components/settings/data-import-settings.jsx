"use client";

import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Database,
  HardDriveDownload,
  HardDriveUpload,
  Lock,
  RefreshCw,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  cardDescCls,
  cardTitleCls,
  hintCls,
  iconTileCls,
  SectionHeader,
  SettingsCard,
  sectionHeadingCls,
} from "./settings-primitives";

export function DataImportSettings() {
  const { business, isLoading: isSettingsLoading } = useAppSettings();
  const isEssential = business?.subscription_tier === "Essential";
  const { data: session } = useSession();

  const [sqlFile, setSqlFile] = useState(null);
  const [restoreStage, setRestoreStage] = useState("idle"); // idle | confirm | restoring | success | error
  const [restoreError, setRestoreError] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const sqlFileRef = useRef(null);

  if (isSettingsLoading)
    return (
      <div className="flex items-center justify-center p-12 gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    );

  if (isEssential) {
    return (
      <SettingsCard
        className="border-amber-200 dark:border-amber-500/20 bg-amber-50/20 dark:bg-amber-500/5"
        bodyClassName="p-0"
      >
        <div className="h-1 bg-amber-500 w-full" />
        <div className="p-12 flex flex-col items-center text-center space-y-4">
          <div className="p-4 bg-amber-100 dark:bg-amber-500/10 rounded-full">
            <Lock className="w-8 h-8 text-amber-600 dark:text-amber-400" />
          </div>
          <h2 className="text-[14px] font-semibold text-gray-900 dark:text-gray-100">
            Feature not available
          </h2>
          <p className={cn(hintCls, "max-w-md")}>
            Database backup and restore is available on the{" "}
            <span className="font-semibold text-amber-700 dark:text-amber-400">
              Professional
            </span>{" "}
            plan and above.
          </p>
          <Button
            className="h-9 px-4 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[13px] gap-2 transition-all active:scale-95"
            onClick={() =>
              (window.location.href = "/settings?tab=subscription")
            }
          >
            <ArrowUpCircle className="w-4 h-4" /> Upgrade Plan
          </Button>
        </div>
      </SettingsCard>
    );
  }

  const handleExport = async () => {
    setIsExporting(true);
    try {
      toast.loading("Preparing backup...");
      const token = session?.user?.accessToken || session?.accessToken;
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/maintenance/db/export`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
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
      toast.success("Database restored! Backend is restarting...");
      setTimeout(() => window.location.reload(), 10000);
    } catch (err) {
      setRestoreError(
        err.message || "Restore failed. Please check the file and try again.",
      );
      setRestoreStage("error");
    }
  };

  return (
    <div className="w-full space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <SettingsCard bodyClassName="p-4 sm:p-5 sm:p-8">
        <SectionHeader
          icon={Database}
          title="Database Management"
          description="Create backups or restore your entire system from a previous snapshot point."
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:p-5 items-start mt-6">
          {/* BACKUP CARD */}
          <SettingsCard
            className="flex flex-col h-full bg-gray-50/50 dark:bg-[#141518]/60 transition-all hover:border-emerald-500/30"
            headerClassName="items-center"
            icon={HardDriveDownload}
            tint="emerald"
            title="Download Backup"
            description="Save a copy of your entire database"
            bodyClassName="p-4 sm:p-5 space-y-4 flex-1 flex flex-col"
          >
            <div className="bg-emerald-50 dark:bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-4">
              <p className="text-[12.5px] font-medium text-emerald-900/80 dark:text-emerald-300/80 leading-relaxed">
                Generates a complete <strong>.sql</strong> snapshot containing
                your entire business data history.
              </p>
            </div>

            <div className="space-y-4 flex-1">
              <div
                className={cn(
                  sectionHeadingCls,
                  "flex items-center justify-between border-b border-gray-100 dark:border-white/[0.06] pb-2",
                )}
              >
                <span>File Format</span>
                <span className="text-gray-900 dark:text-gray-100 normal-case tracking-normal">
                  MySQL Snapshot (.sql)
                </span>
              </div>
              <div
                className={cn(
                  sectionHeadingCls,
                  "flex items-center justify-between border-b border-gray-100 dark:border-white/[0.06] pb-2",
                )}
              >
                <span>Data Scope</span>
                <span className="text-gray-900 dark:text-gray-100 normal-case tracking-normal">
                  Full Database
                </span>
              </div>
            </div>

            <Button
              onClick={handleExport}
              disabled={isExporting}
              className="shrink-0 w-full h-9 px-4 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[13px] gap-2 transition-all active:scale-95 mt-auto"
            >
              {isExporting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Preparing
                  Snapshot...
                </>
              ) : (
                <>
                  <HardDriveDownload className="w-4 h-4 mr-2" /> Generate Backup
                  File
                </>
              )}
            </Button>
          </SettingsCard>

          {/* RESTORE CARD */}
          <SettingsCard
            className="flex flex-col h-full bg-gray-50/50 dark:bg-[#141518]/30 shadow-sm transition-all hover:border-emerald-500/30"
            bodyClassName="p-0"
          >
            <div className="px-6 py-5 border-b border-gray-100 dark:border-white/[0.06] flex items-center gap-3.5">
              <div
                className={cn(
                  iconTileCls,
                  "bg-orange-500/10 text-orange-600 dark:text-orange-400",
                )}
              >
                <HardDriveUpload className="w-5 h-5" />
              </div>
              <div>
                <h4 className={cardTitleCls}>Restore System</h4>
                <p className={cardDescCls}>
                  Upload a backup to restore your data
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 flex-1 flex flex-col">
              {/* IDLE */}
              {restoreStage === "idle" && (
                <div className="space-y-4 flex-1 flex flex-col">
                  <div className="bg-orange-50 dark:bg-orange-500/5 border border-orange-500/20 rounded-lg p-4">
                    <p className="text-[12.5px] font-medium text-orange-900/80 dark:text-orange-300/80 leading-relaxed">
                      Upload a previously downloaded <strong>.sql</strong> file.
                      This will rebuild the system to that exact point in time.
                    </p>
                  </div>

                  <div
                    className="flex-1 relative border-2 border-dashed border-gray-300 dark:border-white/[0.15] rounded-lg p-8 text-center cursor-pointer hover:bg-gray-100 dark:hover:bg-[#1a1b1e] transition-all group flex flex-col items-center justify-center min-h-[140px]"
                    onClick={() => sqlFileRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileSelect(e.dataTransfer.files[0]);
                    }}
                  >
                    <input
                      ref={sqlFileRef}
                      type="file"
                      accept=".sql"
                      className="hidden"
                      onChange={(e) => handleFileSelect(e.target.files[0])}
                    />
                    <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-800 flex items-center justify-center mb-3 group-hover:bg-orange-500/10 transition-colors">
                      <HardDriveUpload className="w-6 h-6 text-gray-500 dark:text-gray-400 group-hover:text-orange-600 transition-colors" />
                    </div>
                    <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
                      Click or Drag &amp; Drop
                    </p>
                    <p className={cn(hintCls, "mt-1")}>
                      Select your .sql backup file
                    </p>
                  </div>
                </div>
              )}

              {/* CONFIRM */}
              {restoreStage === "confirm" && (
                <div className="space-y-4 animate-in fade-in duration-200 flex-1 flex flex-col">
                  <div className="flex items-center gap-3 p-4 bg-white dark:bg-[#1a1b1e] rounded-lg border border-gray-200/80 dark:border-white/[0.07]">
                    <Database className="w-6 h-6 text-gray-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100 truncate">
                        {sqlFile?.name}
                      </p>
                      <p className={hintCls}>
                        {sqlFile
                          ? `${(sqlFile.size / 1024).toFixed(1)} KB`
                          : ""}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-gray-400 hover:text-red-500 shrink-0"
                      onClick={cancelRestore}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-500/10 rounded-lg border border-red-500/20">
                    <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                    <p className="text-[12.5px] text-red-900/80 dark:text-red-400 font-medium leading-relaxed">
                      <strong>Destructive Action:</strong> This will permanently
                      overwrite all current live data. This operation is
                      irreversible.
                    </p>
                  </div>
                  <div className="flex gap-3 pt-2 mt-auto">
                    <Button
                      variant="outline"
                      onClick={cancelRestore}
                      className="flex-1 h-10 px-4 rounded-md font-semibold text-[13px]"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={confirmRestore}
                      className="flex-1 h-10 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold text-[13px] gap-2 transition-all active:scale-95"
                    >
                      <RotateCcw className="w-4 h-4 mr-2" /> Start Restore
                    </Button>
                  </div>
                </div>
              )}

              {/* RESTORING */}
              {restoreStage === "restoring" && (
                <div className="py-10 space-y-4 text-center animate-in fade-in duration-200 flex-1 flex flex-col justify-center">
                  <div className="relative inline-block mx-auto">
                    <RefreshCw className="w-10 h-10 text-orange-500 animate-spin" />
                  </div>
                  <div>
                    <h4 className="text-[14px] font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-tight">
                      Restoring System...
                    </h4>
                    <p className={cn(hintCls, "mt-1")}>
                      Please keep this application open
                    </p>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-800 rounded-full h-1.5 overflow-hidden">
                    <div className="bg-orange-500 h-1.5 rounded-full w-2/3 animate-pulse"></div>
                  </div>
                </div>
              )}

              {/* SUCCESS */}
              {restoreStage === "success" && (
                <div className="py-10 space-y-4 text-center animate-in zoom-in-95 duration-200 flex-1 flex flex-col justify-center">
                  <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                  </div>
                  <h4 className="text-[14px] font-semibold text-gray-900 dark:text-gray-100">
                    Restoration Successful!
                  </h4>
                  <p className={hintCls}>
                    Backend is restarting — refreshing in 10 seconds...
                  </p>
                </div>
              )}

              {/* ERROR */}
              {restoreStage === "error" && (
                <div className="space-y-4 animate-in fade-in duration-200 flex-1 flex flex-col">
                  <div className="flex flex-col items-center gap-3 p-4 sm:p-5 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-800/40 text-center flex-1 justify-center">
                    <XCircle className="w-10 h-10 text-red-500" />
                    <div>
                      <h4 className="text-[14px] font-semibold text-red-700 dark:text-red-400">
                        Restoration Failed
                      </h4>
                      <p
                        className={cn(
                          hintCls,
                          "text-red-600/80 dark:text-red-400/80 mt-1",
                        )}
                      >
                        {restoreError}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    onClick={cancelRestore}
                    className="w-full h-10 px-4 rounded-md gap-2 font-semibold text-[13px] border-red-500/20 text-red-600 hover:bg-red-500/5 mt-auto"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" /> Try Again
                  </Button>
                </div>
              )}
            </div>
          </SettingsCard>
        </div>
      </SettingsCard>

      <div className="pt-2 flex justify-center">
        <p className={cn(hintCls, "flex items-center gap-2")}>
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          Tip: Always perform a fresh backup before starting a system restore.
        </p>
      </div>
    </div>
  );
}
