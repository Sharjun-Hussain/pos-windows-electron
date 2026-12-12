import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockRows, mockPendingSales } = vi.hoisted(() => {
  const rows = [];
  let nextId = 1;

  const matchesStatus = (row, filter) => {
    if (filter.mode === "equals") return row.status === filter.value;
    if (filter.mode === "anyOf") return filter.values.includes(row.status);
    return true;
  };

  const pendingSales = {
    _reset: () => {
      rows.length = 0;
      nextId = 1;
    },
    _rows: rows,
    add: vi.fn(async (record) => {
      const item = { ...record, id: nextId++ };
      rows.push(item);
      return item.id;
    }),
    update: vi.fn(async (id, patch) => {
      const target = rows.find((r) => r.id === id);
      if (target) Object.assign(target, patch);
      return target ? 1 : 0;
    }),
    delete: vi.fn(async (id) => {
      const idx = rows.findIndex((r) => r.id === id);
      if (idx !== -1) rows.splice(idx, 1);
    }),
    where: vi.fn((field) => ({
      equals: (value) => {
        const filter = { mode: "equals", field, value };
        return {
          sortBy: async (sortKey) =>
            rows
              .filter((r) => matchesStatus(r, filter))
              .sort((a, b) => new Date(a[sortKey]) - new Date(b[sortKey])),
          modify: async (fn) => {
            rows.filter((r) => matchesStatus(r, filter)).forEach(fn);
          },
          count: async () => rows.filter((r) => matchesStatus(r, filter)).length,
        };
      },
      anyOf: (values) => {
        const filter = { mode: "anyOf", field, values };
        return {
          count: async () => rows.filter((r) => matchesStatus(r, filter)).length,
        };
      },
    })),
  };

  return { mockRows: rows, mockPendingSales: pendingSales };
});

vi.mock("@/lib/indexedDB/db", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    db: {
      ...actual.db,
      pendingSales: mockPendingSales,
    },
  };
});

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

import { syncPendingSalesQueue } from "@/lib/offlineSyncService";
import { buildOfflineInvoiceNo, getOrCreateTerminalId } from "@/lib/indexedDB/db";

describe("Offline POS Sync Queue & Multi-Terminal Helpers", () => {
  beforeEach(() => {
    mockPendingSales._reset();
    vi.clearAllMocks();
    localStorage.clear();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:5000/api/v1";
  });

  it("generates persistent terminal IDs and distinct terminal-prefixed offline invoice numbers", () => {
    const t1 = getOrCreateTerminalId();
    expect(t1).toMatch(/^T-[A-Z0-9]{4}$/);
    expect(getOrCreateTerminalId()).toBe(t1);

    const invA = buildOfflineInvoiceNo("Term-01");
    const invB = buildOfflineInvoiceNo("Term-02");
    expect(invA).toMatch(/^OFF-TERM01-\d+-[A-Z0-9]{3}$/);
    expect(invB).toMatch(/^OFF-TERM02-\d+-[A-Z0-9]{3}$/);
  });

  it("syncs pending sales FIFO, isolates 4xx errors without blocking later sales", async () => {
    await mockPendingSales.add({
      client_sale_id: "c-1",
      createdAt: new Date("2026-11-27T10:00:00Z"),
      status: "pending",
      saleData: { total_amount: 100 },
    });
    await mockPendingSales.add({
      client_sale_id: "c-2",
      createdAt: new Date("2026-11-27T10:01:00Z"),
      status: "pending",
      saleData: { total_amount: 200 },
    });

    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        headers: new Headers(),
        json: async () => ({ status: "error", message: "Duplicate IMEI" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: new Headers(),
        json: async () => ({ status: "success", data: { id: "s-2" } }),
      });

    const result = await syncPendingSalesQueue({ accessToken: "tok-123", silent: true });

    expect(result).toEqual({ synced: 1, failed: 1, skipped: false });
    expect(mockRows).toHaveLength(1);
    expect(mockRows[0].client_sale_id).toBe("c-1");
    expect(mockRows[0].status).toBe("error");
    expect(mockRows[0].error).toBe("Duplicate IMEI");

    // Verify client_sale_id, is_offline_sync, and original sale_date were sent
    const secondCallBody = JSON.parse(global.fetch.mock.calls[1][1].body);
    expect(secondCallBody.client_sale_id).toBe("c-2");
    expect(secondCallBody.is_offline_sync).toBe(true);
    expect(secondCallBody.sale_date).toBe("2026-11-27T10:01:00.000Z");
  });

  it("pauses sync on 401 Unauthorized without deleting or erroring queued sales", async () => {
    await mockPendingSales.add({
      client_sale_id: "c-auth",
      createdAt: new Date("2026-11-27T10:05:00Z"),
      status: "pending",
      saleData: { total_amount: 500 },
    });

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 401,
      headers: new Headers(),
      json: async () => ({ message: "Unauthorized" }),
    });

    const result = await syncPendingSalesQueue({ accessToken: "expired-tok", silent: true });

    expect(result).toEqual({ synced: 0, failed: 0, skipped: false });
    expect(mockRows).toHaveLength(1);
    expect(mockRows[0].status).toBe("pending");
  });

  it("replays queued tab settlements via PUT /sales/:id/settle instead of creating a new sale", async () => {
    await mockPendingSales.add({
      type: "settle",
      settle_sale_id: "tab-42",
      settleData: {
        payments: [{ payment_method: "cash", amount: 500 }],
        paid_amount: 500,
        status: "completed",
      },
      client_sale_id: "c-settle",
      createdAt: new Date("2026-11-27T12:00:00Z"),
      status: "pending",
      saleData: { total_amount: 500 },
    });

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ status: "success", data: { id: "tab-42" } }),
    });

    const result = await syncPendingSalesQueue({ accessToken: "tok-123", silent: true });

    expect(result).toEqual({ synced: 1, failed: 0, skipped: false });
    expect(global.fetch).toHaveBeenCalledTimes(1);

    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toContain("/sales/tab-42/settle");
    expect(init.method).toBe("PUT");

    const body = JSON.parse(init.body);
    expect(body.payments).toHaveLength(1);
    expect(body.paid_amount).toBe(500);
    expect(body.status).toBe("completed");

    // Row must be removed after a successful settle — no POST /sales was made.
    expect(mockRows).toHaveLength(0);
  });

  it("honours Retry-After given as an HTTP-date (NaN must not disable cool-off)", async () => {
    await mockPendingSales.add({
      client_sale_id: "c-429",
      createdAt: new Date("2026-11-27T13:00:00Z"),
      status: "pending",
      saleData: { total_amount: 100 },
    });

    const httpDate = new Date(Date.now() + 60_000).toUTCString();
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers({ "Retry-After": httpDate }),
      json: async () => ({ status: "error" }),
    });

    // First pass: request fires, row returns to 'pending', cool-off engages.
    const first = await syncPendingSalesQueue({ accessToken: "tok-123", silent: true });
    expect(first).toEqual({ synced: 0, failed: 0, skipped: false });
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(mockRows).toHaveLength(1);
    expect(mockRows[0].status).toBe("pending");

    // Second pass: cool-off must be active (this is what NaN previously broke).
    const second = await syncPendingSalesQueue({ accessToken: "tok-123", silent: true });
    expect(second.skipped).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);

    // NOTE: this test intentionally runs LAST — the cool-off is module state.
  });
});

