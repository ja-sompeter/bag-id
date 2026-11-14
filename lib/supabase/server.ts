import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { assertSupabase, env } from "@/lib/env";

/** Cookie-bound Supabase client: every query runs as the signed-in user under RLS. */
export async function createClient() {
  assertSupabase();
  const store = await cookies();

  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return store.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components cannot set cookies; middleware refreshes the session instead.
        }
      },
    },
  });
}
