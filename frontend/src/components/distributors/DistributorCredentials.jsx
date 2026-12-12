"use client";

import {
  Check,
  ChevronLeft,
  CircleUserRound,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Plus,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePermission } from "@/hooks/use-permission";
import { cn } from "@/lib/utils";

const CUSTOMER = "customer";

const statusMeta = {
  active: {
    label: "Active",
    className:
      "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    icon: ShieldCheck,
  },
  inactive: {
    label: "Inactive",
    className:
      "border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400",
    icon: ShieldOff,
  },
  revoked: {
    label: "Revoked",
    className:
      "border-[#dcdfe3] dark:border-[#2e3035] bg-[#f1f2f4] dark:bg-[#25272c] text-[#616161] dark:text-[#9ca3af]",
    icon: ShieldOff,
  },
};

function formatDate(value) {
  if (!value) return "Never";
  try {
    return new Date(value).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

/**
 * One-time credential reveal dialog. The backend returns a temporary password
 * exactly once; after dismissal it can never be retrieved again.
 */
function TemporaryPasswordDialog({ open, onOpenChange, data }) {
  const [copied, setCopied] = useState(false);
  if (!data) return null;
  const password = data.temporary_password;
  const email = data.credential?.email;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        `Email: ${email}\nTemporary password: ${password}`,
      );
      setCopied(true);
      toast.success("Credentials copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px] rounded-xl border-[#dcdfe3] dark:border-[#2e3035]">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20">
              <KeyRound className="size-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <DialogTitle className="text-[15px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
              Distributor App access created
            </DialogTitle>
          </div>
          <DialogDescription className="text-[13px] text-[#616161] dark:text-[#9ca3af]">
            Hand these credentials to the distributor. The temporary password is
            shown{" "}
            <span className="font-semibold text-foreground">only once</span> and
            must be changed at first login.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-[#616161] dark:text-[#9ca3af]">
              Login email
            </Label>
            <div className="h-9 flex items-center rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-[#f7f7f7] dark:bg-[#25272c] px-3 font-mono text-[13px] text-[#1a1a1a] dark:text-[#f3f4f6]">
              {email}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[12px] font-medium text-[#616161] dark:text-[#9ca3af]">
              Temporary password
            </Label>
            <div className="h-11 flex items-center justify-between rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-[#f7f7f7] dark:bg-[#25272c] pl-3 pr-1.5">
              <span className="font-mono text-[15px] font-semibold tracking-wide text-[#1a1a1a] dark:text-[#f3f4f6]">
                {password || "— set by admin —"}
              </span>
              {password ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopy}
                  className="h-8 px-2.5 text-[12px] font-medium border-[#c9cccf] dark:border-[#383a40] rounded-md"
                >
                  {copied ? (
                    <Check className="size-3.5 mr-1.5 text-emerald-600" />
                  ) : (
                    <Copy className="size-3.5 mr-1.5 text-[#616161]" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] rounded-lg"
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Create / invite a new app login. Rendered as a centered Shopify-Polaris dialog.
 */
function InviteUserDialog({ open, onOpenChange, onSubmit, submitting }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    setPassword: false,
    password: "",
  });
  const [errors, setErrors] = useState({});

  const reset = () => {
    setForm({
      name: "",
      email: "",
      phone: "",
      setPassword: false,
      password: "",
    });
    setErrors({});
  };

  const validate = () => {
    const next = {};
    if (!form.name || form.name.trim().length < 2)
      next.name = "Name must be at least 2 characters";
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      next.email = "Enter a valid email address";
    if (form.setPassword && (!form.password || form.password.length < 8))
      next.password = "Password must be at least 8 characters";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    onSubmit({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      password: form.setPassword && form.password ? form.password : undefined,
    });
  };

  const handleOpenChange = (next) => {
    if (submitting) return;
    if (!next) reset();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-[460px] p-5 gap-0 rounded-xl bg-[#f1f2f4] dark:bg-[#0f0f11] border border-[#dcdfe3] dark:border-[#2e3035] flex flex-col max-h-[90vh] overflow-hidden data-[state=open]:duration-500 data-[state=closed]:duration-300 data-[state=open]:slide-in-from-top-[8%] data-[state=closed]:slide-out-to-top-[4%]"
        style={{ animationTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        <DialogHeader className="space-y-0 shrink-0">
          <div className="flex items-start gap-2.5 pr-6">
            <div className="mt-0.5 p-1.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 shrink-0">
              <KeyRound className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-[14px] font-semibold leading-tight text-[#1a1a1a] dark:text-[#f3f4f6]">
                Invite app user
              </DialogTitle>
              <DialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-1">
                Create a login so they can sign in to the Distributor App and
                place orders.
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className="absolute top-3 right-3 p-1.5 rounded-md text-[#616161] dark:text-[#9ca3af] hover:bg-[#e1e3e5] dark:hover:bg-[#25272c] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6] transition-colors"
          >
            <X className="size-4" />
            <span className="sr-only">Close</span>
          </button>
        </DialogHeader>

        <div className="py-4 space-y-4 overflow-y-auto min-h-0">
          <div className="rounded-lg border border-[#dcdfe3] dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] p-3 flex items-start gap-2.5">
            <Smartphone className="size-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <p className="text-[12px] leading-relaxed text-[#616161] dark:text-[#9ca3af]">
              This person signs in to the{" "}
              <span className="font-semibold text-[#303030] dark:text-[#d1d5db]">
                Distributor App
              </span>{" "}
              with these credentials to place orders and view invoices.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="invite-name"
              className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]"
            >
              Full Name
            </Label>
            <Input
              id="invite-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Kasun Perera"
              className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
            />
            {errors.name ? (
              <p className="text-[11px] text-destructive">{errors.name}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="invite-email"
              className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]"
            >
              Email Address
            </Label>
            <Input
              id="invite-email"
              type="email"
              value={form.email}
              onChange={(e) =>
                setForm((f) => ({ ...f, email: e.target.value }))
              }
              placeholder="name@business.com"
              className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
            />
            {errors.email ? (
              <p className="text-[11px] text-destructive">{errors.email}</p>
            ) : (
              <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                Must be unique across the whole system.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="invite-phone"
              className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]"
            >
              Phone Number{" "}
              <span className="font-normal text-[#8c9196]">(optional)</span>
            </Label>
            <Input
              id="invite-phone"
              value={form.phone}
              onChange={(e) =>
                setForm((f) => ({ ...f, phone: e.target.value }))
              }
              placeholder="077 123 4567"
              className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
            />
          </div>

          <div className="rounded-lg border border-[#dcdfe3] dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div className="pr-4">
                <p className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                  Set password manually
                </p>
                <p className="text-[11px] text-[#616161] dark:text-[#9ca3af] mt-0.5">
                  Leave off to auto-generate a secure temporary password.
                </p>
              </div>
              <Switch
                checked={form.setPassword}
                onCheckedChange={(v) =>
                  setForm((f) => ({ ...f, setPassword: v }))
                }
              />
            </div>
            <div
              className={cn(
                "grid transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                form.setPassword
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <div className="pt-1 space-y-1.5">
                  <Input
                    type="text"
                    value={form.password}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, password: e.target.value }))
                    }
                    placeholder="Minimum 8 characters"
                    className="h-9 px-3 text-[13px] font-mono rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]"
                  />
                  {errors.password ? (
                    <p className="text-[11px] text-destructive">
                      {errors.password}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#e1e3e5] dark:border-[#2e3035] shrink-0 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={submitting}
            className="h-8 px-3 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="h-8 px-3.5 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] rounded-lg transition-all disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="size-3.5 mr-1.5 animate-spin" />
            ) : (
              <Plus className="size-3.5 mr-1.5" />
            )}
            {submitting ? "Creating..." : "Invite user"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CredentialCard({ credential, canEdit, canDelete, onReset, onRevoke }) {
  const meta = statusMeta[credential.status] || statusMeta.inactive;
  const StatusIcon = meta.icon;

  return (
    <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="size-10 shrink-0 rounded-lg bg-[#f1f2f4] dark:bg-[#25272c] border border-[#dcdfe3] dark:border-[#2e3035] flex items-center justify-center">
            <CircleUserRound className="size-5 text-[#616161] dark:text-[#9ca3af]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6] truncate">
                {credential.name}
              </h3>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] px-1.5 py-0 font-semibold gap-1",
                  meta.className,
                )}
              >
                <StatusIcon className="size-3" />
                {meta.label}
              </Badge>
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-[12px] text-[#616161] dark:text-[#9ca3af]">
                <Mail className="size-3.5" />
                <span className="font-mono truncate">{credential.email}</span>
              </div>
              {credential.phone ? (
                <div className="flex items-center gap-2 text-[12px] text-[#616161] dark:text-[#9ca3af]">
                  <Phone className="size-3.5" />
                  <span>{credential.phone}</span>
                </div>
              ) : null}
              <div className="flex items-center gap-2 text-[11px] text-[#8c9196] dark:text-[#6b7280]">
                <Clock className="size-3" />
                <span>Last login: {formatDate(credential.last_login)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canEdit && credential.status !== "revoked" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onReset(credential)}
              className="h-8 px-2.5 text-[12px] font-medium border-[#c9cccf] dark:border-[#383a40] rounded-lg"
            >
              <RotateCcw className="size-3.5 mr-1.5 text-[#616161]" />
              Reset password
            </Button>
          ) : null}
          {canDelete && credential.status !== "revoked" ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onRevoke(credential)}
              className="h-8 px-2.5 text-[12px] font-medium text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg"
            >
              <ShieldOff className="size-3.5 mr-1.5" />
              Revoke
            </Button>
          ) : null}
        </div>
      </div>

      {credential.password_reset_required && credential.status === "active" ? (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
          Password change required at next login.
        </div>
      ) : null}
    </div>
  );
}

export function DistributorCredentials({ distributorId }) {
  const router = useRouter();
  const { data: session } = useSession();
  const { canUpdate, canDelete } = usePermission();

  const [distributor, setDistributor] = useState(null);
  const [credentials, setCredentials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reveal, setReveal] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);

  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${session?.accessToken}` }),
    [session],
  );

  const fetchDistributor = useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributorId}`,
        { headers: authHeaders() },
      );
      const result = await res.json();
      if (result.status === "success") {
        setDistributor(result.data);
      }
    } catch (error) {
      console.error("Error fetching distributor:", error);
    }
  }, [session, distributorId, authHeaders]);

  const fetchCredentials = useCallback(async () => {
    if (!session?.accessToken) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributorId}/credentials`,
        { headers: authHeaders() },
      );
      const result = await res.json();
      if (result.status === "success") {
        setCredentials(Array.isArray(result.data) ? result.data : []);
      } else {
        toast.error(result.message || "Failed to load app access");
      }
    } catch (error) {
      console.error("Error fetching credentials:", error);
      toast.error("An error occurred while loading app access");
    } finally {
      setLoading(false);
    }
  }, [session, distributorId, authHeaders]);

  useEffect(() => {
    fetchDistributor();
    fetchCredentials();
  }, [fetchDistributor, fetchCredentials]);

  const handleCreate = async (payload) => {
    setSubmitting(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributorId}/credentials`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        },
      );
      const result = await res.json();
      if (res.ok && result.status === "success") {
        setInviteOpen(false);
        setReveal(result.data);
        fetchCredentials();
      } else {
        toast.error(result.message || "Failed to create access");
      }
    } catch (error) {
      console.error("Error creating credential:", error);
      toast.error("An error occurred while creating access");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    if (!resetTarget) return;
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributorId}/credentials/${resetTarget.id}/reset-password`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify({}),
        },
      );
      const result = await res.json();
      if (res.ok && result.status === "success") {
        setReveal(result.data);
        fetchCredentials();
      } else {
        toast.error(result.message || "Failed to reset password");
      }
    } catch (error) {
      console.error("Error resetting password:", error);
      toast.error("An error occurred while resetting password");
    } finally {
      setResetTarget(null);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributorId}/credentials/${revokeTarget.id}`,
        { method: "DELETE", headers: authHeaders() },
      );
      const result = await res.json();
      if (res.ok && result.status === "success") {
        toast.success("App access revoked");
        fetchCredentials();
      } else {
        toast.error(result.message || "Failed to revoke access");
      }
    } catch (error) {
      console.error("Error revoking credential:", error);
      toast.error("An error occurred while revoking access");
    } finally {
      setRevokeTarget(null);
    }
  };

  const activeCount = credentials.filter((c) => c.status === "active").length;

  return (
    <div className="min-h-screen bg-[#f1f2f4] dark:bg-[#0f0f11] text-[#1a1a1a] dark:text-[#f3f4f6] antialiased pb-16 transition-colors animate-page-enter">
      {/* Sticky header */}
      <header className="sticky top-0 z-30 bg-[#f1f2f4]/95 dark:bg-[#0f0f11]/95 backdrop-blur-md border-b border-[#e1e3e5] dark:border-[#2a2b2e] animate-page-header">
        <div className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => router.push("/distributors")}
              className="inline-flex items-center justify-center size-8 rounded-lg border border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] transition-colors shadow-xs"
              title="Back to distributors"
            >
              <ChevronLeft className="size-4.5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
              App Access
            </h1>
            {distributor ? (
              <Badge
                variant="outline"
                className="hidden sm:inline-flex text-[11px] px-2 py-0 font-medium border-[#dcdfe3] dark:border-[#2e3035] text-[#616161] dark:text-[#9ca3af]"
              >
                {distributor.name}
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchCredentials}
              className="h-8 w-8 p-0 rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e]"
            >
              <RefreshCcw
                className={cn("size-3.5", loading && "animate-spin")}
              />
            </Button>
            {canUpdate(CUSTOMER) ? (
              <Button
                size="sm"
                onClick={() => setInviteOpen(true)}
                className="h-8 px-4 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] rounded-lg"
              >
                <Plus className="size-3.5 mr-1.5" />
                Invite user
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_330px] gap-6 items-start">
          {/* Left column */}
          <div className="space-y-6 min-w-0">
            <div
              className="flex items-center justify-between animate-stagger-fade"
              style={{ "--stagger-delay": "60ms" }}
            >
              <div>
                <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
                  Distributor App logins
                </h2>
                <p className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-0.5">
                  People who can sign in to the distributor app for this
                  partner.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="size-6 animate-spin text-[#8c9196]" />
              </div>
            ) : credentials.length === 0 ? (
              <div
                className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-dashed border-[#dcdfe3] dark:border-[#2e3035] p-10 flex flex-col items-center text-center animate-stagger-fade"
                style={{ "--stagger-delay": "120ms" }}
              >
                <div className="p-3 rounded-xl bg-[#f1f2f4] dark:bg-[#25272c] border border-[#dcdfe3] dark:border-[#2e3035]">
                  <KeyRound className="size-6 text-[#616161] dark:text-[#9ca3af]" />
                </div>
                <h3 className="mt-4 text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
                  No app access yet
                </h3>
                <p className="mt-1 text-[12px] text-[#616161] dark:text-[#9ca3af] max-w-sm">
                  Create a login so this distributor can use the mobile app to
                  place orders and view invoices.
                </p>
                {canUpdate(CUSTOMER) ? (
                  <Button
                    onClick={() => setInviteOpen(true)}
                    className="mt-4 h-8 px-4 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] rounded-lg"
                  >
                    <Plus className="size-3.5 mr-1.5" />
                    Invite user
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-3">
                {credentials.map((c, i) => (
                  <div
                    key={c.id}
                    className="animate-stagger-fade"
                    style={{ "--stagger-delay": `${120 + i * 60}ms` }}
                  >
                    <CredentialCard
                      credential={c}
                      canEdit={canUpdate(CUSTOMER)}
                      canDelete={canDelete(CUSTOMER)}
                      onReset={setResetTarget}
                      onRevoke={setRevokeTarget}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div className="space-y-6">
            <div
              className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-5 space-y-4 animate-stagger-fade"
              style={{ "--stagger-delay": "100ms" }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
                  Summary
                </h2>
                <span className="text-[11px] font-medium text-[#8c9196] dark:text-[#6b7280] tabular-nums">
                  {activeCount}/{credentials.length} active
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-[#dcdfe3] dark:border-[#2e3035] bg-[#f7f7f7] dark:bg-[#25272c] p-3">
                  <div className="flex items-center gap-1.5 text-[#616161] dark:text-[#9ca3af]">
                    <KeyRound className="size-3.5" />
                    <span className="text-[11px] font-medium uppercase tracking-wide">
                      Logins
                    </span>
                  </div>
                  <p className="mt-1.5 text-[20px] font-semibold leading-none tabular-nums text-[#1a1a1a] dark:text-[#f3f4f6]">
                    {credentials.length}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3">
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="size-3.5" />
                    <span className="text-[11px] font-medium uppercase tracking-wide">
                      Active
                    </span>
                  </div>
                  <p className="mt-1.5 text-[20px] font-semibold leading-none tabular-nums text-emerald-700 dark:text-emerald-400">
                    {activeCount}
                  </p>
                </div>
              </div>

              {credentials.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-[#f1f2f4] dark:bg-[#25272c] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                      style={{
                        width: `${Math.round((activeCount / credentials.length) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                    {Math.round((activeCount / credentials.length) * 100)}% of
                    logins are active
                  </p>
                </div>
              ) : null}

              {distributor ? (
                <div className="pt-3 border-t border-[#f1f2f4] dark:border-[#2a2b2e] space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#8c9196]">
                    Partner
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="size-7 shrink-0 rounded-md bg-[#f1f2f4] dark:bg-[#25272c] border border-[#dcdfe3] dark:border-[#2e3035] flex items-center justify-center">
                      <CircleUserRound className="size-4 text-[#616161] dark:text-[#9ca3af]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#1a1a1a] dark:text-[#f3f4f6] truncate">
                        {distributor.name}
                      </p>
                      {distributor.email ? (
                        <p className="text-[11px] font-mono text-[#616161] dark:text-[#9ca3af] truncate">
                          {distributor.email}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <div
              className="rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] bg-[#f7f7f7] dark:bg-[#25272c] p-4 flex items-start gap-2.5 animate-stagger-fade"
              style={{ "--stagger-delay": "160ms" }}
            >
              <Smartphone className="size-4 shrink-0 mt-0.5 text-[#616161] dark:text-[#9ca3af]" />
              <p className="text-[12px] leading-relaxed text-[#616161] dark:text-[#9ca3af]">
                Credentials work only in the Distributor App — they can&apos;t
                sign in to this web dashboard.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Invite app user dialog */}
      <InviteUserDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onSubmit={handleCreate}
        submitting={submitting}
      />

      <TemporaryPasswordDialog
        open={!!reveal}
        onOpenChange={(o) => !o && setReveal(null)}
        data={reveal}
      />

      {/* Reset confirm */}
      <AlertDialog
        open={!!resetTarget}
        onOpenChange={(o) => !o && setResetTarget(null)}
      >
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Reset password?</AlertDialogTitle>
            <AlertDialogDescription>
              A new temporary password will be generated for{" "}
              <span className="font-semibold text-foreground">
                {resetTarget?.name}
              </span>{" "}
              and all their active sessions will be signed out.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReset}
              className="bg-[#1a1a1a] hover:bg-[#303030] dark:bg-white dark:text-[#1a1a1a]"
            >
              Reset password
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Revoke confirm */}
      <AlertDialog
        open={!!revokeTarget}
        onOpenChange={(o) => !o && setRevokeTarget(null)}
      >
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke app access?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-semibold text-foreground">
                {revokeTarget?.name}
              </span>{" "}
              will immediately lose access to the Distributor App. This cannot
              be undone — you&apos;d need to create a new login.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevoke}
              className="bg-destructive hover:bg-destructive/90 text-white"
            >
              Revoke access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
