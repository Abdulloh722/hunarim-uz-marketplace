import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { clientEnv } from '../config/env';

// Strict isolation & validation guard powered by src/config/env.ts.
export const isSupabaseConfigured = clientEnv.isSupabaseConfigured;

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!clientEnv.isSupabaseConfigured || !clientEnv.supabaseUrl || !clientEnv.supabaseAnonKey) {
    return null;
  }
  if (!clientInstance) {
    clientInstance = createClient(clientEnv.supabaseUrl, clientEnv.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return clientInstance;
}
