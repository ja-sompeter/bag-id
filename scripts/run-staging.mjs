#!/usr/bin/env node
/**
 * Runs the Next.js dev server against the staging Supabase project.
 *
 *   npm run dev:staging
 *   npm run dev:staging -- --port 3001
 *
 * .env.staging.local is loaded into process.env *before* Next starts. Next loads
 * .env.local on every run but never overrides a variable that is already set, so
 * staging values win. Every other key defined in .env.local is blanked (set to
 * "") for this process only, so production-only settings such as RESEND_API_KEY
 * or PRODUCTION_API_KEY can never leak into a staging session. Nothing is read
 * from, written to or printed about the production project except its public URL,
 * which is compared so staging cannot silently point at production.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const stagingFile = path.join(root, ".env.staging.local");
const productionFile = path.join(root, ".env.local");
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");

const REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SITE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CONTACT_IP_SALT",
];

/** Minimal .env parser (KEY=VALUE, optional quotes, export prefix, comments). */
function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = match[1];
    let value = match[2].trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'" || quote === "`") && value.endsWith(quote)) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "");
    }
    values[key] = value;
  }
  return values;
}

function readEnv(file) {
  return existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
}

function fail(message) {
  console.error(`\nStaging not started: ${message}\n`);
  process.exit(1);
}

if (!existsSync(stagingFile)) {
  fail(`.env.staging.local is missing. Create it from the template in the repository root.`);
}
if (!existsSync(nextBin)) fail("Next.js is not installed. Run npm install first.");

const staging = readEnv(stagingFile);
const production = readEnv(productionFile);

const unfilled = REQUIRED.filter((key) => {
  const value = (staging[key] ?? "").trim();
  if (!value || /^(your-|change-me|<)/.test(value)) return true;
  return key === "NEXT_PUBLIC_SUPABASE_URL" && value.includes("your-");
});
if (unfilled.length > 0) {
  fail(`fill in these values in .env.staging.local first:\n  ${unfilled.join("\n  ")}`);
}

const supabaseUrl = staging.NEXT_PUBLIC_SUPABASE_URL.trim().replace(/\/$/, "");
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl)) {
  fail("NEXT_PUBLIC_SUPABASE_URL must look like https://<project-ref>.supabase.co");
}
if (staging.SUPABASE_SERVICE_ROLE_KEY.length < 20) {
  fail("SUPABASE_SERVICE_ROLE_KEY is too short to be a staging service-role key.");
}
if (production.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "") === supabaseUrl) {
  fail("NEXT_PUBLIC_SUPABASE_URL in .env.staging.local is the production project from .env.local.");
}
if (production.SUPABASE_SERVICE_ROLE_KEY && production.SUPABASE_SERVICE_ROLE_KEY === staging.SUPABASE_SERVICE_ROLE_KEY) {
  fail("SUPABASE_SERVICE_ROLE_KEY in .env.staging.local is the production key from .env.local.");
}

const siteUrl = staging.NEXT_PUBLIC_SITE_URL.trim().replace(/\/$/, "");
let site;
try {
  site = new URL(siteUrl);
} catch {
  fail("NEXT_PUBLIC_SITE_URL must be an absolute URL such as http://localhost:3001");
}
if (site.hostname === "bagid.sk" || site.hostname === "www.bagid.sk") {
  fail("NEXT_PUBLIC_SITE_URL points at the production site. Use a staging or localhost URL.");
}

const env = { ...process.env };
for (const key of Object.keys(production)) {
  if (!(key in staging)) env[key] = "";
}
Object.assign(env, staging);
// Visible marker so the app, logs and pages can tell staging from production.
env.NEXT_PUBLIC_APP_ENV = "staging";
env.APP_ENV = "staging";
// env.ts falls back with ??, so keep the non-secret default from collapsing to "".
if (!env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET) env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET = "media";

const flags = process.argv.slice(2);
const hasPortFlag = flags.some((flag) => flag === "-p" || flag.startsWith("--port"));
const devArgs = ["dev", ...flags];
if (!hasPortFlag) devArgs.push("--port", site.port || "3001");

console.log(`BAG ID staging`);
console.log(`  Supabase: ${new URL(supabaseUrl).host}`);
console.log(`  Site URL: ${siteUrl}`);
console.log(`  Mode:     staging (values from .env.local are blanked for this run)`);
console.log(`  Command:  next ${devArgs.join(" ")}`);
console.log(`  Note:     Next may list .env.local under "Environments"; its values are blanked\n`);

const child = spawn(process.execPath, [nextBin, ...devArgs], { cwd: root, env, stdio: "inherit" });
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
