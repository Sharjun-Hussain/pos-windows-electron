import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useMemo, useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ResourceManagementLayout } from "./resource-management-layout";

// Mock next-auth/react
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

// Mock next/navigation if needed
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/products",
  useSearchParams: () => new URLSearchParams(),
}));

// Mock resize observer
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock scrollIntoView
window.HTMLElement.prototype.scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ResourceManagementLayout pagination", () => {
  test("changing Rows from 15 to 100 updates paginationState and displayed rows", async () => {
    const replaceStateSpy = vi.spyOn(window.history, "replaceState");

    const allItems = Array.from({ length: 120 }, (_, i) => ({
      id: `item-${i + 1}`,
      name: `Product ${i + 1}`,
    }));

    const columns = [
      {
        accessorKey: "name",
        header: "Name",
      },
    ];

    function Wrapper() {
      const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 15,
      });

      const pageCount = Math.max(
        1,
        Math.ceil(allItems.length / pagination.pageSize),
      );

      const paginated = useMemo(() => {
        const start = pagination.pageIndex * pagination.pageSize;
        return allItems.slice(start, start + pagination.pageSize);
      }, [pagination.pageIndex, pagination.pageSize]);

      return (
        <ResourceManagementLayout
          data={paginated}
          columns={columns}
          pageCount={pageCount}
          totalRows={allItems.length}
          paginationState={pagination}
          onPaginationChange={setPagination}
        />
      );
    }

    render(<Wrapper />);

    // Manual pagination must not trigger ResourceManagementLayout's internal URL sync
    expect(replaceStateSpy).not.toHaveBeenCalled();

    expect(screen.getByText("Product 15")).toBeInTheDocument();
    expect(screen.queryByText("Product 16")).not.toBeInTheDocument();

    const trigger = screen.getByRole("combobox", { name: "Rows per page" });
    expect(trigger).toHaveTextContent("15");

    fireEvent.click(trigger);
    const option100 = await screen.findByRole("option", { name: "100" });
    fireEvent.click(option100);

    await waitFor(() => {
      expect(trigger).toHaveTextContent("100");
    });
    expect(screen.getByText("Product 100")).toBeInTheDocument();
  });

  test("changing Rows works with closure-based onPaginationChange wrappers", async () => {
    const allItems = Array.from({ length: 120 }, (_, i) => ({
      id: `item-${i + 1}`,
      name: `Product ${i + 1}`,
    }));

    const columns = [{ accessorKey: "name", header: "Name" }];

    function Wrapper() {
      const [pagination, setPagination] = useState({
        page: 2,
        limit: 15,
      });

      const pageCount = Math.max(
        1,
        Math.ceil(allItems.length / pagination.limit),
      );
      const paginated = useMemo(() => {
        const start = (pagination.page - 1) * pagination.limit;
        return allItems.slice(start, start + pagination.limit);
      }, [pagination.page, pagination.limit]);

      return (
        <ResourceManagementLayout
          data={paginated}
          columns={columns}
          pageCount={pageCount}
          totalRows={allItems.length}
          paginationState={{
            pageIndex: pagination.page - 1,
            pageSize: pagination.limit,
          }}
          onPaginationChange={(updater) => {
            if (typeof updater === "function") {
              const newState = updater({
                pageIndex: pagination.page - 1,
                pageSize: pagination.limit,
              });
              setPagination({
                page: newState.pageIndex + 1,
                limit: newState.pageSize,
              });
            }
          }}
        />
      );
    }

    render(<Wrapper />);

    const trigger = screen.getByRole("combobox", { name: "Rows per page" });
    expect(trigger).toHaveTextContent("15");

    fireEvent.click(trigger);
    const option100 = await screen.findByRole("option", { name: "100" });
    fireEvent.click(option100);

    await waitFor(() => {
      expect(trigger).toHaveTextContent("100");
    });
    expect(screen.getByText("Product 1")).toBeInTheDocument();
    expect(screen.getByText("Product 100")).toBeInTheDocument();
  });
});
