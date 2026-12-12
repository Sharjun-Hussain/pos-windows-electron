"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address").or(z.literal("")),
  phone: z
    .string()
    .regex(/^[0-9]{10}$/, "Mobile number must be exactly 10 digits"),
  address: z
    .string()
    .min(5, "Address must be at least 5 characters")
    .or(z.literal("")),
  source: z.string().min(1, "Source is required"),
  credit_limit: z.coerce
    .number()
    .min(0, "Credit limit cannot be negative")
    .default(0),
  is_active: z.boolean().default(true),
});

/**
 * Customer Edit Modal Dialog
 * Matching ModifierGroupDialog aesthetic: compact header, clean inputs, and streamlined controls.
 */
export function EditCustomerSheet({ customer, open, onOpenChange, onSave }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: session } = useSession();
  const { business } = useAppSettings();

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      source: "pos",
      credit_limit: 0,
      is_active: true,
    },
  });

  useEffect(() => {
    if (customer && open) {
      form.reset({
        name: customer.name || "",
        email: customer.email || "",
        phone: customer.phone || "",
        address: customer.address || "",
        source: customer.source || "pos",
        credit_limit: Number(customer.credit_limit || 0),
        is_active: customer.is_active !== undefined ? customer.is_active : true,
      });
    }
  }, [customer, open, form]);

  const onSubmit = async (data) => {
    if (!session?.accessToken || !customer) return;
    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${customer.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify(data),
        },
      );

      const result = await response.json();
      if (result.status === "success") {
        toast.success("Customer profile updated successfully");
        onSave?.();
        onOpenChange(false);
      } else {
        toast.error(result.message || "Failed to update customer");
      }
    } catch (error) {
      console.error("Error updating customer:", error);
      toast.error("An error occurred during synchronization");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[88vh] flex flex-col p-5 overflow-hidden bg-white dark:bg-[#1a1b1e] border-0 shadow-2xl rounded-2xl">
        {/* Compact Header */}
        <div className="flex items-center justify-between pb-2 border-b border-[#f0f0f0] dark:border-[#282a30]">
          <div>
            <DialogTitle className="text-base font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
              Edit Customer Profile
            </DialogTitle>
            <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
              Update client information, origin, and status
            </p>
          </div>
        </div>

        {/* Modal Form Body */}
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex-1 overflow-y-auto space-y-4 py-2 pr-1"
          >
            {/* Full Name & Active Switch */}
            <div className="flex items-center justify-between gap-3">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="space-y-1 flex-1">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Full Name <span className="text-rose-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Johnathan Smith"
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
                name="is_active"
                render={({ field }) => (
                  <FormItem className="space-y-1 flex flex-col items-end">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Status
                    </FormLabel>
                    <div className="flex items-center gap-2 pt-0.5">
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <span className="text-xs font-medium text-muted-foreground">
                        {field.value ? "Active" : "Archived"}
                      </span>
                    </div>
                  </FormItem>
                )}
              />
            </div>

            {/* Contact Number & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Contact Number <span className="text-rose-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="tel"
                        placeholder="0771234567"
                        className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                        {...field}
                        onKeyDown={(e) => {
                          if (
                            !/[0-9]/.test(e.key) &&
                            e.key !== "Backspace" &&
                            e.key !== "Tab" &&
                            e.key !== "Enter" &&
                            e.key !== "ArrowLeft" &&
                            e.key !== "ArrowRight" &&
                            e.key !== "Delete"
                          ) {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => {
                          const value = e.target.value
                            .replace(/[^0-9]/g, "")
                            .slice(0, 10);
                          field.onChange(value);
                        }}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Email Address
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="john@example.com"
                        className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </div>

            {/* Origin Source & Credit Limit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="source"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                      Customer Origin / Channel
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="h-8 text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]">
                          <SelectValue placeholder="Select origin source" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="pos">
                          In-Store / Direct (POS)
                        </SelectItem>
                        {Boolean(business?.daraz_enabled) && (
                          <SelectItem value="daraz">Daraz Shop</SelectItem>
                        )}
                        {Boolean(business?.post_office_enabled) && (
                          <SelectItem value="post-office">
                            Post Office
                          </SelectItem>
                        )}
                        {Boolean(business?.shopify_enabled) && (
                          <SelectItem value="shopify">Shopify Store</SelectItem>
                        )}
                        {Boolean(business?.woocommerce_enabled) && (
                          <SelectItem value="woocommerce">
                            WooCommerce
                          </SelectItem>
                        )}
                        {Boolean(business?.custom_ecommerce_enabled) && (
                          <SelectItem value="custom-ecommerce">
                            Custom E-Commerce
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="credit_limit"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <div className="flex items-center justify-between">
                      <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                        Credit Limit
                      </FormLabel>
                      <span className="text-[11px] text-muted-foreground">
                        0 = no limit
                      </span>
                    </div>
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        className="h-8 text-xs tabular-nums bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </div>

            {/* Primary Address */}
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <FormLabel className="text-xs font-medium text-[#303030] dark:text-[#d1d5db]">
                    Primary Address
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Street, City, Postal Code..."
                      className="min-h-[70px] text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40] resize-y"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#f0f0f0] dark:border-[#282a30]">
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
                type="submit"
                disabled={isSubmitting}
                className="h-8 px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="size-3.5" />
                    Save Changes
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
