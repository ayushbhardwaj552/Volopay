import { Router } from 'express';
import { Contract, Reminder } from '../models/index.js';
import { isValidObjectId } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { logActivity } from '../services/activity.js';
import { runReminderCheck } from '../services/reminderScheduler.js';
import { createReminderSchema, updateReminderSchema } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

function formatReminder(doc) {
  const plain = doc.toJSON();
  const populatedContract =
    doc.contractId && typeof doc.contractId === 'object' && doc.contractId.name
      ? {
          id: doc.contractId._id.toString(),
          name: doc.contractId.name,
          vendor: doc.contractId.vendor,
          renewalDate: doc.contractId.renewalDate,
          status: doc.contractId.status,
        }
      : null;

  return {
    ...plain,
    contractId: populatedContract ? populatedContract.id : plain.contractId,
    contract: populatedContract,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = { userId: req.user.id };
    if (status && status !== 'All') {
      filter.status = status;
    }

    const reminders = await Reminder.find(filter)
      .populate('contractId', 'name vendor renewalDate status')
      .sort({ reminderDate: 1 });

    return res.json({ reminders: reminders.map(formatReminder) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = createReminderSchema.parse(req.body);
    if (!isValidObjectId(data.contractId)) {
      return res.status(400).json({ error: 'Invalid contractId.' });
    }

    const contract = await Contract.findOne({ _id: data.contractId, userId: req.user.id });
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found for this account.' });
    }

    const reminder = await Reminder.create({
      userId: req.user.id,
      contractId: contract._id,
      reminderDate: new Date(data.reminderDate),
      message: data.message,
      status: 'Pending',
    });

    await reminder.populate('contractId', 'name vendor renewalDate status');

    await logActivity({
      userId: req.user.id,
      action: 'REMINDER_CREATED',
      description: `Scheduled reminder for "${contract.name}" on ${reminder.reminderDate.toISOString().split('T')[0]}.`,
      source: 'WEB',
    });

    return res.status(201).json({ reminder: formatReminder(reminder) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid reminder ID.' });
    }

    const data = updateReminderSchema.parse(req.body);
    const updateData = {};
    if (data.reminderDate !== undefined) updateData.reminderDate = new Date(data.reminderDate);
    if (data.message !== undefined) updateData.message = data.message;
    if (data.status !== undefined) updateData.status = data.status;

    const reminder = await Reminder.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: updateData },
      { new: true, runValidators: true }
    ).populate('contractId', 'name vendor renewalDate status');

    if (!reminder) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    return res.json({ reminder: formatReminder(reminder) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid reminder ID.' });
    }

    const existing = await Reminder.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!existing) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    return res.json({ success: true, id: existing._id.toString() });
  } catch (err) {
    next(err);
  }
});

router.post('/check-due', async (req, res, next) => {
  try {
    const result = await runReminderCheck();
    return res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;
