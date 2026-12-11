const ApiError = require('../utils/ApiError');

function requireFields(fields) {
  return (req, res, next) => {
    const missing = [];
    for (const field of fields) {
      const value = req.body[field];
      if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
        missing.push(field);
      }
    }
    if (missing.length > 0) {
      return next(
        new ApiError(400, `Missing required field(s): ${missing.join(', ')}`, { missing })
      );
    }
    return next();
  };
}

module.exports = { requireFields };
