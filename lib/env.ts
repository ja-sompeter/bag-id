import "server-only";

import {
  assertActivationPeppers,
  assertProductionEnv,
  resolveDeploymentMode,
  trustedOrigins,
  usesProductionSupabaseProject,
} from "@/lib/production-env";

// This module holds the service-role key, the contact-IP salt and the activation
// pepper. The `server-only` import above makes any client-component import a build
// error instead of a silent bundle leak.
const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// Supabase now issues publishable keys; keep the legacy anon-key name as a fallback.
const rawKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const configuredSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");


// Local development and staging keep the localhost default; production supplies its origin.
const siteUrl = configuredSiteUrl || "http://localhost:3000";

// run-staging.mjs sets NEXT_PUBLIC_APP_ENV=staging; VERCEL_ENV separates preview from
// production on Vercel; a localhost origin means development; a serving production
// process without a site URL is production and must fail closed (lib/production-env.ts).
const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
const { appEnv, isProductionDeployment } = resolveDeploymentMode({
  siteUrl: configuredSiteUrl,
  declaredAppEnv: process.env.NEXT_PUBLIC_APP_ENV,
  vercelEnv: process.env.VERCEL_ENV,
  nodeEnv: process.env.NODE_ENV,
  isBuildPhase,
});

// Development-only default for the contact salt. The activation pepper never has one.
const DEV_CONTACT_SALT = "bagid-local-salt";
const contactSalt = process.env.CONTACT_IP_SALT || (isProductionDeployment ? "" : DEV_CONTACT_SALT);

// Required in every environment, so activation codes are never keyed with a value that
// is public in the repository. Throws before the app can serve or mint a tag.
const activationVerificationPeppers = assertActivationPeppers({
  appEnv,
  supabaseUrl: rawUrl,
  pepper: process.env.ACTIVATION_PEPPER,
  previous: process.env.ACTIVATION_PEPPER_PREVIOUS,
});
const activationPepper = activationVerificationPeppers[0];

// Fails a production deployment when the public origin is localhost or the salt is short.
assertProductionEnv({ siteUrl: configuredSiteUrl, contactSalt }, isProductionDeployment);

// Browser origins allowed to submit the admin POST routes. The configured site origin is
// authoritative; Vercel exposes its deployment hostnames as server-side variables, so a
// preview or deployment URL keeps working without trusting a request's Host header.
export const trustedAppOrigins = trustedOrigins(siteUrl, [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]);

if (appEnv === "development" && usesProductionSupabaseProject(rawUrl)) {
  console.warn(
    "BAG ID: this development environment uses the production Supabase project. Batch generation is disabled here because ACTIVATION_PEPPER is per-environment; generate batches from the production deployment.",
  );
}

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
  contactSalt,
  activationPepper,
  // Verification order: current pepper first, then any previous ones kept for rotation.
  activationVerificationPeppers,
};

/**
 * Tag batches may only be minted where the same pepper will verify them. A development
 * checkout pointed at the production project would store hashes production cannot match.
 */
export function canGenerateTags(): boolean {
  return env.appEnv === "production" || !usesProductionSupabaseProject(env.supabaseUrl);
}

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
