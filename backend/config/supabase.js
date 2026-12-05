const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

let supabaseClient = null;

/**
 * Returns a singleton server-side Supabase client configured with the Service Role Key.
 * Throws a clear error if required Supabase environment variables are missing.
 */
function getSupabaseClient() {
  if (supabaseClient) {
    return supabaseClient;
  }

  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error(
      'Supabase configuration missing. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
    );
  }

  supabaseClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return supabaseClient;
}

/**
 * Checks if Supabase credentials are configured without throwing.
 */
function isSupabaseConfigured() {
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

module.exports = {
  getSupabaseClient,
  isSupabaseConfigured,
};
