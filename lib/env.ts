const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// Supabase now issues publishable keys; keep the legacy anon-key name as a fallback.
const rawKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

// scripts/run-staging.mjs sets NEXT_PUBLIC_APP_ENV=staging. Without it, infer from
// the site URL so a deployed build reports production and local dev reports development.
const appEnv =
  process.env.NEXT_PUBLIC_APP_ENV ??
  (/^https?:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(siteUrl) ? "development" : "production");

export const env = {
  supabaseUrl: rawUrl.replace(/\/$/, ""),
  supabaseKey: rawKey,
  // Backward-compatible alias for existing callers.
  supabaseAnonKey: rawKey,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  appEnv,
  isStaging: appEnv === "staging",
  siteUrl,
  bucket: process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET ?? "media",
  resendKey: process.env.RESEND_API_KEY ?? "",
  notificationFrom: process.env.NOTIFICATION_FROM_EMAIL ?? "",
  productionKey: process.env.PRODUCTION_API_KEY ?? "",
  contactSalt: process.env.CONTACT_IP_SALT ?? "bagid-local-salt",
};

/** True when real credentials are present (placeholders in .env.example are not). */
export function isSupabaseConfigured(): boolean {
  return (
    env.supabaseUrl.startsWith("http") &&
    env.supabaseKey.length > 20 &&
    !env.supabaseKey.includes("your-anon-key") &&
    !env.supabaseKey.includes("your-publishable-key")
  );
}

export function assertSupabase(): void {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase is not configured. Copy .env.example to .env.local (or .env.staging.local for staging) and set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
}

/** Service-role client is server-only; this key must never reach the browser. */
export function assertServiceRole(): void {
  assertSupabase();
  if (env.serviceRoleKey.length < 20) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is missing. Tag activation, admin tools and the contact inbox need it; add it to .env.local (server-only).",
    );
  }
}

export function publicTagUrl(token: string): string {
  return `${env.siteUrl}/b/${token}`;
}
