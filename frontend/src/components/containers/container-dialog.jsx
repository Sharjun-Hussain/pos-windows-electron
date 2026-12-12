"use client";

import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus, Check, ChevronsUpDown, Package, X } from "lucide-react";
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
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  slug: z.string().optional(),
  base_unit_id: z.string().optional(),
  measurement_unit_id: z.string().optional(),
  capacity: z.coerce.number().min(0, "Capacity must be positive").optional(),
  description: z.string().optional(),
});

export function ContainerDialog({ open, onOpenChange, onSuccess, session, initialData }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [units, setUnits] = useState([]);
  const [measurementUnits, setMeasurementUnits] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [openUnitCombobox, setOpenUnitCombobox] = useState(false);
  const [openMeasurementCombobox, setOpenMeasurementCombobox] = useState(false);

  const isEditing = !!initialData;

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      slug: "",
      base_unit_id: "",
      measurement_unit_id: "",
      capacity: 0,
      description: "",
    },
  });

  const fetchData = useCallback(async () => {
    if (!session?.accessToken || !open) return;

    setLoadingData(true);
    try {
      const [mUnitsRes, unitsRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/measurement-units/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/units/active/list`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        }),
      ]);

      const mUnitsData = await mUnitsRes.json();
      const unitsData = await unitsRes.json();

      if (mUnitsData.status === "success") {
        setMeasurementUnits(mUnitsData.data || []);
      }
      if (unitsData.status === "success") {
        setUnits(unitsData.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Failed to load unit data");
    } finally {
      setLoadingData(false);
    }
  }, [session?.accessToken, open]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const resetForm = useCallback(() => {
    if (initialData) {
      form.reset({
        name: initialData.name || "",
        slug: initialData.slug || "",
        base_unit_id: initialData.base_unit_id?.toString() || "",
        measurement_unit_id: initialData.measurement_unit_id?.toString() || "",
        capacity: initialData.capacity || 0,
        description: initialData.description || "",
      });
    } else {
      form.reset({
        name: "",
        slug: "",
        base_unit_id: "",
        measurement_unit_id: "",
        capacity: 0,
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
        ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/containers/${initialData.id}`
        : `${process.env.NEXT_PUBLIC_API_BASE_URL}/containers`;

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
        toast.success(`Container ${isEditing ? "updated" : "created"} successfully`);
        if (onSuccess) onSuccess(result.data);
        onOpenChange(false);
        form.reset();
      } else {
        toast.error(result.message || `Failed to ${isEditing ? "update" : "create"} container`);
      }
    } catch (error) {
      console.error(error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }, [isEditing, initialData?.id, session?.accessToken, onSuccess, onOpenChange, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[88vh] flex flex-col p-5 overflow-hidden bg-white dark:bg-[#1a1b1e] border-0 shadow-2xl rounded-2xl">
        {/* Compact Header: No big icons, no heavy dividers */}
        <div className="flex items-center justify-between pb-2">
          <div>
            <DialogTitle className="text-base font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
              {isEditing ? "Edit Container Specification" : "New Container Specification"}
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
              {isEditing
                ? "Update vessel capacity, packaging ratios, and conversion parameters."
                : "Define a vessel specification for bulk storage and item handling."}
            </DialogDescription>
          </div>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex-1 overflow-y-auto space-y-3.5 py-1 pr-1"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                    Container Name <span className="text-rose-500">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. 20L Drum, Wooden Pallet, Carton Box"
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
                  name="base_unit_id"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                        Base Unit
                      </FormLabel>
                      <Popover open={openUnitCombobox} onOpenChange={setOpenUnitCombobox}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              disabled={loadingData}
                              className={cn(
                                "h-9 w-full justify-between px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] font-normal hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              <span className="truncate">
                                {field.value
                                  ? units.find((u) => u.id.toString() === field.value)?.name
                                  : "Select unit"}
                              </span>
                              <ChevronsUpDown className="ml-1.5 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 shadow-lg border-border bg-popover rounded-lg">
                          <Command>
                            <CommandInput placeholder="Search unit..." className="h-9 text-[13px]" />
                            <CommandList className="max-h-[180px]">
                              <CommandEmpty className="py-2.5 text-center text-xs text-muted-foreground">No unit found.</CommandEmpty>
                              <CommandGroup>
                                {units.map((unit) => (
                                  <CommandItem
                                    value={unit.name}
                                    key={unit.id}
                                    className="cursor-pointer text-[13px]"
                                    onSelect={() => {
                                      form.setValue("base_unit_id", unit.id.toString());
                                      setOpenUnitCombobox(false);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-3.5 w-3.5",
                                        unit.id.toString() === field.value
                                          ? "opacity-100 text-emerald-600"
                                          : "opacity-0"
                                      )}
                                    />
                                    {unit.name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="measurement_unit_id"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                        Measurement Unit
                      </FormLabel>
                      <Popover open={openMeasurementCombobox} onOpenChange={setOpenMeasurementCombobox}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              disabled={loadingData}
                              className={cn(
                                "h-9 w-full justify-between px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] font-normal hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd]",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              <span className="truncate">
                                {field.value
                                  ? measurementUnits.find((u) => u.id.toString() === field.value)?.name
                                  : "Select unit"}
                              </span>
                              <ChevronsUpDown className="ml-1.5 h-3.5 w-3.5 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 shadow-lg border-border bg-popover rounded-lg">
                          <Command>
                            <CommandInput placeholder="Search metric..." className="h-9 text-[13px]" />
                            <CommandList className="max-h-[180px]">
                              <CommandEmpty className="py-2.5 text-center text-xs text-muted-foreground">No unit found.</CommandEmpty>
                              <CommandGroup>
                                {measurementUnits.map((unit) => (
                                  <CommandItem
                                    value={unit.name}
                                    key={unit.id}
                                    className="cursor-pointer text-[13px]"
                                    onSelect={() => {
                                      form.setValue("measurement_unit_id", unit.id.toString());
                                      setOpenMeasurementCombobox(false);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-3.5 w-3.5",
                                        unit.id.toString() === field.value
                                          ? "opacity-100 text-emerald-600"
                                          : "opacity-0"
                                      )}
                                    />
                                    {unit.name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="capacity"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                        Capacity Volume
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="0"
                          className="h-9 px-3 text-[13px] font-mono rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] transition-colors"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                        Identifier (Slug)
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. 20l-drum"
                          className="h-9 px-3 text-[13px] font-mono rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] transition-colors"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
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
                        placeholder="Logistics and handling specifications..."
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