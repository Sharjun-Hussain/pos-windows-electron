"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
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
import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthSteps,
  GoogleButton,
} from "@/components/auth/AuthKit";
import AuthLayout, { authFont } from "@/components/auth/AuthLayout";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { canOpenAdmin } from "@/lib/platform";
import { SIGN_IN_ERRORS } from "@/lib/signInErrors";
import { getHostSuite } from "@/lib/suiteUrls";

// --- Form Validation Schema ---
const formSchema = z.object({
  email: z.string().email("Invalid email address").trim(),
  password: z.string().min(1, "Password is required"),
});

// What the shop beside the form says at each step.
const HEADLINES = {
  1: "Time to open up.",
  2: "Turn on the lights.",
  3: "Shutters up.",
};

// --- SUB-COMPONENTS ---

const AccountChip = memo(({ email }) => (
  <div>
    <p className="au-who">
      <b aria-hidden="true">
        {(email?.trim()?.charAt(0) || "?").toUpperCase()}
      </b>
      <span>{email}</span>
    </p>
  </div>
));
AccountChip.displayName = "AccountChip";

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
    <div className="au-otp">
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
          className={digits[slot] ? "is-filled" : ""}
        />
      ))}
    </div>
  );
});
OtpBoxes.displayName = "OtpBoxes";

const OAuthMismatchModal = memo(({ isOpen, onClose, email }) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className={`au au-dialog ${authFont.variable} sm:max-w-md`}
      >
        <DialogHeader className="text-left">
          <DialogTitle className="au-title">
            This account uses a password
          </DialogTitle>
          <DialogDescription className="au-lead">
            <b>{email}</b> was registered with email and password. Sign in with
            your password instead of Google.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <AuthButton type="button" onClick={onClose}>
            Use my password
          </AuthButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});
OAuthMismatchModal.displayName = "OAuthMismatchModal";

// --- MAIN LOGIN FORM ---

function LoginForm() {
  const searchParams = useSearchParams();

  const router = useRouter();
  // Back from Google, and only the code is still missing.
  const challenge = searchParams.get("challenge") || "";
  const [step, setStep] = useState(challenge ? 3 : 1);
  const [useBackup, setUseBackup] = useState(false);
  const [direction, setDirection] = useState(1);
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
  const passwordValue = form.watch("password");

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

  // Runs after the step effect above, which clears old errors on load.
  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (errorParam === "OAuthAccountNotLinked") {
      setIsOAuthModalOpen(true);
    } else if (Object.hasOwn(SIGN_IN_ERRORS, errorParam ?? "")) {
      updateState({ serverError: SIGN_IN_ERRORS[errorParam] });
    } else if (errorParam === "OAuthCallback" || errorParam === "OAuthSignin") {
      updateState({
        serverError:
          "Google sign-in was canceled or ran into an issue. Try again, or use your password.",
      });
    }
  }, [searchParams, updateState]);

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
    setUseBackup(false);
    updateState({ serverError: null });
    if (challenge) router.replace("/login");
  }, [form, updateState, challenge, router]);

  const handleEmailContinue = useCallback(async () => {
    const isValid = await form.trigger("email");
    if (!isValid) return;
    goToStep(2);
  }, [form, goToStep]);

  // Six digits from the app, or a backup code such as ABCDE-23456.
  const codeReady =
    totpCode.replace(/[^a-z0-9]/gi, "").length === (useBackup ? 10 : 6);

  const onSubmit = useCallback(
    async (values) => {
      if (step === 1) {
        handleEmailContinue();
        return;
      }

      if (step === 3 && !codeReady) {
        updateState({ serverError: "Enter the full code." });
        return;
      }

      updateState({
        isLoading: true,
        statusMessage: step === 3 ? "Verifying..." : "Signing in...",
        serverError: null,
      });

      try {
        const result = await signIn("credentials", {
          ...(challenge
            ? { challenge }
            : { email: values.email, password: values.password }),
          // Leave it out when there is none: undefined is sent as a word.
          ...(step === 3 && { totp_code: totpCode }),
          redirect: false,
        });

        if (result?.error) {
          if (result.error.includes("REQUIRES_2FA")) {
            updateState({
              isLoading: false,
              statusMessage: "Signing in...",
            });
            goToStep(3);
            return;
          }

          if (step === 3) setTotpCode("");
          updateState({
            isLoading: false,
            statusMessage: "Signing in...",
            serverError:
              result.error === "CredentialsSignin"
                ? "Incorrect email or password. Please try again."
                : result.error.includes("INVALID_2FA_CODE")
                  ? "That code didn't work. Check it and try again."
                  : SIGN_IN_ERRORS[result.error] || "Couldn't sign in. Please try again.",
          });
          return;
        }

        if (result?.ok) {
          updateState({ statusMessage: "Redirecting...", isRedirecting: true });
          toast.success("Signed in");

          // The admin team starts in the admin dashboard, unless they were on
          // their way to another page.
          const session = await getSession().catch(() => null);
          const home =
            canOpenAdmin(session) && !getHostSuite(window.location.host)
              ? "/admin"
              : "/";

          setTimeout(() => {
            const rawReturnUrl = searchParams.get("redirect");
            const returnUrl =
              rawReturnUrl &&
              rawReturnUrl !== "/" &&
              !rawReturnUrl.startsWith("/login")
                ? rawReturnUrl
                : home;
            if (/^https?:\/\//i.test(returnUrl)) {
              window.location.href = returnUrl;
            } else {
              router.replace(returnUrl);
            }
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
    [updateState, searchParams, step, totpCode, codeReady, challenge, handleEmailContinue, goToStep, router],
  );

  const submit = useCallback(
    (e) => {
      // After Google there is no email or password to check.
      if (!challenge) return form.handleSubmit(onSubmit)(e);
      e?.preventDefault();
      return onSubmit({});
    },
    [challenge, form, onSubmit],
  );

  useEffect(() => {
    if (step !== 3 || useBackup || totpCode.length !== 6) {
      autoSubmitRef.current = false;
      return;
    }
    if (!loginState.isLoading && !autoSubmitRef.current) {
      autoSubmitRef.current = true;
      submit();
    }
  }, [step, totpCode, useBackup, loginState.isLoading, submit]);

  useEffect(() => {
    const el = formWrapRef.current?.querySelector("[data-autofocus]");
    if (el instanceof HTMLElement) el.focus({ preventScroll: true });
  }, []);

  // After a wrong code, start again at the first box.
  useEffect(() => {
    if (step === 3 && loginState.serverError)
      formWrapRef.current?.querySelector("[data-autofocus]")?.focus();
  }, [step, loginState.serverError]);

  useEffect(() => {
    const errorEmail = searchParams.get("email");
    if (errorEmail) {
      form.setValue("email", errorEmail);
    }
  }, [searchParams, form]);

  const { isLoading, statusMessage, serverError, isRedirecting } = loginState;
  const stepClass = `au-step${direction === 1 ? "" : " is-back"}`;
  const alert = serverError && (
    <AuthAlert title="Couldn't sign in">{serverError}</AuthAlert>
  );

  return (
    <AuthLayout
      scene={{
        progress: (step - 1) / 3,
        open: isRedirecting,
        lights: step === 3 ? 12 : Math.round(passwordValue.length * 1.5),
        headline: isRedirecting ? "Open for business." : HEADLINES[step],
      }}
    >
      <OAuthMismatchModal
        isOpen={isOAuthModalOpen}
        onClose={handleCloseModal}
        email={searchParams.get("email")}
      />

      {/* The code is an extra step, only for accounts that turned it on. */}
      <AuthSteps at={step} of={step === 3 ? 3 : 2} />

      {isRedirecting && (
        <div className="au-step" role="status">
          <h1>Welcome back</h1>
          <p className="au-lead">Opening your dashboard</p>
        </div>
      )}

      <Form {...form}>
        <form
          ref={formWrapRef}
          hidden={isRedirecting}
          onSubmit={submit}
          onKeyDown={(e) => {
            if (
              step === 1 &&
              e.key === "Enter" &&
              e.target instanceof HTMLInputElement
            ) {
              e.preventDefault();
              handleEmailContinue();
            }
          }}
        >
          {step === 1 && (
            <div className={stepClass}>
              <h1>Log in</h1>
              <GoogleButton
                onClick={handleGoogleSignIn}
                disabled={isLoading || isGoogleLoading}
              >
                {isGoogleLoading ? "Opening Google..." : "Continue with Google"}
              </GoogleButton>
              <p className="au-or">or</p>
              <AuthField
                control={form.control}
                name="email"
                label="Email"
                type="email"
                placeholder="you@shop.lk"
                autoComplete="username"
                data-autofocus
              />
              {alert}
              <div className="au-nav">
                <AuthButton type="button" onClick={handleEmailContinue}>
                  Next
                </AuthButton>
              </div>
              <p className="au-swap">
                New here?{" "}
                <Link href="/register" className="au-link">
                  Try it free for 14 days
                </Link>
              </p>
            </div>
          )}

          {step === 2 && (
            <div className={stepClass}>
              <h1>Your password</h1>
              <AccountChip email={emailValue} />
              {/* Tells password managers which account this password is for. */}
              <input
                type="email"
                className="sr-only"
                autoComplete="username"
                value={emailValue}
                readOnly
                tabIndex={-1}
                aria-hidden="true"
              />
              <AuthField
                control={form.control}
                name="password"
                label="Password"
                type="password"
                autoComplete="current-password"
                data-autofocus
                aside={
                  <Link href="/forgot-password" className="au-link">
                    Forgot password?
                  </Link>
                }
              />
              {alert}
              <div className="au-nav">
                <button
                  type="button"
                  className="au-link"
                  onClick={() => goToStep(1)}
                >
                  Back
                </button>
                <AuthButton busy={isLoading} busyLabel={statusMessage}>
                  Log in
                </AuthButton>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className={stepClass}>
              <h1>{useBackup ? "Your backup code" : "Your 6-digit code"}</h1>
              <p className="au-lead">
                {useBackup
                  ? "One of the codes you saved. Each works once."
                  : "It's in your authenticator app."}
              </p>
              {useBackup ? (
                <div className="au-field">
                  <div className="au-input">
                    <Input
                      aria-label="Backup code"
                      autoComplete="off"
                      autoCapitalize="characters"
                      placeholder="ABCDE-23456"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.slice(0, 14))}
                      disabled={isLoading}
                      data-autofocus
                    />
                  </div>
                </div>
              ) : (
                <OtpBoxes
                  value={totpCode}
                  onChange={setTotpCode}
                  disabled={isLoading}
                />
              )}
              {alert}
              <div className="au-nav">
                <button
                  type="button"
                  className="au-link"
                  onClick={() => (challenge ? startOver() : goToStep(2))}
                >
                  Back
                </button>
                <AuthButton
                  busy={isLoading}
                  busyLabel={statusMessage}
                  disabled={!codeReady}
                >
                  Verify
                </AuthButton>
              </div>
              <div className="flex flex-wrap gap-x-6">
                <button
                  type="button"
                  className="au-link"
                  onClick={() => {
                    setTotpCode("");
                    setUseBackup((v) => !v);
                    updateState({ serverError: null });
                  }}
                >
                  {useBackup ? "Use my app instead" : "Lost your phone? Use a backup code"}
                </button>
                <button type="button" className="au-link" onClick={startOver}>
                  Use a different account
                </button>
              </div>
            </div>
          )}
        </form>
      </Form>
    </AuthLayout>
  );
}

export default function LoginPage() {
  // The fallback is the same shop, so nothing flashes while the form loads.
  return (
    <Suspense
      fallback={<AuthLayout scene={{ headline: HEADLINES[1] }} />}
    >
      <LoginForm />
    </Suspense>
  );
}
