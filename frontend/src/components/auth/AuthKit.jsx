"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useState } from "react";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";

/** Progress bars above the heading. `at` counts from 1; with `onGo` each bar
    is a button that opens its step. */
export function AuthSteps({ at, of, onGo }) {
  const bars = Array.from({ length: of }, (_, i) => i + 1);
  if (onGo)
    return (
      <nav className="au-steps" aria-label="Steps">
        {bars.map((n) => (
          <button
            key={n}
            type="button"
            className={n <= at ? "is-on" : ""}
            aria-label={`Step ${n} of ${of}`}
            aria-current={n === at ? "step" : undefined}
            onClick={() => onGo(n)}
          >
            <i />
          </button>
        ))}
      </nav>
    );
  return (
    <div className="au-steps" role="img" aria-label={`Step ${at} of ${of}`}>
      {bars.map((n) => (
        <i key={n} className={n <= at ? "is-on" : ""} />
      ))}
    </div>
  );
}

/** The eye that shows or hides a password. A line is drawn through it. */
export function PasswordEye({ shown, onToggle }) {
  return (
    <button
      type="button"
      className="au-eye"
      onClick={onToggle}
      aria-label={shown ? "Hide password" : "Show password"}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
        <path className={shown ? "is-off" : ""} d="M4 4l16 16" />
      </svg>
    </button>
  );
}

/** A labelled react-hook-form field in the website's style. */
export function AuthField({
  control,
  name,
  label,
  type = "text",
  aside,
  ...input
}) {
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="au-field">
          <div className="au-label">
            <FormLabel>{label}</FormLabel>
            {aside}
          </div>
          <div className="au-input">
            <FormControl>
              <Input
                type={secret && shown ? "text" : type}
                {...input}
                {...field}
              />
            </FormControl>
            {secret && (
              <PasswordEye
                shown={shown}
                onToggle={() => setShown((prev) => !prev)}
              />
            )}
          </div>
          <FormMessage className="au-error" />
        </FormItem>
      )}
    />
  );
}

/** The yellow button. While busy it shows what is happening. */
export function AuthButton({
  busy = false,
  busyLabel = "Please wait...",
  disabled,
  children,
  type = "submit",
  className = "",
  ...rest
}) {
  return (
    <button
      type={type}
      className={`au-btn ${className}`}
      disabled={busy || disabled}
      {...rest}
    >
      {busy ? (
        <>
          <Loader2 className="animate-spin" aria-hidden="true" />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function AuthAlert({ title, children }) {
  return (
    <div className="au-alert" role="alert">
      <AlertTriangle aria-hidden="true" />
      <p>
        <b>{title}</b>
        {children}
      </p>
    </div>
  );
}

export function GoogleButton({ children, ...rest }) {
  return (
    <button type="button" className="au-google" {...rest}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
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
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        />
      </svg>
      {children}
    </button>
  );
}
