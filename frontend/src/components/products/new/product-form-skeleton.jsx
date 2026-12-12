import { Skeleton } from "@/components/ui/skeleton";

export function ProductFormSkeleton() {
  return (
    <div className="min-h-screen bg-[#f1f2f4] dark:bg-[#0f0f11] font-sans antialiased pb-24 animate-pulse">
      {/* Header bar skeleton */}
      <header className="sticky top-0 z-30 bg-[#f1f2f4]/95 dark:bg-[#0f0f11]/95 backdrop-blur-md border-b border-[#e1e3e5] dark:border-[#2a2b2e]">
        <div className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-5 w-48 rounded" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-lg hidden md:block" />
            <Skeleton className="h-8 w-16 rounded-lg" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
        </div>
      </header>

      {/* Main content grid skeleton */}
      <main className="w-full max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_330px] xl:grid-cols-[1fr_370px] gap-6 items-start">
          {/* Left Column */}
          <div className="space-y-6">
            {/* Title & Description card */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] p-5 space-y-4 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
              <div className="space-y-2">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-44 w-full rounded-xl" />
              </div>
            </div>

            {/* Media card */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] p-5 space-y-3 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-32 w-full rounded-xl border-2 border-dashed border-[#dcdfe3] dark:border-[#2e3035]" />
            </div>

            {/* Pricing card */}
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] p-5 space-y-4 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
              <Skeleton className="h-4 w-20" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Skeleton className="h-9 w-full rounded-lg" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] p-5 space-y-3 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
            <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] p-5 space-y-4 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-9 w-full rounded-lg" />
              <Skeleton className="h-9 w-full rounded-lg" />
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
