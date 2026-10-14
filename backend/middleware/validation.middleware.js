/**
 * Middleware to validate ID parameters
 * Prevents invalid ID errors that could crash the server
 * @param {string} paramName - The name of the route parameter to validate (default: 'id')
 */
const isValidId = (id) => {
  if (!id || typeof id !== 'string') return false;
  // 24-character hex ID (MongoDB ObjectId format) or standard UUID / alphanumeric string
  return /^[a-fA-F0-9]{24}$/.test(id) || /^[0-9a-fA-F-]{36}$/.test(id) || /^[a-zA-Z0-9_-]{1,64}$/.test(id);
};

export const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: `${paramName} parameter is required`
      });
    }

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} format`
      });
    }

    next();
  };
};

/**
 * Middleware to validate multiple ID parameters
 * @param {Array<string>} paramNames - Array of parameter names to validate
 */
export const validateObjectIds = (...paramNames) => {
  return (req, res, next) => {
    for (const paramName of paramNames) {
      const id = req.params[paramName];
      
      if (id && !isValidId(id)) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${paramName} format`
        });
      }
    }
    
    next();
  };
};

/**
 * Middleware to validate ID in request body
 * @param {string} fieldName - The field name in req.body to validate
 */
export const validateBodyObjectId = (fieldName) => {
  return (req, res, next) => {
    const id = req.body[fieldName];
    
    if (id && !isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${fieldName} format`
      });
    }

    next();
  };
};

/**
 * Middleware to sanitize pagination parameters
 * Ensures page and limit are positive integers within safe ranges
 */
export const sanitizePagination = (req, res, next) => {
  const { page, limit } = req.query;

  // Sanitize page number
  if (page) {
    const pageNum = parseInt(page);
    req.query.page = (pageNum > 0 && pageNum <= 1000) ? pageNum : 1;
  }

  // Sanitize limit
  if (limit) {
    const limitNum = parseInt(limit);
    req.query.limit = (limitNum > 0 && limitNum <= 100) ? limitNum : 12;
  }

  next();
};

/**
 * Middleware to sanitize sort parameters
 * Prevents injection through sort parameters
 */
export const sanitizeSort = (req, res, next) => {
  const { sortBy } = req.query;

  if (sortBy && typeof sortBy === 'string') {
    // Only allow alphanumeric characters, hyphens, and dots
    const sanitized = sortBy.replace(/[^a-zA-Z0-9.-]/g, '');
    req.query.sortBy = sanitized.substring(0, 50); // Limit length
  }

  next();
};
