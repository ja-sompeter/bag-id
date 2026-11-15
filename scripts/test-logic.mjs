#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generateActivationCode, generateToken, hashActivationCode, normalizeActivationCode } from "../lib/tokens.ts";
import { toCsv } from "../lib/csv.ts";
import { safeNext } from "../lib/forms.ts";

const tokens = Array.from({ length: 2000 }, generateToken);
assert.equal(new Set(tokens).size, tokens.length, "tokens must be unique");
assert.ok(tokens.every((token) => /^[A-Za-z0-9]{14}$/.test(token)), "tokens must be 14 alphanumeric chars");

const codes = Array.from({ length: 500 }, generateActivationCode);
assert.ok(codes.every((code) => /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{2}$/.test(code)), "code format");
assert.equal(normalizeActivationCode(" ab-cd ef "), "ABCDEF");
assert.equal(hashActivationCode("ab-cd ef"), hashActivationCode("ABCD-EF"), "normalized hash");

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

const seedScript = join(dirname(fileURLToPath(import.meta.url)), "seed-demo.mjs");
function runSeed(overrides) {
  const result = spawnSync(process.execPath, [seedScript], {
    env: { ...process.env, ...overrides },
    encoding: "utf8",
    timeout: 10000,
  });
  assert.equal(result.error, undefined, "seed guard test must not time out");
  return result;
}

const productionSeed = runSeed({ NODE_ENV: "production", ALLOW_DEMO_SEED: "1" });
assert.equal(productionSeed.status, 1, "production seed must exit non-zero");
assert.match(productionSeed.stderr, /production/i, "production seed must explain why it refused");

// The production project must be refused by URL, not only by NODE_ENV, because
// `npm run seed` runs with NODE_ENV unset.
const productionUrlSeed = runSeed({
  NODE_ENV: "development",
  ALLOW_DEMO_SEED: "1",
  NEXT_PUBLIC_SUPABASE_URL: "https://specrotehblwkvhagsrq.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "unused-because-the-url-guard-runs-first",
});
assert.equal(productionUrlSeed.status, 1, "production URL seed must exit non-zero");
assert.match(productionUrlSeed.stderr, /production Supabase project/, "URL guard must explain why it refused");

const unconfirmedSeed = runSeed({ NODE_ENV: "development", ALLOW_DEMO_SEED: "0" });
assert.equal(unconfirmedSeed.status, 1, "unconfirmed seed must exit non-zero");
assert.match(unconfirmedSeed.stderr, /ALLOW_DEMO_SEED=1/, "unconfirmed seed must explain the confirmation");

console.log("logic and seed-guard tests passed");
