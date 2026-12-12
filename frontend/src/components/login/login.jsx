"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  memo,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import AuthLayout from "@/components/auth/AuthLayout";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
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
import { BRAND } from "@/config/brand";

// --- Form Validation Schema ---
const formSchema = z.object({
  email: z.string().email("Invalid email address").trim(),
  password: z.string().min(1, "Password is required"),
});

const fieldClass =
  "w-full pl-9 h-11 rounded-lg bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 text-sm focus:border-[#004ac6] focus:ring-2 focus:ring-[#004ac6]/15 transition-colors";

const labelClass = "text-[13px] font-medium text-slate-800 dark:text-zinc-200";

// --- SUB-COMPONENTS ---

const AuthCardHeader = memo(({ step = 1 }) => {
  const stepsMeta = {
    1: {
      title: `Sign in to ${BRAND.name}`,
      subtitle: "Enter your work email to continue.",
    },
    2: {
      title: "Enter your password",
      subtitle: "Confirm your password to finish signing in.",
    },
    3: {
      title: "Two-factor authentication",
      subtitle: "Enter the 6-digit code from your authenticator app.",
    },
  };
  const { title, subtitle } = stepsMeta[step] || stepsMeta[1];

  return (
    <div className="mb-5">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
        {title}
      </h1>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-zinc-400">
        {subtitle}
      </p>
    </div>
  );
});
AuthCardHeader.displayName = "AuthCardHeader";

const AccountChip = memo(({ email, onEdit }) => {
  const initial = (email?.trim()?.charAt(0) || "?").toUpperCase();
  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-3 mb-4">
      <span
        aria-hidden="true"
        className="h-9 w-9 rounded-md bg-[#004ac6] text-white flex items-center justify-center text-sm font-semibold shrink-0"
      >
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">
          Signing in as
        </p>
        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
          {email || "—"}
        </p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="text-[13px] font-medium text-[#004ac6] dark:text-blue-400 hover:underline px-2 py-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40 shrink-0 cursor-pointer"
      >
        Change
      </button>
    </div>
  );
});
AccountChip.displayName = "AccountChip";

const Step1Fields = memo(({ control }) => (
  <FormField
    control={control}
    name="email"
    render={({ field }) => (
      <FormItem className="space-y-1.5">
        <FormLabel className={labelClass}>Work email</FormLabel>
        <div className="relative flex items-center">
          <Mail className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
          <FormControl>
            <Input
              placeholder="name@company.com"
              type="email"
              autoComplete="username"
              data-autofocus
              className={`${fieldClass} pr-3`}
              {...field}
            />
          </FormControl>
        </div>
        <FormMessage className="text-xs" />
      </FormItem>
    )}
  />
));
Step1Fields.displayName = "Step1Fields";

const Step2Fields = memo(({ control, showPassword, setShowPassword }) => (
  <FormField
    control={control}
    name="password"
    render={({ field }) => (
      <FormItem className="space-y-1.5">
        <div className="flex items-center justify-between">
          <FormLabel className={labelClass}>Password</FormLabel>
          <Link
            href="/forgot-password"
            className="text-[13px] font-medium text-[#004ac6] hover:underline dark:text-blue-400 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative flex items-center">
          <KeyRound className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
          <FormControl>
            <Input
              placeholder="Enter your password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              data-autofocus
              className={`${fieldClass} pr-10`}
              {...field}
            />
          </FormControl>
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 p-1 rounded-md flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        <FormMessage className="text-xs" />
      </FormItem>
    )}
  />
));
Step2Fields.displayName = "Step2Fields";

const OTP_SLOTS = [0, 1, 2, 3, 4, 5];
const EMPTY_OTP = ["", "", "", "", "", ""];

const OtpBoxes = memo(({ value, onChange, disabled }) => {
  const inputsRef = useRef([]);
  const lastEmittedRef = useRef("");
  const [digits, setDigits] = useState(EMPTY_OTP);

  const focusBox = (i) => inputsRef.current[i]?.focus();

  // Only accept external resets (e.g. "use a different account").
  useEffect(() => {
    if (value === lastEmittedRef.current) return;
    const next = [...EMPTY_OTP];
    (value || "")
      .split("")
      .slice(0, 6)
      .forEach((digit, i) => {
        next[i] = digit;
      });
    setDigits(next);
  }, [value]);

  // Each box keeps its own digit, so deleting one never shifts the others.
  const commit = (next) => {
    setDigits(next);
    const joined = next.join("");
    lastEmittedRef.current = joined;
    onChange(joined);
  };

  const handleChange = (index, raw) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    if (!digit) return;
    const next = [...digits];
    next[index] = digit;
    commit(next);
    if (index < 5) focusBox(index + 1);
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = "";
        commit(next);
      } else if (index > 0) {
        next[index - 1] = "";
        commit(next);
        focusBox(index - 1);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      focusBox(index - 1);
    } else if (e.key === "ArrowRight" && index < 5) {
      focusBox(index + 1);
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData?.getData("text") || "")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    const next = [...EMPTY_OTP];
    pasted.split("").forEach((digit, i) => {
      next[i] = digit;
    });
    commit(next);
    focusBox(Math.min(pasted.length, 5));
  };

  return (
    <div className="flex items-center justify-between gap-2 my-1">
      {OTP_SLOTS.map((slot) => (
        <input
          key={`otp-${slot}`}
          ref={(el) => {
            inputsRef.current[slot] = el;
          }}
          data-autofocus={slot === 0 ? true : undefined}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={slot === 0 ? "one-time-code" : "off"}
          maxLength={1}
          disabled={disabled}
          value={digits[slot]}
          onChange={(e) => handleChange(slot, e.target.value)}
          onKeyDown={(e) => handleKeyDown(slot, e)}
          onPaste={handlePaste}
          aria-label={`Digit ${slot + 1} of 6`}
          className={`w-11 h-12 rounded-lg border text-center text-lg font-mono font-semibold transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/30 ${
            digits[slot]
              ? "border-[#004ac6] bg-white dark:bg-zinc-900 text-slate-900 dark:text-white"
              : "bg-white dark:bg-zinc-900 border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-white focus:border-[#004ac6]"
          }`}
        />
      ))}
    </div>
  );
});
OtpBoxes.displayName = "OtpBoxes";

const SocialAuth = memo(({ onGoogleSignIn, isGoogleLoading, disabled }) => (
  <div className="space-y-4">
    <button
      type="button"
      disabled={disabled || isGoogleLoading}
      onClick={onGoogleSignIn}
      className="w-full flex items-center justify-center gap-3 h-11 px-4 rounded-lg bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 border border-slate-300 dark:border-zinc-700 text-slate-800 dark:text-zinc-100 text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
    >
      <svg
        className="w-4.5 h-4.5 shrink-0"
        viewBox="0 0 24 24"
        role="img"
        aria-label="Google logo"
      >
        <title>Google logo</title>
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        />
      </svg>
      <span>Continue with Google</span>
    </button>

    <div className="relative flex items-center justify-center">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-slate-200 dark:border-zinc-800" />
      </div>
      <span className="relative px-3 bg-white dark:bg-zinc-900 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
        or continue with email
      </span>
    </div>
  </div>
));
SocialAuth.displayName = "SocialAuth";

const AuthActions = memo(
  ({
    isLoading,
    statusMessage,
    serverError,
    submitLabel = "Continue",
    submitDisabled = false,
    isContinueStep = false,
    onContinue,
  }) => (
    <div className="space-y-4 pt-1">
      {serverError && (
        <Alert
          variant="destructive"
          role="alert"
          aria-live="assertive"
          className="bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200 rounded-lg py-2"
        >
          <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
          <AlertTitle className="text-[13px] font-semibold">
            Couldn&apos;t sign in
          </AlertTitle>
          <AlertDescription className="text-[13px]">
            {serverError}
          </AlertDescription>
        </Alert>
      )}

      <button
        type={isContinueStep ? "button" : "submit"}
        onClick={isContinueStep ? onContinue : undefined}
        disabled={isLoading || submitDisabled}
        className="w-full h-11 px-4 rounded-lg bg-[#004ac6] hover:bg-[#003ea8] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{statusMessage || "Please wait..."}</span>
          </>
        ) : (
          <>
            <span>{submitLabel}</span>
            {isContinueStep && <ArrowRight className="h-4 w-4" />}
          </>
        )}
      </button>

      {/* <div className="text-center pt-4 border-t border-slate-200 dark:border-zinc-800">
        <p className="text-[13px] text-slate-500 dark:text-zinc-400">
          New to {BRAND.name}?{" "}
          <Link
            href="/register"
            className="font-medium text-[#004ac6] hover:underline dark:text-blue-400 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40"
          >
            Start a 14-day free trial
          </Link>
        </p>
      </div> */}
    </div>
  ),
);
AuthActions.displayName = "AuthActions";

const OAuthMismatchModal = memo(({ isOpen, onClose, email }) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-5 rounded-xl shadow-xl">
        <DialogHeader className="text-left space-y-2">
          <DialogTitle className="text-base font-semibold text-slate-900 dark:text-white">
            This account uses a password
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
            <strong className="text-slate-900 dark:text-white">{email}</strong>{" "}
            was registered with email and password. Sign in with your password
            instead of Google.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-3">
          <Button
            type="button"
            onClick={onClose}
            className="w-full h-10 bg-[#004ac6] hover:bg-[#003ea8] text-white font-medium rounded-lg text-sm transition-colors cursor-pointer"
          >
            Continue with password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});
OAuthMismatchModal.displayName = "OAuthMismatchModal";

// --- MAIN LOGIN FORM ---

function LoginForm() {
  const searchParams = useSearchParams();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isOAuthModalOpen, setIsOAuthModalOpen] = useState(false);

  const [loginState, setLoginState] = useState({
    isLoading: false,
    statusMessage: "Signing in...",
    serverError: null,
    isRedirecting: false,
  });

  const formWrapRef = useRef(null);
  const autoSubmitRef = useRef(false);

  const updateState = useCallback((updates) => {
    setLoginState((prev) => ({ ...prev, ...updates }));
  }, []);

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const emailValue = form.watch("email");

  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (errorParam === "OAuthAccountNotLinked") {
      setIsOAuthModalOpen(true);
    } else if (errorParam === "OAuthCallback" || errorParam === "OAuthSignin") {
      updateState({
        serverError:
          "Google sign-in was canceled or ran into an issue. Try again, or use your password.",
      });
    }
  }, [searchParams, updateState]);

  const handleCloseModal = useCallback(() => {
    setIsOAuthModalOpen(false);
    setStep(2);
  }, []);

  const handleGoogleSignIn = useCallback(
    (e) => {
      if (e?.preventDefault) e.preventDefault();
      setIsGoogleLoading(true);
      signIn("google", {
        callbackUrl: searchParams.get("redirect") || "/",
      });
    },
    [searchParams],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: the step is the trigger; focus must reset whenever it changes
  useEffect(() => {
    form.clearErrors();
    updateState({ serverError: null });
    const timer = setTimeout(() => {
      const el = formWrapRef.current?.querySelector("[data-autofocus]");
      if (el instanceof HTMLElement) {
        el.focus({ preventScroll: true });
        if (el instanceof HTMLInputElement && el.type === "password") {
          el.select();
        }
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [step, form, updateState]);

  const goToStep = useCallback(
    (targetStep) => {
      setDirection(targetStep > step ? 1 : -1);
      setStep(targetStep);
      updateState({ serverError: null });
    },
    [step, updateState],
  );

  const startOver = useCallback(() => {
    setDirection(-1);
    setStep(1);
    form.reset();
    setTotpCode("");
    updateState({ serverError: null });
  }, [form, updateState]);

  const handleEmailContinue = useCallback(async () => {
    const isValid = await form.trigger("email");
    if (!isValid) return;
    goToStep(2);
  }, [form, goToStep]);

  const onSubmit = useCallback(
    async (values) => {
      if (step === 1) {
        handleEmailContinue();
        return;
      }

      if (step === 3 && totpCode.length !== 6) {
        updateState({ serverError: "Enter the full 6-digit code." });
        return;
      }

      updateState({
        isLoading: true,
        statusMessage: step === 3 ? "Verifying..." : "Signing in...",
        serverError: null,
      });

      try {
        const result = await signIn("credentials", {
          email: values.email,
          password: values.password,
          totp_code: step === 3 ? totpCode : undefined,
          redirect: false,
        });

        if (result?.error) {
          if (result.error.includes("2FA_REQUIRED")) {
            updateState({
              isLoading: false,
              statusMessage: "Signing in...",
            });
            goToStep(3);
            return;
          }

          updateState({
            isLoading: false,
            statusMessage: "Signing in...",
            serverError:
              result.error === "CredentialsSignin"
                ? "Incorrect email or password. Please try again."
                : result.error,
          });
          return;
        }

        if (result?.ok) {
          updateState({ statusMessage: "Redirecting...", isRedirecting: true });
          toast.success("Signed in");

          setTimeout(() => {
            const rawReturnUrl = searchParams.get("redirect");
            const returnUrl =
              rawReturnUrl &&
              rawReturnUrl !== "/" &&
              !rawReturnUrl.startsWith("/login")
                ? rawReturnUrl
                : "/";
            window.location.hash = `#${returnUrl.startsWith("/") ? returnUrl : `/${returnUrl}`}`;
          }, 400);
          return;
        }
      } catch {
        updateState({
          isLoading: false,
          statusMessage: "Signing in...",
          serverError: "Couldn't reach the server. Please try again.",
        });
      }
    },
    [updateState, searchParams, step, totpCode, handleEmailContinue, goToStep],
  );

  useEffect(() => {
    if (step !== 3 || totpCode.length !== 6) {
      autoSubmitRef.current = false;
      return;
    }
    if (!loginState.isLoading && !autoSubmitRef.current) {
      autoSubmitRef.current = true;
      form.handleSubmit(onSubmit)();
    }
  }, [step, totpCode, loginState.isLoading, form, onSubmit]);

  useEffect(() => {
    const el = formWrapRef.current?.querySelector("[data-autofocus]");
    if (el instanceof HTMLElement) el.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const errorEmail = searchParams.get("email");
    if (errorEmail) {
      form.setValue("email", errorEmail);
    }
  }, [searchParams, form]);

  return (
    <AuthLayout isRedirecting={loginState.isRedirecting}>
      <div className="w-full max-w-[440px] mx-auto bg-white dark:bg-zinc-900 rounded-xl p-6 sm:p-8 shadow-xl border border-slate-200/80 dark:border-zinc-800 pointer-events-auto">
        <AuthCardHeader key={`step-${step}`} step={step} />

        <OAuthMismatchModal
          isOpen={isOAuthModalOpen}
          onClose={handleCloseModal}
          email={searchParams.get("email")}
        />

        <Form {...form}>
          <form
            ref={formWrapRef}
            onSubmit={form.handleSubmit(onSubmit)}
            onKeyDown={(e) => {
              if (step === 1 && e.key === "Enter") {
                e.preventDefault();
                handleEmailContinue();
              }
            }}
            className="space-y-5"
          >
            {step === 1 && (
              <div
                className={`animate-in fade-in duration-200 ${
                  direction === 1
                    ? "slide-in-from-right-2"
                    : "slide-in-from-left-2"
                }`}
              >
                <div>
                  <Step1Fields control={form.control} />
                </div>
              </div>
            )}

            {step === 2 && (
              <div
                className={`animate-in fade-in duration-200 ${
                  direction === 1
                    ? "slide-in-from-right-2"
                    : "slide-in-from-left-2"
                }`}
              >
                <AccountChip email={emailValue} onEdit={() => goToStep(1)} />
                <Step2Fields
                  control={form.control}
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                />
              </div>
            )}

            {step === 3 && (
              <div
                className={`animate-in fade-in duration-200 space-y-4 ${
                  direction === 1
                    ? "slide-in-from-right-2"
                    : "slide-in-from-left-2"
                }`}
              >
                <AccountChip email={emailValue} onEdit={startOver} />

                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <ShieldCheck className="h-4 w-4 text-slate-500 dark:text-zinc-400" />
                    <p className="text-[13px] text-slate-500 dark:text-zinc-400">
                      Open your authenticator app to get the code.
                    </p>
                  </div>

                  <OtpBoxes
                    value={totpCode}
                    onChange={setTotpCode}
                    disabled={loginState.isLoading}
                  />

                  <div className="pt-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => goToStep(2)}
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={startOver}
                      className="text-[13px] font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:underline transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40"
                    >
                      Use a different account
                    </button>
                  </div>
                </div>
              </div>
            )}

            <AuthActions
              isLoading={loginState.isLoading}
              statusMessage={loginState.statusMessage}
              serverError={loginState.serverError}
              submitLabel={
                step === 1 ? "Continue" : step === 2 ? "Sign in" : "Verify"
              }
              submitDisabled={step === 3 && totpCode.length !== 6}
              isContinueStep={step === 1}
              onContinue={handleEmailContinue}
            />
          </form>
        </Form>
      </div>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh w-full bg-slate-50 dark:bg-zinc-950" />
      }
    >
      <LoginForm />
    </Suspense>
  );
}
