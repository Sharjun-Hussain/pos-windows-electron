"use client";

import axios from "axios";
import { BRAND } from "@/config/brand";
import {
  Activity,
  Building2,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  GitBranch,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Phone,
  QrCode,
  Save,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Type,
  User,
  UserRoundCog,
  Wind,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, getImageUrl } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";

const chipColors = {
  emerald:
    "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400",
  blue: "bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400",
  violet:
    "bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400",
  amber: "bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400",
  rose: "bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400",
  slate: "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400",
};

const SectionCard = ({
  icon: Icon,
  title,
  subtitle,
  children,
  accent = "emerald",
  id,
}) => {
  return (
    <div
      id={id}
      className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden scroll-mt-24"
    >
      <div className="px-6 py-5 border-b border-border flex items-center gap-4">
        <div className={cn("p-2.5 rounded-xl", chipColors[accent])}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground tracking-tight">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
        </div>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
};

const activityMeta = (action) => {
  switch (action) {
    case "LOGIN":
      return { icon: LogIn, color: "emerald" };
    case "LOGOUT":
      return { icon: LogOut, color: "slate" };
    case "PASSWORD_CHANGE":
      return { icon: KeyRound, color: "violet" };
    case "PROFILE_UPDATE":
      return { icon: Pencil, color: "blue" };
    case "TOTP_ENABLE":
      return { icon: ShieldCheck, color: "emerald" };
    case "TOTP_DISABLE":
      return { icon: ShieldAlert, color: "amber" };
    case "CREATE":
      return { icon: CheckCircle2, color: "emerald" };
    case "UPDATE":
      return { icon: Pencil, color: "blue" };
    case "DELETE":
      return { icon: ShieldAlert, color: "rose" };
    default:
      return { icon: Activity, color: "slate" };
  }
};

const humanizeAction = (action) => {
  if (!action) return "Activity";
  const words = action.toLowerCase().replace(/_/g, " ").split(" ");
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
};

const activityTitle = (a) => {
  switch (a.action) {
    case "LOGIN":
      return a.status === "failure" ? "Failed sign-in attempt" : "Signed in";
    case "LOGOUT":
      return "Signed out";
    case "PASSWORD_CHANGE":
      return "Password changed";
    case "PROFILE_UPDATE":
      return a.description || "Profile updated";
    case "TOTP_ENABLE":
      return "Two-factor authentication enabled";
    case "TOTP_DISABLE":
      return "Two-factor authentication disabled";
    case "SESSION_REVOKE":
      return a.description || "Session signed out";
    default:
      return a.description || humanizeAction(a.action);
  }
};

export default function ProfilePage() {
  const { data: session, update } = useSession();
  const { theme, setTheme } = useTheme();
  const storeLanguage = useSettingsStore((s) => s.global.language || "en");
  const setGlobalSettings = useSettingsStore((s) => s.setGlobalSettings);
  const fileInputRef = useRef(null);

  const [profileForm, setProfileForm] = useState({ name: "", phone: "" });
  const [meInfo, setMeInfo] = useState({
    phone: "",
    last_login: null,
    created_at: null,
  });
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [passwordErrors, setPasswordErrors] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
    general: "",
  });
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  // Personal security (same /auth/* endpoints as everywhere else)
  const [twoFA, setTwoFA] = useState(false);
  const [faSetup, setFaSetup] = useState(null);
  const [faCode, setFaCode] = useState("");
  const [faPw, setFaPw] = useState("");
  const [faBusy, setFaBusy] = useState(false);
  const [tokens, setTokens] = useState([]);
  const [activeTokens, setActiveTokens] = useState(0);
  const [activity, setActivity] = useState([]);
  const [crmA11y, setCrmA11y] = useState({
    largeText: false,
    reduceMotion: false,
  });

  useEffect(() => {
    if (session?.user) {
      setProfileForm((p) => ({
        ...p,
        name: session.user.name || "",
      }));

      // If we don't have a local file selected, sync with session image
      // This ensures that on initial load or after session update, the correct image is shown
      if (!avatarFile && session.user.image) {
        const base = getImageUrl(session.user.image);
        const version = Date.now(); // Use current time as fallback version
        setAvatarPreview(
          `${base}${base.includes("?") ? "&" : "?"}v=${version}`,
        );
      }
    }
  }, [session, avatarFile]);

  const getUserInitials = (name) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const authHeaders = () => ({
    Authorization: `Bearer ${session?.accessToken}`,
  });
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL;

  useEffect(() => {
    if (!session?.accessToken) return;
    const headers = { Authorization: `Bearer ${session.accessToken}` };
    const base = process.env.NEXT_PUBLIC_API_BASE_URL;
    (async () => {
      try {
        const [meRes, faRes, sessRes, cfgRes, actRes] = await Promise.all([
          axios.get(`${base}/auth/me`, { headers }),
          axios.get(`${base}/auth/2fa/status`, { headers }),
          axios.get(`${base}/auth/sessions`, {
            headers,
            params: { t: Date.now() },
          }),
          axios.get(`${base}/crm/settings`, { headers }),
          axios.get(`${base}/auth/me/activity`, { headers }),
        ]);
        if (meRes.data?.status === "success") {
          const u = meRes.data.data?.user;
          if (u) {
            setMeInfo({
              phone: u.phone || "",
              last_login: u.last_login || null,
              created_at: u.created_at || null,
            });
            setProfileForm((p) => ({ ...p, phone: u.phone || "" }));
          }
        }
        if (faRes.data?.status === "success")
          setTwoFA(!!faRes.data.data?.enabled);
        if (sessRes.data?.status === "success") {
          setTokens(sessRes.data.data?.tokens || []);
          setActiveTokens(sessRes.data.data?.activeTokens ?? 0);
        }
        const prefs = cfgRes.data?.data?.preferences;
        if (prefs) {
          setCrmA11y({
            largeText: !!prefs.largeText,
            reduceMotion: !!prefs.reduceMotion,
          });
        }
        if (actRes.data?.status === "success") {
          setActivity(actRes.data.data?.activity || []);
        }
      } catch {
        /* sections stay empty on error */
      }
    })();
  }, [session?.accessToken]);

  const faApi = async (method, path, body) => {
    const res = await axios({
      method,
      url: `${apiBase}${path}`,
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      data: body,
    });
    if (res.data?.status !== "success")
      throw new Error(res.data?.message || "Request failed");
    return res.data.data;
  };

  const saveCrmA11y = async (patch) => {
    setCrmA11y((prev) => ({ ...prev, ...patch }));
    try {
      const data = await faApi("post", "/crm/settings", { preferences: patch });
      if (data?.preferences) {
        setCrmA11y({
          largeText: !!data.preferences.largeText,
          reduceMotion: !!data.preferences.reduceMotion,
        });
      }
      toast.success("Preference saved");
    } catch (e) {
      toast.error(e.response?.data?.message || e.message);
    }
  };

  const startFaSetup = async () => {
    setFaBusy(true);
    try {
      const data = await faApi("post", "/auth/2fa/setup");
      setFaSetup(data);
      setFaCode("");
      toast.success("Scan the key, then verify a code");
    } catch (e) {
      toast.error(e.response?.data?.message || e.message);
    } finally {
      setFaBusy(false);
    }
  };

  const confirmFaEnable = async () => {
    if (faCode.replace(/\D/g, "").length !== 6)
      return toast.error("Enter the 6-digit code");
    setFaBusy(true);
    try {
      await faApi("post", "/auth/2fa/enable", { code: faCode });
      setTwoFA(true);
      setFaSetup(null);
      toast.success("Two-factor authentication enabled");
    } catch (e) {
      toast.error(e.response?.data?.message || e.message);
    } finally {
      setFaBusy(false);
    }
  };

  const disableFa = async () => {
    if (!faPw && faCode.replace(/\D/g, "").length !== 6)
      return toast.error("Enter your password or a current code");
    setFaBusy(true);
    try {
      await faApi("post", "/auth/2fa/disable", {
        password: faPw || undefined,
        code: faCode || undefined,
      });
      setTwoFA(false);
      setFaPw("");
      setFaCode("");
      toast.success("Two-factor authentication disabled");
    } catch (e) {
      toast.error(e.response?.data?.message || e.message);
    } finally {
      setFaBusy(false);
    }
  };

  const refreshSessions = async () => {
    try {
      const sessRes = await axios.get(`${apiBase}/auth/sessions`, {
        headers: authHeaders(),
        params: { t: Date.now() },
      });
      if (sessRes.data?.status === "success") {
        setTokens(sessRes.data.data?.tokens || []);
        setActiveTokens(sessRes.data.data?.activeTokens ?? 0);
      }
    } catch (_e) {
      /* keep current list */
    }
  };

  const refreshActivity = async () => {
    try {
      const actRes = await axios.get(`${apiBase}/auth/me/activity`, {
        headers: authHeaders(),
        params: { t: Date.now() },
      });
      if (actRes.data?.status === "success") {
        setActivity(actRes.data.data?.activity || []);
      }
    } catch (_e) {
      /* keep current list */
    }
  };

  const revokeOthers = async () => {
    try {
      // Optimistic: keep only the first token (current session)
      const kept = tokens.slice(0, 1);
      setTokens(kept);
      setActiveTokens(kept.length);
      const data = await faApi("post", "/auth/sessions/revoke-others");
      toast.success(
        data?.revoked > 0
          ? "Other sessions signed out"
          : "No other sessions found",
      );
      await refreshSessions();
      await refreshActivity();
    } catch (e) {
      // Restore on failure
      await refreshSessions();
      toast.error(e.response?.data?.message || e.message);
    }
  };

  const revokeOne = async (id) => {
    // Optimistic: remove from list immediately
    setTokens((prev) => prev.filter((t) => t.id !== id));
    setActiveTokens((prev) => Math.max(0, prev - 1));
    try {
      await faApi("post", `/auth/sessions/${id}/revoke`);
      toast.success("Session signed out");
      await refreshSessions();
      await refreshActivity();
    } catch (e) {
      // Restore list on failure
      await refreshSessions();
      toast.error(e.response?.data?.message || e.message);
    }
  };

  const relTime = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const mins = Math.floor((Date.now() - d.getTime()) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const h = Math.floor(mins / 60);
    if (h < 24) return `${h}h ago`;
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  const formatDate = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const uploadAvatar = async (file) => {
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("profile_image", file);
      const response = await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/me`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
            "Content-Type": "multipart/form-data",
          },
        },
      );
      const updatedUser = response.data?.data?.user;
      if (updatedUser) {
        await update({ image: updatedUser.profile_image });
        const base = getImageUrl(updatedUser.profile_image);
        const timestamp = Date.now();
        setAvatarPreview(
          `${base}${base.includes("?") ? "&" : "?"}v=${timestamp}`,
        );
      }
      setAvatarFile(null);
      toast.success("Profile photo updated");
      await refreshActivity();
    } catch (err) {
      setAvatarFile(null);
      if (session?.user?.image) {
        const base = getImageUrl(session.user.image);
        setAvatarPreview(
          `${base}${base.includes("?") ? "&" : "?"}v=${Date.now()}`,
        );
      } else {
        setAvatarPreview(null);
      }
      toast.error(
        err?.response?.data?.message || "Failed to update profile photo.",
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    uploadAvatar(file);
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("name", profileForm.name);
      formData.append("phone", profileForm.phone);
      if (avatarFile) formData.append("profile_image", avatarFile);

      const response = await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/me`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
            "Content-Type": "multipart/form-data",
          },
        },
      );

      const updatedUser = response.data?.data?.user;
      if (updatedUser) {
        // Update session state
        await update({
          name: updatedUser.name,
          image: updatedUser.profile_image,
        });

        // Immediately update local UI state from the confirmed backend response
        // This bypasses any session update lag or caching issues
        setAvatarFile(null);
        const base = getImageUrl(updatedUser.profile_image);
        const timestamp = Date.now();
        setAvatarPreview(
          `${base}${base.includes("?") ? "&" : "?"}v=${timestamp}`,
        );
        setProfileForm({
          name: updatedUser.name,
          phone: updatedUser.phone || "",
        });
        setMeInfo((m) => ({ ...m, phone: updatedUser.phone || "" }));
      }

      toast.success("Profile updated successfully!");
      await refreshActivity();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    // Reset errors
    setPasswordErrors({
      current_password: "",
      new_password: "",
      confirm_password: "",
      general: "",
    });

    let hasError = false;
    if (passwordForm.current_password === passwordForm.new_password) {
      setPasswordErrors((p) => ({
        ...p,
        new_password:
          "New password cannot be the same as your current password.",
      }));
      hasError = true;
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordErrors((p) => ({
        ...p,
        confirm_password: "New passwords do not match.",
      }));
      hasError = true;
    }
    if (passwordForm.new_password.length < 8) {
      setPasswordErrors((p) => ({
        ...p,
        new_password: "Password must be at least 8 characters.",
      }));
      hasError = true;
    }

    if (hasError) return;

    setSavingPassword(true);
    try {
      await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/me`,
        {
          current_password: passwordForm.current_password,
          new_password: passwordForm.new_password,
        },
        { headers: { Authorization: `Bearer ${session.accessToken}` } },
      );
      toast.success("Password changed successfully!");
      setPasswordForm({
        current_password: "",
        new_password: "",
        confirm_password: "",
      });
      await refreshActivity();
    } catch (err) {
      const msg = err?.response?.data?.message || "Failed to change password.";
      // Map API errors to the correct field intelligently
      if (msg.toLowerCase().includes("current password")) {
        setPasswordErrors((p) => ({ ...p, current_password: msg }));
      } else {
        setPasswordErrors((p) => ({ ...p, general: msg }));
      }
    } finally {
      setSavingPassword(false);
    }
  };

  const statItems = [
    {
      icon: CalendarDays,
      label: "Member since",
      value: formatDate(meInfo.created_at),
      color: "emerald",
    },
    {
      icon: Clock,
      label: "Last sign-in",
      value: meInfo.last_login ? formatDate(meInfo.last_login) : "—",
      color: "blue",
    },
    {
      icon: Smartphone,
      label: "Active sessions",
      value: `${activeTokens}`,
      color: "violet",
    },
    {
      icon: Building2,
      label: "Organisation",
      value: session?.user?.organization?.name || "—",
      color: "amber",
    },
    {
      icon: GitBranch,
      label: "Branches",
      value: session?.user?.branches ? `${session.user.branches.length}` : "—",
      color: "rose",
    },
  ];

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const copyText = (value, label) => {
    if (value) {
      navigator.clipboard?.writeText(value);
      toast.success(label || "Copied");
    }
  };

  return (
    <div className="p-6 lg:p-8 w-full space-y-6">
      {/* Hero header */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div
          className="relative h-32 sm:h-44 overflow-hidden"
          style={{
            backgroundImage:
              "linear-gradient(120deg, #059669 0%, #0ea5e9 55%, #7c3aed 100%)",
          }}
        >
          <div
            className="absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "radial-gradient(circle at 15% 25%, rgba(255,255,255,0.9) 0, transparent 32%), radial-gradient(circle at 85% 75%, rgba(255,255,255,0.7) 0, transparent 28%), radial-gradient(circle at 60% 10%, rgba(255,255,255,0.5) 0, transparent 22%)",
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, #fff 0, #fff 1px, transparent 1px, transparent 22px), repeating-linear-gradient(90deg, #fff 0, #fff 1px, transparent 1px, transparent 22px)",
            }}
          />
          <div className="absolute -top-16 -right-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 left-1/4 h-56 w-56 rounded-full bg-black/10 blur-2xl" />
          <div className="absolute bottom-4 right-6 hidden sm:flex items-center gap-2">
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-white text-xs font-bold shadow-sm">
              <Building2 className="h-3.5 w-3.5" />
              {session?.user?.organization?.name || BRAND.name}
            </span>
          </div>
        </div>

        <div className="px-6 pb-6">
          <div className="-mt-14 w-fit">
            <div className="relative shrink-0 group">
              <Avatar className="h-28 w-28 rounded-2xl border-4 border-card shadow-xl">
                <AvatarImage
                  src={avatarPreview}
                  className="object-cover rounded-2xl"
                />
                <AvatarFallback className="text-3xl font-bold rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600">
                  {getUserInitials(profileForm.name)}
                </AvatarFallback>
              </Avatar>
              <span
                title="Account active"
                className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-emerald-500 border-4 border-card flex items-center justify-center"
              >
                <Check className="h-3 w-3 text-white" />
              </span>
              <button
                type="button"
                onClick={() =>
                  !uploadingAvatar && fileInputRef.current?.click()
                }
                aria-label={
                  uploadingAvatar
                    ? "Uploading profile photo"
                    : "Change profile photo"
                }
                disabled={uploadingAvatar}
                className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity disabled:opacity-100"
              >
                {uploadingAvatar ? (
                  <span className="animate-spin h-6 w-6 border-2 border-white/40 border-t-white rounded-full" />
                ) : (
                  <Camera className="h-6 w-6 text-white" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>
          </div>

          <div className="mt-4 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              {profileForm.name || session?.user?.name || "Your profile"}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
              <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {session?.user?.email || "—"}
                {session?.user?.email && (
                  <button
                    type="button"
                    onClick={() =>
                      copyText(session?.user?.email, "Email copied")
                    }
                    aria-label="Copy email address"
                    className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                )}
              </p>
              {profileForm.phone && (
                <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" />
                  {profileForm.phone}
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-1">
              <Fingerprint className="h-3.5 w-3.5" />
              <span className="font-semibold uppercase tracking-wider">
                User ID
              </span>
              <span className="font-mono truncate max-w-[240px]">
                {session?.user?.id || "—"}
              </span>
              {session?.user?.id && (
                <button
                  type="button"
                  onClick={() => copyText(session.user.id, "User ID copied")}
                  aria-label="Copy user ID"
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
            </p>
            {session?.user?.roles?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {session.user.roles.slice(0, 3).map((role) => (
                  <span
                    key={role}
                    className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold"
                  >
                    {role}
                  </span>
                ))}
                {twoFA && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[11px] font-bold flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3" /> 2FA on
                  </span>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => scrollToSection("profile-personal-details")}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit profile
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => scrollToSection("profile-security")}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Security
              </Button>
              {tokens.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-rose-500 hover:text-rose-600"
                  onClick={revokeOthers}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Sign out others
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-6">
            {statItems.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className="bg-muted/40 border border-border rounded-xl px-4 py-3"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1">
                    <span className={cn("p-1 rounded-md", chipColors[s.color])}>
                      <Icon className="h-3 w-3" />
                    </span>
                    {s.label}
                  </p>
                  <p className="text-sm font-bold text-foreground truncate">
                    {s.value}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left column */}
        <div className="space-y-6">
          {/* Personal Details */}
          <SectionCard
            id="profile-personal-details"
            icon={Pencil}
            title="Personal Details"
            subtitle="Update your display name and phone number. Your profile photo above saves instantly."
            accent="emerald"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Full Name
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    value={profileForm.name}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="Your full name"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Phone Number
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    value={profileForm.phone}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="+94 71 234 5678"
                    inputMode="tel"
                  />
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9 bg-muted/40 cursor-not-allowed"
                    value={session?.user?.email || ""}
                    readOnly
                    disabled
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Email cannot be changed. Use it when you sign in.
                </p>
              </div>
            </div>

            <div className="flex justify-end mt-6">
              <Button
                onClick={handleSaveProfile}
                disabled={saving}
                className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {saving ? (
                  <span className="flex items-center gap-2">
                    <span className="animate-spin h-4 w-4 border-2 border-white/40 border-t-white rounded-full" />
                    Saving...
                  </span>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </SectionCard>

          {/* Account Info */}
          <SectionCard
            icon={UserRoundCog}
            title="Account Info"
            subtitle="Your role and account status."
            accent="blue"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: "Role", value: session?.user?.roles?.[0] || "—" },
                {
                  label: "Organisation",
                  value: session?.user?.organization_id
                    ? session?.user?.organization?.name || "Assigned"
                    : "—",
                },
                {
                  label: "Status",
                  value: (
                    <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" /> Active
                    </span>
                  ),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="bg-muted/40 border border-border rounded-lg px-4 py-3"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    {item.label}
                  </p>
                  <p className="text-sm font-bold text-foreground truncate">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* Personalization */}
          <SectionCard
            icon={Palette}
            title="Personalization"
            subtitle="How the app looks and reads for you."
            accent="violet"
          >
            <div className="space-y-5">
              <fieldset>
                <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Theme
                </legend>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    {
                      id: "light",
                      label: "Light",
                      hint: "Bright & clean",
                      icon: Sun,
                    },
                    {
                      id: "dark",
                      label: "Dark",
                      hint: "Easy on the eyes",
                      icon: Moon,
                    },
                    {
                      id: "system",
                      label: "System",
                      hint: "Follows device",
                      icon: Monitor,
                    },
                  ].map((t) => {
                    const active =
                      theme === t.id ||
                      (t.id === "system" && !["light", "dark"].includes(theme));
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTheme(t.id)}
                        className={cn(
                          "relative rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
                          active
                            ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-500/10 shadow-sm"
                            : "border-border hover:bg-muted/40 hover:border-muted-foreground/30",
                        )}
                      >
                        {active && (
                          <span className="absolute top-2 right-2 p-0.5 rounded-full bg-emerald-600 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        <span
                          className={cn(
                            "p-1.5 rounded-lg inline-flex mb-2",
                            active
                              ? "bg-emerald-600/10 text-emerald-600 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <p
                          className={cn(
                            "text-sm font-bold leading-tight",
                            active
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-foreground",
                          )}
                        >
                          {t.label}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                          {t.hint}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Language
                </Label>
                <div className="relative mt-2">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <select
                    aria-label="Language"
                    value={storeLanguage}
                    onChange={(e) =>
                      setGlobalSettings({ language: e.target.value })
                    }
                    className="w-full h-11 rounded-xl border border-border bg-background pl-9 pr-9 text-sm font-medium outline-none transition-colors appearance-none cursor-pointer hover:border-muted-foreground/30 focus:border-emerald-500"
                  >
                    <option value="en">English</option>
                    <option value="ta">Tamil – தமிழ்</option>
                    <option value="ar">Arabic – العربية</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Reading & motion
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    className={cn(
                      "flex items-center gap-3 rounded-xl border p-3.5 transition-colors",
                      crmA11y.largeText
                        ? "border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-500/5"
                        : "border-border",
                    )}
                  >
                    <span
                      className={cn(
                        "p-2 rounded-lg shrink-0",
                        crmA11y.largeText
                          ? "bg-emerald-600/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Type className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold leading-tight">
                        Larger text
                      </p>
                      <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                        Boosts reading size
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={crmA11y.largeText}
                      aria-label="Larger text"
                      onClick={() =>
                        saveCrmA11y({ largeText: !crmA11y.largeText })
                      }
                      className={cn(
                        "relative w-10 h-[22px] rounded-full shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
                        crmA11y.largeText
                          ? "bg-emerald-600"
                          : "bg-slate-200 dark:bg-zinc-700",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform",
                          crmA11y.largeText && "translate-x-5",
                        )}
                      />
                    </button>
                  </div>
                  <div
                    className={cn(
                      "flex items-center gap-3 rounded-xl border p-3.5 transition-colors",
                      crmA11y.reduceMotion
                        ? "border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-500/5"
                        : "border-border",
                    )}
                  >
                    <span
                      className={cn(
                        "p-2 rounded-lg shrink-0",
                        crmA11y.reduceMotion
                          ? "bg-emerald-600/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Wind className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold leading-tight">
                        Reduce motion
                      </p>
                      <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                        Calms animations
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={crmA11y.reduceMotion}
                      aria-label="Reduce motion"
                      onClick={() =>
                        saveCrmA11y({ reduceMotion: !crmA11y.reduceMotion })
                      }
                      className={cn(
                        "relative w-10 h-[22px] rounded-full shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50",
                        crmA11y.reduceMotion
                          ? "bg-emerald-600"
                          : "bg-slate-200 dark:bg-zinc-700",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform",
                          crmA11y.reduceMotion && "translate-x-5",
                        )}
                      />
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Text size and motion apply inside the CRM. Language applies
                everywhere immediately.
              </p>
            </div>
          </SectionCard>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Two-Factor Authentication */}
          <SectionCard
            id="profile-security"
            icon={ShieldCheck}
            title="Two-Factor Authentication"
            subtitle="Time-based codes from any authenticator app. Enforced at every sign-in once enabled."
            accent="emerald"
          >
            <div
              className={cn(
                "flex items-center gap-3 rounded-xl border p-3.5 mb-4",
                twoFA
                  ? "border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-500/10"
                  : "border-border bg-muted/30",
              )}
            >
              <span
                className={cn(
                  "p-2 rounded-lg shrink-0",
                  twoFA
                    ? "bg-emerald-600/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-muted text-muted-foreground",
                )}
              >
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold leading-tight">
                  {twoFA ? "Protected" : "Not protected"}
                </p>
                <p className="text-xs text-muted-foreground leading-tight mt-0.5">
                  {twoFA
                    ? "A code is required at every sign-in."
                    : "Turn it on to require a code at sign-in."}
                </p>
              </div>
              {!twoFA && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 shrink-0"
                  onClick={startFaSetup}
                  disabled={faBusy}
                >
                  {faBusy ? "Preparing…" : "Enable 2FA"}
                </Button>
              )}
            </div>

            {!twoFA && faSetup && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/5 p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  {faSetup.otpauth_url && (
                    <div className="shrink-0 mx-auto sm:mx-0">
                      <div className="bg-white p-3 rounded-xl shadow-sm border border-border inline-block">
                        <QRCodeSVG
                          value={faSetup.otpauth_url}
                          size={148}
                          level="M"
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground text-center mt-1.5 flex items-center justify-center gap-1">
                        <QrCode className="h-3 w-3" />
                        Scan with your app
                      </p>
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-3">
                    <div>
                      <p className="text-sm font-bold">1. Scan the QR code</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Google Authenticator, 1Password, Authy — any TOTP app
                        works. Can&apos;t scan? Enter this key manually:
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 min-w-0 px-3 py-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-border text-xs font-mono font-medium tracking-[0.18em] break-all leading-relaxed text-foreground">
                        {faSetup.secret.replace(/(.{4})/g, "$1 ").trim()}
                      </code>
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => {
                          navigator.clipboard?.writeText(faSetup.secret);
                          toast.success("Secret copied");
                        }}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>
                </div>
                <div className="pt-3 border-t border-emerald-500/20">
                  <p className="text-sm font-bold">
                    2. Enter the current 6-digit code to finish
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <Input
                      aria-label="Authenticator code"
                      value={faCode}
                      onChange={(e) =>
                        setFaCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="123456"
                      inputMode="numeric"
                      maxLength={6}
                      className="w-40 text-center font-mono font-bold tracking-[0.3em]"
                    />
                    <Button
                      size="sm"
                      onClick={confirmFaEnable}
                      disabled={faBusy}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Verify & enable
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setFaSetup(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {twoFA && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-50/50 dark:bg-amber-500/5 p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Turn off 2FA — confirm with your password or a current code
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    aria-label="Current password"
                    type="password"
                    value={faPw}
                    onChange={(e) => setFaPw(e.target.value)}
                    placeholder="Current password"
                    className="flex-1 min-w-[160px]"
                  />
                  <Input
                    aria-label="Current authenticator code"
                    value={faCode}
                    onChange={(e) =>
                      setFaCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="or 6-digit code"
                    inputMode="numeric"
                    maxLength={6}
                    className="w-36 text-center font-mono"
                  />
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={disableFa}
                    disabled={faBusy}
                  >
                    Disable 2FA
                  </Button>
                </div>
              </div>
            )}
          </SectionCard>

          {/* Change Password */}
          <SectionCard
            icon={KeyRound}
            title="Change Password"
            subtitle="Use a strong password of at least 8 characters."
            accent="violet"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { key: "current", label: "Current Password", show: "current" },
                { key: "new", label: "New Password", show: "new" },
                {
                  key: "confirm",
                  label: "Confirm New Password",
                  show: "confirm",
                },
              ].map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {field.label}
                  </Label>
                  <div className="relative">
                    <Lock
                      className={cn(
                        "absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4",
                        passwordErrors[
                          field.key === "confirm"
                            ? "confirm_password"
                            : field.key === "new"
                              ? "new_password"
                              : "current_password"
                        ]
                          ? "text-red-500"
                          : "text-muted-foreground",
                      )}
                    />
                    <Input
                      type={showPasswords[field.show] ? "text" : "password"}
                      className={cn(
                        "pl-9 pr-9",
                        passwordErrors[
                          field.key === "confirm"
                            ? "confirm_password"
                            : field.key === "new"
                              ? "new_password"
                              : "current_password"
                        ] && "border-red-500 focus-visible:ring-red-500/30",
                      )}
                      value={
                        passwordForm[
                          `${field.key === "confirm" ? "confirm_password" : field.key === "new" ? "new_password" : "current_password"}`
                        ]
                      }
                      onChange={(e) => {
                        const key =
                          field.key === "confirm"
                            ? "confirm_password"
                            : field.key === "new"
                              ? "new_password"
                              : "current_password";
                        setPasswordForm((p) => ({
                          ...p,
                          [key]: e.target.value,
                        }));
                        // clear error on type
                        if (passwordErrors[key])
                          setPasswordErrors((p) => ({ ...p, [key]: "" }));
                      }}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((s) => ({
                          ...s,
                          [field.show]: !s[field.show],
                        }))
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPasswords[field.show] ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {/* Field specific error output */}
                  {passwordErrors[
                    field.key === "confirm"
                      ? "confirm_password"
                      : field.key === "new"
                        ? "new_password"
                        : "current_password"
                  ] && (
                    <p className="text-[11px] text-red-500 font-medium mt-1">
                      {
                        passwordErrors[
                          field.key === "confirm"
                            ? "confirm_password"
                            : field.key === "new"
                              ? "new_password"
                              : "current_password"
                        ]
                      }
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Global error output */}
            {passwordErrors.general && (
              <div className="mt-4 p-3 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm rounded-lg border border-red-200 dark:border-red-500/20">
                {passwordErrors.general}
              </div>
            )}

            <div className="flex justify-end mt-6">
              <Button
                onClick={handleChangePassword}
                disabled={
                  savingPassword ||
                  !passwordForm.current_password ||
                  !passwordForm.new_password
                }
                variant="outline"
                className="gap-2 border-violet-500/30 text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-500/10"
              >
                {savingPassword ? (
                  <span className="flex items-center gap-2">
                    <span className="animate-spin h-4 w-4 border-2 border-violet-400/40 border-t-violet-500 rounded-full" />
                    Updating...
                  </span>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" />
                    Update Password
                  </>
                )}
              </Button>
            </div>
          </SectionCard>

          {/* Active Sessions */}
          <SectionCard
            icon={Monitor}
            title="Active Sessions"
            subtitle="Devices holding a valid sign-in. Revoking ends that session."
            accent="blue"
          >
            {tokens.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active sessions found.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {tokens.map((t, i) => (
                  <div
                    key={t.id}
                    className="py-3 flex items-center gap-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold flex items-center gap-2">
                        {t.device || "Session"}
                        {i === 0 && (
                          <span className="text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600">
                            Latest
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t.ip || "Unknown IP"} · Signed in{" "}
                        {relTime(t.created_at)} · valid until{" "}
                        {t.expires_at
                          ? new Date(t.expires_at).toLocaleDateString(
                              undefined,
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                          : "—"}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-rose-500 hover:text-rose-600"
                      onClick={() => revokeOne(t.id)}
                    >
                      Sign out
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between mt-4">
              <p className="text-xs text-muted-foreground">
                {activeTokens} remembered{" "}
                {activeTokens === 1 ? "device" : "devices"}.
              </p>
              {tokens.length > 1 && (
                <Button variant="destructive" size="sm" onClick={revokeOthers}>
                  Sign out others
                </Button>
              )}
            </div>
          </SectionCard>

          {/* Activity */}
          <SectionCard
            icon={Activity}
            title="Recent Activity"
            subtitle="Sign-ins, password, 2FA and session changes."
            accent="violet"
          >
            {activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No activity recorded yet.
              </p>
            ) : (
              <div>
                <div className="space-y-1 max-h-[340px] overflow-y-auto custom-scrollbar pr-1 -mr-1">
                  {activity.map((a) => {
                    const meta = activityMeta(a.action);
                    const Icon = meta.icon;
                    return (
                      <div
                        key={a.id}
                        className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0 border-b border-border last:border-0"
                      >
                        <span
                          className={cn(
                            "p-1.5 rounded-lg mt-0.5 shrink-0",
                            chipColors[meta.color],
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                            {activityTitle(a)}
                            {a.status === "failure" && (
                              <span className="text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-500/10 text-rose-600">
                                Failed
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {a.device} · {a.ip || "Unknown IP"} ·{" "}
                            {relTime(a.at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground pt-2 border-t border-border mt-2">
                  Showing {activity.length}{" "}
                  {activity.length === 1 ? "event" : "events"} — scroll for
                  more.
                </p>
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
