import { getDB } from '../database/sqlite.js';

export const DEFAULT_SETTINGS = {
  siteName: 'SkillConnect Kerala',
  supportEmail: 'support@skillconnect.kerala.gov.in',
  commissionRate: 5,
  maxDailyApplications: 10,
  requireCertificateVerification: true,
  enableAIAssistant: true,
  activeDistricts: [
    'Ernakulam', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur', 'Kollam',
    'Palakkad', 'Alappuzha', 'Kannur', 'Kottayam', 'Malappuram'
  ]
};

const SETTINGS_KEY = 'platform';

const clampNumber = (value, min, max, fallback) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

export const getSettings = () => {
  const db = getDB();
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(SETTINGS_KEY);
  if (!row?.value) return { ...DEFAULT_SETTINGS };

  try {
    const parsed = JSON.parse(row.value);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      activeDistricts: Array.isArray(parsed.activeDistricts)
        ? parsed.activeDistricts
        : DEFAULT_SETTINGS.activeDistricts
    };
  } catch (error) {
    console.error('Failed to parse stored platform settings, using defaults.');
    return { ...DEFAULT_SETTINGS };
  }
};

export const updateSettings = (updates = {}) => {
  const current = getSettings();
  const next = { ...current };

  if (updates.siteName !== undefined) {
    const siteName = String(updates.siteName).trim();
    if (!siteName || siteName.length > 100) {
      const error = new Error('Site name must be between 1 and 100 characters');
      error.statusCode = 400;
      throw error;
    }
    next.siteName = siteName;
  }

  if (updates.supportEmail !== undefined) {
    const supportEmail = String(updates.supportEmail).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
      const error = new Error('Please provide a valid support email address');
      error.statusCode = 400;
      throw error;
    }
    next.supportEmail = supportEmail;
  }

  if (updates.commissionRate !== undefined) {
    next.commissionRate = clampNumber(updates.commissionRate, 0, 50, current.commissionRate);
  }

  if (updates.maxDailyApplications !== undefined) {
    next.maxDailyApplications = Math.round(
      clampNumber(updates.maxDailyApplications, 1, 100, current.maxDailyApplications)
    );
  }

  if (updates.requireCertificateVerification !== undefined) {
    next.requireCertificateVerification = Boolean(updates.requireCertificateVerification);
  }

  if (updates.enableAIAssistant !== undefined) {
    next.enableAIAssistant = Boolean(updates.enableAIAssistant);
  }

  if (updates.activeDistricts !== undefined) {
    if (!Array.isArray(updates.activeDistricts)) {
      const error = new Error('Active districts must be an array');
      error.statusCode = 400;
      throw error;
    }
    next.activeDistricts = updates.activeDistricts
      .map((district) => String(district).trim())
      .filter(Boolean)
      .slice(0, 20);
  }

  const db = getDB();
  db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at
  `).run(SETTINGS_KEY, JSON.stringify(next), new Date().toISOString());

  return next;
};

export default { getSettings, updateSettings, DEFAULT_SETTINGS };
