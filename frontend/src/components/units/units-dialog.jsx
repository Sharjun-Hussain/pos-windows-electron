"use client";

import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus, Check, X, Box } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  short_name: z.string().min(1, "Short name is required"),
  is_base_unit: z.boolean().default(false),
});

export function UnitDialog({ open, onOpenChange, onSuccess, session, initialData }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditing = !!initialData;

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      short_name: "",
      is_base_unit: false,
    },
  });

  useEffect(() => {
    if (initialData) {
      form.reset({
        name: initialData.name || "",
        short_name: initialData.short_name || "",
        is_base_unit: initialData.is_base_unit || false,
      });
    } else {
      form.reset({
        name: "",
        short_name: "",
        is_base_unit: false,
      });
    }
  }, [initialData, form, open]);

  const onSubmit = async (data) => {
    if (!session?.accessToken) return;
    setIsSubmitting(true);

    try {
      const url = isEditing
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/units/${initialData.id}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/units`;

      const method = isEditing ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (response.ok) {
        toast.success(`Unit ${isEditing ? "updated" : "created"} successfully`);
        if (onSuccess) onSuccess(result.data);
        onOpenChange(false);
        form.reset();
      } else {
        toast.error(result.message || `Failed to ${isEditing ? "update" : "create"} unit`);
      }
    } catch (error) {
      console.error(error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md flex flex-col p-5 overflow-hidden bg-white dark:bg-[#1a1b1e] border-0 shadow-2xl rounded-2xl">
        {/* Compact Header: No big icons, no heavy dividers */}
        <div className="flex items-center justify-between pb-2">
          <div>
            <DialogTitle className="text-base font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
              {isEditing ? "Edit Packaging Unit" : "New Packaging Unit"}
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
              {isEditing
                ? "Update packaging specifics and base unit status."
                : "Add a new unit type to your inventory catalog."}
            </DialogDescription>
          </div>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex-1 space-y-3.5 py-1"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Unit Name <span className="text-rose-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Kilogram, Box"
                        className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="short_name"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Short Code <span className="text-rose-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. kg, bx"
                        className="h-8 text-xs font-mono bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="is_base_unit"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-xl bg-[#f7f8f9] dark:bg-[#202226] p-3 border border-transparent">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      className="translate-y-[2px]"
                    />
                  </FormControl>
                  <div className="space-y-0.5 leading-tight">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db] cursor-pointer">
                      Base Reference Unit
                    </FormLabel>
                    <FormDescription className="text-[11px] text-[#616161] dark:text-[#9ca3af]">
                      Mark this unit as the standard reference for ratio conversions and inventory stock calculations.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />

            {/* Compact Footer: No top border line */}
            <div className="pt-3 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="h-8 px-3 text-xs font-medium text-[#616161] dark:text-[#9ca3af] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6]"
              >
                Cancel
              </Button>

              <Button
                type="submit"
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
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
