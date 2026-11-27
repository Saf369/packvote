"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Info, Loader2 } from "lucide-react";

import {
  forgotPasswordAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
} from "@/app/actions/auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  initialAuthState,
  type AuthState,
} from "@/lib/auth/validation";

type FormProps = { configured: boolean };

function StatusMessage({ state }: { state: AuthState }) {
  if (state.status === "idle" || !state.message) return null;

  return (
    <Alert
      variant={state.status === "error" ? "destructive" : "default"}
      className={
        state.status === "success"
          ? "border-success/30 bg-success/10 text-success"
          : undefined
      }
    >
      <Info aria-hidden="true" />
      <AlertDescription>{state.message}</AlertDescription>
    </Alert>
  );
}

function FieldError({ id, message }: { id: string; message?: string[] }) {
  if (!message?.length) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-destructive">
      {message[0]}
    </p>
  );
}

function PasswordInput({
  id,
  name,
  label,
  autoComplete,
  errorId,
  invalid,
  disabled,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: string;
  errorId: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label={visible ? "Hide password" : "Show password"}
          disabled={disabled}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          className="h-11 pr-10"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          disabled={disabled}
          required
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </span>
      </div>
    </div>
  );
}

function EmailInput({
  errorId,
  invalid,
  disabled,
}: {
  errorId: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor="email">Email address</Label>
      <Input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        className="h-11"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        disabled={disabled}
        required
      />
    </div>
  );
}

function SubmitButton({
  pending,
  children,
  disabled,
}: {
  pending: boolean;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <Button
      type="submit"
      size="lg"
      className="w-full rounded-full"
      disabled={pending || disabled}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : null}
      {pending ? "Please wait…" : children}
    </Button>
  );
}

export function SignInForm({ configured }: FormProps) {
  const [state, formAction, pending] = useActionState(signInAction, initialAuthState);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <StatusMessage state={state} />
      <EmailInput
        errorId="signin-email-error"
        invalid={Boolean(state.errors?.email?.length)}
        disabled={!configured || pending}
      />
      <FieldError id="signin-email-error" message={state.errors?.email} />

      <div className="space-y-2">
        <PasswordInput
          id="password"
          name="password"
          label="Password"
          autoComplete="current-password"
          errorId="signin-password-error"
          invalid={Boolean(state.errors?.password?.length)}
          disabled={!configured || pending}
        />
        <FieldError id="signin-password-error" message={state.errors?.password} />
        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <SubmitButton pending={pending} disabled={!configured}>
        Sign in
      </SubmitButton>

      <p className="text-center text-sm text-muted-foreground">
        New to PackVote?{" "}
        <Link
          href="/signup"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm({ configured }: FormProps) {
  const [state, formAction, pending] = useActionState(signUpAction, initialAuthState);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <StatusMessage state={state} />

      <div className="space-y-2">
        <Label htmlFor="fullName">Full name</Label>
        <Input
          id="fullName"
          name="fullName"
          autoComplete="name"
          placeholder="Alex Traveler"
          className="h-11"
          aria-invalid={Boolean(state.errors?.fullName?.length) || undefined}
          aria-describedby={
            state.errors?.fullName?.length ? "signup-name-error" : undefined
          }
          disabled={!configured || pending}
          required
        />
        <FieldError id="signup-name-error" message={state.errors?.fullName} />
      </div>

      <div className="space-y-2">
        <EmailInput
          errorId="signup-email-error"
          invalid={Boolean(state.errors?.email?.length)}
          disabled={!configured || pending}
        />
        <FieldError id="signup-email-error" message={state.errors?.email} />
      </div>

      <div className="space-y-2">
        <PasswordInput
          id="password"
          name="password"
          label="Password"
          autoComplete="new-password"
          errorId="signup-password-error"
          invalid={Boolean(state.errors?.password?.length)}
          disabled={!configured || pending}
        />
        <FieldError id="signup-password-error" message={state.errors?.password} />
        <p className="text-xs text-muted-foreground">
          Use at least 8 characters with letters and numbers.
        </p>
      </div>

      <SubmitButton pending={pending} disabled={!configured}>
        Create account
      </SubmitButton>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm({ configured }: FormProps) {
  const [state, formAction, pending] = useActionState(
    forgotPasswordAction,
    initialAuthState,
  );

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <StatusMessage state={state} />
      <EmailInput
        errorId="forgot-email-error"
        invalid={Boolean(state.errors?.email?.length)}
        disabled={!configured || pending}
      />
      <FieldError id="forgot-email-error" message={state.errors?.email} />

      <SubmitButton pending={pending} disabled={!configured}>
        Send reset link
      </SubmitButton>

      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ configured }: FormProps) {
  const [state, formAction, pending] = useActionState(
    updatePasswordAction,
    initialAuthState,
  );

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <StatusMessage state={state} />

      <div className="space-y-2">
        <PasswordInput
          id="password"
          name="password"
          label="New password"
          autoComplete="new-password"
          errorId="reset-password-error"
          invalid={Boolean(state.errors?.password?.length)}
          disabled={!configured || pending}
        />
        <FieldError id="reset-password-error" message={state.errors?.password} />
      </div>

      <div className="space-y-2">
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm new password"
          autoComplete="new-password"
          errorId="reset-confirm-error"
          invalid={Boolean(state.errors?.confirmPassword?.length)}
          disabled={!configured || pending}
        />
        <FieldError
          id="reset-confirm-error"
          message={state.errors?.confirmPassword}
        />
      </div>

      <SubmitButton pending={pending} disabled={!configured}>
        Update password
      </SubmitButton>
    </form>
  );
}
