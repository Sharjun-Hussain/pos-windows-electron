import { cn } from "@/lib/utils";

/** Shared surface for dashboard sections, so titles and spacing never drift. */
export default function DashboardCard({
  title,
  description,
  action,
  className,
  children,
  ...props
}) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col rounded-xl border border-border bg-card p-5 text-card-foreground",
        className,
      )}
      {...props}
    >
      {title && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            {description && (
              <p className="text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
