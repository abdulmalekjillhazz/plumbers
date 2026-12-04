import mongoose from 'mongoose';
import UsageLog from '../models/UsageLog.js';

/**
 * Records an accounting/metering event without throwing on transient logging failures.
 */
export const recordUsage = async ({
  organizationId = null,
  userId = null,
  eventType,
  units = 1,
  meta = {},
}) => {
  try {
    await UsageLog.create({
      organizationId: organizationId || null,
      userId: userId || null,
      eventType,
      units,
      meta,
    });
  } catch (err) {
    console.warn('[Usage Accounting Warning]:', err.message);
  }
};

/**
 * Returns aggregated usage totals for a tenant organization or individual user.
 */
export const getUsageSummary = async ({ organizationId = null, userId = null, days = 30 }) => {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const match = { createdAt: { $gte: since } };

  if (organizationId) {
    match.organizationId = new mongoose.Types.ObjectId(organizationId);
  } else if (userId) {
    match.userId = new mongoose.Types.ObjectId(userId);
  }

  const [byType, recentLogs] = await Promise.all([
    UsageLog.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$eventType',
          count: { $sum: 1 },
          totalUnits: { $sum: '$units' },
        },
      },
    ]),
    UsageLog.find(match).sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  const breakdown = {};
  for (const row of byType) {
    breakdown[row._id] = {
      events: row.count,
      units: row.totalUnits,
    };
  }

  return {
    periodDays: days,
    breakdown,
    recentLogs,
  };
};

export default { recordUsage, getUsageSummary };
