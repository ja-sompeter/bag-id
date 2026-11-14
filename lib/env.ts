const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const rawAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const env = {
  supabaseUrl: rawUrl.replace(/\/$/, ""),
  supabaseAnonKey: rawAnonKey,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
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
    env.supabaseAnonKey.length > 20 &&
    !env.supabaseAnonKey.includes("your-anon-key")
  );
}

export function assertSupabase(): void {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase is not configured. Copy .env.example to .env.local and set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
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
