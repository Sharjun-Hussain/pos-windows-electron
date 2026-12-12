"use client";

import { memo, useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Check, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/useSettingsStore";

const money = (value) =>
  new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

/**
 * POS add-on picker.
 *
 * `product.modifierGroups` is what GET /products/active/list returns
 * (modifier_groups[].modifiers[]). Selection is validated against each group's
 * min/max before the item can be added to the cart.
 */
export const ModifierSelectorDialog = memo(
  ({ isOpen, onOpenChange, product, quantity = 1, onConfirm }) => {
    const currency =
      useSettingsStore((s) => s.general?.localization?.currency) || "LKR";
    const [selectedByGroup, setSelectedByGroup] = useState({});

    const groups = useMemo(
      () =>
        (product?.modifierGroups || [])
          .filter((group) => group && group.is_active !== false)
          .map((group) => ({
            ...group,
            modifiers: (group.modifiers || []).filter(
              (mod) => mod && mod.is_available !== false
            ),
          }))
          .filter((group) => group.modifiers.length > 0),
      [product]
    );

    // Fresh selection every time the dialog opens for a product.
    useEffect(() => {
      if (isOpen) setSelectedByGroup({});
    }, [isOpen, product?.id]);

    const selections = useMemo(
      () => groups.flatMap((group) => selectedByGroup[group.id] || []),
      [groups, selectedByGroup]
    );
    const modifiersTotal = selections.reduce(
      (sum, mod) => sum + (parseFloat(mod.price) || 0),
      0
    );

    const isValid = groups.every((group) => {
      const count = (selectedByGroup[group.id] || []).length;
      const min = Math.max(0, parseInt(group.min_selection, 10) || 0);
      const max = Math.max(1, parseInt(group.max_selection, 10) || 1);
      return count >= min && count <= max;
    });

    const toggleModifier = (group, modifier) => {
      setSelectedByGroup((prev) => {
        const current = prev[group.id] || [];
        const exists = current.some((m) => m.id === modifier.id);
        let next;
        if (exists) {
          next = current.filter((m) => m.id !== modifier.id);
        } else {
          const max = Math.max(1, parseInt(group.max_selection, 10) || 1);
          next = [...current, modifier];
          // Single-choice groups behave like radio buttons.
          if (next.length > max) next = next.slice(next.length - max);
        }
        return { ...prev, [group.id]: next };
      });
    };

    const handleConfirm = () => {
      if (!isValid) return;
      const payload = groups.flatMap((group) =>
        (selectedByGroup[group.id] || []).map((mod) => ({
          id: mod.id,
          name: mod.name,
          price: parseFloat(mod.price) || 0,
          group_id: group.id,
          group_name: group.name,
        }))
      );
      onOpenChange(false);
      onConfirm?.(payload);
    };

    if (!product) return null;

    return (
      <Dialog open={isOpen} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg p-4 overflow-hidden bg-card border-0 shadow-2xl rounded-2xl">
          <DialogHeader className="p-0 pb-2">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-base font-bold leading-tight truncate">
                  Customise {product.name}
                </DialogTitle>
                <DialogDescription className="text-[11px] mt-0.5">
                  Select options for this item
                  {quantity > 1 ? ` (${quantity} ×)` : ""}.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <ScrollArea className="max-h-[55vh]">
            <div className="px-4 pb-3 space-y-4">
              {groups.map((group) => {
                const selected = selectedByGroup[group.id] || [];
                const min = Math.max(0, parseInt(group.min_selection, 10) || 0);
                const max = Math.max(1, parseInt(group.max_selection, 10) || 1);
                const isMulti = max > 1;

                return (
                  <div key={group.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-foreground truncate">
                            {group.name}
                          </h4>
                          {group.is_required && (
                            <Badge
                              variant="outline"
                              className="text-[9px] px-1.5 py-0 h-4 border-rose-300 text-rose-600 dark:text-rose-400 dark:border-rose-500/40"
                            >
                              Required
                            </Badge>
                          )}
                        </div>
                        {group.description && (
                          <p className="text-[11px] text-muted-foreground truncate">
                            {group.description}
                          </p>
                        )}
                      </div>
                      <span className="text-[10px] font-medium text-muted-foreground whitespace-nowrap">
                        {min > 0 ? `Choose ${min}` : "Optional"}
                        {isMulti ? ` – up to ${max}` : ""}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {group.modifiers.map((mod) => {
                        const active = selected.some((m) => m.id === mod.id);
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => toggleModifier(group, mod)}
                            className={cn(
                              "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-all",
                              active
                                ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 ring-1 ring-indigo-500/30"
                                : "border-border bg-background hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-muted/40"
                            )}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className={cn(
                                  "flex h-4 w-4 shrink-0 items-center justify-center border",
                                  isMulti ? "rounded-[4px]" : "rounded-full",
                                  active
                                    ? "border-indigo-600 bg-indigo-600 text-white"
                                    : "border-muted-foreground/40"
                                )}
                              >
                                {active && <Check className="h-3 w-3" />}
                              </span>
                              <span className="text-[12px] font-semibold truncate">
                                {mod.name}
                              </span>
                            </span>
                            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                              {parseFloat(mod.price) > 0
                                ? `+ ${currency} ${money(mod.price)}`
                                : "Free"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          <div className="pt-2 flex items-center justify-between gap-2">
            <div className="text-left">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
                Add-ons Total
              </p>
              <p className="text-sm font-bold text-foreground">
                {currency} {money(modifiersTotal)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                className="text-xs font-semibold h-8 px-3"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={!isValid}
                className="text-xs font-bold bg-[#005bd3] hover:bg-[#004bb5] text-white h-8 px-4 rounded-lg shadow-sm"
              >
                Add to Order
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }
);

ModifierSelectorDialog.displayName = "ModifierSelectorDialog";
