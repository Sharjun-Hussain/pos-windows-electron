"use client";

/**
 * Shared settings UI primitives.
 *
 * Single source of truth for the settings design system: card shells,
 * headers, setting rows, toggle rows, section headings, save footers and
 * tab-bar recipes. Every settings section should compose these instead of
 * re-declaring class strings or local SectionHeader/ToggleRow helpers.
 *
 * All components are memoized so parent re-renders (e.g. the settings
 * shell's search input) do not re-render entire section subtrees.
 */

import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Design tokens (class recipes)                                       */
/* ------------------------------------------------------------------ */

export const settingsCardCls =
  "relative overflow-hidden rounded-lg border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#1a1b1e] shadow-none";

export const navItemCls =
  "group flex w-full items-center gap-2 rounded-md py-1.5 pl-2.5 pr-2 text-left transition-colors duration-150";
export const navActiveCls =
  "bg-gray-100 font-semibold text-gray-900 dark:bg-white/[0.06] dark:text-gray-100";
export const navInactiveCls =
  "font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.04] dark:hover:text-gray-100";

export const cardHeaderCls =
  "px-5 py-3.5 border-b border-gray-100 dark:border-white/[0.06] flex items-start gap-3";

export const cardTitleCls =
  "text-[14px] font-semibold text-gray-900 dark:text-gray-100 tracking-tight";

export const cardDescCls =
  "text-[12px] text-gray-500 dark:text-gray-400 mt-0.5";

export const cardBodyCls = "p-4 sm:p-5";

export const iconTileCls =
  "h-8 w-8 shrink-0 flex items-center justify-center rounded-md";

export const fieldLabelCls =
  "text-[12.5px] font-medium text-gray-700 dark:text-gray-300";

export const hintCls = "text-[11.5px] text-gray-500 dark:text-gray-400";

export const inputCls =
  "h-9 rounded-md border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#16171a] font-medium text-[13px]";

export const selectTriggerCls =
  "h-9 border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#16171a] rounded-md font-medium text-[13px] text-foreground shadow-none transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.03]";

export const sectionHeadingCls =
  "text-[10.5px] font-semibold uppercase tracking-[0.07em] text-gray-400 dark:text-gray-500";

export const switchCls = "data-[state=checked]:bg-emerald-600";

export const saveButtonCls =
  "shrink-0 h-8 px-3.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[12.5px] gap-1.5 transition-all active:scale-[0.98]";

export const tabListCls =
  "flex h-auto min-w-0 flex-1 flex-wrap items-center justify-start gap-x-5 gap-y-0 rounded-none border-b-0 bg-transparent p-0 text-muted-foreground";

export const tabTriggerCls =
  "group relative -mb-px inline-flex h-9 shrink-0 items-center gap-1.5 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0.5 text-[12.5px] font-medium text-gray-500 transition-colors hover:text-gray-900 data-[state=active]:border-emerald-600 data-[state=active]:font-semibold data-[state=active]:text-gray-900 data-[state=active]:shadow-none dark:text-gray-400 dark:hover:text-gray-100 dark:data-[state=active]:border-emerald-500 dark:data-[state=active]:text-gray-100";

export const tabIconCls =
  "h-3.5 w-3.5 shrink-0 text-gray-400 transition-colors group-data-[state=active]:text-emerald-600 dark:text-gray-500 dark:group-data-[state=active]:text-emerald-400";

/** Icon-tile color tints keyed by hue name. */
export const TINTS = {
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  indigo: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  cyan: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
  sunset:
    "bg-gradient-to-br from-rose-500/10 to-orange-500/10 text-rose-600 dark:text-rose-400 shadow-inner",
};

/* ------------------------------------------------------------------ */
/* Components                                                          */
/* ------------------------------------------------------------------ */

/**
 * Standard settings card. Renders the header strip (icon tile + title +
 * description + optional right-side `action`) only when at least one of
 * those is provided, then the body.
 *
 * @param {object} props
 * @param {import("lucide-react").LucideIcon} [props.icon]
 * @param {keyof typeof TINTS} [props.tint] icon-tile hue, default "emerald"
 * @param {React.ReactNode} [props.title]
 * @param {React.ReactNode} [props.description]
 * @param {React.ReactNode} [props.action] right-aligned header content
 * @param {string} [props.bodyClassName] defaults to "p-4 sm:p-5"
 * @param {React.ReactNode} [props.footer] strip rendered below the body
 *   (e.g. a <SaveBar>), separated by a top border
 * @param {React.CSSProperties} [props.style] applied to the card root
 *   (e.g. staggered animation delays)
 */
export const SettingsCard = React.memo(function SettingsCard({
  id,
  icon: Icon,
  tint = "emerald",
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  headerClassName,
  footer,
  footerClassName,
  style,
}) {
  const hasHeader = Boolean(Icon || title || description || action);
  return (
    <section id={id} className={cn(settingsCardCls, className)} style={style}>
      {hasHeader && (
        <div className={cn(cardHeaderCls, headerClassName)}>
          {Icon && (
            <span className={cn(iconTileCls, TINTS[tint] ?? TINTS.emerald)}>
              <Icon className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            {title && <h3 className={cardTitleCls}>{title}</h3>}
            {description && <p className={cardDescCls}>{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn(bodyClassName ?? cardBodyCls)}>{children}</div>
      {footer && (
        <div
          className={cn(
            "px-5 py-3 border-t border-gray-100 dark:border-white/[0.06]",
            footerClassName,
          )}
        >
          {footer}
        </div>
      )}
    </section>
  );
});

/**
 * Standalone section header (icon tile + title + description) for use
 * above a group of cards rather than inside one.
 */
export const SectionHeader = React.memo(function SectionHeader({
  icon: Icon,
  tint = "emerald",
  title,
  description,
  className,
}) {
  return (
    <div className={cn("mb-4", className)}>
      <div className="flex items-center gap-3">
        {Icon && (
          <span className={cn(iconTileCls, TINTS[tint] ?? TINTS.emerald)}>
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0">
          <h3 className={cardTitleCls}>{title}</h3>
          {description && <p className={cardDescCls}>{description}</p>}
        </div>
      </div>
    </div>
  );
});

/**
 * Label + hint on the left, control on the right.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {React.ReactNode} [props.description]
 * @param {string} [props.htmlFor]
 * @param {string} [props.controlClassName] defaults to "shrink-0"
 */
export const SettingRow = React.memo(function SettingRow({
  label,
  description,
  htmlFor,
  children,
  className,
  labelClassName,
  controlClassName,
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 border-b border-gray-100 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6 dark:border-white/[0.06]",
        className,
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <Label htmlFor={htmlFor} className={cn(fieldLabelCls, labelClassName)}>
          {label}
        </Label>
        {description && (
          <p className={cn(hintCls, "leading-snug")}>{description}</p>
        )}
      </div>
      <div
        className={cn(
          "w-full shrink-0 sm:w-auto sm:max-w-[55%]",
          controlClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
});

/**
 * Compact row: label + description left, Switch right.
 */
export const ToggleRow = React.memo(function ToggleRow({
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
  className,
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 border-b border-gray-100 py-3 last:border-0 dark:border-white/[0.06]",
        className,
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <div className={cn(fieldLabelCls, "leading-snug")}>{label}</div>
        {description && (
          <p className={cn(hintCls, "leading-snug")}>{description}</p>
        )}
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className={switchCls}
      />
    </div>
  );
});

/**
 * Small-caps group heading. Pass `action` to render a right-aligned
 * control on the same line (e.g. a "Reset" button).
 */
export const SectionHeading = React.memo(function SectionHeading({
  children,
  action,
  className,
}) {
  const headingClass = cn(sectionHeadingCls, className);
  if (action) {
    return (
      <div className="flex items-center justify-between gap-2">
        <h4 className={headingClass}>{children}</h4>
        {action}
      </div>
    );
  }
  return <h4 className={headingClass}>{children}</h4>;
});

/**
 * Sticky-style save footer. Renders extra `children` (secondary buttons,
 * notes) before the primary action.
 *
 * @param {object} props
 * @param {() => void} [props.onSave]
 * @param {boolean} [props.isSaving]
 * @param {boolean} [props.disabled]
 * @param {string} [props.saveLabel] default "Save Changes"
 * @param {string} [props.savingLabel] default "Saving…"
 * @param {import("lucide-react").LucideIcon | null} [props.icon] default Save, pass null for none
 */
export const SaveBar = React.memo(function SaveBar({
  onSave,
  isSaving = false,
  disabled = false,
  saveLabel = "Save Changes",
  savingLabel = "Saving…",
  icon: Icon = Save,
  children,
  className,
  ...buttonProps
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-end gap-3 pt-2",
        className,
      )}
    >
      {children}
      <Button
        type="button"
        onClick={onSave}
        disabled={disabled || isSaving}
        className={saveButtonCls}
        {...buttonProps}
      >
        {isSaving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          Icon && <Icon className="h-4 w-4" />
        )}
        {isSaving ? savingLabel : saveLabel}
      </Button>
    </div>
  );
});

/**
 * TabsTrigger with the standard settings pill styling and optional icon.
 * Pair with `<TabsList className={tabListCls}>`.
 */
export const SettingsTabTrigger = React.memo(function SettingsTabTrigger({
  icon: Icon,
  children,
  ...props
}) {
  return (
    <TabsTrigger className={tabTriggerCls} {...props}>
      {Icon && <Icon className={tabIconCls} />}
      {children}
    </TabsTrigger>
  );
});

/**
 * Standard plan-gate / upgrade screen matching the ERP design system
 * (dark neutral surfaces, subtle emerald radial glow, hairline borders,
 * split hero + tier breakdown panel).
 *
 * @param {object} props
 * @param {string} props.title
 * @param {React.ReactNode} props.description
 * @param {string} [props.currentPlan] e.g. "Essential Plan"
 * @param {string} [props.requiredPlan] e.g. "Professional & Enterprise"
 * @param {string[]} [props.highlights] short bullet list of unlocked capabilities
 * @param {Array<{name: string, description: string, badge?: string, recommended?: boolean}>} [props.tiers]
 * @param {React.ReactNode} [props.preview] optional visual preview rendered in the right panel
 * @param {string} [props.ctaLabel] default "Upgrade Plan"
 * @param {() => void} [props.onUpgrade]
 * @param {string} [props.upgradeHref] default "/settings?tab=subscription"
 * @param {React.ReactNode} [props.secondaryAction]
 * @param {string} [props.footnote] reassuring note below the CTA
 * @param {import("lucide-react").LucideIcon} [props.icon] default Lock
 * @param {string} [props.className]
 */
export const FeatureLockedCard = React.memo(function FeatureLockedCard({
  title,
  description,
  currentPlan = "Essential Plan",
  requiredPlan,
  highlights,
  tiers,
  preview,
  ctaLabel = "Upgrade Plan",
  onUpgrade,
  upgradeHref = "/settings?tab=subscription",
  secondaryAction,
  footnote = "Instant activation · Your existing data stays intact",
  icon: Icon = Lock,
  className,
}) {
  const handleUpgrade = () => {
    if (onUpgrade) {
      onUpgrade();
      return;
    }
    if (typeof window !== "undefined") {
      window.location.href = upgradeHref;
    }
  };

  const hasTiers = Array.isArray(tiers) && tiers.length > 0;
  const hasSidePanel = hasTiers || Boolean(preview);
  const hasHighlights = Array.isArray(highlights) && highlights.length > 0;

  return (
    <section
      className={cn(
        "relative mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-white/[0.08] dark:bg-[#141518] dark:shadow-[0_28px_70px_-30px_rgba(0,0,0,0.75)]",
        className,
      )}
    >
      {/* Ambient emerald glow + crisp top hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_12%_0%,rgba(16,185,129,0.10),transparent_70%)] dark:bg-[radial-gradient(ellipse_55%_60%_at_12%_0%,rgba(16,185,129,0.14),transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent"
      />

      <div
        className={cn(
          "relative grid grid-cols-1",
          hasSidePanel && "lg:grid-cols-12",
        )}
      >
        {/* Left: Hero copy, highlights & CTA */}
        <div
          className={cn(
            "flex flex-col justify-center p-6 sm:p-8 lg:p-10",
            hasSidePanel ? "lg:col-span-7" : "mx-auto max-w-2xl items-center text-center",
          )}
        >
          {/* Plan progression pills */}
          {(currentPlan || requiredPlan) && (
            <div
              className={cn(
                "mb-5 flex flex-wrap items-center gap-2",
                !hasSidePanel && "justify-center",
              )}
            >
              {currentPlan && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-100/90 px-2.5 py-1 text-[11px] font-medium text-gray-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-gray-300">
                  <Icon className="h-3 w-3 text-gray-500 dark:text-gray-400" />
                  {currentPlan}
                </span>
              )}
              {currentPlan && requiredPlan && (
                <ArrowRight className="h-3.5 w-3.5 text-gray-300 dark:text-gray-600" />
              )}
              {requiredPlan && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  <Sparkles className="h-3 w-3" />
                  {requiredPlan}
                </span>
              )}
            </div>
          )}

          <h2 className="text-[22px] font-semibold leading-[1.2] tracking-tight text-gray-900 sm:text-[25px] dark:text-white">
            {title}
          </h2>

          {description && (
            <p
              className={cn(
                "mt-2.5 text-[13px] leading-relaxed text-gray-500 sm:text-[13.5px] dark:text-gray-400",
                hasSidePanel ? "max-w-lg" : "max-w-md",
              )}
            >
              {description}
            </p>
          )}

          {hasHighlights && (
            <ul
              className={cn(
                "mt-6 grid grid-cols-1 gap-x-5 gap-y-2.5 sm:grid-cols-2",
                !hasSidePanel && "text-left",
              )}
            >
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2.5 text-[12.5px] font-medium text-gray-700 dark:text-gray-200"
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Check className="h-2.5 w-2.5 stroke-[2.75]" />
                  </span>
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          )}

          <div
            className={cn(
              "mt-7 flex flex-wrap items-center gap-2.5",
              !hasSidePanel && "justify-center",
            )}
          >
            <Button
              type="button"
              onClick={handleUpgrade}
              className="h-10 gap-2 rounded-lg bg-emerald-600 px-5 text-[13px] font-semibold text-white shadow-[0_1px_0_0_rgba(255,255,255,0.16)_inset,0_10px_24px_-10px_rgba(16,185,129,0.65)] transition-all hover:bg-emerald-500 active:scale-[0.98]"
            >
              <span>{ctaLabel}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Button>

            {secondaryAction ?? (
              <Button
                type="button"
                variant="outline"
                onClick={handleUpgrade}
                className="h-10 rounded-lg border-gray-200 bg-transparent px-4 text-[13px] font-medium text-gray-700 shadow-none hover:bg-gray-50 hover:text-gray-900 dark:border-white/[0.1] dark:text-gray-300 dark:hover:bg-white/[0.04] dark:hover:text-white"
              >
                Compare plans
              </Button>
            )}
          </div>

          {footnote && (
            <p
              className={cn(
                "mt-4 flex items-center gap-1.5 text-[11.5px] text-gray-400 dark:text-gray-500",
                !hasSidePanel && "justify-center",
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500/80" />
              <span>{footnote}</span>
            </p>
          )}
        </div>

        {/* Right: Preview + Available plan tiers */}
        {hasSidePanel && (
          <div className="flex flex-col justify-center gap-3.5 border-t border-gray-200/80 bg-gray-50/75 p-6 sm:p-8 lg:col-span-5 lg:border-l lg:border-t-0 dark:border-white/[0.06] dark:bg-white/[0.015]">
            {preview}

            {hasTiers && (
              <div className="space-y-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-gray-400 dark:text-gray-500">
                  Included in
                </div>

                {tiers.map((tier, idx) => {
                  const isHighlighted =
                    tier.recommended ?? (idx === 0 && tiers.length > 1);
                  return (
                    <div
                      key={tier.name}
                      className={cn(
                        "group rounded-xl border p-4 text-left transition-colors",
                        isHighlighted
                          ? "border-emerald-500/30 bg-white shadow-sm dark:border-emerald-500/25 dark:bg-[#191c20]"
                          : "border-gray-200/80 bg-white/80 dark:border-white/[0.07] dark:bg-[#16171a]",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                              isHighlighted
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "border-gray-200 bg-gray-100 text-gray-500 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-gray-400",
                            )}
                          >
                            <Check className="h-3 w-3 stroke-[2.5]" />
                          </span>
                          <span className="text-[13px] font-semibold leading-none text-gray-900 dark:text-gray-100">
                            {tier.name}
                          </span>
                        </div>
                        {(tier.badge || isHighlighted) && (
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none",
                              isHighlighted
                                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "border-gray-200 bg-gray-100 text-gray-600 dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-gray-300",
                            )}
                          >
                            {tier.badge || "Popular"}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 pl-7 text-[12px] leading-relaxed text-gray-500 dark:text-gray-400">
                        {tier.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
});
