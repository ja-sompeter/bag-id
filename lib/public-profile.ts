import { cache } from "react";
import { getPublicProfile } from "@/lib/supabase/public";

/** Deduplicates the profile query between generateMetadata and the page render. */
export const loadPublicProfile = cache(getPublicProfile);
