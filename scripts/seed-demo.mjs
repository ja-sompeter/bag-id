/**
 * Development demo data for BAG ID. Creates fictional customers only.
 *
 *   ALLOW_DEMO_SEED=1 npm run seed            (local / .env.local)
 *   ALLOW_DEMO_SEED=1 npm run seed:staging    (staging / .env.staging.local)
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the env
 * file the command loads. Refuses the production project URL and NODE_ENV or
 * VERCEL_ENV production. Demo accounts get random passwords that are never
 * printed. Safe to re-run: demo tags for the demo tokens are replaced.
 */
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { hashActivationCode } from "../lib/tokens.ts";
import { assertActivationPeppers, usesProductionSupabaseProject } from "../lib/production-env.ts";

if (
  process.env.NODE_ENV === "production" ||
  process.env.VERCEL_ENV === "production" ||
  process.env.NEXT_PUBLIC_APP_ENV === "production"
) {
  console.error("Refusing to seed demo data: NODE_ENV, VERCEL_ENV or NEXT_PUBLIC_APP_ENV is production.");
  process.exit(1);
}

if (process.env.ALLOW_DEMO_SEED !== "1") {
  console.error("Refusing to seed demo data: set ALLOW_DEMO_SEED=1 to confirm.");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in the active env file");
  process.exit(1);
}

// NODE_ENV is unset for `node --env-file=.env.local scripts/seed-demo.mjs`, so the
// guard above misses the real production project. The ref is public (it ships in
// the browser bundle), so refuse it by name: demo data belongs in staging only.
if (usesProductionSupabaseProject(url)) {
  console.error("Refusing to seed demo data: that URL is the production Supabase project.");
  process.exit(1);
}

// The seed uses the same resolver and hashing as the app, so a demo tag is always
// claimable with the pepper this environment actually uses. There is no fallback.
let activationPepper;
try {
  [activationPepper] = assertActivationPeppers({
    appEnv: "development",
    supabaseUrl: url,
    pepper: process.env.ACTIVATION_PEPPER,
    previous: process.env.ACTIVATION_PEPPER_PREVIOUS,
  });
} catch (error) {
  console.error(`Refusing to seed demo data: ${error.message}`);
  process.exit(1);
}

console.log(`Seeding target: ${new URL(url).host}\n`);

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const DEMO_CODE = "BAGID-DEMO-2026";

function randomDemoPassword() {
  return randomBytes(32).toString("base64url");
}

const people = [
  {
    email: "peter@bagid.example",
    full_name: "Peter Novák",
    phone: "+421 900 111 222",
    alt_contact: "WhatsApp on the same number",
    token: "K7mPq2Xr9TaB",
    luggage: {
      luggage_name: "Black Samsonite suitcase",
      luggage_type: "suitcase",
      brand: "Samsonite",
      colour: "Black",
      size: "Medium, 68 cm",
      description:
        "Hard-shell black suitcase with four spinner wheels, a small airport sticker on the side and a red ribbon on the handle.",
      distinguishing_features:
        "Red ribbon tied to the top handle. Grey luggage strap around the middle with initials P.N.",
      departure_city: "Vienna",
      departure_country: "Austria",
      destination_city: "Barcelona",
      destination_country: "Spain",
      airline: "Austrian Airlines",
      flight_number: "OS391",
      departure_date: "2026-06-12",
      return_date: "2026-06-21",
      travel_notes: "Travelling with family.",
    },
    privacy: {
      show_owner_name: true,
      show_email: false,
      show_phone: false,
      show_alt_contact: true,
      allow_contact_form: true,
    },
  },
  {
    email: "lucia@bagid.example",
    full_name: "Lucia Kováčová",
    phone: "+421 900 333 444",
    alt_contact: null,
    token: "W4nBv8Lz3QcD",
    luggage: {
      luggage_name: "Green Osprey backpack",
      luggage_type: "backpack",
      brand: "Osprey",
      colour: "Forest green",
      size: "40 litres",
      description:
        "Green hiking backpack with a rain cover in the bottom pocket and a small yellow patch on the lid.",
      distinguishing_features: "Yellow patch on the lid, carabiner on the left shoulder strap.",
      departure_city: "Bratislava",
      departure_country: "Slovakia",
      destination_city: "Lisbon",
      destination_country: "Portugal",
      airline: "TAP Air Portugal",
      flight_number: "TP1235",
      departure_date: "2026-07-03",
      return_date: "2026-07-18",
      travel_notes: null,
    },
    privacy: {
      show_owner_name: true,
      show_email: false,
      show_phone: true,
      show_alt_contact: false,
      allow_contact_form: true,
    },
  },
];

async function ensureUser(email, fullName) {
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password: randomDemoPassword(),
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (!error) return created.user;

  const { data: list, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw listError;
  const existing = list.users.find((user) => user.email === email);
  if (!existing) throw error;
  return existing;
}

async function main() {
  const demoUsers = {};

  for (const person of people) {
    const user = await ensureUser(person.email, person.full_name);
    demoUsers[person.email] = user;

    const { error } = await admin
      .from("profiles")
      .upsert(
        { id: user.id, full_name: person.full_name, phone: person.phone, alt_contact: person.alt_contact },
        { onConflict: "id" },
      );
    if (error) throw error;
  }

  const adminUser = await ensureUser("admin@bagid.example", "BAG ID Admin");
  const { error: adminProfileError } = await admin
    .from("profiles")
    .upsert({ id: adminUser.id, full_name: "BAG ID Admin", is_admin: true }, { onConflict: "id" });
  if (adminProfileError) throw adminProfileError;

  // Remove previous demo tags (cascades to luggage, privacy and messages).
  const demoTokens = [...people.map((person) => person.token), "R6tYs3Hd8VfE"];
  const { error: cleanupError } = await admin.from("tags").delete().in("token", demoTokens);
  if (cleanupError) throw cleanupError;

  for (const person of people) {
    const owner = demoUsers[person.email];

    const { data: tag, error: tagError } = await admin
      .from("tags")
      .insert({
        token: person.token,
        owner_id: owner.id,
        status: "active",
        activated_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (tagError) throw tagError;

    const { data: luggage, error: luggageError } = await admin
      .from("luggage_profiles")
      .insert({ ...person.luggage, tag_id: tag.id, owner_id: owner.id })
      .select("id")
      .single();
    if (luggageError) throw luggageError;

    const { error: privacyError } = await admin
      .from("privacy_settings")
      .insert({ ...person.privacy, luggage_profile_id: luggage.id });
    if (privacyError) throw privacyError;
  }

  // Shared implementation (lib/tokens.ts): normalization and HMAC cannot drift from the
  // activation form. The production and project guards above already refused to run here.
  const codeHash = hashActivationCode(DEMO_CODE, activationPepper);
  const expires = new Date();
  expires.setFullYear(expires.getFullYear() + 2);

  const { error: unassignedError } = await admin.from("tags").insert({
    token: "R6tYs3Hd8VfE",
    status: "unassigned",
    activation_code_hash: codeHash,
    activation_expires_at: expires.toISOString(),
  });
  if (unassignedError) throw unassignedError;

  console.log("Demo data ready.\n");
  console.log("Profiles (random passwords were generated and are not printed):");
  console.log(`  peter@bagid.example   ->  /b/${people[0].token}`);
  console.log(`  lucia@bagid.example   ->  /b/${people[1].token}`);
  console.log("  admin@bagid.example   (admin; reset its password in Supabase Auth to sign in)");
  console.log("Unassigned demo tag token: R6tYs3Hd8VfE (activation code is not printed).");
}

main().catch((error) => {
  console.error("Seed failed:", error.message ?? error);
  process.exit(1);
});
