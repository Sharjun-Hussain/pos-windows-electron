"use client";

import React, { useState, useMemo } from "react";
import {
  Plus,
  X,
  Check,
  ChevronDown,
  Trash2,
  Sparkles,
  Search,
  Filter,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

// ----------------------------------------------------------------------
// 1. Preset View Tabs (Zoho Books / Shopify style)
// ----------------------------------------------------------------------
export const FilterPresetTabs = ({
  presets = [],
  activePresetId = "all",
  onSelectPreset,
}) => {
  if (!presets || presets.length === 0) return null;

  return (
    <div className="flex items-center gap-1 px-4 pt-3 pb-2 border-b border-border/40 bg-muted/20 overflow-x-auto no-scrollbar text-xs">
      {presets.map((preset) => {
        const isActive = activePresetId === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset(preset.id)}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-all shrink-0 cursor-pointer text-xs select-none",
              isActive
                ? "bg-white dark:bg-card text-emerald-700 dark:text-emerald-400 shadow-2xs border border-border/80 font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50 border border-transparent",
            )}
          >
            {preset.icon && (
              <span className="shrink-0 text-muted-foreground">
                {preset.icon}
              </span>
            )}
            <span>{preset.label}</span>
            {preset.count !== undefined && (
              <span
                className={cn(
                  "px-1.5 py-0.2 rounded-full text-[10px] font-mono leading-none",
                  isActive
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {preset.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

// ----------------------------------------------------------------------
// 2. Faceted Filter Chip (Individual pill popover)
// ----------------------------------------------------------------------
export const FilterChip = ({
  definition,
  value,
  onChange,
  onRemove,
  currency = "Rs.",
}) => {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const label = definition.label;
  const type = definition.type || "select";

  const summary = useMemo(() => {
    if (definition.getSummary) return definition.getSummary(value);
    if (value === undefined || value === null || value === "") return null;
    if (type === "multi-select" && Array.isArray(value)) {
      if (value.length === 0) return null;
      if (value.length === 1) {
        const found = definition.options?.find((o) => o.value === value[0]);
        return found ? found.label : value[0];
      }
      return `${value.length} selected`;
    }
    if (type === "range" && typeof value === "object") {
      const min =
        value.min !== undefined && value.min !== ""
          ? `${currency} ${value.min}`
          : null;
      const max =
        value.max !== undefined && value.max !== ""
          ? `${currency} ${value.max}`
          : null;
      if (min && max) return `${min} - ${max}`;
      if (min) return `≥ ${min}`;
      if (max) return `≤ ${max}`;
      return null;
    }
    const found = definition.options?.find((o) => o.value === value);
    return found ? found.label : String(value);
  }, [value, type, definition.options, definition.getSummary, currency]);

  const filteredOptions = useMemo(() => {
    if (!definition.options) return [];
    if (!searchTerm) return definition.options;
    return definition.options.filter((opt) =>
      opt.label.toLowerCase().includes(searchTerm.toLowerCase()),
    );
  }, [definition.options, searchTerm]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div
        className={cn(
          "inline-flex items-center rounded-md border shadow-2xs transition-all duration-200 overflow-hidden text-xs hover:shadow-xs",
          summary
            ? "border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/30"
            : "border-border/80 bg-background hover:bg-muted/40",
        )}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-normal text-foreground hover:text-foreground/80 cursor-pointer transition-colors group"
          >
            <span className="text-muted-foreground">{label}:</span>
            <span
              className={cn(
                "font-semibold transition-colors",
                summary
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-muted-foreground italic",
              )}
            >
              {summary || "Select…"}
            </span>
            <ChevronDown
              className={cn(
                "h-3 w-3 text-muted-foreground/70 ml-0.5 transition-transform duration-300 ease-out",
                open && "rotate-180 text-emerald-600 dark:text-emerald-400",
              )}
            />
          </button>
        </PopoverTrigger>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="group/rm px-1 py-0.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all active:scale-90 border-l border-border/60 cursor-pointer"
          title="Remove filter"
        >
          <X className="h-3 w-3 transition-transform duration-300 group-hover/rm:rotate-90 group-hover/rm:scale-110" />
        </button>
      </div>

      <PopoverContent
        align="start"
        sideOffset={6}
        className={cn(
          "w-60 p-2.5 rounded-xl border-border shadow-xl z-50 bg-popover text-popover-foreground transition-all animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-200 ease-out",
          definition.contentClassName,
        )}
      >
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
          <span className="text-xs font-semibold text-foreground">
            Filter by {label}
          </span>
          {summary && (
            <button
              type="button"
              onClick={() => {
                if (type === "multi-select") onChange([]);
                else if (type === "range") onChange({ min: "", max: "" });
                else onChange("");
                setOpen(false);
              }}
              className="text-[11px] text-muted-foreground hover:text-rose-600 transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        {definition.renderContent?.({
          value,
          onChange,
          close: () => setOpen(false),
        })}

        {type === "multi-select" && (
          <div className="space-y-2">
            {definition.options && definition.options.length > 5 && (
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-7 text-xs pl-7"
                />
              </div>
            )}
            <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
              {filteredOptions.map((opt) => {
                const currentArr = Array.isArray(value) ? value : [];
                const checked = currentArr.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer text-xs select-none"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(c) => {
                        const next = c
                          ? [...currentArr, opt.value]
                          : currentArr.filter((v) => v !== opt.value);
                        onChange(next);
                      }}
                      className="rounded"
                    />
                    <span className="flex-1 truncate">{opt.label}</span>
                    {opt.count !== undefined && (
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {opt.count}
                      </span>
                    )}
                  </label>
                );
              })}
              {filteredOptions.length === 0 && (
                <div className="text-xs text-muted-foreground py-2 text-center">
                  No options found
                </div>
              )}
            </div>
          </div>
        )}

        {type === "select" && (
          <div className="space-y-0.5">
            {definition.options?.length > 5 && (
              <div className="relative mb-2">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder={`Search ${label.toLowerCase()}...`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-7 pl-7 text-xs"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className={cn(
                "w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs cursor-pointer",
                !value
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-medium"
                  : "hover:bg-muted",
              )}
            >
              <span>All / Any</span>
              {!value && <Check className="h-3 w-3" />}
            </button>
            <div className="max-h-48 overflow-y-auto">
              {filteredOptions.map((opt) => {
                const selected = value === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs cursor-pointer text-left",
                      selected
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-medium"
                        : "hover:bg-muted",
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {selected && <Check className="h-3 w-3 shrink-0" />}
                  </button>
                );
              })}
              {filteredOptions.length === 0 && (
                <div className="py-2 text-center text-xs text-muted-foreground">
                  No options found
                </div>
              )}
            </div>
          </div>
        )}

        {type === "range" && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase font-medium">
                  Min ({currency})
                </span>
                <Input
                  type="number"
                  placeholder="0"
                  value={value?.min ?? ""}
                  onChange={(e) => onChange({ ...value, min: e.target.value })}
                  className="h-7 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase font-medium">
                  Max ({currency})
                </span>
                <Input
                  type="number"
                  placeholder="Max"
                  value={value?.max ?? ""}
                  onChange={(e) => onChange({ ...value, max: e.target.value })}
                  className="h-7 text-xs font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <Button
                size="sm"
                className="h-7 px-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                onClick={() => setOpen(false)}
              >
                Apply
              </Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

// ----------------------------------------------------------------------
// 3. Add Filter Menu (+ Add Filter dropdown)
// ----------------------------------------------------------------------
export const AddFilterDropdown = ({
  definitions = [],
  activeFilterKeys = [],
  onAddFilter,
  onOpenAdvanced,
  advancedRulesCount = 0,
}) => {
  const [open, setOpen] = useState(false);
  const availableFilters = definitions.filter(
    (def) => !activeFilterKeys.includes(def.key),
  );

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="group h-8 px-2.5 text-xs font-normal border-dashed border-border/90 hover:border-emerald-600 bg-background hover:bg-emerald-50/50 dark:hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-700 dark:text-emerald-400 rounded-lg gap-1.5 transition-all duration-200 shrink-0 cursor-pointer"
        >
          <Plus
            className={cn(
              "h-3.5 w-3.5 transition-transform duration-300 ease-out",
              open
                ? "rotate-90 text-emerald-600 dark:text-emerald-400"
                : "group-hover:rotate-45",
            )}
          />
          <span>Add Filter</span>
          <ChevronDown
            className={cn(
              "h-3 w-3 text-muted-foreground/60 transition-transform duration-300 ease-out ml-0.5",
              open && "rotate-180 text-emerald-600 dark:text-emerald-400",
            )}
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="w-56 p-1 rounded-xl shadow-xl z-50 animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-200 ease-out"
      >
        <DropdownMenuLabel className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
          Quick Filters
        </DropdownMenuLabel>
        {availableFilters.map((def) => (
          <DropdownMenuItem
            key={def.key}
            onClick={() => onAddFilter(def.key)}
            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer"
          >
            <span>{def.label}</span>
            {def.icon && (
              <span className="text-muted-foreground">{def.icon}</span>
            )}
          </DropdownMenuItem>
        ))}
        {availableFilters.length === 0 && (
          <div className="px-2.5 py-1.5 text-xs text-muted-foreground text-center italic">
            All filters added
          </div>
        )}

        {onOpenAdvanced && (
          <>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem
              onClick={() => {
                setTimeout(() => {
                  onOpenAdvanced();
                }, 50);
              }}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-emerald-700 dark:text-emerald-400 font-medium cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                <span>Advanced Filter Drawer...</span>
              </div>
              {advancedRulesCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-100 text-emerald-800 font-semibold">
                  {advancedRulesCount}
                </span>
              )}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

// ----------------------------------------------------------------------
// 4. Authentic Zoho Data Table Filter Drawer (Compact & Crisp)
// ----------------------------------------------------------------------
export const AdvancedFilterSheet = ({
  open,
  onOpenChange,
  definitions = [],
  rules = [],
  matchType = "all",
  onApplyRules,
}) => {
  const [localRules, setLocalRules] = useState(rules);
  const [localMatchType, setLocalMatchType] = useState(matchType);

  React.useEffect(() => {
    if (open) {
      setLocalRules(
        rules && rules.length > 0
          ? rules
          : [
              {
                id: "r1",
                field: definitions[0]?.key || "category",
                operator: "equals",
                value: "",
              },
            ],
      );
      setLocalMatchType(matchType || "all");
    }
  }, [open, rules, matchType, definitions]);

  const handleAddRule = () => {
    setLocalRules((prev) => [
      ...prev,
      {
        id: `r_${Date.now()}`,
        field: definitions[0]?.key || "category",
        operator: "equals",
        value: "",
      },
    ]);
  };

  const handleUpdateRule = (id, updates) => {
    setLocalRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    );
  };

  const handleRemoveRule = (id) => {
    setLocalRules((prev) => prev.filter((r) => r.id !== id));
  };

  const operatorOptions = [
    { value: "equals", label: "is" },
    { value: "not_equals", label: "is not" },
    { value: "contains", label: "contains" },
    { value: "greater_than", label: "is greater than (>)" },
    { value: "less_than", label: "is less than (<)" },
    { value: "is_empty", label: "is empty" },
    { value: "is_not_empty", label: "is not empty" },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:w-[460px] md:w-[500px] p-0 flex flex-col h-full bg-background border-l border-border shadow-2xl [&>button]:top-3 [&>button]:right-3"
      >
        {/* Zoho Drawer Header */}
        <SheetHeader className="px-5 py-3.5 border-b border-border/80 bg-muted/20 shrink-0">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Filter className="h-4 w-4" />
            </div>
            <div>
              <SheetTitle className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
                Filter Records
                {localRules.length > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 font-mono font-normal border border-emerald-200">
                    {localRules.length}{" "}
                    {localRules.length === 1 ? "rule" : "rules"}
                  </span>
                )}
              </SheetTitle>
              <SheetDescription className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                Refine table results with matching criteria
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Zoho Condition Logic Matcher Bar */}
        <div className="px-5 py-2.5 bg-muted/30 border-b border-border/50 flex items-center justify-between text-xs shrink-0">
          <span className="text-muted-foreground font-medium text-[11px]">
            Match rows where:
          </span>
          <div className="inline-flex rounded-md p-0.5 bg-muted border border-border/80">
            <button
              type="button"
              onClick={() => setLocalMatchType("all")}
              className={cn(
                "px-2.5 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer select-none",
                localMatchType === "all"
                  ? "bg-white dark:bg-card text-emerald-700 dark:text-emerald-400 font-semibold shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              AND (All Rules)
            </button>
            <button
              type="button"
              onClick={() => setLocalMatchType("any")}
              className={cn(
                "px-2.5 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer select-none",
                localMatchType === "any"
                  ? "bg-white dark:bg-card text-emerald-700 dark:text-emerald-400 font-semibold shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              OR (Any Rule)
            </button>
          </div>
        </div>

        {/* Criteria Rows List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {localRules.map((rule, index) => {
            const def =
              definitions.find((d) => d.key === rule.field) || definitions[0];
            const isValuelessOp =
              rule.operator === "is_empty" || rule.operator === "is_not_empty";

            return (
              <div
                key={rule.id}
                className="group relative flex items-center gap-1.5 p-2 rounded-lg border border-border/70 bg-card hover:border-border hover:shadow-2xs transition-all text-xs animate-in fade-in slide-in-from-top-1.5 duration-200 ease-out"
              >
                {/* Index / Rule indicator */}
                <span className="w-5 text-[11px] font-mono text-muted-foreground/70 text-center shrink-0">
                  {index + 1}.
                </span>

                {/* Field Dropdown */}
                <div className="relative shrink-0">
                  <select
                    value={rule.field}
                    onChange={(e) =>
                      handleUpdateRule(rule.id, {
                        field: e.target.value,
                        value: "",
                      })
                    }
                    className="h-8 w-28 sm:w-32 px-2 text-xs rounded-md border border-input bg-background font-medium appearance-none pr-6 truncate focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
                  >
                    {definitions.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none opacity-60" />
                </div>

                {/* Operator Dropdown */}
                <div className="relative shrink-0">
                  <select
                    value={rule.operator}
                    onChange={(e) =>
                      handleUpdateRule(rule.id, { operator: e.target.value })
                    }
                    className="h-8 w-24 sm:w-28 px-2 text-xs rounded-md border border-input bg-background font-normal appearance-none pr-6 truncate focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer text-muted-foreground"
                  >
                    {operatorOptions.map((op) => (
                      <option key={op.value} value={op.value}>
                        {op.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none opacity-60" />
                </div>

                {/* Value Input / Dropdown */}
                <div className="flex-1 min-w-0">
                  {!isValuelessOp ? (
                    def?.options ? (
                      <div className="relative">
                        <select
                          value={rule.value || ""}
                          onChange={(e) =>
                            handleUpdateRule(rule.id, { value: e.target.value })
                          }
                          className="h-8 w-full px-2 text-xs rounded-md border border-input bg-background font-normal appearance-none pr-6 truncate focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
                        >
                          <option value="">Select value...</option>
                          {def.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none opacity-60" />
                      </div>
                    ) : (
                      <Input
                        value={rule.value || ""}
                        onChange={(e) =>
                          handleUpdateRule(rule.id, { value: e.target.value })
                        }
                        placeholder="Type value..."
                        className="h-8 text-xs bg-background"
                      />
                    )
                  ) : (
                    <div className="h-8 flex items-center px-2 text-[11px] text-muted-foreground italic bg-muted/30 rounded-md">
                      (No value)
                    </div>
                  )}
                </div>

                {/* Delete Rule Button */}
                <button
                  type="button"
                  onClick={() => handleRemoveRule(rule.id)}
                  disabled={localRules.length === 1}
                  className="h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground/60 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors disabled:opacity-20 disabled:pointer-events-none cursor-pointer shrink-0"
                  title="Remove condition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}

          {/* Add Condition Button */}
          <button
            type="button"
            onClick={handleAddRule}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border border-dashed border-emerald-300 dark:border-emerald-800 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Condition</span>
          </button>
        </div>

        {/* Zoho Drawer Footer Actions */}
        <div className="px-5 py-3 border-t border-border bg-muted/20 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => {
              setLocalRules([]);
              onApplyRules([], "all");
              onOpenChange(false);
            }}
            className="group flex items-center gap-1.5 text-xs text-muted-foreground hover:text-rose-600 transition-all hover:scale-105 active:scale-95 cursor-pointer font-medium"
          >
            <RotateCcw className="h-3.5 w-3.5 transition-transform duration-500 ease-in-out group-hover:-rotate-180" />
            <span>Clear Filters</span>
          </button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-3 text-xs cursor-pointer"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 px-4 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs"
              onClick={() => {
                onApplyRules(localRules, localMatchType);
                onOpenChange(false);
              }}
            >
              Apply Filter
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
