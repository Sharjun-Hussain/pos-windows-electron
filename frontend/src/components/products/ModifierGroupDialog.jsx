"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2, Plus, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function ModifierGroupDialog({ open, onOpenChange, onSuccess, session, initialData }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditing = !!initialData;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [minSelection, setMinSelection] = useState(0);
  const [maxSelection, setMaxSelection] = useState(1);
  const [isRequired, setIsRequired] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [modifiers, setModifiers] = useState([
    { name: "", price: "0.00" }
  ]);

  const resetForm = useCallback(() => {
    if (initialData) {
      setName(initialData.name || "");
      setDescription(initialData.description || "");
      setMinSelection(initialData.min_selection ?? 0);
      setMaxSelection(initialData.max_selection ?? 1);
      setIsRequired(Boolean(initialData.is_required));
      setIsActive(initialData.is_active !== false);
      if (Array.isArray(initialData.modifiers) && initialData.modifiers.length > 0) {
        setModifiers(
          initialData.modifiers.map((m) => ({
            id: m.id,
            name: m.name || "",
            price: m.price?.toString() || "0.00",
            cost_price: m.cost_price?.toString() || "0.00",
            is_available: m.is_available !== false,
          }))
        );
      } else {
        setModifiers([{ name: "", price: "0.00" }]);
      }
    } else {
      setName("");
      setDescription("");
      setMinSelection(0);
      setMaxSelection(1);
      setIsRequired(false);
      setIsActive(true);
      setModifiers([{ name: "", price: "0.00" }]);
    }
  }, [initialData]);

  useEffect(() => {
    if (open) resetForm();
  }, [open, resetForm]);

  const addModifierRow = () => {
    setModifiers((prev) => [...prev, { name: "", price: "0.00" }]);
  };

  const removeModifierRow = (idx) => {
    setModifiers((prev) => {
      if (prev.length <= 1) return [{ name: "", price: "0.00" }];
      return prev.filter((_, i) => i !== idx);
    });
  };

  const updateModifierRow = (idx, field, value) => {
    setModifiers((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a group name");
      return;
    }

    const validModifiers = modifiers
      .map((m) => ({
        ...(m.id ? { id: m.id } : {}),
        name: m.name.trim(),
        price: parseFloat(m.price) || 0,
        cost_price: parseFloat(m.cost_price) || 0,
        is_available: m.is_available !== false,
      }))
      .filter((m) => m.name.length > 0);

    if (validModifiers.length === 0) {
      toast.error("Please add at least one modifier option (e.g. Extra Cheese)");
      return;
    }

    setIsSubmitting(true);
    try {
      const url = isEditing
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/modifiers/${initialData.id}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/modifiers`;

      const method = isEditing ? "PUT" : "POST";

      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        min_selection: parseInt(minSelection, 10) || 0,
        max_selection: parseInt(maxSelection, 10) || 1,
        is_required: Boolean(isRequired),
        is_active: Boolean(isActive),
        modifiers: validModifiers,
      };

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to save modifier group");
      }

      toast.success(
        isEditing
          ? "Modifier group updated successfully"
          : "Modifier group created successfully"
      );
      if (onSuccess) onSuccess(data.data);
      onOpenChange(false);
    } catch (err) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[88vh] flex flex-col p-5 overflow-hidden bg-white dark:bg-[#1a1b1e] border-0 shadow-2xl rounded-2xl">
        {/* Compact Header: No big icons, no heavy dividers */}
        <div className="flex items-center justify-between pb-2">
          <div>
            <DialogTitle className="text-base font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
              {isEditing ? "Edit Modifier Group" : "New Modifier Group"}
            </DialogTitle>
            <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
              Add-ons and options with dynamic pricing
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4 py-1 pr-1">
          {/* Group Name & Description */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                Group Name <span className="text-rose-500">*</span>
              </Label>
              <Input
                placeholder="e.g. Extra Toppings, Milk"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                Description
              </Label>
              <Input
                placeholder="Optional customer instruction"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
              />
            </div>
          </div>

          {/* Compact Selection Rules */}
          <div className="p-3 rounded-xl bg-[#f7f8f9] dark:bg-[#202226] space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                  Min Selection
                </Label>
                <Input
                  type="number"
                  min="0"
                  value={minSelection}
                  onChange={(e) => setMinSelection(e.target.value)}
                  className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                  Max Selection
                </Label>
                <Input
                  type="number"
                  min="1"
                  value={maxSelection}
                  onChange={(e) => setMaxSelection(e.target.value)}
                  className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <Label className="text-xs font-medium text-[#303030] dark:text-[#d1d5db] cursor-pointer">
                  Required Choice
                </Label>
                <p className="text-[11px] text-[#616161] dark:text-[#9ca3af]">Must select at least 1 option before adding to cart</p>
              </div>
              <Switch
                checked={isRequired || parseInt(minSelection, 10) > 0}
                onCheckedChange={(checked) => {
                  setIsRequired(checked);
                  if (checked && parseInt(minSelection, 10) === 0) setMinSelection(1);
                  if (!checked && parseInt(minSelection, 10) > 0) setMinSelection(0);
                }}
              />
            </div>
          </div>

          {/* Options & Pricing List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
                Options &amp; Extra Price
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={addModifierRow}
                className="h-7 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 gap-1 px-2"
              >
                <Plus className="size-3" />
                Add Option
              </Button>
            </div>

            <div className="space-y-1.5">
              {modifiers.map((mod, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-[#f7f8f9] dark:bg-[#202226] p-1.5 px-2 rounded-lg">
                  <Input
                    placeholder="e.g. Extra Cheese, Oat Milk"
                    value={mod.name}
                    onChange={(e) => updateModifierRow(idx, "name", e.target.value)}
                    className="h-8 text-xs flex-1 bg-white dark:bg-[#1a1b1e] border-[#c9cccf] dark:border-[#383a40]"
                  />
                  <div className="relative w-28">
                    <span className="absolute left-2.5 top-2 text-xs text-[#616161] font-semibold">+</span>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={mod.price}
                      onChange={(e) => updateModifierRow(idx, "price", e.target.value)}
                      className="h-8 pl-5 text-xs font-mono font-semibold bg-white dark:bg-[#1a1b1e] border-[#c9cccf] dark:border-[#383a40]"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeModifierRow(idx)}
                    className="size-7 text-[#8c9196] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Compact Footer: No top border line */}
        <div className="pt-3 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="h-8 px-3 text-xs font-medium text-[#616161]"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="h-8 px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm gap-1"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Check className="size-3.5" />
                {isEditing ? "Save" : "Create"}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
