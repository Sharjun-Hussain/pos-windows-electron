import { Skeleton } from "@/components/ui/skeleton";

const STAGES = ["stage-1", "stage-2", "stage-3", "stage-4", "stage-5"];
const COMPOSER_TABS = ["tab-1", "tab-2", "tab-3", "tab-4", "tab-5", "tab-6"];
const TIMELINE_ITEMS = ["tl-1", "tl-2", "tl-3", "tl-4"];
const DETAIL_ROWS = ["det-1", "det-2", "det-3", "det-4", "det-5"];

export function DealDetailSkeleton() {
  return (
    <output
      className="h-full bg-white dark:bg-[#0f0f11] flex flex-col font-sans overflow-hidden"
      aria-busy="true"
      aria-label="Loading deal details"
    >
      {/* Top bar skeleton */}
      <div className="px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-md hidden sm:block" />
          <Skeleton className="h-8 w-16 rounded-md" />
          <Skeleton className="h-8 w-16 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-md" />
        </div>
      </div>

      {/* Pipeline stepper skeleton */}
      <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-1.5 overflow-hidden">
          {STAGES.map((stage) => (
            <Skeleton
              key={stage}
              className="h-7 flex-1 min-w-[90px] rounded-md"
            />
          ))}
        </div>
        <div className="flex items-center justify-between mt-2">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>

      {/* Main split layout */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: composer + timeline */}
        <div className="flex-1 min-w-0 overflow-y-auto p-6 space-y-5">
          {/* Composer card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 overflow-hidden">
              {COMPOSER_TABS.map((tab) => (
                <Skeleton key={tab} className="h-5 w-16 shrink-0" />
              ))}
            </div>
            <div className="p-4 space-y-3">
              <Skeleton className="h-20 w-full rounded-lg" />
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            </div>
          </div>

          {/* History filter row */}
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>

          {/* Timeline items */}
          <div className="space-y-3">
            {TIMELINE_ITEMS.map((item) => (
              <div
                key={item}
                className="flex items-start gap-3 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#1a1b1e]"
              >
                <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right sidebar */}
        <aside className="hidden lg:flex w-[320px] xl:w-[340px] shrink-0 border-l border-slate-200 dark:border-slate-800 bg-[#fafafa] dark:bg-[#141518] flex-col p-4 space-y-4 overflow-hidden">
          {/* Focus / next activity card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-6 w-16 rounded-md" />
            </div>
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>

          {/* Details card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] p-4 space-y-3">
            <Skeleton className="h-4 w-20" />
            <div className="space-y-2.5 pt-1">
              {DETAIL_ROWS.map((row) => (
                <div
                  key={row}
                  className="flex items-center justify-between gap-3"
                >
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-3.5 w-32" />
                </div>
              ))}
            </div>
          </div>

          {/* People / organization card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1a1b1e] p-4 space-y-3">
            <Skeleton className="h-4 w-28" />
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-9 w-9 rounded-full shrink-0" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-40" />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </output>
  );
}
