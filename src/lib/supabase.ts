import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";

const { url, key } = getSupabaseEnv();

export const supabase = createClient(url, key);
