type PasswordResetEmail = {
  to: string;
  resetUrl: string;
};

/**
 * Sends auth email through an optional HTTPS webhook. In local development the
 * link is printed so the recovery flow remains testable without an external
 * provider. Production deployments should configure AUTH_EMAIL_WEBHOOK_URL.
 */
export async function sendPasswordResetEmail({ to, resetUrl }: PasswordResetEmail) {
  const webhook = process.env.AUTH_EMAIL_WEBHOOK_URL;
  const token = process.env.AUTH_EMAIL_WEBHOOK_TOKEN;

  if (!webhook) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[packvote] password reset link for ${to}: ${resetUrl}`);
    }
    return false;
  }

  const response = await fetch(webhook, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      to,
      subject: "Reset your PackVote password",
      text: `Use this link to choose a new password: ${resetUrl}`,
      resetUrl,
    }),
  });

  if (!response.ok) {
    throw new Error(`Auth email webhook failed with ${response.status}`);
  }

  return true;
}
