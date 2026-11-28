import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for your PackVote account.",
};

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Choose a new password"
      description="Open the recovery link from your email, then set a new password here."
    >
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading form…</p>}>
        <ResetPasswordFields searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function ResetPasswordFields({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <ResetPasswordForm token={token} />;
}
