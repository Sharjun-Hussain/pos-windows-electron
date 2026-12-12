"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useState } from "react";
import { cn } from "@/lib/utils";

export const PER_PAGE_OPTIONS = [10, 20, 50, 100];

/**
 * Client-side pagination over an already-fetched list. Stats stay truthful
 * because they are computed from the FULL filtered list, not the page slice.
 */
export function useCrmPagination(total, defaultPerPage = 20) {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(defaultPerPage);
  const safeTotal = Math.max(0, total || 0);
  const totalPages = Math.max(1, Math.ceil(safeTotal / perPage));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = safeTotal === 0 ? 0 : (current - 1) * perPage + 1;
  const end = Math.min(current * perPage, safeTotal);

  const reset = useCallback(() => setPage(1), []);
  const paginate = useCallback(
    (list) => (list || []).slice((current - 1) * perPage, current * perPage),
    [current, perPage],
  );

  return {
    page: current,
    totalPages,
    perPage,
    start,
    end,
    total: safeTotal,
    setPage,
    setPerPage: (n) => {
      setPerPage(n);
      setPage(1);
    },
    reset,
    paginate,
  };
}

/**
 * Bigin-style list footer: live record stats on the left, records-per-page
 * + range navigation on the right. Sticky to the bottom of scroll containers.
 */
export default function CrmPagination({
  page,
  totalPages,
  perPage,
  start,
  end,
  total,
  perPageOptions = PER_PAGE_OPTIONS,
  stats = [],
  onPageChange,
  onPerPageChange,
  className,
}) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 flex flex-col sm:flex-row sm:items-center gap-2 px-6 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] text-[12.5px] shrink-0 text-black dark:text-white font-normal",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 min-w-0">
        {stats.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5 whitespace-nowrap text-black dark:text-white font-normal">
            <span>{s.label}</span>
            <span className="text-slate-400 dark:text-slate-500">•</span>
            <span>{s.value}</span>
          </span>
        ))}
      </div>

      <div className="flex items-center gap-3 sm:ml-auto shrink-0">
        <span className="text-black dark:text-white font-normal whitespace-nowrap">
          Records per page
        </span>
        <span className="relative inline-flex items-center">
          <select
            aria-label="Records per page"
            value={perPage}
            onChange={(e) => onPerPageChange(Number(e.target.value))}
            className="appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-2.5 pr-7 py-1 text-[12.5px] font-normal text-black dark:text-white outline-none focus:border-emerald-600 cursor-pointer"
          >
            {perPageOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-black dark:text-white pointer-events-none absolute right-2" />
        </span>
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="p-1 rounded-md text-black dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-black dark:text-white font-normal whitespace-nowrap min-w-[64px] text-center">
            {start} to {end}
            {total > 0 && (
              <span> of {total}</span>
            )}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="p-1 rounded-md text-black dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </span>
      </div>
    </div>
  );
}
