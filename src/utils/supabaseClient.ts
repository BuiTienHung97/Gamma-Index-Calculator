import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface QaHistoryRecord {
  id: string;
  user_id: string;
  created_at: string;
  ref_label: string;
  eval_label: string;
  criteria: string;
  pass_rate: number;
  gamma_mean: number;
  gamma_max: number;
  n_total: number;
  n_pass: number;
  notes: string | null;
}
