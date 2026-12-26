import { Skeleton } from "@/components/ui/skeleton";

const SKELETON_ROWS = [
  "row-1",
  "row-2",
  "row-3",
  "row-4",
  "row-5",
  "row-6",
  "row-7",
  "row-8",
];

export function ActivitiesSkeleton() {
  return (
    <output
      className="flex-1 h-full bg-white dark:bg-[#0f0f11] flex flex-col font-sans overflow-hidden"
      aria-busy="true"
      aria-label="Loading activities"
    >
      {/* Header skeleton */}
      <div className="px-6 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3 shrink-0">
        <div className="space-y-2">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-3.5 w-48" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Skeleton className="h-[32px] w-[280px] rounded-[5px]" />
          <Skeleton className="h-[32px] w-[92px] rounded-[5px]" />
        </div>
      </div>

      {/* Filter toolbar skeleton */}
      <div className="px-6 py-3 flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-[#1f2125] shrink-0">
        <Skeleton className="h-8 w-56 rounded-lg" />
        <Skeleton className="h-8 w-28 rounded-lg" />
        <Skeleton className="h-8 w-32 rounded-lg" />
        <div className="ml-auto flex items-center gap-2">
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>

      {/* Rows / grid skeleton */}
      <div className="flex-1 p-6 space-y-2.5 overflow-hidden">
        {SKELETON_ROWS.map((key) => (
          <div
            key={key}
            className="flex items-center gap-4 px-4 py-3 rounded-lg border border-slate-200/70 dark:border-[#24262b] bg-white dark:bg-[#1a1b1e]"
          >
            <Skeleton className="h-4 w-4 rounded shrink-0" />
            <Skeleton className="h-7 w-7 rounded-md shrink-0" />
            <div className="flex-1 space-y-1.5 min-w-0">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/5" />
            </div>
            <Skeleton className="h-5 w-20 rounded-full shrink-0" />
            <Skeleton className="h-4 w-24 shrink-0" />
            <Skeleton className="h-6 w-6 rounded-full shrink-0" />
          </div>
        ))}
      </div>
    </output>
  );
}
