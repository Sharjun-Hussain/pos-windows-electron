"use client";

import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus, Check, X, FolderOpen } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const formSchema = z.object({
  name: z.string().min(2, "Sub-category name must be at least 2 characters"),
  main_category_id: z.string().min(1, "Parent taxonomy is required"),
  description: z.string().optional(),
});

export function SubCategorySheet({ open, onOpenChange, onSuccess, session, initialData }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mainCategories, setMainCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  const isEditing = !!initialData;

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      main_category_id: "",
      description: "",
    },
  });

  const { clearSavedData } = useFormRestore(form, "sub_category_sheet_form", open);

  // Fetch Main Categories safely
  const fetchMainCategories = useCallback(async () => {
    if (!session?.accessToken || !open) return;

    setLoadingCategories(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/main-categories?size=1000`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      const data = await response.json();
      if (data.status === "success") {
        setMainCategories(data.data.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch main categories:", error);
      toast.error("Failed to load parent categories");
    } finally {
      setLoadingCategories(false);
    }
  }, [session?.accessToken, open]);

  useEffect(() => {
    fetchMainCategories();
  }, [fetchMainCategories]);

  const resetForm = useCallback(() => {
    if (initialData) {
      form.reset({
        name: initialData.name || "",
        main_category_id: initialData.main_category_id?.toString() || "",
        description: initialData.description || "",
      });
    } else {
      form.reset({
        name: "",
        main_category_id: "",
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
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/sub-categories/${initialData.id}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/sub-categories`;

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
        toast.success(`Sub-category ${isEditing ? "updated" : "created"} successfully`);
        if (onSuccess) onSuccess(result.data);
        onOpenChange(false);
        clearSavedData();
        form.reset();
      } else {
        toast.error(result.message || `Failed to ${isEditing ? "update" : "create"} sub-category`);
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
              {isEditing ? "Edit Sub-Category" : "New Sub-Category"}
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
              {isEditing
                ? "Update sub-category details and taxonomy assignment."
                : "Add a specialized taxonomy segment to organize your catalog."}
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
                    Sub-Category Name <span className="text-rose-500">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Wireless Headphones, Dairy"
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
              name="main_category_id"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                    Parent Category <span className="text-rose-500">*</span>
                  </FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={loadingCategories}
                  >
                    <FormControl>
                      <SelectTrigger className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]">
                        <SelectValue placeholder={loadingCategories ? "Loading..." : "Select parent taxonomy"} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-lg border-border bg-popover shadow-lg text-xs">
                      {mainCategories.map((category) => (
                        <SelectItem
                          key={category.id}
                          value={category.id.toString()}
                          className="cursor-pointer text-xs"
                        >
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />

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
                      placeholder="Optional details about products in this sub-category..."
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