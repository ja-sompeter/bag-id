/**
 * Environment guards and activation-pepper resolution.
 *
 * Kept free of `server-only` so the logic tests and the demo seed can import it under
 * plain Node. Messages name the variable that is wrong and never include its value.
 */

export type AppEnv = "development" | "staging" | "preview" | "production";

export const MIN_PRODUCTION_SECRET_LENGTH = 32;
export const MIN_ACTIVATION_PEPPER_LENGTH = 32;
/** Two previous peppers cover a staged rollout; older ones must be retired. */
export const MAX_PREVIOUS_ACTIVATION_PEPPERS = 2;
/** Public project ref of the production Supabase project (it already ships to browsers). */
export const PRODUCTION_SUPABASE_PROJECT_REF = "specrotehblwkvhagsrq";

/** Empty, localhost or 127.0.0.1 — values that must never ship to production. */
export function isLocalSiteUrl(url: string): boolean {
  return url === "" || /^https?:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(url);
}

export type CrossOriginRejection = {
  status: 403;
  body: { error: string; code: "cross_origin" };
};

/**
 * Normalizes an Origin header (or a configured origin) to scheme://host[:port].
 *
 * Anything that is not exactly one origin is refused: malformed values, the serialized
 * "null" origin, credentials, paths, queries and fragments. URL parsing also normalizes
 * case and default ports, so `https://bagid.sk:443/` matches `https://bagid.sk`.
 */
export function normalizeOrigin(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.username || url.password) return null;
    if (url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Origins a browser may legitimately use for this deployment: the configured site origin
 * plus Vercel's own deployment hostnames. The deployment hosts are server-side platform
 * values, never request headers, so no forwarded-host value is trusted. Invalid entries
 * contribute nothing (fail closed).
 */
export function trustedOrigins(
  siteUrl: string,
  deploymentHosts: Array<string | undefined> = [],
): string[] {
  const origins = new Set<string>();
  const site = normalizeOrigin(siteUrl);
  if (site) origins.add(site);

  for (const host of deploymentHosts) {
    const trimmed = (host ?? "").trim();
    if (!trimmed) continue;
    const origin = normalizeOrigin(`https://${trimmed}`);
    if (origin) origins.add(origin);
  }

  return [...origins];
}

/**
 * Validates the Origin header against the trusted list. Missing, malformed and
 * cross-origin values are all rejected; there is no Referer or forwarded-host fallback.
 */
export function sameOriginRejection(
  origin: string | null | undefined,
  trusted: string[],
): CrossOriginRejection | null {
  const candidate = normalizeOrigin(origin);
  if (candidate !== null && trusted.includes(candidate)) return null;

  return {
    status: 403,
    body: {
      error: "This request must come from the BAG ID application.",
      code: "cross_origin",
    },
  };
}

export function usesProductionSupabaseProject(supabaseUrl: string): boolean {
  return supabaseUrl.includes(PRODUCTION_SUPABASE_PROJECT_REF);
}

export type DeploymentMode = {
  appEnv: AppEnv;
  isProductionDeployment: boolean;
};

/**
 * Classifies the running process.
 *
 * `next build` sets NODE_ENV=production, so the build phase is never a deployment. A
 * long-running production process with no NEXT_PUBLIC_SITE_URL is still production: it
 * must fail closed instead of silently serving localhost links.
 */
export function resolveDeploymentMode(input: {
  siteUrl: string;
  declaredAppEnv?: string | undefined;
  vercelEnv?: string | undefined;
  nodeEnv?: string | undefined;
  isBuildPhase: boolean;
}): DeploymentMode {
  const siteUrl = input.siteUrl.trim().replace(/\/$/, "");
  const missingSiteUrl = siteUrl === "";
  const localSiteUrl = isLocalSiteUrl(siteUrl);
  const servingProduction = input.nodeEnv === "production" && !input.isBuildPhase;

  const declared = input.declaredAppEnv;
  const appEnv: AppEnv =
    declared === "staging" || declared === "preview" || declared === "production"
      ? declared
      : input.vercelEnv === "preview"
        ? "preview"
        : missingSiteUrl && servingProduction
          ? "production"
          : localSiteUrl
            ? "development"
            : "production";

  // An explicit production marker (Vercel prod, NEXT_PUBLIC_APP_ENV=production) applies even
  // during a build, so a misconfigured deployment fails there. Everything else is only a
  // deployment when the process is actually serving: `next build` and local `next start`
  // must keep working.
  const declaredProduction =
    input.declaredAppEnv === "production" || input.vercelEnv === "production";

  const isProductionDeployment =
    declaredProduction || (!input.isBuildPhase && appEnv === "production");

  return { appEnv, isProductionDeployment };
}

export type ProductionEnvValues = {
  siteUrl: string;
  contactSalt: string;
};

export function assertProductionEnv(values: ProductionEnvValues, isProduction: boolean): void {
  if (!isProduction) return;

  if (isLocalSiteUrl(values.siteUrl)) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be the public production origin (for example https://bagid.sk), not localhost or empty. It is written into NFC tag URLs, auth emails, the sitemap and CSV exports.",
    );
  }

  if (values.contactSalt.length < MIN_PRODUCTION_SECRET_LENGTH) {
    throw new Error(
      "CONTACT_IP_SALT must be at least 32 random characters in production (for example: openssl rand -hex 32). It salts hashed finder IP addresses and has no safe default.",
    );
  }
}

export type ActivationPepperInput = {
  appEnv: AppEnv;
  supabaseUrl: string;
  pepper: string | undefined;
  previous: string | undefined;
};

function pepperLocation(appEnv: AppEnv): string {
  if (appEnv === "staging") return ".env.staging.local";
  if (appEnv === "preview" || appEnv === "production") return "the hosting environment variables";
  return ".env.local";
}

export function parseActivationPepperList(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(/[,\s]+/)
    .map((value) => value.trim())
    .filter(Boolean);
}

/**
 * Resolves the peppers used to hash and verify activation codes, in verification order.
 *
 * ACTIVATION_PEPPER is required in every environment: there is no built-in fallback, so a
 * missing value stops the process instead of keying hashes with a public constant.
 * ACTIVATION_PEPPER_PREVIOUS (optional) keeps codes minted before a rotation verifiable.
 */
export function assertActivationPeppers(input: ActivationPepperInput): string[] {
  const current = (input.pepper ?? "").trim();

  if (!current) {
    throw new Error(
      `ACTIVATION_PEPPER is required in ${input.appEnv} and there is no built-in fallback. Generate one with "openssl rand -hex 32" and set it in ${pepperLocation(input.appEnv)}.`,
    );
  }

  if (current.length < MIN_ACTIVATION_PEPPER_LENGTH) {
    throw new Error(
      `ACTIVATION_PEPPER must be at least ${MIN_ACTIVATION_PEPPER_LENGTH} characters (openssl rand -hex 32). A short or placeholder value makes activation-code hashes guessable.`,
    );
  }

  if (
    (input.appEnv === "staging" || input.appEnv === "preview") &&
    usesProductionSupabaseProject(input.supabaseUrl)
  ) {
    throw new Error(
      `${input.appEnv} must not use the production Supabase project: activation codes are keyed with a per-environment ACTIVATION_PEPPER, so one database cannot serve two peppers. Point this environment at its own Supabase project. Refusing to start.`,
    );
  }

  const previous = parseActivationPepperList(input.previous);

  if (previous.length > MAX_PREVIOUS_ACTIVATION_PEPPERS) {
    throw new Error(
      `ACTIVATION_PEPPER_PREVIOUS accepts at most ${MAX_PREVIOUS_ACTIVATION_PEPPERS} values. Retire older peppers once every tag minted with them is claimed.`,
    );
  }

  const seen = new Set<string>();
  for (const pepper of previous) {
    if (pepper.length < MIN_ACTIVATION_PEPPER_LENGTH) {
      throw new Error(
        `ACTIVATION_PEPPER_PREVIOUS must contain only full peppers (at least ${MIN_ACTIVATION_PEPPER_LENGTH} characters each). Remove a leftover value rather than shortening it.`,
      );
    }
    if (pepper === current) {
      throw new Error("ACTIVATION_PEPPER_PREVIOUS must not repeat the current ACTIVATION_PEPPER.");
    }
    if (seen.has(pepper)) {
      throw new Error(
        "ACTIVATION_PEPPER_PREVIOUS lists the same pepper twice. Keep each previous pepper exactly once.",
      );
    }
    seen.add(pepper);
  }

  return [current, ...previous];
}
