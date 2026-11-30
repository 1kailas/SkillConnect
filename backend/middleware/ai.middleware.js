import { getSettings } from '../services/settings.service.js';

export const requireAIAssistant = (req, res, next) => {
  try {
    const settings = getSettings();
    if (!settings.enableAIAssistant) {
      return res.status(503).json({
        success: false,
        message: 'The AI assistant is currently disabled by the platform administrator'
      });
    }
    next();
  } catch (error) {
    next(error);
  }
};

export default requireAIAssistant;
