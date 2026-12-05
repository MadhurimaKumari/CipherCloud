const { getSupabaseClient, isSupabaseConfigured } = require('../config/supabase');
const env = require('../config/env');

/**
 * GET /api/health
 * Verifies API availability and optionally checks Supabase PostgreSQL connectivity.
 */
async function getHealth(_req, res) {
  const masterKeyConfigured = /^[0-9a-fA-F]{64}$/.test((env.encryptionMasterKey || '').trim());
  const supabaseConfigured = isSupabaseConfigured();

  let databaseReachable = false;
  if (supabaseConfigured) {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.from('files').select('id').limit(1);
      databaseReachable = !error;
    } catch {
      databaseReachable = false;
    }
  }

  const healthy = masterKeyConfigured && supabaseConfigured && databaseReachable;

  res.status(healthy ? 200 : 503).json({
    success: true,
    status: healthy ? 'healthy' : 'degraded',
    service: 'CipherCloud API',
    timestamp: new Date().toISOString(),
    checks: {
      api: 'up',
      encryptionMasterKey: masterKeyConfigured ? 'configured' : 'missing_or_invalid',
      supabaseCredentials: supabaseConfigured ? 'configured' : 'missing',
      supabaseDatabase: databaseReachable ? 'connected' : 'unreachable',
    },
    mode: 'single-user-educational-demo',
  });
}

module.exports = {
  getHealth,
};
