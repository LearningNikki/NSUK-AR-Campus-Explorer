import { createClient } from '@supabase/supabase-js';

// These are public frontend configuration values. Supabase publishable keys are
// designed to be used in browsers; database access is protected by RLS policies.
// Never place a service-role or secret key in this file.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://mtyovvvjynksnwhblstn.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_f1zOM28m5ZW7X0GzKQ83nA_6rYaCFTz';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
