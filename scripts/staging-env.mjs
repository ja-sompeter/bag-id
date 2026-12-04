/**
 * Preflight for `npm run dev:staging`.
 *
 * Pure on purpose: scripts/test-logic.mjs exercises these guards directly, without
 * starting Next.js or touching the real env files. No message ever contains a value.
 */

export const MIN_ACTIVATION_PEPPER_LENGTH = 32;

export const STAGING_REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SITE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CONTACT_IP_SALT",
  "ACTIVATION_PEPPER",
];

export function collectStagingConfig({ staging = {}, production = {}, existsStagingFile = true } = {}) {
  const errors = [];

  if (!existsStagingFile) {
    return {
      errors: [".env.staging.local is missing. Create it from the template in the repository root."],
      config: null,
    };
  }

  const unfilled = STAGING_REQUIRED.filter((key) => {
    const value = String(staging[key] ?? "").trim();
    if (!value || /^(your-|change-me|<)/.test(value)) return true;
    return key === "NEXT_PUBLIC_SUPABASE_URL" && value.includes("your-");
  });
  if (unfilled.length > 0) {
    return {
      errors: [`fill in these values in .env.staging.local first:\n  ${unfilled.join("\n  ")}`],
      config: null,
    };
  }

  const supabaseUrl = String(staging.NEXT_PUBLIC_SUPABASE_URL).trim().replace(/\/$/, "");
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl)) {
    return {
      errors: ["NEXT_PUBLIC_SUPABASE_URL must look like https://<project-ref>.supabase.co"],
      config: null,
    };
  }

  if (String(staging.SUPABASE_SERVICE_ROLE_KEY).length < 20) {
    errors.push("SUPABASE_SERVICE_ROLE_KEY is too short to be a staging service-role key.");
  }

  const productionUrl = String(production.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
  if (productionUrl && productionUrl === supabaseUrl) {
    errors.push(
      "NEXT_PUBLIC_SUPABASE_URL in .env.staging.local is the production project from .env.local. Staging and production must use different projects: activation codes are keyed with a per-environment ACTIVATION_PEPPER, so one database cannot serve two peppers.",
    );
  }
  if (
    production.SUPABASE_SERVICE_ROLE_KEY &&
    production.SUPABASE_SERVICE_ROLE_KEY === staging.SUPABASE_SERVICE_ROLE_KEY
  ) {
    errors.push("SUPABASE_SERVICE_ROLE_KEY in .env.staging.local is the production key from .env.local.");
  }

  const pepper = String(staging.ACTIVATION_PEPPER ?? "").trim();
  if (pepper.length < MIN_ACTIVATION_PEPPER_LENGTH) {
    errors.push(
      `ACTIVATION_PEPPER in .env.staging.local must be at least ${MIN_ACTIVATION_PEPPER_LENGTH} characters (openssl rand -hex 32). Staging never falls back to a development pepper.`,
    );
  }

  const productionPepper = String(production.ACTIVATION_PEPPER ?? "").trim();
  if (productionPepper && pepper && productionUrl === supabaseUrl && productionPepper !== pepper) {
    errors.push(
      "The same Supabase project is configured with two different ACTIVATION_PEPPER values. Tags minted by one environment would be unclaimable in the other; use a separate project for staging.",
    );
  }

  const siteUrl = String(staging.NEXT_PUBLIC_SITE_URL).trim().replace(/\/$/, "");
  let site;
  try {
    site = new URL(siteUrl);
  } catch {
    errors.push("NEXT_PUBLIC_SITE_URL must be an absolute URL such as http://localhost:3001");
    return { errors, config: null };
  }
  if (site.hostname === "bagid.sk" || site.hostname === "www.bagid.sk") {
    errors.push("NEXT_PUBLIC_SITE_URL points at the production site. Use a staging or localhost URL.");
  }

  if (errors.length > 0) return { errors, config: null };

  return { errors, config: { supabaseUrl, siteUrl, site } };
}
