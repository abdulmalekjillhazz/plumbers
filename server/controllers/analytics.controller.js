import Review from '../models/Review.js';
import ReviewRequest from '../models/ReviewRequest.js';
import Subscription from '../models/Subscription.js';
import Location from '../models/Location.js';
import GoogleToken from '../models/GoogleToken.js';

export const getAnalytics = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;

    const [
      totalReviews,
      unansweredCount,
      ratingDistribution,
      responseStats,
      monthlyTrend,
      totalRequests,
      completedRequests,
      sub,
      activeLocation,
      tokenDoc,
    ] = await Promise.all([
      Review.countDocuments({ organizationId: orgId }),
      Review.countDocuments({ organizationId: orgId, responseStatus: 'unanswered' }),
      Review.aggregate([
        { $match: { organizationId: orgId } },
        { $group: { _id: '$rating', count: { $sum: 1 } } },
        { $sort: { _id: -1 } },
      ]),
      Review.aggregate([
        { $match: { organizationId: orgId } },
        {
          $group: {
            _id: null,
            avgRating: { $avg: '$rating' },
            responded: { $sum: { $cond: [{ $eq: ['$responseStatus', 'responded'] }, 1, 0] } },
            total: { $sum: 1 },
          },
        },
      ]),
      Review.aggregate([
        { $match: { organizationId: orgId } },
        {
          $group: {
            _id: {
              year: { $year: '$reviewDate' },
              month: { $month: '$reviewDate' },
            },
            count: { $sum: 1 },
            avgRating: { $avg: '$rating' },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
        { $limit: 12 },
      ]),
      ReviewRequest.countDocuments({ organization: orgId }),
      ReviewRequest.countDocuments({ organization: orgId, status: 'completed' }),
      Subscription.findOne({ organizationId: orgId }),
      Location.findOne({ organizationId: orgId, active: true }),
      GoogleToken.findOne({ organizationId: orgId }),
    ]);

    const stats = responseStats[0] || { avgRating: 0, responded: 0, total: 0 };
    const responseRate = stats.total > 0 ? Math.round((stats.responded / stats.total) * 100) : 0;

    const ratingMap = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    ratingDistribution.forEach((r) => {
      if (r._id >= 1 && r._id <= 5) {
        ratingMap[r._id] = r.count;
      }
    });

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const trend = monthlyTrend.map((t) => ({
      month: months[t._id.month - 1],
      year: t._id.year,
      count: t.count,
      avgRating: Math.round((t.avgRating || 0) * 10) / 10,
    }));

    res.json({
      success: true,
      data: {
        totalReviews,
        unansweredCount,
        averageRating: Math.round((stats.avgRating || 0) * 10) / 10,
        responseRate,
        ratingDistribution: ratingMap,
        monthlyTrend: trend,
        totalRequests,
        completedRequests,
        conversionRate: totalRequests > 0 ? Math.round((completedRequests / totalRequests) * 100) : 0,
        aiResponsesGenerated: sub?.aiResponseUsageThisMonth || 0,
        responsesPublished: stats.responded,
        syncStatus: {
          googleConnected: Boolean(tokenDoc && tokenDoc.status === 'connected'),
          lastSyncedAt: activeLocation?.lastSyncedAt || null,
          lastSyncStatus: activeLocation?.lastSyncStatus || 'idle',
          lastSyncError: activeLocation?.lastSyncError || null,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};
