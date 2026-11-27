import type { Metadata } from "next";

import {
  AuthSetupNotice,
  AuthShell,
} from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Request a PackVote password recovery link.",
};

export default function ForgotPasswordPage() {
  const configured = hasSupabaseEnv();

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Forgot your password?"
      description="Enter the email on your account and we'll send a secure recovery link."
    >
      <div className="space-y-5">
        {!configured ? <AuthSetupNotice /> : null}
        <ForgotPasswordForm configured={configured} />
      </div>
    </AuthShell>
  );
}
