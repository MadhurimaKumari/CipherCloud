const fileService = require('../services/fileService');

/**
 * GET /api/dashboard/stats
 * Returns aggregated dashboard metrics, recent activities, and crypto performance series.
 */
async function getDashboardStats(_req, res, next) {
  try {
    const stats = await fileService.getDashboardStats();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDashboardStats,
};
