import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { assertServiceRole, env } from "@/lib/env";

/**
 * Service-role client. Bypasses RLS, so it is only used in server actions,
 * route handlers and server components for operations RLS cannot express:
 * tag activation, admin tools, public contact submissions and storage cleanup.
 */
export function createAdminClient() {
  assertServiceRole();
  return createSupabaseClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(env.serviceRoleKey && env.serviceRoleKey.length > 20);
}
