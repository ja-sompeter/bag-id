#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generateActivationCode, generateToken, hashActivationCode, normalizeActivationCode } from "../lib/tokens.ts";
import { toCsv } from "../lib/csv.ts";
import { safeNext } from "../lib/forms.ts";
import {
  assertActivationPeppers,
  assertProductionEnv,
  isLocalSiteUrl,
  normalizeOrigin,
  resolveDeploymentMode,
  sameOriginRejection,
  trustedOrigins,
  usesProductionSupabaseProject,
} from "../lib/production-env.ts";
import { classifyRpcFailure, redactHashes } from "../lib/rpc-outcome.ts";
import { collectStagingConfig } from "../scripts/staging-env.mjs";

const TEST_PEPPER = "test-pepper-0123456789abcdef0123456789ab";

const tokens = Array.from({ length: 2000 }, generateToken);
assert.equal(new Set(tokens).size, tokens.length, "tokens must be unique");
assert.ok(tokens.every((token) => /^[A-Za-z0-9]{14}$/.test(token)), "tokens must be 14 alphanumeric chars");

const codes = Array.from({ length: 500 }, generateActivationCode);
assert.ok(codes.every((code) => /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{2}$/.test(code)), "code format");
assert.equal(normalizeActivationCode(" ab-cd ef "), "ABCDEF");
assert.equal(normalizeActivationCode("ab2c\td3ef"), "AB2CD3EF", "tabs are ignored");
assert.equal(normalizeActivationCode("AB2C_D3EF"), "AB2CD3EF", "underscores are ignored");
assert.equal(normalizeActivationCode("ａb2c"), "B2C", "non-ASCII lookalikes are dropped, not treated as letters");

// --- Activation codes: HMAC-SHA256, normalization and single-use verification ---
const activationCode = generateActivationCode();
const storedHash = hashActivationCode(activationCode, TEST_PEPPER);

assert.match(storedHash, /^[0-9a-f]{64}$/, "activation hash must be a 64-char hex digest");
assert.equal(hashActivationCode(activationCode, TEST_PEPPER), storedHash, "the correct code verifies");
assert.equal(
  hashActivationCode(activationCode.toLowerCase(), TEST_PEPPER),
  storedHash,
  "lowercase codes verify",
);
assert.equal(
  hashActivationCode(activationCode.replace(/-/g, " "), TEST_PEPPER),
  storedHash,
  "codes typed with spaces verify",
);
assert.equal(
  hashActivationCode(activationCode.replace(/-/g, ""), TEST_PEPPER),
  storedHash,
  "codes typed without separators verify",
);
assert.equal(hashActivationCode("ab-cd ef", TEST_PEPPER), hashActivationCode("ABCD-EF", TEST_PEPPER), "normalized hash");

const wrongCode = (activationCode[0] === "2" ? "3" : "2") + activationCode.slice(1);
assert.notEqual(hashActivationCode(wrongCode, TEST_PEPPER), storedHash, "a wrong code must not verify");
assert.notEqual(
  hashActivationCode(activationCode, `${TEST_PEPPER}x`),
  storedHash,
  "a different pepper must produce a different hash",
);
assert.notEqual(
  createHash("sha256").update(normalizeActivationCode(activationCode)).digest("hex"),
  storedHash,
  "the stored value must not be a plain SHA-256 of the code",
);
assert.notEqual(
  hashActivationCode(storedHash, TEST_PEPPER),
  storedHash,
  "verification hashes the code once and never re-hashes the stored digest",
);
assert.throws(() => hashActivationCode(activationCode, ""), /pepper/i, "an empty pepper is refused");

const csv = toCsv([["=1+1", "+x", "-x", "@x", "safe"], [-5]]);
assert.match(csv, /'=1\+1/);
assert.match(csv, /'\+x/);
assert.match(csv, /'-x/);
assert.match(csv, /'@x/);
assert.ok(csv.split("\r\n").includes("-5"), "numeric -5 must not be prefixed");

assert.equal(safeNext("/dashboard"), "/dashboard");
assert.equal(safeNext("//evil.example"), "/dashboard");
assert.equal(safeNext("https://evil.example"), "/dashboard");
assert.equal(safeNext(String.raw`/\evil.example`), "/dashboard");
assert.equal(safeNext("/ok?x=1"), "/ok?x=1");

// --- ACTIVATION_PEPPER: required in every environment, never defaulted ---
const SITE_URL = "https://bagid.sk";
const PEPPER = "p".repeat(40);
const OTHER_PEPPER = "q".repeat(40);
const THIRD_PEPPER = "r".repeat(40);
const stagingUrl = "https://staging-ref.supabase.co";
const productionUrl = "https://specrotehblwkvhagsrq.supabase.co";

for (const appEnv of ["development", "staging", "preview", "production"]) {
  assert.throws(
    () => assertActivationPeppers({ appEnv, supabaseUrl: stagingUrl, pepper: "", previous: "" }),
    /ACTIVATION_PEPPER/,
    `${appEnv} must require ACTIVATION_PEPPER`,
  );
  assert.throws(
    () => assertActivationPeppers({ appEnv, supabaseUrl: stagingUrl, pepper: undefined, previous: undefined }),
    /ACTIVATION_PEPPER/,
    `${appEnv} must refuse an unset ACTIVATION_PEPPER`,
  );
  assert.throws(
    () => assertActivationPeppers({ appEnv, supabaseUrl: stagingUrl, pepper: "short-pepper", previous: "" }),
    /at least 32/,
    `${appEnv} must reject a too-short ACTIVATION_PEPPER`,
  );
  assert.deepEqual(
    assertActivationPeppers({ appEnv, supabaseUrl: stagingUrl, pepper: PEPPER, previous: "" }),
    [PEPPER],
    `${appEnv} must accept a 40-character pepper`,
  );
}

assert.deepEqual(
  assertActivationPeppers({ appEnv: "production", supabaseUrl: stagingUrl, pepper: "z".repeat(32), previous: "" }),
  ["z".repeat(32)],
  "exactly 32 characters is accepted",
);
assert.throws(
  () => assertActivationPeppers({ appEnv: "production", supabaseUrl: stagingUrl, pepper: "z".repeat(31), previous: "" }),
  /at least 32/,
  "31 characters is rejected",
);

// --- Rotation window: previous peppers stay usable for verification ---
assert.deepEqual(
  assertActivationPeppers({ appEnv: "production", supabaseUrl: stagingUrl, pepper: PEPPER, previous: OTHER_PEPPER }),
  [PEPPER, OTHER_PEPPER],
  "a previous pepper is ordered after the current one",
);
assert.deepEqual(
  assertActivationPeppers({
    appEnv: "production",
    supabaseUrl: stagingUrl,
    pepper: PEPPER,
    previous: `${OTHER_PEPPER}, ${THIRD_PEPPER}`,
  }),
  [PEPPER, OTHER_PEPPER, THIRD_PEPPER],
  "two previous peppers are accepted",
);
assert.throws(
  () => assertActivationPeppers({ appEnv: "production", supabaseUrl: stagingUrl, pepper: PEPPER, previous: "tooshort" }),
  /at least 32/,
  "a short previous pepper is rejected",
);
assert.throws(
  () => assertActivationPeppers({ appEnv: "production", supabaseUrl: stagingUrl, pepper: PEPPER, previous: PEPPER }),
  /must not repeat/,
  "the current pepper must not be repeated as previous",
);
assert.throws(
  () =>
    assertActivationPeppers({
      appEnv: "production",
      supabaseUrl: stagingUrl,
      pepper: PEPPER,
      previous: `${OTHER_PEPPER},${OTHER_PEPPER}`,
    }),
  /same pepper twice/,
  "duplicate previous peppers must be rejected, not silently deduplicated",
);
assert.throws(
  () =>
    assertActivationPeppers({
      appEnv: "production",
      supabaseUrl: stagingUrl,
      pepper: PEPPER,
      previous: [OTHER_PEPPER, THIRD_PEPPER, "s".repeat(40)].join(","),
    }),
  /at most 2/,
  "more than two previous peppers is rejected",
);

const rotatedCode = generateActivationCode();
const preRotationHash = hashActivationCode(rotatedCode, OTHER_PEPPER);
const postRotationHash = hashActivationCode(rotatedCode, PEPPER);
assert.notEqual(preRotationHash, postRotationHash, "a rotation changes the stored hash");
const [, previousPepper] = assertActivationPeppers({
  appEnv: "production",
  supabaseUrl: stagingUrl,
  pepper: PEPPER,
  previous: OTHER_PEPPER,
});
assert.equal(
  hashActivationCode(rotatedCode, previousPepper),
  preRotationHash,
  "a code minted before the rotation still verifies with the previous pepper",
);
assert.notEqual(rotatedCode, undefined, "rotation test uses a real generated code");

// --- Environment separation: staging/preview must not share the production project ---
assert.equal(usesProductionSupabaseProject(productionUrl), true);
assert.equal(usesProductionSupabaseProject(stagingUrl), false);
for (const appEnv of ["staging", "preview"]) {
  assert.throws(
    () => assertActivationPeppers({ appEnv, supabaseUrl: productionUrl, pepper: PEPPER, previous: "" }),
    /production Supabase project/,
    `${appEnv} must refuse the production project`,
  );
}
assert.doesNotThrow(
  () => assertActivationPeppers({ appEnv: "production", supabaseUrl: productionUrl, pepper: PEPPER, previous: "" }),
  "production may use the production project",
);
assert.doesNotThrow(
  () => assertActivationPeppers({ appEnv: "development", supabaseUrl: productionUrl, pepper: PEPPER, previous: "" }),
  "development may inspect the production project (generation is blocked separately)",
);

// Guard messages must name the variable and never echo the value.
try {
  assertActivationPeppers({ appEnv: "production", supabaseUrl: stagingUrl, pepper: "leaky-pepper-value", previous: "" });
  assert.fail("a short pepper must throw");
} catch (error) {
  assert.match(error.message, /ACTIVATION_PEPPER/);
  assert.doesNotMatch(error.message, /leaky-pepper-value/, "guard errors must not echo the value");
}

// --- Production configuration guards (site URL and contact salt) ---
const productionValues = { siteUrl: "https://bagid.sk", contactSalt: "s".repeat(32) };

assert.doesNotThrow(
  () => assertProductionEnv(productionValues, true),
  "a complete production configuration must pass",
);
assert.throws(
  () => assertProductionEnv({ ...productionValues, contactSalt: "" }, true),
  /CONTACT_IP_SALT/,
  "production without CONTACT_IP_SALT must fail",
);
assert.throws(
  () => assertProductionEnv({ ...productionValues, contactSalt: "short" }, true),
  /CONTACT_IP_SALT/,
  "a short CONTACT_IP_SALT must fail",
);
assert.throws(
  () => assertProductionEnv({ ...productionValues, siteUrl: "" }, true),
  /NEXT_PUBLIC_SITE_URL/,
  "production without NEXT_PUBLIC_SITE_URL must fail",
);
assert.throws(
  () => assertProductionEnv({ ...productionValues, siteUrl: "http://localhost:3000" }, true),
  /NEXT_PUBLIC_SITE_URL/,
  "production with a localhost site URL must fail",
);
assert.throws(
  () => assertProductionEnv({ ...productionValues, siteUrl: "http://127.0.0.1:3000" }, true),
  /NEXT_PUBLIC_SITE_URL/,
  "production with a 127.0.0.1 site URL must fail",
);
assert.doesNotThrow(
  () => assertProductionEnv({ siteUrl: "http://localhost:3000", contactSalt: "" }, false),
  "development and staging must be unaffected",
);

assert.equal(isLocalSiteUrl("http://localhost:3001"), true);
assert.equal(isLocalSiteUrl("http://127.0.0.1:3000"), true);
assert.equal(isLocalSiteUrl(""), true);
assert.equal(isLocalSiteUrl("https://bagid.sk"), false);
assert.equal(isLocalSiteUrl(SITE_URL), false);

// --- Staging preflight (the guards `npm run dev:staging` runs before Next starts) ---
const validStaging = {
  NEXT_PUBLIC_SUPABASE_URL: "https://stagingref.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "k".repeat(44),
  NEXT_PUBLIC_SITE_URL: "http://localhost:3001",
  SUPABASE_SERVICE_ROLE_KEY: "s".repeat(40),
  CONTACT_IP_SALT: "c".repeat(32),
  ACTIVATION_PEPPER: "p".repeat(40),
};

const completeStaging = collectStagingConfig({ staging: validStaging, production: {} });
assert.deepEqual(completeStaging.errors, [], "a complete staging config must pass");
assert.equal(completeStaging.config.supabaseUrl, "https://stagingref.supabase.co");

const missingPepper = collectStagingConfig({ staging: { ...validStaging, ACTIVATION_PEPPER: "" }, production: {} });
assert.ok(missingPepper.errors.length > 0, "staging must not start without ACTIVATION_PEPPER");
assert.match(
  missingPepper.errors.join(" "),
  /ACTIVATION_PEPPER/,
  "the staging refusal must name ACTIVATION_PEPPER",
);
assert.equal(missingPepper.config, null);

const shortPepper = collectStagingConfig({
  staging: { ...validStaging, ACTIVATION_PEPPER: "too-short" },
  production: {},
});
assert.match(shortPepper.errors.join(" "), /at least 32/, "staging must reject a short pepper");

const sameProject = collectStagingConfig({
  staging: validStaging,
  production: { NEXT_PUBLIC_SUPABASE_URL: validStaging.NEXT_PUBLIC_SUPABASE_URL },
});
assert.match(sameProject.errors.join(" "), /different projects/, "staging must refuse the production project");

const missingStagingFile = collectStagingConfig({ existsStagingFile: false });
assert.match(missingStagingFile.errors.join(" "), /\.env\.staging\.local is missing/);
assert.equal(missingStagingFile.config, null);

// --- Demo seed guards ---
const seedScript = join(dirname(fileURLToPath(import.meta.url)), "seed-demo.mjs");
function runSeed(overrides) {
  const result = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "--no-warnings", seedScript],
    {
      env: { ...process.env, ...overrides },
      encoding: "utf8",
      timeout: 15000,
    },
  );
  assert.equal(result.error, undefined, "seed guard test must not time out");
  return result;
}

const productionSeed = runSeed({ NODE_ENV: "production", ALLOW_DEMO_SEED: "1" });
assert.equal(productionSeed.status, 1, "production seed must exit non-zero");
assert.match(productionSeed.stderr, /production/i, "production seed must explain why it refused");

const previewSeed = runSeed({
  NODE_ENV: "development",
  ALLOW_DEMO_SEED: "1",
  NEXT_PUBLIC_APP_ENV: "production",
});
assert.equal(previewSeed.status, 1, "seed must refuse NEXT_PUBLIC_APP_ENV=production");
assert.match(previewSeed.stderr, /production/i, "the app-env guard must explain why it refused");

// The production project must be refused by URL, not only by NODE_ENV, because
// `npm run seed` runs with NODE_ENV unset.
const productionUrlSeed = runSeed({
  NODE_ENV: "development",
  NEXT_PUBLIC_APP_ENV: "development",
  ALLOW_DEMO_SEED: "1",
  NEXT_PUBLIC_SUPABASE_URL: productionUrl,
  SUPABASE_SERVICE_ROLE_KEY: "unused-because-the-url-guard-runs-first",
});
assert.equal(productionUrlSeed.status, 1, "production URL seed must exit non-zero");
assert.match(productionUrlSeed.stderr, /production Supabase project/, "URL guard must explain why it refused");

// No fallback pepper: the seed must refuse before touching the database.
const noPepperSeed = runSeed({
  NODE_ENV: "development",
  NEXT_PUBLIC_APP_ENV: "development",
  ALLOW_DEMO_SEED: "1",
  NEXT_PUBLIC_SUPABASE_URL: stagingUrl,
  SUPABASE_SERVICE_ROLE_KEY: "s".repeat(40),
  ACTIVATION_PEPPER: "",
  ACTIVATION_PEPPER_PREVIOUS: "",
});
assert.equal(noPepperSeed.status, 1, "seed must refuse without ACTIVATION_PEPPER");
assert.match(noPepperSeed.stderr, /ACTIVATION_PEPPER/, "seed must name the missing variable");
assert.doesNotMatch(noPepperSeed.stderr, /at .*index|ERROR_/, "seed must fail with a message, not a stack");

const unconfirmedSeed = runSeed({ NODE_ENV: "development", ALLOW_DEMO_SEED: "0" });
assert.equal(unconfirmedSeed.status, 1, "unconfirmed seed must exit non-zero");
assert.match(unconfirmedSeed.stderr, /ALLOW_DEMO_SEED=1/, "unconfirmed seed must explain the confirmation");

// --- Deployment classification (F-7: missing site URL on self-hosted production) ---
function deploymentMode(overrides = {}) {
  return resolveDeploymentMode({
    siteUrl: "",
    declaredAppEnv: undefined,
    vercelEnv: undefined,
    nodeEnv: "development",
    isBuildPhase: false,
    ...overrides,
  });
}

const missingUrlProduction = deploymentMode({ nodeEnv: "production" });
assert.equal(missingUrlProduction.appEnv, "production", "a serving production process is production");
assert.equal(
  missingUrlProduction.isProductionDeployment,
  true,
  "a self-hosted production deployment without NEXT_PUBLIC_SITE_URL must be treated as production",
);
assert.throws(
  () => assertProductionEnv({ siteUrl: "", contactSalt: "s".repeat(32) }, missingUrlProduction.isProductionDeployment),
  /NEXT_PUBLIC_SITE_URL/,
  "self-hosted production without a site URL must fail closed instead of serving localhost links",
);

assert.equal(deploymentMode().appEnv, "development", "local development without a URL stays development");
assert.equal(deploymentMode().isProductionDeployment, false);
assert.equal(
  deploymentMode({ siteUrl: "http://localhost:3000", nodeEnv: "production" }).appEnv,
  "development",
  "local next start keeps working with an explicit localhost URL",
);
assert.equal(deploymentMode({ siteUrl: "http://localhost:3000", nodeEnv: "production" }).isProductionDeployment, false);
assert.equal(deploymentMode({ siteUrl: "https://bagid.sk", nodeEnv: "production" }).appEnv, "production");
assert.equal(deploymentMode({ siteUrl: "https://bagid.sk", nodeEnv: "production" }).isProductionDeployment, true);
assert.equal(
  deploymentMode({ siteUrl: "https://bagid.sk", nodeEnv: "production", isBuildPhase: true }).isProductionDeployment,
  false,
  "a local next build is never a deployment",
);
assert.equal(
  deploymentMode({ vercelEnv: "production", isBuildPhase: true }).isProductionDeployment,
  true,
  "a Vercel production build must still fail on a bad production configuration",
);
assert.equal(
  deploymentMode({ declaredAppEnv: "production", isBuildPhase: true }).isProductionDeployment,
  true,
  "an explicit production marker applies during a build too",
);
assert.equal(
  deploymentMode({ vercelEnv: "preview", nodeEnv: "production" }).appEnv,
  "preview",
  "Vercel preview wins over the missing-URL rule",
);
assert.equal(
  deploymentMode({ vercelEnv: "preview", nodeEnv: "production" }).isProductionDeployment,
  false,
  "preview must not use production-only guards",
);
assert.equal(
  deploymentMode({ declaredAppEnv: "staging", siteUrl: "http://localhost:3001", nodeEnv: "production" }).appEnv,
  "staging",
  "an explicit staging marker wins",
);

// --- Same-origin guard (M-2): configured origins only, no forwarded-host fallback ---
const trustedAppOriginsTest = trustedOrigins("https://bagid.sk", [
  "bag-id-git-audit-remediation.vercel.app",
  "bag-id.vercel.app",
  undefined,
  "",
]);

assert.deepEqual(
  [...trustedAppOriginsTest].sort(),
  [
    "https://bag-id-git-audit-remediation.vercel.app",
    "https://bag-id.vercel.app",
    "https://bagid.sk",
  ].sort(),
  "the configured site origin and Vercel deployment hosts are trusted",
);
assert.equal(sameOriginRejection("https://bagid.sk", trustedAppOriginsTest), null, "exact configured origin");
assert.equal(sameOriginRejection("https://bagid.sk/", trustedAppOriginsTest), null, "trailing slash normalizes");
assert.equal(sameOriginRejection("https://bagid.sk:443", trustedAppOriginsTest), null, "default port normalizes");
assert.equal(
  sameOriginRejection("https://bag-id.vercel.app", trustedAppOriginsTest),
  null,
  "the Vercel deployment origin is accepted",
);

for (const [label, origin] of [
  ["missing", null],
  ["empty", ""],
  ["serialized null", "null"],
  ["malformed", "not a url"],
  ["path", "https://bagid.sk/admin"],
  ["cross-origin", "https://evil.example"],
  ["sibling subdomain", "https://evil.bagid.sk"],
  ["lookalike", "https://bagid.sk.evil.example"],
  ["wrong scheme", "http://bagid.sk"],
  ["credentials", "https://user:pass@bagid.sk"],
]) {
  const rejection = sameOriginRejection(origin, trustedAppOriginsTest);
  assert.equal(rejection?.status, 403, `${label} Origin must be rejected`);
  assert.equal(rejection?.body.code, "cross_origin", `${label} Origin must return the machine-readable code`);
}

assert.equal(normalizeOrigin(""), null);
assert.equal(normalizeOrigin("https://bagid.sk/path"), null);
assert.equal(normalizeOrigin("https://bagid.sk"), "https://bagid.sk");
assert.deepEqual(trustedOrigins("", ["bad host/path"]), [], "invalid configured origins are ignored");

// --- RPC outcome classification (M-1): only a coded 4xx proves a rollback ---
assert.equal(classifyRpcFailure({ code: "23505" }, 409), "rejected");
assert.equal(classifyRpcFailure({ code: "P0001" }, 400), "rejected");
assert.equal(classifyRpcFailure({ code: "PGRST202" }, 404), "rejected");
assert.equal(classifyRpcFailure({ code: "" }, 500), "unknown", "a 5xx without a code may have committed");
assert.equal(classifyRpcFailure({ code: "PGRST000" }, 502), "unknown", "a proxy 5xx may have committed");
assert.equal(classifyRpcFailure({ code: "23505" }, undefined), "unknown", "no status is not proof of rollback");
assert.equal(classifyRpcFailure(null, 0), "unknown");
assert.equal(classifyRpcFailure({ code: "  " }, 400), "unknown", "a blank code is not proof of rollback");

const leakedHash = "a".repeat(64);
const redactedLog = redactHashes(`duplicate key ... (activation_code_hash)=(${leakedHash}) already exists`);
assert.match(redactedLog, /\[redacted-hash\]/);
assert.doesNotMatch(redactedLog, new RegExp(leakedHash), "logs must not contain activation hashes");
assert.equal(redactHashes(undefined), "");

// --- Route and migration invariants (source-level guards) ---
// There is no server harness in this suite, and the SQL transaction behaviour is covered
// by supabase/tests/batch_invariants.sql. These assertions keep the security-relevant
// shape of the routes and the migration from regressing.
const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const readSource = (path) => readFileSync(join(projectRoot, path), "utf8");

const createRoute = readSource("app/api/admin/tags/route.ts");
const reissueRoute = readSource("app/api/admin/tags/reissue/route.ts");

for (const [name, source] of [
  ["creation", createRoute],
  ["re-issue", reissueRoute],
]) {
  assert.match(source, /currentUser\(\)/, `${name} route must authenticate the session`);
  assert.match(source, /isAdmin\(/, `${name} route must require admin rights`);
  assert.match(source, /canGenerateTags\(\)/, `${name} route must refuse a mismatched environment`);
  assert.match(source, /"Cache-Control": "no-store"/, `${name} CSV must never be cached`);
  assert.match(
    source,
    /sameOriginRejection\(request\.headers\.get\("origin"\), trustedAppOrigins\)/,
    `${name} route must apply the configured-origin guard`,
  );
  assert.match(source, /rejected\.body, \{ status: rejected\.status \}/, `${name} route must return 403`);
  assert.doesNotMatch(source, /x-forwarded-host/i, `${name} route must not trust forwarded-host headers`);
  assert.match(source, /classifyRpcFailure\(/, `${name} route must classify RPC failures`);
  assert.match(source, /outcome_unknown/, `${name} route must expose an unknown-outcome code`);
  assert.match(source, /redactHashes\(/, `${name} route must redact hashes from logs`);
}

assert.match(createRoute, /rpc\("create_production_batch"/, "creation must go through the transactional RPC");
assert.match(createRoute, /error\.code === "23505" && attempt < 2/, "only a confirmed 23505 is retried");
assert.doesNotMatch(createRoute, /Nothing was stored/, "creation must not claim a rollback it cannot prove");
assert.doesNotMatch(reissueRoute, /did not complete and was rolled back/, "re-issue must not claim a rollback it cannot prove");
assert.doesNotMatch(createRoute, /\.insert\(/, "creation must never insert tags outside the transaction");
assert.match(reissueRoute, /rpc\("reissue_batch_codes"/, "re-issue must go through the transactional RPC");
assert.match(reissueRoute, /p_expected_generation/, "re-issue must send the expected generation");
assert.match(reissueRoute, /stale_generation/, "re-issue must surface a stale generation distinctly");
assert.doesNotMatch(reissueRoute, /\.update\(/, "re-issue must never update tags outside the transaction");
assert.doesNotMatch(
  `${createRoute}${reissueRoute}`,
  /activation_code_hash:\s*(code|hash)/,
  "routes must pass hashes through, never plaintext codes",
);

const migration = readSource("supabase/migrations/20261117000100_batch_transactions.sql");
assert.match(migration, /security definer/, "the RPCs must be SECURITY DEFINER");
assert.match(migration, /set search_path = public, pg_temp/, "SECURITY DEFINER must pin search_path");
assert.match(migration, /revoke all on function public\.create_production_batch[\s\S]*?from public, anon, authenticated;/);
assert.match(migration, /revoke all on function public\.reissue_batch_codes[\s\S]*?from public, anon, authenticated;/);
assert.match(migration, /grant execute on function public\.create_production_batch\(text, uuid, jsonb\) to service_role;/);
assert.match(migration, /grant execute on function public\.reissue_batch_codes\(uuid, integer, jsonb\) to service_role;/);
assert.match(migration, /add column if not exists code_generation integer not null default 0/);
assert.match(migration, /drop function if exists public\.reissue_batch_codes\(uuid, jsonb\)/);
assert.match(migration, /p_expected_generation integer/);
assert.match(migration, /'error', 'stale_generation'/, "stale generations must be refused with a machine-readable error");
assert.match(migration, /set code_generation = code_generation \+ 1/, "a successful re-issue must bump the generation");
assert.match(migration, /for update/, "re-issue must lock rows before writing");
assert.match(migration, /raise exception 're-issue updated %/, "a partial re-issue must raise so it rolls back");

console.log("logic and seed-guard tests passed");
