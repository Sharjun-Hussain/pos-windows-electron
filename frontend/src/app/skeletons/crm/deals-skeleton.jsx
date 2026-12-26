import { Skeleton } from "@/components/ui/skeleton";

const COLUMNS = [
  { key: "col-1", cards: 3 },
  { key: "col-2", cards: 2 },
  { key: "col-3", cards: 4 },
  { key: "col-4", cards: 2 },
  { key: "col-5", cards: 1 },
];

export function DealsBoardSkeleton() {
  return (
    <output
      className="flex-1 h-full bg-white dark:bg-[#0f0f11] flex flex-col font-sans overflow-hidden"
      aria-busy="true"
      aria-label="Loading deals pipeline"
    >
      {/* Action bar skeleton */}
      <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 border-b border-slate-100 dark:border-[#1f2125]">
        <div className="flex items-center gap-2.5">
          {/* View toggles */}
          <Skeleton className="h-[32px] w-[148px] rounded-[4px]" />
          {/* + Deal button */}
          <Skeleton className="h-[32px] w-[86px] rounded-[4px]" />
        </div>

        <div className="flex items-center gap-2.5">
          {/* Total value / deals count */}
          <Skeleton className="h-4 w-[130px] rounded hidden sm:block" />
          {/* Pipeline selector */}
          <Skeleton className="h-[32px] w-[150px] rounded-[4px]" />
          {/* Filter button */}
          <Skeleton className="h-[32px] w-[82px] rounded-[4px]" />
          {/* More menu */}
          <Skeleton className="h-[32px] w-[32px] rounded-[4px]" />
        </div>
      </div>

      {/* Kanban board columns skeleton */}
      <div className="flex-1 flex gap-2.5 px-6 pt-4 pb-6 overflow-x-auto overflow-y-hidden">
        {COLUMNS.map((col) => (
          <div
            key={col.key}
            className="w-[272px] shrink-0 h-full flex flex-col rounded-lg bg-[#f6f6fc]/80 dark:bg-[#141518] border border-slate-200/70 dark:border-[#24262b]"
          >
            {/* Stage header */}
            <div className="px-3.5 pt-3 pb-2.5 border-b border-slate-200/60 dark:border-[#24262b]">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-6 rounded-full" />
              </div>
              <div className="flex items-center gap-2 mt-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-12" />
              </div>
            </div>

            {/* Deal cards */}
            <div className="flex-1 px-2 pt-2.5 space-y-2 overflow-hidden">
              {Array.from({ length: col.cards }).map((_, idx) => (
                <div
                  key={`${col.key}-card-${idx}`}
                  className="bg-white dark:bg-[#1a1b1e] rounded-lg border border-slate-200/90 dark:border-[#2e3035] p-3 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-4 rounded-full shrink-0" />
                  </div>
                  <Skeleton className="h-3 w-1/2" />
                  <div className="flex items-center justify-between pt-1">
                    <Skeleton className="h-4 w-20" />
                    <div className="flex items-center gap-1.5">
                      <Skeleton className="h-5 w-12 rounded-full" />
                      <Skeleton className="h-5 w-5 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </output>
  );
}
