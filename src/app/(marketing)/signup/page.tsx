import type { Metadata } from "next";

import { SignUpForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a PackVote account and start planning trips together.",
};

export default function SignupPage() {
  return (
    <AuthShell
      eyebrow="Get started"
      title="Create your account"
      description="Your profile is stored in D1 with a salted password hash — no client-supplied user IDs."
    >
      <SignUpForm />
    </AuthShell>
  );
}
