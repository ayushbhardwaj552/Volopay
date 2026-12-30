import cron from 'node-cron';
import { Activity, Contract, Notification, Reminder } from '../models/index.js';

let scheduledTask = null;

/**
 * Checks for due reminders (reminderDate <= now and status === 'Pending')
 * and marks them as Sent while creating in-app notifications.
 * Also detects contracts with upcoming renewal or cancellation deadlines within 7 days.
 */
export async function runReminderCheck() {
  const now = new Date();
  let remindersProcessed = 0;
  let alertsCreated = 0;

  try {
    // 1. Due reminders
    const dueReminders = await Reminder.find({
      status: 'Pending',
      reminderDate: { $lte: now },
    }).populate('contractId', 'name vendor');

    for (const reminder of dueReminders) {
      const contractDoc = reminder.contractId;
      const contractId = contractDoc?._id || reminder.contractId;
      const contractName = contractDoc?.name || 'Contract';

      reminder.status = 'Sent';
      reminder.sentAt = now;
      await reminder.save();

      await Notification.create({
        userId: reminder.userId,
        title: `Reminder: ${contractName}`,
        message: reminder.message,
        type: 'REMINDER',
        contractId,
        reminderId: reminder._id,
      });

      await Activity.create({
        userId: reminder.userId,
        action: 'REMINDER_TRIGGERED',
        description: `Reminder sent for ${contractName}: ${reminder.message}`,
        source: 'SYSTEM',
      });

      remindersProcessed += 1;
    }

    // 2. Upcoming renewals within 7 days (avoid duplicate notifications within 24h)
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const expiringContracts = await Contract.find({
      status: { $in: ['Active', 'Expiring'] },
      $or: [
        { renewalDate: { $gte: now, $lte: sevenDaysLater } },
        { cancellationDeadline: { $gte: now, $lte: sevenDaysLater } },
      ],
    });

    for (const contract of expiringContracts) {
      const existingAlert = await Notification.findOne({
        userId: contract.userId,
        contractId: contract._id,
        type: { $in: ['RENEWAL', 'CANCELLATION'] },
        createdAt: { $gte: oneDayAgo },
      });

      if (!existingAlert) {
        const isCancelSoon =
          contract.cancellationDeadline &&
          contract.cancellationDeadline >= now &&
          contract.cancellationDeadline <= sevenDaysLater;

        await Notification.create({
          userId: contract.userId,
          title: isCancelSoon
            ? `Cancellation deadline soon: ${contract.name}`
            : `Upcoming renewal: ${contract.name}`,
          message: isCancelSoon
            ? `${contract.name} (${contract.vendor}) cancellation window closes on ${contract.cancellationDeadline.toISOString().split('T')[0]}.`
            : `${contract.name} (${contract.vendor}) renews on ${contract.renewalDate.toISOString().split('T')[0]}.`,
          type: isCancelSoon ? 'CANCELLATION' : 'RENEWAL',
          contractId: contract._id,
        });
        alertsCreated += 1;
      }
    }
  } catch (err) {
    console.error('[Scheduler] Reminder check failed:', err.message);
  }

  return { remindersProcessed, alertsCreated, checkedAt: now.toISOString() };
}

export function startReminderScheduler() {
  if (scheduledTask) return scheduledTask;
  scheduledTask = cron.schedule('*/15 * * * *', () => {
    runReminderCheck().catch((err) => {
      console.error('[Scheduler] Cron execution error:', err.message);
    });
  });
  console.log('[Scheduler] Reminder scheduler started (every 15 minutes).');
  return scheduledTask;
}
