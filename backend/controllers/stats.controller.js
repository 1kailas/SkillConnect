import Worker from '../models/Worker.model.js';
import Employer from '../models/Employer.model.js';
import Job from '../models/Job.model.js';
import { getDB } from '../database/sqlite.js';

export const getPublicStats = async (req, res, next) => {
  try {
    const [workers, employers, completedJobs, reviewStats] = await Promise.all([
      Worker.countDocuments(),
      Employer.countDocuments(),
      Job.countDocuments({ status: 'completed' }),
      Promise.resolve(getDB().prepare('SELECT COUNT(*) AS count, AVG(rating) AS average FROM reviews').get())
    ]);

    const reviews = Number(reviewStats?.count) || 0;
    const averageRating = Math.round((Number(reviewStats?.average) || 0) * 10) / 10;

    res.status(200).json({
      success: true,
      data: {
        workers,
        employers,
        completedJobs,
        reviews,
        averageRating
      }
    });
  } catch (error) {
    next(error);
  }
};
