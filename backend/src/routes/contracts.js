import { Router } from 'express';
import { Contract, Notification, Reminder } from '../models/index.js';
import { isValidObjectId } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { getPlanLimit, serializeContract } from '../services/calculations.js';
import { logActivity } from '../services/activity.js';
import { createContractSchema, updateContractSchema } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/contracts
router.get('/', async (req, res, next) => {
  try {
    const { search, status, category, vendor, sort = 'renewalDate', order = 'asc' } = req.query;

    const filter = { userId: req.user.id };

    if (status && status !== 'All') {
      filter.status = status;
    }
    if (category && category !== 'All') {
      filter.category = category;
    }
    if (vendor && vendor !== 'All') {
      filter.vendor = { $regex: escapeRegex(vendor), $options: 'i' };
    }
    if (search && String(search).trim()) {
      const rx = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [
        { name: rx },
        { vendor: rx },
        { category: rx },
        { owner: rx },
        { description: rx },
      ];
    }

    const allowedSorts = ['renewalDate', 'amount', 'name', 'vendor', 'createdAt', 'updatedAt'];
    const sortField = allowedSorts.includes(sort) ? sort : 'renewalDate';
    const sortDir = order === 'desc' ? -1 : 1;

    const [contracts, categories] = await Promise.all([
      Contract.find(filter).sort({ [sortField]: sortDir }),
      Contract.distinct('category', { userId: req.user.id }),
    ]);

    return res.json({
      contracts: contracts.map(serializeContract),
      categories: categories.sort((a, b) => a.localeCompare(b)),
      total: contracts.length,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/contracts/vendors
router.get('/vendors', async (req, res, next) => {
  try {
    const contracts = await Contract.find({ userId: req.user.id }).sort({ renewalDate: 1 });

    const vendorMap = new Map();
    for (const c of contracts) {
      const serialized = serializeContract(c);
      const entry = vendorMap.get(c.vendor) || {
        vendor: c.vendor,
        categories: new Set(),
        contractCount: 0,
        activeCount: 0,
        monthlySpend: 0,
        annualSpend: 0,
        nextRenewal: null,
        contracts: [],
      };
      entry.categories.add(c.category);
      entry.contractCount += 1;
      if (c.status === 'Active' || c.status === 'Expiring') {
        entry.activeCount += 1;
        entry.monthlySpend += serialized.monthlyEquivalent;
        entry.annualSpend += serialized.annualEquivalent;
        if (!entry.nextRenewal || new Date(c.renewalDate) < new Date(entry.nextRenewal)) {
          entry.nextRenewal = c.renewalDate;
        }
      }
      entry.contracts.push(serialized);
      vendorMap.set(c.vendor, entry);
    }

    const vendors = Array.from(vendorMap.values())
      .map((v) => ({
        ...v,
        categories: Array.from(v.categories),
        monthlySpend: Math.round(v.monthlySpend * 100) / 100,
        annualSpend: Math.round(v.annualSpend * 100) / 100,
      }))
      .sort((a, b) => b.monthlySpend - a.monthlySpend);

    return res.json({ vendors });
  } catch (err) {
    next(err);
  }
});

// GET /api/contracts/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid contract ID.' });
    }

    const contract = await Contract.findOne({ _id: req.params.id, userId: req.user.id });
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found.' });
    }

    const reminders = await Reminder.find({ contractId: contract._id, userId: req.user.id }).sort({
      reminderDate: 1,
    });

    return res.json({
      contract: {
        ...serializeContract(contract),
        reminders: reminders.map((r) => r.toJSON()),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/contracts
router.post('/', async (req, res, next) => {
  try {
    const data = createContractSchema.parse(req.body);

    const planInfo = getPlanLimit(req.user.plan);
    if (Number.isFinite(planInfo.maxContracts)) {
      const count = await Contract.countDocuments({ userId: req.user.id });
      if (count >= planInfo.maxContracts) {
        return res.status(403).json({
          error: `Plan limit reached: your ${planInfo.name} plan supports up to ${planInfo.maxContracts} contracts. Upgrade in Settings to add more.`,
        });
      }
    }

    const contract = await Contract.create({
      userId: req.user.id,
      name: data.name,
      vendor: data.vendor,
      category: data.category,
      description: data.description || null,
      amount: data.amount,
      currency: data.currency,
      billingFrequency: data.billingFrequency,
      startDate: new Date(data.startDate),
      renewalDate: new Date(data.renewalDate),
      cancellationDeadline: data.cancellationDeadline ? new Date(data.cancellationDeadline) : null,
      status: data.status,
      owner: data.owner || null,
      notes: data.notes || null,
    });

    await logActivity({
      userId: req.user.id,
      action: 'CONTRACT_CREATED',
      description: `Added contract "${contract.name}" (${contract.vendor}) for ${contract.currency} ${contract.amount.toLocaleString('en-IN')} / ${contract.billingFrequency}.`,
      source: 'WEB',
    });

    return res.status(201).json({ contract: serializeContract(contract) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/contracts/:id & PUT /api/contracts/:id
async function handleUpdate(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid contract ID.' });
    }

    const data = updateContractSchema.parse(req.body);
    const updateData = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.vendor !== undefined) updateData.vendor = data.vendor;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.amount !== undefined) updateData.amount = data.amount;
    if (data.currency !== undefined) updateData.currency = data.currency;
    if (data.billingFrequency !== undefined) updateData.billingFrequency = data.billingFrequency;
    if (data.startDate !== undefined) updateData.startDate = new Date(data.startDate);
    if (data.renewalDate !== undefined) updateData.renewalDate = new Date(data.renewalDate);
    if (data.cancellationDeadline !== undefined) {
      updateData.cancellationDeadline = data.cancellationDeadline ? new Date(data.cancellationDeadline) : null;
    }
    if (data.status !== undefined) updateData.status = data.status;
    if (data.owner !== undefined) updateData.owner = data.owner;
    if (data.notes !== undefined) updateData.notes = data.notes;

    const updated = await Contract.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Contract not found.' });
    }

    await logActivity({
      userId: req.user.id,
      action: 'CONTRACT_UPDATED',
      description: `Updated contract "${updated.name}" (${updated.vendor}).`,
      source: 'WEB',
    });

    return res.json({ contract: serializeContract(updated) });
  } catch (err) {
    next(err);
  }
}

router.patch('/:id', handleUpdate);
router.put('/:id', handleUpdate);

// DELETE /api/contracts/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid contract ID.' });
    }

    const existing = await Contract.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!existing) {
      return res.status(404).json({ error: 'Contract not found.' });
    }

    // Cascade delete associated reminders and notifications
    await Promise.all([
      Reminder.deleteMany({ contractId: existing._id, userId: req.user.id }),
      Notification.deleteMany({ contractId: existing._id, userId: req.user.id }),
    ]);

    await logActivity({
      userId: req.user.id,
      action: 'CONTRACT_DELETED',
      description: `Deleted contract "${existing.name}" (${existing.vendor}).`,
      source: 'WEB',
    });

    return res.json({ success: true, id: existing._id.toString() });
  } catch (err) {
    next(err);
  }
});

export default router;
