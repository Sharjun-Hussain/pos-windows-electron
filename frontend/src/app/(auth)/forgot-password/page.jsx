"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { AuthButton, AuthField } from "@/components/auth/AuthKit";
import AuthLayout from "@/components/auth/AuthLayout";
import { Form } from "@/components/ui/form";

// --- Schema ---
const formSchema = z.object({
  email: z
    .string()
    .email({ message: "Please enter a valid email address." })
    .trim(),
});

export default function ForgotPasswordPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = useCallback(async (values) => {
    setIsLoading(true);

    try {
      const api = (await import("@/lib/axios")).default;
      await api.post("/auth/forgot-password", { email: values.email });

      setIsSuccess(true);
      toast.success("Success! Check your email for further instructions.");
    } catch (error) {
      console.error("Forgot password error:", error);
      const errorMessage =
        error.response?.data?.message ||
        "Something went wrong. Please try again.";
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleRetry = useCallback(() => setIsSuccess(false), []);

  return (
    <AuthLayout
      scene={{
        progress: isSuccess ? 0.66 : 0.33,
        lights: isSuccess ? 12 : 0,
        headline: isSuccess ? "Help is on the way." : "Lost your key?",
      }}
    >
      {isSuccess ? (
        <div key="sent" className="au-step" role="status">
          <h1>Check your email</h1>
          <p className="au-lead">
            We sent a reset link to <b>{form.getValues("email")}</b>. Not there?
            Look in your spam folder.
          </p>
          <div className="au-nav">
            <button type="button" className="au-link" onClick={handleRetry}>
              Try another email
            </button>
            <Link href="/login" className="au-btn">
              Back to login
            </Link>
          </div>
        </div>
      ) : (
        <Form {...form}>
          <form className="au-step" onSubmit={form.handleSubmit(onSubmit)}>
            <h1>Forgot your password?</h1>
            <p className="au-lead">We&apos;ll email you a link to reset it.</p>
            <AuthField
              control={form.control}
              name="email"
              label="Email"
              type="email"
              placeholder="you@shop.lk"
              autoComplete="email"
            />
            <div className="au-nav">
              <Link href="/login" className="au-link">
                Back to login
              </Link>
              <AuthButton busy={isLoading} busyLabel="Sending...">
                Send link
              </AuthButton>
            </div>
          </form>
        </Form>
      )}
    </AuthLayout>
  );
}
