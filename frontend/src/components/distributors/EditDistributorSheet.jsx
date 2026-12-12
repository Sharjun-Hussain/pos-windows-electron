"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save, X } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const formSchema = z.object({
  name: z.string().min(2, "Partner name must be at least 2 characters"),
  email: z.string().email("Invalid email address").or(z.literal("")),
  phone: z.string().min(10, "Contact number must be at least 10 characters"),
  address: z
    .string()
    .min(5, "Address must be at least 5 characters")
    .or(z.literal("")),
  credit_limit: z
    .string()
    .or(z.number())
    .transform((v) => parseFloat(v) || 0),
  is_active: z.boolean().default(true),
});

export function EditDistributorSheet({
  distributor,
  open,
  onOpenChange,
  onSave,
}) {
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
      is_active: true,
    },
  });

  useEffect(() => {
    if (distributor && open) {
      form.reset({
        name: distributor.name || "",
        email: distributor.email || "",
        phone: distributor.phone || "",
        address: distributor.address || "",
        credit_limit: parseFloat(distributor.credit_limit || 0),
        is_active: !!distributor.is_active,
      });
    }
  }, [distributor, open, form]);

  const onSubmit = async (data) => {
    if (!session?.accessToken || !distributor) return;
    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/distributors/${distributor.id}`,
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
        toast.success("Distributor updated successfully");
        onSave();
        onOpenChange(false);
      } else {
        toast.error(result.message || "Could not update distributor");
      }
    } catch (error) {
      console.error("Error updating distributor:", error);
      toast.error("Something went wrong while updating the distributor");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-[560px] p-0 gap-0 overflow-hidden bg-[#f1f2f4] dark:bg-[#0f0f11] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035]"
      >
        <ScrollArea className="max-h-[calc(100vh-4rem)]">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="p-5 space-y-4"
            >
              <div className="pr-8">
                <DialogTitle className="text-[15px] font-semibold leading-tight text-[#1a1a1a] dark:text-[#f3f4f6]">
                  Edit Distributor
                </DialogTitle>
                <DialogDescription className="text-[12px] text-[#616161] dark:text-[#9ca3af] mt-0.5">
                  Update this distributor's details and credit terms.
                </DialogDescription>
              </div>
              <div className="bg-white dark:bg-[#1a1b1e] rounded-xl border border-[#dcdfe3] dark:border-[#2e3035] shadow-[0_1px_0_rgba(0,0,0,0.05)] p-4 space-y-4">
                <FormField
                  control={form.control}
                  name="is_active"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between space-y-0">
                      <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                        Active
                      </FormLabel>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                        Business Name
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. Global Distribution Ltd"
                          className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] transition-colors"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                          Phone Number
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="077 123 4567"
                            className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] transition-colors"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                          Email Address
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="partners@business.com"
                            className="h-9 px-3 text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] transition-colors"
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
                  name="address"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                        Address
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Warehouse location, city..."
                          className="min-h-[80px] resize-y text-[13px] rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] transition-colors"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="credit_limit"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] font-medium text-[#303030] dark:text-[#d1d5db]">
                        Credit Limit
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="0.00"
                          className="h-9 px-3 text-[13px] font-mono tabular-nums rounded-lg border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#222428] text-[#1a1a1a] dark:text-[#f3f4f6] dark:placeholder-[#6b7280] hover:border-[#8c9196] dark:hover:border-[#6b7280] focus-visible:border-[#005bd3] dark:focus-visible:border-[#4790fd] transition-colors"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="h-8 px-3 text-[13px] font-medium border-[#c9cccf] dark:border-[#383a40] bg-white dark:bg-[#1a1b1e] hover:bg-[#f7f7f7] dark:hover:bg-[#25272c] text-[#303030] dark:text-[#f3f4f6] shadow-xs rounded-lg transition-colors"
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  className="h-8 px-3.5 text-[13px] font-semibold bg-[#1a1a1a] dark:bg-white hover:bg-[#303030] dark:hover:bg-[#e1e3e5] text-white dark:text-[#1a1a1a] shadow-sm rounded-lg transition-all disabled:opacity-60"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-1.5 size-3.5" />
                      Update Profile
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </ScrollArea>

        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="absolute top-3 right-3 p-1 text-[#8c9196] hover:text-[#1a1a1a] dark:hover:text-[#f3f4f6] rounded-md hover:bg-slate-100 dark:hover:bg-[#2e3035] transition-colors"
          aria-label="Close"
        >
          <X className="size-4" />
        </button>
      </DialogContent>
    </Dialog>
  );
}
