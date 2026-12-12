"use client";

import axios from "axios";

/**
 * Marketplace API client.
 *
 * The Apps page is a thin view over `/api/v1/apps`. The backend owns the
 * catalogue, the install state and every rule (plan, workspace, dependencies,
 * permissions). The UI never decides those; it only renders what the API says
 * and sends the user's choice back.
 */

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";

const authHeaders = (token) => ({
  headers: token ? { Authorization: `Bearer ${token}` } : undefined,
});

export class MarketplaceError extends Error {
  constructor(message, { status = 0, code = null, details = null } = {}) {
    super(message);
    this.name = "MarketplaceError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const toMarketplaceError = (error) => {
  if (error instanceof MarketplaceError) return error;
  const response = error?.response;
  return new MarketplaceError(
    response?.data?.message || error?.message || "Something went wrong.",
    {
      status: response?.status || 0,
      code: response?.data?.code || null,
      details: response?.data?.details || null,
    },
  );
};

const request = async (config) => {
  try {
    const response = await axios({
      baseURL: API_BASE,
      timeout: 15000,
      ...config,
    });
    return response.data?.data ?? response.data;
  } catch (error) {
    throw toMarketplaceError(error);
  }
};

/** GET /apps — catalogue, workspaces, states and counts for this company. */
export const fetchMarketplace = (token) =>
  request({ url: "/apps", method: "get", ...authHeaders(token) });

/** GET /apps/workspaces — small payload for the sidebar / switcher. */
export const fetchWorkspaces = (token) =>
  request({ url: "/apps/workspaces", method: "get", ...authHeaders(token) });

const lifecycle = (token, appId, action) =>
  request({
    url: `/apps/${encodeURIComponent(appId)}/${action}`,
    method: "post",
    ...authHeaders(token),
  });

export const installApp = (token, appId) => lifecycle(token, appId, "install");
export const enableApp = (token, appId) => lifecycle(token, appId, "enable");
export const disableApp = (token, appId) => lifecycle(token, appId, "disable");

/** POST /apps/:id/setup — non-secret configuration only. */
export const saveAppSetup = (token, appId, body) =>
  request({
    url: `/apps/${encodeURIComponent(appId)}/setup`,
    method: "post",
    data: body,
    ...authHeaders(token),
  });

const KIND_BY_CATEGORY = {
  commerce: "Sales channel",
  communication: "Communication",
  logistics: "Logistics",
  crm: "CRM",
  hrm: "HRM",
  finance: "Finance",
  developer: "Developer",
};

export const kindForCategory = (category) =>
  KIND_BY_CATEGORY[category] || "Integration";

/**
 * The API already returns almost everything a card needs. This only fills the
 * presentation-only gaps and normalises names used by the older design.
 */
export const mapApiApp = (app) => ({
  ...app,
  subtitle: app.tagline,
  kind: kindForCategory(app.category),
  dependencies: app.missingApps || [],
  state:
    app.state || (app.status === "coming_soon" ? "coming_soon" : "available"),
});

export const mapApiWorkspace = (workspace) => ({
  ...workspace,
  enabled: Boolean(workspace.enabled),
  active: Boolean(workspace.active),
});

export const STATE_META = {
  installed: {
    label: "Installed",
    tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  setup: {
    label: "Setup needed",
    tone: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  disabled: {
    label: "Disabled",
    tone: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
    dot: "bg-slate-400",
  },
  coming_soon: {
    label: "Coming soon",
    tone: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
    dot: null,
  },
  upgrade: {
    label: "Upgrade required",
    tone: "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-400",
    dot: null,
  },
  requires_workspace: {
    label: "Workspace off",
    tone: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
    dot: null,
  },
  requires_app: {
    label: "Needs another app",
    tone: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
    dot: null,
  },
};

/**
 * What the card's main button should do. `kind` drives the handler in the page;
 * `label` is only ever a short, plain-English verb.
 */
export const actionForApp = (app) => {
  switch (app.state) {
    case "available":
      return { kind: "install", label: "Install app" };
    case "setup":
      return { kind: "setup", label: "Finish setup" };
    case "installed":
      return { kind: "open", label: "Open app" };
    case "disabled":
      return { kind: "enable", label: "Enable app" };
    case "coming_soon":
      return { kind: "none", label: "Coming soon" };
    case "upgrade":
      return { kind: "none", label: "Upgrade required" };
    case "requires_workspace":
      return { kind: "none", label: "Workspace required" };
    case "requires_app":
      return { kind: "none", label: "Another app required" };
    default:
      return { kind: "none", label: "Unavailable" };
  }
};

export const isMine = (app) =>
  ["installed", "setup", "disabled"].includes(app.state);
