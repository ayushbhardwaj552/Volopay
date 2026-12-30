import { Router } from 'express';
import { Activity, Contract, Notification, Reminder } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { buildSpendingSummary, serializeContract, toMonthlyAmount, roundCurrency } from '../services/calculations.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [contractsDocs, activitiesDocs, remindersDocs, unreadNotifications] = await Promise.all([
      Contract.find({ userId: req.user.id }).sort({ renewalDate: 1 }),
      Activity.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(10),
      Reminder.find({ userId: req.user.id, status: 'Pending' })
        .populate('contractId', 'name vendor')
        .sort({ reminderDate: 1 })
        .limit(5),
      Notification.countDocuments({ userId: req.user.id, isRead: false }),
    ]);

    const contracts = contractsDocs.map(serializeContract);
    const summary = buildSpendingSummary(contracts, now);

    const upcomingRenewals = contracts.filter(
      (c) =>
        c.status !== 'Cancelled' &&
        new Date(c.renewalDate) >= now &&
        new Date(c.renewalDate) <= thirtyDaysLater
    );

    const expiringThisMonth = contracts.filter(
      (c) =>
        c.status !== 'Cancelled' &&
        new Date(c.renewalDate) >= startOfMonth &&
        new Date(c.renewalDate) <= endOfMonth
    );

    const monthlyTrend = [];
    for (let i = 0; i < 6; i++) {
      const targetDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const label = targetDate.toLocaleString('en-IN', { month: 'short', year: '2-digit' });
      const activeForMonth = contracts.filter((c) => {
        if (c.status === 'Cancelled') return false;
        const start = new Date(c.startDate);
        return start <= new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0);
      });
      const spend = activeForMonth.reduce(
        (sum, c) => sum + toMonthlyAmount(c.amount, c.billingFrequency),
        0
      );
      monthlyTrend.push({
        month: label,
        spend: roundCurrency(spend),
        contracts: activeForMonth.length,
      });
    }

    const pendingReminders = remindersDocs.map((r) => {
      const plain = r.toJSON();
      return {
        ...plain,
        contract:
          r.contractId && typeof r.contractId === 'object' && r.contractId.name
            ? { name: r.contractId.name, vendor: r.contractId.vendor }
            : null,
      };
    });

    return res.json({
      stats: {
        totalActiveContracts: summary.totalActiveContracts,
        totalContracts: summary.totalContracts,
        monthlyRecurringCost: summary.totalMonthlyRecurringCost,
        annualizedRecurringCost: summary.annualizedRecurringCost,
        upcomingRenewalsCount: upcomingRenewals.length,
        expiringThisMonthCount: expiringThisMonth.length,
        unreadNotifications,
      },
      upcomingRenewals: upcomingRenewals.slice(0, 8),
      recentActivity: activitiesDocs.map((a) => a.toJSON()),
      pendingReminders,
      monthlyTrend,
      statusDistribution: summary.statusDistribution,
      spendingByCategory: summary.spendingByCategory,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
