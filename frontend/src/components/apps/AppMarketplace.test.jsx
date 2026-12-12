import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppMarketplace from "./AppMarketplace";
import {
  apps,
  categories,
  filterApps,
  isInstalled,
  workspaces,
} from "./marketplace-catalog";

const mocks = vi.hoisted(() => ({
  fetchMarketplace: vi.fn(),
  installApp: vi.fn(),
  enableApp: vi.fn(),
  disableApp: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: {
      accessToken: "test-token",
      user: { roles: ["Super Admin"], permissions: [] },
    },
    status: "authenticated",
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/app-marketplace", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchMarketplace: mocks.fetchMarketplace,
    installApp: mocks.installApp,
    enableApp: mocks.enableApp,
    disableApp: mocks.disableApp,
  };
});

const shopify = apps.find((app) => app.id === "shopify");
const email = apps.find((app) => app.id === "email");

const liveCatalogue = (overrides = {}) => ({
  apps: [
    { ...shopify, state: "available", installed: false },
    { ...email, state: "installed", installed: true },
  ],
  workspaces,
  categories: categories.filter((item) => item.id !== "all"),
  counts: { total: 2, installed: 1, available: 1, comingSoon: 0 },
  organization: { plan: "Growth" },
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchMarketplace.mockRejectedValue(new Error("service unavailable"));
});

afterEach(cleanup);

describe("Marketplace catalogue", () => {
  it("keeps workspaces separate from installable apps", () => {
    expect(new Set(apps.map((app) => app.id)).size).toBe(apps.length);
    expect(workspaces.map((workspace) => workspace.id)).toEqual([
      "sales",
      "inventory",
      "purchasing",
      "accounting",
      "crm",
      "hrm",
      "projects",
    ]);
    expect(apps.some((app) => app.id === "crm")).toBe(false);
    expect(apps.some((app) => app.id === "shopify")).toBe(true);
    expect(apps.some((app) => app.id === "sms")).toBe(true);
  });

  it("filters by name, category, tab and installed state together", () => {
    expect(
      filterApps(apps, { search: " SHOPIFY " }).map((app) => app.id),
    ).toEqual(["shopify"]);
    expect(
      filterApps(apps, { category: "finance" }).map((app) => app.id),
    ).toEqual(["payments", "bank-feed"]);
    expect(filterApps(apps, { tab: "installed" })).toEqual(
      apps.filter(isInstalled),
    );
    expect(filterApps(apps, { tab: "installed", category: "hrm" })).toEqual([]);
    expect(
      filterApps(apps, { tab: "coming-soon" }).every(
        (app) => app.state === "coming_soon",
      ),
    ).toBe(true);
  });
});

describe("Marketplace page", () => {
  it("keeps the header clean and searches the cards", async () => {
    render(<AppMarketplace />);
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(
      screen.queryByText("The right tools. One connected workspace."),
    ).not.toBeInTheDocument();

    await screen.findByText(/Live app management is unavailable/);

    fireEvent.change(screen.getByRole("textbox", { name: "Search apps" }), {
      target: { value: "Payroll" },
    });
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByRole("article")).toHaveTextContent("Payroll Bank File");
  });

  it("shows an empty state and resets filters", async () => {
    render(<AppMarketplace />);
    await screen.findByText(/Live app management is unavailable/);

    fireEvent.change(screen.getByRole("textbox", { name: "Search apps" }), {
      target: { value: "no-such-app" },
    });
    expect(screen.getByText("No apps found")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(screen.getAllByRole("article")).toHaveLength(apps.length);
  });

  it("lists installed and disabled apps under My apps", async () => {
    render(<AppMarketplace />);
    await screen.findByText(/Live app management is unavailable/);

    fireEvent.click(screen.getByRole("tab", { name: /My apps/ }));
    expect(screen.getAllByRole("article")).toHaveLength(
      apps.filter(isInstalled).length,
    );
    expect(screen.getByText("Setup needed")).toBeInTheDocument();
  });

  it("opens app details without changing anything", async () => {
    render(<AppMarketplace />);
    await screen.findByText(/Live app management is unavailable/);

    fireEvent.click(
      screen.getByRole("button", { name: "Meta Lead Ads", exact: true }),
    );

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Meta Lead Ads" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Not available yet")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Coming soon" }),
    ).toBeDisabled();
  });

  it("installs a live app and refreshes the catalogue", async () => {
    mocks.fetchMarketplace
      .mockResolvedValueOnce(liveCatalogue())
      .mockResolvedValueOnce(
        liveCatalogue({
          apps: [
            { ...shopify, state: "setup", installed: true },
            { ...email, state: "installed", installed: true },
          ],
          counts: { total: 2, installed: 2, available: 0, comingSoon: 0 },
        }),
      );
    mocks.installApp.mockResolvedValue({
      app: { id: "shopify", state: "setup" },
    });

    render(<AppMarketplace />);

    const installButton = await screen.findByRole("button", {
      name: /Install app/,
    });
    fireEvent.click(installButton);

    await waitFor(() =>
      expect(mocks.installApp).toHaveBeenCalledWith("test-token", "shopify"),
    );
    await waitFor(() =>
      expect(mocks.fetchMarketplace).toHaveBeenCalledTimes(2),
    );

    expect(await screen.findByText("Setup needed")).toBeInTheDocument();
    expect(screen.queryByText(/Live app management is unavailable/)).toBeNull();
  });
});
