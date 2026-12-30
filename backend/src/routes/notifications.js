import { Router } from 'express';
import { Notification } from '../models/index.js';
import { isValidObjectId } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(25),
      Notification.countDocuments({ userId: req.user.id, isRead: false }),
    ]);

    return res.json({
      notifications: notifications.map((n) => n.toJSON()),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid notification ID.' });
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    return res.json({ notification: updated.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/mark-all-read', async (req, res, next) => {
  try {
    await Notification.updateMany(
      { userId: req.user.id, isRead: false },
      { $set: { isRead: true } }
    );
    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
