import * as React from "react"

import { cn } from "@/lib/utils"

function Input({
  className,
  type,
  onWheel,
  ...props
}) {
  const handleWheel = (e) => {
    if (type === "number") {
      e.currentTarget.blur();
    }
    if (onWheel) onWheel(e);
  };

  return (
    <input
      type={type}
      data-slot="input"
      onWheel={handleWheel}
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground border-input h-10 w-full min-w-0 rounded-md border bg-white dark:bg-[#222428] dark:border-[#383a40] text-foreground px-3 py-2 text-sm shadow-xs transition-all outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] focus-visible:ring-1 focus-visible:ring-[#005bd3]/20 dark:focus-visible:ring-[#4790fd]/20",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        className
      )}
      {...props} />
  );
}

export { Input }
