import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Contract, User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { signJwt } from '../services/tokenService.js';
import { logActivity } from '../services/activity.js';
import { loadSampleDataForUser } from '../services/sampleData.js';
import { getPlanLimit } from '../services/calculations.js';
import { loginSchema, registerSchema } from '../utils/validation.js';
import { env } from '../config/env.js';

const router = Router();

function formatUser(user) {
  const planInfo = getPlanLimit(user.plan);
  return {
    id: user.id || user._id?.toString(),
    name: user.name,
    email: user.email,
    plan: user.plan,
    planDetails: {
      name: planInfo.name,
      price: planInfo.price,
      maxContracts: Number.isFinite(planInfo.maxContracts) ? planInfo.maxContracts : null,
    },
    createdAt: user.createdAt,
  };
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const userDoc = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      plan: 'STARTER',
    });

    const user = userDoc.toJSON();
    const token = signJwt(user);

    await logActivity({
      userId: user.id,
      action: 'ACCOUNT_CREATED',
      description: 'Created RenewalRadar account.',
      source: 'WEB',
    });

    return res.status(201).json({
      token,
      user: formatUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const userDoc = await User.findOne({ email: data.email });

    if (!userDoc) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(data.password, userDoc.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = userDoc.toJSON();
    const token = signJwt(user);
    return res.json({
      token,
      user: formatUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, async (req, res) => {
  return res.json({ success: true, message: 'Logged out successfully.' });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const contractCount = await Contract.countDocuments({ userId: req.user.id });
    return res.json({
      user: formatUser(req.user),
      usage: { contracts: contractCount },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : undefined;
    const plan = typeof req.body.plan === 'string' ? req.body.plan.toUpperCase() : undefined;

    const updateData = {};
    if (name && name.length >= 2 && name.length <= 100) {
      updateData.name = name;
    }
    if (plan && ['STARTER', 'PRO', 'BUSINESS'].includes(plan)) {
      updateData.plan = plan;
    }

    const updated = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    await logActivity({
      userId: req.user.id,
      action: 'PROFILE_UPDATED',
      description: 'Updated account settings.',
      source: 'WEB',
    });

    return res.json({ user: formatUser(updated.toJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/load-sample-data', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    const planInfo = getPlanLimit(user.plan);
    const existingCount = await Contract.countDocuments({ userId: req.user.id });

    if (Number.isFinite(planInfo.maxContracts) && existingCount >= planInfo.maxContracts) {
      return res.status(403).json({
        error: `Your ${planInfo.name} plan allows up to ${planInfo.maxContracts} contracts. Upgrade your plan in Settings to load sample data.`,
      });
    }

    const result = await loadSampleDataForUser(req.user.id);
    return res.json({
      success: true,
      ...result,
      message:
        result.addedContracts > 0
          ? `Added ${result.addedContracts} sample contracts without overwriting existing records.`
          : 'All sample contracts are already present in your account.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/demo-info', (req, res) => {
  res.json({
    email: env.demoEmail,
    hasSeededDemo: true,
  });
});

export default router;
