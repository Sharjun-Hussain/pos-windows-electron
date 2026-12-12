"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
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
import { Textarea } from "@/components/ui/textarea";
import { useFormRestore } from "@/hooks/use-form-restore";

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
  credit_limit: z.coerce
    .number()
    .min(0, "Credit limit cannot be negative")
    .default(0),
});

/**
 * Customer Creation Modal Dialog
 * Matching ModifierGroupDialog aesthetic: compact header, clean inputs, zero clutter.
 */
export function AddCustomerSheet({ open, onOpenChange, onAdd, defaultSource }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: session } = useSession();

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      credit_limit: 0,
    },
  });

  const { clearSavedData } = useFormRestore(form);

  const onSubmit = async (data) => {
    if (!session?.accessToken) return;
    setIsSubmitting(true);
    try {
      const payload = { ...data };
      if (defaultSource) {
        payload.source = defaultSource;
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
          },
          body: JSON.stringify(payload),
        },
      );

      const result = await response.json();
      if (result.status === "success") {
        toast.success("Customer profile registered successfully");
        onAdd?.(result.data);
        onOpenChange(false);
        clearSavedData();
        form.reset();
      } else {
        toast.error(result.message || "Failed to add customer");
      }
    } catch (error) {
      console.error("Error adding customer:", error);
      toast.error("An error occurred during registration");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[88vh] flex flex-col p-5 overflow-hidden bg-white dark:bg-[#1a1b1e] border-0 shadow-2xl rounded-2xl">
        {/* Compact Header: Clean title without heavy iconography */}
        <div className="flex items-center justify-between pb-2 border-b border-[#f0f0f0] dark:border-[#282a30]">
          <div>
            <DialogTitle className="text-base font-semibold text-[#1a1a1a] dark:text-[#f3f4f6]">
              Register Customer
            </DialogTitle>
            <p className="text-[12px] text-[#616161] dark:text-[#9ca3af]">
              Create a new client profile in your central directory
            </p>
          </div>
        </div>

        {/* Modal Form Body */}
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex-1 overflow-y-auto space-y-4 py-2 pr-1"
          >
            {/* Full Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="space-y-1">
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

            {/* Credit Limit */}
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
                      className="min-h-[75px] text-xs bg-white dark:bg-[#222428] border-[#c9cccf] dark:border-[#383a40] resize-y"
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
                    Registering...
                  </>
                ) : (
                  <>
                    <Check className="size-3.5" />
                    Register Customer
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
