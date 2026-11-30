const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const cleanString = (value) => value.replace(/\0/g, '');

const sanitizeInPlace = (target, depth = 0, seen = new WeakSet()) => {
  if (!target || typeof target !== 'object' || depth > 20) return target;
  if (seen.has(target)) return target;
  seen.add(target);

  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i++) {
      if (typeof target[i] === 'string') {
        target[i] = cleanString(target[i]);
      } else if (target[i] && typeof target[i] === 'object') {
        sanitizeInPlace(target[i], depth + 1, seen);
      }
    }
    return target;
  }

  for (const key of Object.keys(target)) {
    if (FORBIDDEN_KEYS.has(key)) {
      try {
        delete target[key];
      } catch (_error) {
        // Ignore read-only properties
      }
      continue;
    }

    const value = target[key];
    if (typeof value === 'string') {
      target[key] = cleanString(value);
    } else if (value && typeof value === 'object') {
      sanitizeInPlace(value, depth + 1, seen);
    }
  }

  return target;
};

/**
 * Strips prototype-pollution keys and null bytes from user controlled input.
 * Applied to body, query and route params before controllers run.
 * Values are mutated in place to avoid replacing Express's query/params getters.
 */
export const sanitizeRequest = (req, res, next) => {
  try {
    if (req.body && typeof req.body === 'object') {
      sanitizeInPlace(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      sanitizeInPlace(req.query);
    }
    if (req.params && typeof req.params === 'object') {
      sanitizeInPlace(req.params);
    }
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: 'Invalid request payload'
    });
  }

  next();
};

export default sanitizeRequest;
