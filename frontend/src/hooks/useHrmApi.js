import { useSession } from "next-auth/react";
import useSWR from "swr";

const fetcher = (url, token) =>
  fetch(url, { headers: { Authorization: `Bearer ${token}` } }).then(
    async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.message || "HRM request failed");
      return j?.data ?? j;
    },
  );

export function useHrmApi(path) {
  const { data: session } = useSession();
  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";
  const token = session?.accessToken;
  const { data, error, isLoading, mutate } = useSWR(
    token && path ? [base + path, token] : null,
    ([url, t]) => fetcher(url, t),
  );
  return { data, error, isLoading, mutate, base, token };
}

// Mutating helper shared by all HRM pages (POST/PUT/DELETE JSON).
export async function hrmApi(base, token, path, method = "GET", body) {
  const r = await fetch(`${base}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.message || "Request failed");
  return j?.data ?? j;
}

// Minimal CSV download helper (rows = array of arrays).
export function downloadCsv(filename, rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], {
    type: "text/csv",
  });
  const u = URL.createObjectURL(blob);
  const el = document.createElement("a");
  el.href = u;
  el.download = filename;
  el.click();
  URL.revokeObjectURL(u);
}

export function empLabel(e) {
  if (!e) return "Unknown";
  const name = e.name || `${e.first_name || ""} ${e.last_name || ""}`.trim();
  return e.employee_code ? `${name} (${e.employee_code})` : name;
}

// Resolves the signed-in user's employee record (matched by email) for scope=me views.
export function useHrmMe() {
  const { data: session } = useSession();
  const { data, ...rest } = useHrmApi("/employees?size=1000");
  const list = Array.isArray(data?.data?.data)
    ? data.data.data
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : [];
  const email = session?.user?.email?.toLowerCase();
  const me = email
    ? list.find((e) => String(e.email || "").toLowerCase() === email)
    : null;
  return { me, employees: list, session, ...rest };
}
