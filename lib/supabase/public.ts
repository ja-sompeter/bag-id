import { createClient } from "@supabase/supabase-js";
import { env, isSupabaseConfigured } from "@/lib/env";
import type { PublicProfile } from "@/lib/types";

/**
 * Reads a public profile through the get_public_profile SQL function.
 * The function only returns fields the owner made public, so the anon key
 * cannot be used to enumerate private columns or other customers' data.
 */
export async function getPublicProfile(token: string): Promise<PublicProfile | null> {
  if (!isSupabaseConfigured() || !/^[A-Za-z0-9]{8,64}$/.test(token)) return null;

  const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.rpc("get_public_profile", { p_token: token });
  if (error) {
    console.error("get_public_profile failed", { code: error.code, message: error.message });
    return null;
  }
  return (data as PublicProfile | null) ?? null;
}
