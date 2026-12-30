import { z } from 'zod';
import { BILLING_FREQUENCIES, CONTRACT_STATUSES, REMINDER_STATUSES } from '../services/calculations.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const dateStringSchema = z
  .string()
  .min(1, 'Date is required')
  .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid date format (use YYYY-MM-DD or ISO-8601)' });

const optionalDateStringSchema = z
  .string()
  .nullable()
  .optional()
  .transform((val) => (val === '' ? null : val))
  .refine((val) => val == null || !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date format (use YYYY-MM-DD or ISO-8601)',
  });

export const createContractSchema = z.object({
  name: z.string().trim().min(2, 'Contract name is required').max(160),
  vendor: z.string().trim().min(1, 'Vendor name is required').max(160),
  category: z.string().trim().min(1, 'Category is required').max(100),
  description: z.string().trim().max(2000).nullable().optional(),
  amount: z.coerce.number().finite().min(0, 'Amount must be 0 or greater'),
  currency: z.string().trim().min(3).max(6).default('INR').transform((v) => v.toUpperCase()),
  billingFrequency: z.enum(BILLING_FREQUENCIES).default('Monthly'),
  startDate: dateStringSchema,
  renewalDate: dateStringSchema,
  cancellationDeadline: optionalDateStringSchema,
  status: z.enum(CONTRACT_STATUSES).default('Active'),
  owner: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
});

export const updateContractSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  vendor: z.string().trim().min(1).max(160).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  amount: z.coerce.number().finite().min(0).optional(),
  currency: z.string().trim().min(3).max(6).transform((v) => v.toUpperCase()).optional(),
  billingFrequency: z.enum(BILLING_FREQUENCIES).optional(),
  startDate: dateStringSchema.optional(),
  renewalDate: dateStringSchema.optional(),
  cancellationDeadline: optionalDateStringSchema,
  status: z.enum(CONTRACT_STATUSES).optional(),
  owner: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
});

export const createReminderSchema = z.object({
  contractId: z.string().trim().min(1, 'Contract ID is required'),
  reminderDate: dateStringSchema,
  message: z.string().trim().min(2, 'Reminder message is required').max(1000),
});

export const updateReminderSchema = z.object({
  reminderDate: dateStringSchema.optional(),
  message: z.string().trim().min(2).max(1000).optional(),
  status: z.enum(REMINDER_STATUSES).optional(),
});

export function normalizeBillingFrequency(value) {
  if (!value) return 'Monthly';
  const normalized = String(value).trim().toLowerCase();
  const map = {
    monthly: 'Monthly',
    month: 'Monthly',
    quarterly: 'Quarterly',
    quarter: 'Quarterly',
    'half-yearly': 'Half-yearly',
    halfyearly: 'Half-yearly',
    'semi-annual': 'Half-yearly',
    semiannual: 'Half-yearly',
    yearly: 'Yearly',
    annual: 'Yearly',
    annually: 'Yearly',
    year: 'Yearly',
    'one-time': 'One-time',
    onetime: 'One-time',
    once: 'One-time',
  };
  return map[normalized] || value;
}

export function normalizeContractStatus(value) {
  if (!value) return 'Active';
  const normalized = String(value).trim().toLowerCase();
  const map = {
    active: 'Active',
    pending: 'Pending',
    expiring: 'Expiring',
    cancelled: 'Cancelled',
    canceled: 'Cancelled',
  };
  return map[normalized] || value;
}
