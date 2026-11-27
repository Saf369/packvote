import type { Metadata } from "next";

import {
  AuthSetupNotice,
  AuthShell,
} from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for your PackVote account.",
};

export default function ResetPasswordPage() {
  const configured = hasSupabaseEnv();

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Choose a new password"
      description="Open the recovery link from your email, then set a new password here."
    >
      <div className="space-y-5">
        {!configured ? <AuthSetupNotice /> : null}
        <ResetPasswordForm configured={configured} />
      </div>
    </AuthShell>
  );
}
