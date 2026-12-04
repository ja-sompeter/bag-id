"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { emailSchema, loginSchema, registerSchema, resetSchema } from "@/lib/validation";
import { fieldText, firstIssue, safeNext, type ActionState } from "@/lib/forms";

const CONFIG_ERROR =
  "BAG ID is not connected to Supabase yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local, then restart the server.";

// One response for both outcomes: a fresh address and an address that already has an
// account must be indistinguishable, otherwise this form becomes an enumeration oracle.
const SIGNUP_CONFIRMATION =
  "We sent a confirmation link to your email address. Open it to finish creating your BAG ID account, then log in.";

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: fieldText(formData, "email"),
    password: fieldText(formData, "password"),
  });
  if (!parsed.success) return firstIssue(parsed.error);

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      return {
        error:
          error.message.toLowerCase().includes("email not confirmed")
            ? "Please confirm your email address first. Check your inbox for the confirmation link."
            : "Email or password is incorrect.",
      };
    }
  } catch {
    return { error: CONFIG_ERROR };
  }

  redirect(safeNext(fieldText(formData, "next")));
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    fullName: fieldText(formData, "fullName"),
    email: fieldText(formData, "email"),
    password: fieldText(formData, "password"),
    confirmPassword: fieldText(formData, "confirmPassword"),
    terms: formData.get("terms") === "on" ? "on" : "",
  });
  if (!parsed.success) return firstIssue(parsed.error);

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.fullName },
        emailRedirectTo: `${env.siteUrl}/auth/callback?next=/dashboard`,
      },
    });

    if (error) {
      // Never forward Supabase's message: "User already registered" reveals whether an
      // address has an account. An existing address gets the same answer as a new one.
      const alreadyRegistered =
        error.code === "user_already_exists" || /already|exists|registered/i.test(error.message);
      if (alreadyRegistered) return { success: SIGNUP_CONFIRMATION };

      return {
        error: "We could not create your account right now. Please try again in a few minutes.",
      };
    }
    if (data.session) redirect("/dashboard");

    return { success: SIGNUP_CONFIRMATION };
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    return { error: CONFIG_ERROR };
  }
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = emailSchema.safeParse(fieldText(formData, "email"));
  if (!parsed.success) return firstIssue(parsed.error);

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${env.siteUrl}/auth/callback?next=/reset-password`,
    });
    if (error) {
      // Still rate-limit-aware, but do not hide a real delivery failure.
      return { error: "We could not send the reset email right now. Please try again in a few minutes." };
    }
  } catch {
    return { error: CONFIG_ERROR };
  }

  // Always the same answer: never reveal whether an account exists.
  return {
    success: "If an account exists for that address, a password reset link is on its way. Check your inbox.",
  };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetSchema.safeParse({
    password: fieldText(formData, "password"),
    confirmPassword: fieldText(formData, "confirmPassword"),
  });
  if (!parsed.success) return firstIssue(parsed.error);

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      return { error: "We could not update your password. Request a new reset link and try again." };
    }
  } catch {
    return { error: CONFIG_ERROR };
  }

  redirect("/dashboard?password=updated");
}

export async function signOutAction() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Already signed out or not configured — send the user home either way.
  }
  redirect("/");
}
