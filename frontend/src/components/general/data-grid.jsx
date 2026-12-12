"use client";

import React from "react";
import { DataTablePagination } from "./data-table";

/**
 * DataGrid
 * A visual alternative to DataTable that renders items as cards.
 * Uses the same TanStack table instance for state management.
 */
export function DataGrid({ 
  table, 
  renderGridItem, 
  isLoading = false,
  gridClassName = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
}) {
  return (
    <div className="flex flex-col min-h-[400px]">
      <div className="flex-1 p-4">
        {isLoading ? (
          <div className={`grid gap-6 ${gridClassName}`}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div 
                key={i} 
                className="h-64 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 animate-pulse flex flex-col p-4 gap-4"
              >
                <div className="w-full aspect-video bg-slate-100 dark:bg-slate-800 rounded-xl" />
                <div className="h-6 w-3/4 bg-slate-100 dark:bg-slate-800 rounded-md" />
                <div className="h-4 w-1/2 bg-slate-100 dark:bg-slate-800 rounded-md mt-auto" />
              </div>
            ))}
          </div>
        ) : table?.getRowModel().rows?.length ? (
          <div className={`grid gap-6 ${gridClassName} animate-in fade-in duration-500`}>
            {table.getRowModel().rows.map((row) => (
              <React.Fragment key={row.id}>
                {renderGridItem ? renderGridItem(row) : (
                  <div className="p-8 text-center border-dashed border-2 border-slate-200 rounded-2xl">
                    <p className="text-slate-400 text-sm italic">
                      Please provide a `renderGridItem` function.
                    </p>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        ) : (
          <div className="h-[380px] flex flex-col items-center justify-center text-center py-8 px-4 bg-slate-50/50 dark:bg-slate-900/20 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 select-none">
            <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-3.5">
              <div className="relative mb-2 flex items-center justify-center">
                <div className="absolute w-36 h-36 rounded-full bg-gradient-to-tr from-indigo-500/20 via-purple-500/15 to-emerald-500/20 blur-2xl animate-pulse" />
                <svg
                  className="w-32 h-32 relative z-10 drop-shadow-md"
                  viewBox="0 0 160 160"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <circle
                    cx="80"
                    cy="80"
                    r="62"
                    className="fill-slate-100/60 dark:fill-slate-800/30 stroke-slate-200 dark:stroke-slate-700/60"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                  <rect
                    x="42"
                    y="45"
                    width="58"
                    height="74"
                    rx="8"
                    className="fill-slate-200/90 dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-700"
                    strokeWidth="1.5"
                    transform="rotate(-7 42 45)"
                  />
                  <rect
                    x="52"
                    y="38"
                    width="62"
                    height="78"
                    rx="9"
                    className="fill-white dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-700/80"
                    strokeWidth="1.5"
                  />
                  <rect x="64" y="52" width="26" height="4" rx="2" className="fill-indigo-500/80 dark:fill-indigo-400" />
                  <rect x="64" y="64" width="38" height="3" rx="1.5" className="fill-slate-200 dark:fill-slate-800" />
                  <rect x="64" y="73" width="30" height="3" rx="1.5" className="fill-slate-200 dark:fill-slate-800" />
                  <rect x="64" y="82" width="34" height="3" rx="1.5" className="fill-slate-200 dark:fill-slate-800" />
                  <circle
                    cx="98"
                    cy="98"
                    r="20"
                    className="fill-white/95 dark:fill-slate-900/95 stroke-indigo-500 dark:stroke-indigo-400"
                    strokeWidth="3"
                  />
                  <path
                    d="M90 92 A12 12 0 0 1 104 90"
                    className="stroke-indigo-300 dark:stroke-indigo-500/60"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M112 112L126 126"
                    className="stroke-indigo-600 dark:stroke-indigo-400"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <circle cx="34" cy="58" r="2.5" className="fill-indigo-400/80" />
                  <circle cx="132" cy="48" r="3" className="fill-emerald-400/80" />
                  <path d="M124 74L126 78L130 80L126 82L124 86L122 82L118 80L122 78Z" className="fill-amber-400/80" />
                </svg>
              </div>
              <div className="space-y-1.5 max-w-sm text-center">
                <h3 className="text-base font-semibold text-foreground tracking-tight text-center">
                  No results found.
                </h3>
                <p className="text-xs text-muted-foreground/80 leading-relaxed max-w-[320px] mx-auto text-center">
                  No matching items were found. Try refining your search terms or clearing active filters.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
