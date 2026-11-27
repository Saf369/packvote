import type { Metadata } from "next";

import {
  AuthSetupNotice,
  AuthShell,
} from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/auth-forms";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your PackVote trip planning workspace.",
};

export default function LoginPage() {
  const configured = hasSupabaseEnv();

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to PackVote"
      description="Pick up where your group left off — preferences, shortlists, and votes in one place."
    >
      <div className="space-y-5">
        {!configured ? <AuthSetupNotice /> : null}
        <SignInForm configured={configured} />
      </div>
    </AuthShell>
  );
}
