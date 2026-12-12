import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const RetailPosSkeleton = () => {
  return (
    <div className="h-screen flex flex-col bg-slate-50 dark:bg-[#0f0f11] overflow-hidden font-sans">
      {/* ── Header Skeleton ── */}
      <header className="h-[64px] border-b border-border bg-card flex items-center justify-between px-4 sm:px-6 z-20 flex-shrink-0">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-md" />
          </div>
          <Skeleton className="h-8 w-[1px] mx-2" />
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-10 w-32 rounded-md" />
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* ── Main content (Product Data) Skeleton ── */}
        <main className="flex-1 relative flex flex-col min-w-0 pr-16 bg-muted/40">
          <div className="p-3 bg-card shadow-sm z-10 flex-shrink-0">
            <div className="flex gap-2">
              <Skeleton className="h-12 flex-1 rounded-md" />
              <Skeleton className="h-12 w-32 rounded-md" />
              <Skeleton className="h-12 w-12 rounded-md" />
            </div>
          </div>
          <div className="flex-1 overflow-hidden p-3 pt-4">
            <div className="mb-4 flex gap-2 overflow-x-hidden">
                <Skeleton className="h-9 w-24 rounded-full" />
                <Skeleton className="h-9 w-20 rounded-full" />
                <Skeleton className="h-9 w-28 rounded-full" />
                <Skeleton className="h-9 w-32 rounded-full" />
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 h-full content-start gap-4 p-2 pb-24 overflow-hidden">
              {[...Array(14)].map((_, i) => (
                <div key={i} className="flex flex-col rounded-xl overflow-hidden shadow-sm border border-border bg-card/60 gap-3 pb-3">
                  <Skeleton className="h-[120px] w-full rounded-none" />
                  <div className="px-3 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-5 w-1/3 mt-2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>

        {/* ── Cart Area Skeleton ── */}
        <aside className="w-[450px] relative flex-shrink-0 border-l border-border bg-card shadow-xl z-20 flex flex-col right-16">
          <div className="h-12 border-b border-border flex items-center px-4 bg-muted/30">
            <Skeleton className="h-4 w-32" />
          </div>
          
          <div className="flex-1 flex flex-col px-4 pt-4 gap-4 overflow-hidden">
            <Skeleton className="w-full h-10 rounded-md" />
            
            <div className="flex-1 flex flex-col gap-3 pt-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex gap-3 items-center p-3 rounded-lg border border-border">
                   <Skeleton className="h-12 w-12 rounded-md flex-shrink-0" />
                   <div className="flex-1 space-y-2">
                     <Skeleton className="h-4 w-2/3" />
                     <Skeleton className="h-3 w-1/3" />
                   </div>
                   <Skeleton className="h-8 w-16" />
                </div>
              ))}
            </div>
          </div>
          
          <div className="h-[300px] border-t border-border bg-muted/10 p-5 flex flex-col gap-4">
             <div className="flex justify-between items-center"><Skeleton className="h-4 w-20" /><Skeleton className="h-4 w-12" /></div>
             <div className="flex justify-between items-center"><Skeleton className="h-4 w-24" /><Skeleton className="h-4 w-16" /></div>
             <div className="flex justify-between items-center"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-12" /></div>
             <Skeleton className="w-full h-[1px] my-1" />
             <div className="flex justify-between items-center"><Skeleton className="h-6 w-24" /><Skeleton className="h-8 w-20" /></div>
             
             <div className="grid grid-cols-2 gap-3 mt-auto">
               <Skeleton className="h-14 w-full rounded-xl" />
               <Skeleton className="h-14 w-full rounded-xl" />
             </div>
          </div>
        </aside>
      </div>

      {/* ── Utility Sidebar Skeleton (Right 0) ── */}
      <div className="fixed top-[64px] right-0 bottom-0 w-16 border-l border-border bg-card flex flex-col items-center py-4 gap-6 z-30">
         {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-10 w-10 rounded-md" />
         ))}
      </div>
    </div>
  );
};
