import { Router } from 'express';
import { Contract } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { buildSpendingSummary, serializeContract, toMonthlyAmount, roundCurrency } from '../services/calculations.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const contractsDocs = await Contract.find({ userId: req.user.id }).sort({ renewalDate: 1 });
    const contracts = contractsDocs.map(serializeContract);

    const now = new Date();
    const summary = buildSpendingSummary(contracts, now);

    const monthlyProjection = [];
    for (let i = 0; i < 12; i++) {
      const mStart = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const mEnd = new Date(now.getFullYear(), now.getMonth() + i + 1, 0, 23, 59, 59, 999);
      const label = mStart.toLocaleString('en-IN', { month: 'short', year: '2-digit' });

      let recurringNormalized = 0;
      let renewalsDue = 0;

      for (const c of contracts) {
        if (c.status === 'Cancelled') continue;
        recurringNormalized += toMonthlyAmount(c.amount, c.billingFrequency);

        const rDate = new Date(c.renewalDate);
        if (rDate >= mStart && rDate <= mEnd) {
          renewalsDue += Number(c.amount);
        } else if (c.billingFrequency === 'Monthly' && i > 0) {
          renewalsDue += Number(c.amount);
        }
      }

      monthlyProjection.push({
        month: label,
        recurring: roundCurrency(recurringNormalized),
        renewalsDue: roundCurrency(renewalsDue),
      });
    }

    return res.json({
      ...summary,
      monthlyProjection,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
