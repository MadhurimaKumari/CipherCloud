const AppError = require('../utils/AppError');
const { isValidUuid } = require('../utils/fileValidation');

/**
 * Validates that route param `:id` is a valid UUID before hitting controllers/DB.
 */
function validateUuidParam(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!isValidUuid(value)) {
      return next(new AppError(`Invalid ${paramName} parameter. Expected UUID.`, 400, 'INVALID_ID'));
    }
    return next();
  };
}

module.exports = {
  validateUuidParam,
};
