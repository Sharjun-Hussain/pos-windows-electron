import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/hooks/useDashboardSummary", () => ({
  useDashboardSummary: () => ({
    data: { dueSales: { value: 9 }, lowStockCount: { value: 0 } },
  }),
}));

import AttentionList from "./AttentionList";

it("links Due Sales to every unpaid sale and respects hidden widgets", () => {
  render(<AttentionList settings={{ showWidgetExpiring: false }} />);
  const due = screen.getByText("Due Sales").closest("a");
  expect(due.textContent).toContain("9");
  expect(due.getAttribute("href")).toBe(
    "/sales?payment_status=due&source=all&period=all",
  );
  expect(screen.queryByText("Expiring Soon")).toBeNull();
});
