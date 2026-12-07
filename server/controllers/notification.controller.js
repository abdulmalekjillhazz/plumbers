import Notification from '../models/Notification.js';
import { buildNotificationScopeFilter } from '../services/notification.service.js';

export const listNotifications = async (req, res, next) => {
  try {
    const scopeFilter = buildNotificationScopeFilter(req.user);

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(scopeFilter).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ ...scopeFilter, read: false }),
    ]);

    res.json({
      success: true,
      data: { notifications, unreadCount },
    });
  } catch (error) {
    next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const scopeFilter = buildNotificationScopeFilter(req.user);

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...scopeFilter },
      { $set: { read: true, readAt: new Date() } },
      { returnDocument: 'after' }
    ).lean();

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    res.json({
      success: true,
      data: { notification },
    });
  } catch (error) {
    next(error);
  }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    const scopeFilter = buildNotificationScopeFilter(req.user);

    await Notification.updateMany(
      { ...scopeFilter, read: false },
      { $set: { read: true, readAt: new Date() } }
    );

    res.json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    next(error);
  }
};
