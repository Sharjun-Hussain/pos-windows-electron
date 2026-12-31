const SUITE_SUBDOMAINS = {
  erp: "pos",
  crm: "crm",
  hrm: "hrm",
  accounting: "accounting",
};

export const ERP_SHARED_PREFIXES = ["/profile", "/subscription", "/settings"];

export const AUTH_PUBLIC_PREFIXES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-token",
  "/privacy-policy",
  "/terms-and-conditions",
];

export function matchesPrefix(pathname, prefix) {
  const path = String(pathname || "").toLowerCase();
  const normPrefix = String(prefix || "").toLowerCase();
  return path === normPrefix || path.startsWith(`${normPrefix}/`);
}

function splitHostAndPort(rawHost) {
  const value = String(rawHost || "")
    .trim()
    .toLowerCase();
  if (!value) return { hostname: "", port: "" };

  const lastColon = value.lastIndexOf(":");
  if (lastColon !== -1 && /^\d+$/.test(value.slice(lastColon + 1))) {
    return {
      hostname: value.slice(0, lastColon),
      port: value.slice(lastColon + 1),
    };
  }
  return { hostname: value, port: "" };
}

function isLocalHostname(hostname) {
  return hostname === "localhost" || hostname.endsWith(".localhost");
}

/**
 * Identifies which suite a host belongs to, or null for non-suite hosts
 * (e.g. plain localhost:3000, Vercel previews, support.inzeedo.lk).
 */
export function getHostSuite(rawHost) {
  const { hostname } = splitHostAndPort(rawHost);
  if (!hostname) return null;

  if (hostname === "crm.inzeedo.lk" || hostname.startsWith("crm.")) {
    return "crm";
  }
  if (hostname === "hrm.inzeedo.lk" || hostname.startsWith("hrm.")) {
    return "hrm";
  }
  if (
    hostname === "accounting.inzeedo.lk" ||
    hostname.startsWith("accounting.")
  ) {
    return "accounting";
  }
  if (hostname === "pos.inzeedo.lk" || hostname.startsWith("pos.")) {
    return "erp";
  }
  return null;
}

/**
 * The admin dashboard has its own address (admin.codesk.lk). Returns the domain
 * behind it including any port, or null when this is not the admin address.
 */
export function getAdminBaseDomain(rawHost) {
  const { hostname, port } = splitHostAndPort(rawHost);
  if (!hostname.startsWith("admin.")) return null;
  const base = hostname.slice("admin.".length);
  return base ? `${base}${port ? `:${port}` : ""}` : null;
}

/**
 * Determines the active suite from the browser pathname and host.
 * Needed because middleware rewrites "/" to "/crm", "/hrm", or "/accounting"
 * on suite subdomains, leaving usePathname() as "/".
 */
export function getActiveSuiteId(pathname = "/", rawHost = "") {
  const cleanPath = String(pathname || "/")
    .split(/[?#]/)[0]
    .toLowerCase();
  if (matchesPrefix(cleanPath, "/crm")) return "crm";
  if (matchesPrefix(cleanPath, "/hrm")) return "hrm";
  if (matchesPrefix(cleanPath, "/accounting")) return "accounting";

  const hostSuite = getHostSuite(rawHost);
  if (hostSuite && cleanPath === "/") return hostSuite;
  return "erp";
}

/**
 * Determines the canonical suite that owns a given path.
 * Returns null for paths that don't belong exclusively to one suite
 * (e.g. auth routes or arbitrary non-suite ERP paths).
 */
export function getCanonicalSuiteForPath(path = "/") {
  const cleanPath = String(path || "/")
    .split(/[?#]/)[0]
    .toLowerCase();
  if (matchesPrefix(cleanPath, "/crm")) return "crm";
  if (matchesPrefix(cleanPath, "/hrm")) return "hrm";
  if (matchesPrefix(cleanPath, "/accounting")) return "accounting";
  if (ERP_SHARED_PREFIXES.some((prefix) => matchesPrefix(cleanPath, prefix))) {
    return "erp";
  }
  return null;
}

/**
 * Returns the canonical host (including port when present) for a target suite,
 * derived from the current host. Returns null on non-suite hosts (e.g. plain
 * localhost:3000) so navigation stays relative.
 */
export function getSuiteHost(targetSuite, currentRawHost) {
  const currentSuite = getHostSuite(currentRawHost);
  if (!currentSuite || !SUITE_SUBDOMAINS[targetSuite]) return null;

  const { hostname, port } = splitHostAndPort(currentRawHost);
  const currentPrefix = `${SUITE_SUBDOMAINS[currentSuite]}.`;
  if (!hostname.startsWith(currentPrefix)) return null;

  const baseDomain = hostname.slice(currentPrefix.length);
  if (!baseDomain) return null;

  const isLocal = baseDomain === "localhost" || isLocalHostname(baseDomain);
  const portSuffix = port ? `:${port}` : "";

  if (targetSuite === "erp" && isLocal) {
    return `${baseDomain}${portSuffix}`;
  }

  return `${SUITE_SUBDOMAINS[targetSuite]}.${baseDomain}${portSuffix}`;
}

/**
 * Builds the canonical URL (absolute when crossing suite subdomains,
 * relative otherwise) for a path from the current host/protocol.
 */
export function resolveSuiteUrl(path = "/", options = {}) {
  const {
    suite: explicitSuite,
    host = typeof window !== "undefined" ? window.location.host : "",
    protocol = typeof window !== "undefined" ? window.location.protocol : "",
  } = options;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const currentSuite = getHostSuite(host);
  if (!currentSuite) return normalizedPath;

  const targetSuite =
    explicitSuite ||
    (normalizedPath.split(/[?#]/)[0] === "/"
      ? "erp"
      : getCanonicalSuiteForPath(normalizedPath));

  if (!targetSuite || targetSuite === currentSuite) {
    return normalizedPath;
  }

  const targetHost = getSuiteHost(targetSuite, host);
  if (!targetHost) return normalizedPath;

  const { hostname: targetHostname } = splitHostAndPort(targetHost);
  const normalizedProtocol = isLocalHostname(targetHostname)
    ? protocol === "https:"
      ? "https:"
      : "http:"
    : "https:";

  return `${normalizedProtocol}//${targetHost}${normalizedPath}`;
}

/**
 * Navigates to a suite path, using a full browser navigation when crossing
 * origins (avoiding Next.js RSC CORS errors on 308 redirects) and router.push
 * when staying on the same origin.
 */
export function navigateToSuite(path, router, options = {}) {
  const targetUrl = resolveSuiteUrl(path, options);
  if (typeof window !== "undefined" && /^https?:\/\//i.test(targetUrl)) {
    window.location.assign(targetUrl);
    return;
  }
  if (router?.push) {
    router.push(targetUrl);
  } else if (typeof window !== "undefined") {
    window.location.assign(targetUrl);
  }
}
