"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import Link from "next/link";
import { AuthButton } from "@/components/auth/AuthKit";
import AuthLayout from "@/components/auth/AuthLayout";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";

// Zod schema for the 6-digit token
const formSchema = z.object({
  token: z.string().min(6, { message: "Token must be 6 digits." }),
});

export default function VerifyTokenPage() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { token: "" },
  });

  const onSubmit = useCallback(
    async (values) => {
      setIsLoading(true);

      // Simulate an API call
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Example logic
      if (values.token !== "123456") {
        toast.error("Invalid Token", {
          description: "The token you entered is incorrect. Please try again.",
        });
        setIsLoading(false);
        form.reset();
        return;
      }

      toast.success("Token Verified!");
      setIsLoading(false);

      setTimeout(() => {
        router.push("/reset-password?token=verified-mock-token");
      }, 1000);
    },
    [router, form],
  );

  const typed = form.watch("token").length;

  return (
    <AuthLayout
      scene={{
        progress: 0.5,
        lights: typed * 2,
        headline: "One more lock.",
      }}
    >
      <Form {...form}>
        <form className="au-step" onSubmit={form.handleSubmit(onSubmit)}>
          <h1>Check your email</h1>
          <FormField
            control={form.control}
            name="token"
            render={({ field }) => (
              <FormItem className="au-field">
                <FormLabel>6-digit code</FormLabel>
                <FormControl>
                  <InputOTP
                    maxLength={6}
                    {...field}
                    containerClassName="au-slots"
                  >
                    <InputOTPGroup>
                      {[0, 1, 2, 3, 4, 5].map((index) => (
                        <InputOTPSlot key={index} index={index} />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </FormControl>
                <FormMessage className="au-error" />
              </FormItem>
            )}
          />
          <div className="au-nav">
            <Link href="/login" className="au-link">
              Back to login
            </Link>
            <AuthButton busy={isLoading} busyLabel="Checking...">
              Verify
            </AuthButton>
          </div>
        </form>
      </Form>
    </AuthLayout>
  );
}
