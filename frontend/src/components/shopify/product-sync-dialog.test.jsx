import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import ProductSyncDialog from "./product-sync-dialog";

const response = data => ({ ok: true, json: async () => ({ status: "success", data }) });
const preview = items => response({ items });
const item = (id, action, sync_enabled = false) => ({ product_id: id, name: id, action, sync_enabled, message: action });
const mount = props => render(<ProductSyncDialog productIds={["new", "old"]} token="test" canSync onClose={vi.fn()} onComplete={vi.fn()} {...props} />);
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

test("preview is read-only; create and link send distinct requests for their own products", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(preview([item("new", "will_create"), item("old", "will_link")]))
    .mockResolvedValueOnce(response({ action: "created" }))
    .mockResolvedValueOnce(response({ linked: 1, failed: 0 }));
  vi.stubGlobal("fetch", fetch);
  mount();
  await screen.findByText("New product");
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Create new (1)" }));
  await screen.findByText("Created on Shopify.");
  expect(fetch.mock.calls[1][0]).toMatch(/\/products\/create$/);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ product_id: "new" });
  await waitFor(() => expect(screen.getByRole("button", { name: "Link existing (1)" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Link existing (1)" }));
  await screen.findByText("Linked. Shopify product unchanged.");
  expect(fetch.mock.calls[2][0]).toMatch(/\/products\/link$/);
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({ product_ids: ["old"] });
});

test("unavailable, partial and conflicting identities cannot be created or linked", async () => {
  const fetch = vi.fn().mockResolvedValue(preview([item("a", "unavailable"), item("b", "partial"), item("c", "conflict")]));
  vi.stubGlobal("fetch", fetch);
  mount();
  await screen.findByText("Conflicting links");
  for (const name of ["Create new (0)", "Link existing (0)", "Update stock (0)"]) {
    expect(screen.getByRole("button", { name })).toBeDisabled();
  }
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("double click sends one mutation and closing is disabled until it settles", async () => {
  let finish;
  const fetch = vi.fn().mockResolvedValueOnce(preview([item("new", "will_create")]))
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  vi.stubGlobal("fetch", fetch);
  mount();
  const button = await screen.findByRole("button", { name: "Create new (1)" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
  await act(async () => finish(response({ action: "created" })));
  await waitFor(() => expect(screen.getAllByRole("button", { name: "Close" }).every(b => !b.disabled)).toBe(true));
});

test("read-only role can preview but cannot mutate", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(preview([item("new", "will_create")])));
  mount({ canSync: false });
  await screen.findByText("New product");
  expect(screen.getByRole("button", { name: "Create new (1)" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Create new" })).toBeDisabled();
});

test("stock update uses update endpoint and reports skipped variants honestly", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(preview([item("old", "will_link", true)]))
    .mockResolvedValueOnce(response({ pushed: 0, failed: 0, skipped: 1 }));
  vi.stubGlobal("fetch", fetch);
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Update stock (1)" }));
  await screen.findByText("0 variant(s) updated, 0 failed, 1 skipped");
  expect(fetch.mock.calls[1][0]).toMatch(/\/shopify\/push$/);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ product_ids: ["old"] });
});

test("network failure requires fresh preview before retrying creation", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(preview([item("new", "will_create")]))
    .mockRejectedValueOnce(new Error("Connection interrupted")));
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Create new (1)" }));
  await screen.findByText(/Connection interrupted.*Refresh preview before retrying/);
  expect(screen.getByRole("button", { name: "Create new (0)" })).toBeDisabled();
});

test("large selections are previewed in bounded chunks without dropping products", async () => {
  const ids = Array.from({ length: 85 }, (_, i) => `p${i}`);
  const fetch = vi.fn().mockImplementation(async url => {
    const selected = new URL(url, "https://example.test").searchParams.get("product_ids").split(",");
    return preview(selected.map(id => item(id, "will_create")));
  });
  vi.stubGlobal("fetch", fetch);
  mount({ productIds: ids });
  await screen.findByRole("button", { name: "Create new (85)" });
  expect(fetch).toHaveBeenCalledTimes(3);
});

test("preview error can be retried without making a mutation", async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error("Preview failed"))
    .mockResolvedValueOnce(preview([item("new", "will_create")]));
  vi.stubGlobal("fetch", fetch);
  mount();
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Refresh preview" }));
  await screen.findByRole("button", { name: "Create new (1)" });
  expect(fetch.mock.calls.every(([, options]) => !options.method)).toBe(true);
});
