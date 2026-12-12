"use client";

import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus, Check, X, Scale } from "lucide-react";
import { toast } from "sonner";
import { useFormRestore } from "@/hooks/use-form-restore";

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
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  short_code: z.string().min(1, "Short code is required"),
  type: z.string().min(1, "Type is required"),
  description: z.string().optional(),
});

export function MeasurementUnitDialog({ open, onOpenChange, onSuccess, session, initialData }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditing = !!initialData;

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      short_code: "",
      type: "",
      description: "",
    },
  });

  const { clearSavedData } = useFormRestore(form, "measurement_unit_dialog_form", open);

  const resetForm = useCallback(() => {
    if (initialData) {
      form.reset({
        name: initialData.name || "",
        short_code: initialData.short_name || initialData.short_code || "",
        type: initialData.type || "",
        description: initialData.description || "",
      });
    } else {
      form.reset({
        name: "",
        short_code: "",
        type: "",
        description: "",
      });
    }
  }, [initialData, form]);

  useEffect(() => {
    resetForm();
  }, [resetForm, open]);

  const onSubmit = useCallback(async (data) => {
    if (!session?.accessToken) return;
    setIsSubmitting(true);

    try {
      const url = isEditing
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/measurement-units/${initialData.id}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/measurement-units`;

      const method = isEditing ? "PUT" : "POST";

      const payload = {
        ...data,
        short_name: data.short_code,
      };

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (response.ok) {
        toast.success(`Measurement unit ${isEditing ? "updated" : "created"} successfully`);
        if (onSuccess) onSuccess(result.data);
        onOpenChange(false);
        clearSavedData();
        form.reset();
      } else {
        toast.error(result.message || `Failed to ${isEditing ? "update" : "create"} measurement unit`);
      }
    } catch (error) {
      console.error(error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }, [isEditing, initialData?.id, session?.accessToken, onSuccess, onOpenChange, clearSavedData, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md flex flex-col p-5 overflow-hidden bg-white dark:bg-[#1a1b1e] border-0 shadow-2xl rounded-2xl">
        {/* Compact Header: No big icons, no heavy dividers */}
        <div className="flex items-center justify-between pb-2">
          <div>
            <DialogTitle className="text-base font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
              {isEditing ? "Edit Measurement Unit" : "New Measurement Unit"}
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
              {isEditing
                ? "Update standard metric parameters and conversion basis."
                : "Define a new standard metric for inventory quantities."}
            </DialogDescription>
          </div>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex-1 space-y-3.5 py-1"
          >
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
                      placeholder="e.g. Liter, Kilogram, Meter"
                      className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="short_code"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Short Code <span className="text-rose-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. L, KG, M"
                        className="h-8 text-xs font-mono uppercase bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Dimension Type <span className="text-rose-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Volume, Weight"
                        className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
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
              name="description"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                    Description
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Describe the application of this metric unit..."
                      rows={3}
                      className="resize-none text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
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