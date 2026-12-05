const { getSupabaseClient } = require('../config/supabase');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

/**
 * Records an audit log entry in the Supabase PostgreSQL `activities` table.
 * Fails gracefully with a server log if Supabase is temporarily unreachable during error reporting.
 */
async function recordActivity({
  fileId = null,
  fileName,
  operationType,
  status,
  durationMs = null,
  details = null,
  ownerScope = env.demoOwnerScope,
}) {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('activities')
      .insert({
        file_id: fileId,
        owner_scope: ownerScope,
        file_name: fileName || 'unknown',
        operation_type: operationType,
        status,
        duration_ms: durationMs,
        details,
      })
      .select()
      .single();

    if (error) {
      logger.warn('Failed to persist activity log', {
        operationType,
        status,
        error: error.message,
      });
      return null;
    }

    return data;
  } catch (err) {
    logger.warn('Activity logging error', {
      operationType,
      status,
      error: err.message,
    });
    return null;
  }
}

/**
 * Fetches activity logs from Supabase PostgreSQL with optional filters.
 */
async function listActivities({ operationType, status, search, limit = 100 } = {}) {
  const supabase = getSupabaseClient();

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 250);

  let query = supabase
    .from('activities')
    .select('id, file_id, file_name, operation_type, status, duration_ms, details, created_at')
    .eq('owner_scope', env.demoOwnerScope)
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (operationType && operationType !== 'ALL') {
    query = query.eq('operation_type', operationType);
  }

  if (status && status !== 'ALL') {
    query = query.eq('status', status);
  }

  if (search && search.trim()) {
    query = query.ilike('file_name', `%${search.trim()}%`);
  }

  const { data, error } = await query;

  if (error) {
    throw new AppError(
      `Failed to fetch activity history: ${error.message}`,
      502,
      'ACTIVITIES_FETCH_FAILED'
    );
  }

  return data || [];
}

module.exports = {
  recordActivity,
  listActivities,
};
