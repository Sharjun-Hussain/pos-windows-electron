export const API = process.env.NEXT_PUBLIC_API_BASE_URL;

export const SOCKET_URL =
  API?.replace(/\/api\/v\d*$/, "").replace(/\/$/, "") ||
  "http://localhost:5000";

export const FILTERS = [
  { label: "All", value: "all" },
  { label: "Hot", value: "hot" },
  { label: "Warm", value: "warm" },
  { label: "Identified", value: "identified" },
  { label: "Returning", value: "returning" },
  { label: "Converted", value: "converted" },
  { label: "Not converted", value: "not_converted" },
];

export const RANGES = [
  { label: "Last 24 hours", value: "24h" },
  { label: "Last 7 days", value: "7d" },
  { label: "Last 30 days", value: "30d" },
  { label: "Last 90 days", value: "90d" },
];

export const SOURCE_COLORS = {
  Direct:
    "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-500/20",
  "Google Ads":
    "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-200/70 dark:border-indigo-500/20",
  Organic:
    "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200/70 dark:border-amber-500/20",
  Referral:
    "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200/70 dark:border-rose-500/20",
  Newsletter:
    "bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-200/70 dark:border-sky-500/20",
  Facebook:
    "bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-200/70 dark:border-blue-500/20",
  LinkedIn:
    "bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/20",
  "Traffic bot":
    "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700",
};

export const TIER_STYLES = {
  hot: {
    label: "Hot",
    badge:
      "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30",
    bar: "bg-rose-500",
    ring: "ring-rose-500/20",
  },
  warm: {
    label: "Warm",
    badge:
      "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30",
    bar: "bg-amber-500",
    ring: "ring-amber-500/20",
  },
  cold: {
    label: "Cold",
    badge:
      "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700",
    bar: "bg-slate-400",
    ring: "ring-slate-500/10",
  },
};

export const visitorLabel = (visitor) =>
  visitor?.name ||
  visitor?.company_name ||
  visitor?.company_domain ||
  `Visitor ${String(visitor?.visitor_id || "").slice(0, 6)}`;

export const initialOf = (value) => {
  const text = String(value || "").trim();
  return text ? text.charAt(0).toUpperCase() : "?";
};

export const shortPath = (url) => {
  if (!url) return "—";
  try {
    const parsed = new URL(url);
    return parsed.pathname === "/" ? parsed.hostname : parsed.pathname;
  } catch {
    return url;
  }
};

export const fmtDuration = (seconds) => {
  const total = Math.max(0, Number(seconds) || 0);
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes < 60) return `${minutes}m ${rest}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
};

export const fmtWhen = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export const fmtRelative = (value) => {
  if (!value) return "—";
  const diff = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(diff)) return "—";
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
};

export const countryFlag = (code) => {
  if (!code || String(code).length !== 2) return "";
  const upper = String(code).toUpperCase();
  return String.fromCodePoint(
    ...[...upper].map((c) => 127397 + c.charCodeAt(0)),
  );
};

export const buildSdkSnippet = (
  organizationId,
  { captureForms = false, requireConsent = false, respectDnt = false } = {},
) => {
  const attrs = [
    `src="${API}/crm-public/visitors/tracker.js"`,
    `data-org="${organizationId}"`,
    `data-api="${API}"`,
  ];
  if (captureForms) attrs.push(`data-capture-forms="true"`);
  if (requireConsent) attrs.push(`data-require-consent="true"`);
  if (respectDnt) attrs.push(`data-respect-dnt="true"`);
  return `<script async ${attrs.join(" ")}></script>`;
};

export const buildInlineSnippet = (organizationId) =>
  `<script>
(function () {
  var ORG = "${organizationId}";
  var API = "${API}";
  var KEY = "crm_visitor_id";
  var vid = localStorage.getItem(KEY);
  if (!vid) {
    vid = "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(KEY, vid);
  }
  function track() {
    fetch(API + "/crm-public/visitors/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        org: ORG,
        visitor_id: vid,
        page_url: location.href,
        title: document.title,
        referrer: document.referrer
      })
    }).catch(function () {});
  }
  track();
  window.addEventListener("popstate", track);
})();
</script>`;

