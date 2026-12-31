"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { AuthButton, AuthField } from "@/components/auth/AuthKit";
import AuthLayout from "@/components/auth/AuthLayout";
import { Form } from "@/components/ui/form";

// Zod schema for password validation
const formSchema = z
  .object({
    password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters long." }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match. Please try again.",
    path: ["confirmPassword"],
  });

export default function ResetPasswordPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const searchParams =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : null;
  const token = searchParams?.get("token");

  const onSubmit = useCallback(
    async (values) => {
      if (!token) {
        toast.error("Invalid or missing reset token.");
        return;
      }

      setIsLoading(true);

      try {
        const api = (await import("@/lib/axios")).default;
        await api.post("/auth/reset-password", {
          token,
          password: values.password,
        });

        setIsSuccess(true);
        toast.success("Password Updated Successfully");

        setTimeout(() => {
          router.push("/login");
        }, 3000);
      } catch (error) {
        console.error("Reset password error:", error);
        const errorMessage =
          error.response?.data?.message ||
          "Failed to reset password. The link may have expired.";
        toast.error(errorMessage);
      } finally {
        setIsLoading(false);
      }
    },
    [router, token],
  );

  const handleLoginClick = useCallback(() => router.push("/login"), [router]);

  const typed = form.watch("password").length;

  return (
    <AuthLayout
      scene={{
        progress: 0.66,
        open: isSuccess,
        lights: Math.round(typed * 1.5),
        headline: isSuccess ? "Open for business." : "Cut a new key.",
      }}
    >
      {isSuccess ? (
        <div key="done" className="au-step" role="status">
          <h1>Password changed</h1>
          <p className="au-lead">Taking you to login</p>
          <div className="au-nav">
            <AuthButton type="button" onClick={handleLoginClick}>
              Log in now
            </AuthButton>
          </div>
        </div>
      ) : (
        <Form {...form}>
          <form className="au-step" onSubmit={form.handleSubmit(onSubmit)}>
            <h1>New password</h1>
            <AuthField
              control={form.control}
              name="password"
              label="New password"
              type="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
            <AuthField
              control={form.control}
              name="confirmPassword"
              label="Type it again"
              type="password"
              autoComplete="new-password"
            />
            <div className="au-nav">
              <Link href="/login" className="au-link">
                Cancel
              </Link>
              <AuthButton busy={isLoading} busyLabel="Saving...">
                Save password
              </AuthButton>
            </div>
          </form>
        </Form>
      )}
    </AuthLayout>
  );
}
