import type { Metadata } from "next";

import { SignInForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your PackVote trip planning workspace.",
};

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to PackVote"
      description="Pick up where your group left off — preferences, shortlists, and votes in one place."
    >
      <SignInForm />
    </AuthShell>
  );
}
