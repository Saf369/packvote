import type { Metadata } from "next";

import {
  AuthSetupNotice,
  AuthShell,
} from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/auth-forms";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a PackVote account and start planning trips together.",
};

export default function SignupPage() {
  const configured = hasSupabaseEnv();

  return (
    <AuthShell
      eyebrow="Get started"
      title="Create your account"
      description="Your profile is created securely from your Supabase account — no client-supplied user IDs."
    >
      <div className="space-y-5">
        {!configured ? <AuthSetupNotice /> : null}
        <SignUpForm configured={configured} />
      </div>
    </AuthShell>
  );
}
