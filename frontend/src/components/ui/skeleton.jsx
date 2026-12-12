import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}) {
  return (
    <div
      data-slot="skeleton"
      className={cn("bg-[#e1e3e5]/70 dark:bg-[#222428] animate-skeleton-shimmer rounded-md", className)}
      {...props} />
  );
}

export { Skeleton }
