const activityService = require('../services/activityService');

/**
 * GET /api/activities
 * Returns chronological audit log entries from Supabase PostgreSQL.
 */
async function getActivities(req, res, next) {
  try {
    const { operation_type: operationType, status, search, limit } = req.query;
    const activities = await activityService.listActivities({
      operationType,
      status,
      search,
      limit,
    });

    res.json({
      success: true,
      data: activities,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getActivities,
};
