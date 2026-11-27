import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().min(1, "Enter your email address.").email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters.")
    .max(120, "Use 120 characters or fewer."),
  email: z.string().trim().min(1, "Enter your email address.").email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .regex(/[a-zA-Z]/, "Include at least one letter.")
    .regex(/[0-9]/, "Include at least one number."),
});

export const emailSchema = z.object({
  email: z.string().trim().min(1, "Enter your email address.").email("Enter a valid email address."),
});

export const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .regex(/[a-zA-Z]/, "Include at least one letter.")
    .regex(/[0-9]/, "Include at least one number."),
  confirmPassword: z.string().min(1, "Confirm your new password."),
}).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

export const inviteTokenSchema = z.object({
  token: z.string().trim().min(32, "Paste the full invitation token."),
});

export type AuthFieldErrors = {
  fullName?: string[];
  email?: string[];
  password?: string[];
  confirmPassword?: string[];
  token?: string[];
};

export type AuthState = {
  status: "idle" | "success" | "error";
  message: string;
  errors?: AuthFieldErrors;
};

export const initialAuthState: AuthState = { status: "idle", message: "" };

export function toFieldErrors(error: z.ZodError): AuthFieldErrors {
  return z.flattenError(error).fieldErrors as AuthFieldErrors;
}
