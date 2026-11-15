#!/usr/bin/env node
/**
 * Read-only readiness check for the configured Supabase project.
 * Uses the publishable key only for public checks; the service key, when
 * present, is used solely for the bucket metadata check and is never printed.
 *
 *   node --env-file=.env.local scripts/check-supabase.mjs
 */

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  process.exit(1);
}

const publicHeaders = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
};

let failed = false;

async function check(label, path, expected, headers = publicHeaders) {
  try {
    const response = await fetch(`${url}${path}`, { headers });
    const body = await response.text();
    const allowed = Array.isArray(expected) ? expected : [expected];
    const ok = allowed.includes(response.status);
    if (!ok) failed = true;
    console.log(
      `${ok ? "OK  " : "FAIL"} ${label}: HTTP ${response.status}${ok ? "" : ` — ${body.slice(0, 180)}`}`,
    );
    return ok;
  } catch (error) {
    failed = true;
    console.log(`FAIL ${label}: ${error.message}`);
    return false;
  }
}

console.log(`Project: ${url}`);

// Auth should be reachable with the publishable key.
await check("Auth service", "/auth/v1/health", 200);

// These tables are private. Anonymous SELECT must be denied: 200 is a failure.
await check("profiles protected from anon", "/rest/v1/profiles?select=id&limit=1", [401, 403]);
await check("tags protected from anon", "/rest/v1/tags?select=id&limit=1", [401, 403]);

// A nonexistent token must return HTTP 200 with JSON null. This proves the
// public-profile function exists without granting anonymous table access.
try {
  const response = await fetch(`${url}/rest/v1/rpc/get_public_profile`, {
    method: "POST",
    headers: publicHeaders,
    body: JSON.stringify({ p_token: "check-nonexistent" }),
  });
  const body = await response.text();
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    data = undefined;
  }
  const ok = response.status === 200 && data === null;
  if (!ok) failed = true;
  console.log(
    `${ok ? "OK  " : "FAIL"} get_public_profile RPC: HTTP ${response.status} — ${body.slice(0, 120)}`,
  );
} catch (error) {
  failed = true;
  console.log(`FAIL get_public_profile RPC: ${error.message}`);
}

// Bucket metadata requires privileged access. Skip rather than report a false
// failure when no service key is configured.
if (!serviceKey) {
  console.log("SKIP media bucket: SUPABASE_SERVICE_ROLE_KEY is not configured");
} else {
  await check("media bucket", "/storage/v1/bucket/media", 200, {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
  });
}

if (failed) {
  console.log("\nReadiness checks failed.");
  process.exit(1);
}

console.log("\nReadiness checks passed.");
