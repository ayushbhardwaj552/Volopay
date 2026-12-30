import { z } from 'zod';
import { Contract, Notification, Reminder } from '../models/index.js';
import { isValidObjectId } from '../config/db.js';
import { buildSpendingSummary, getPlanLimit, serializeContract } from '../services/calculations.js';
import { logActivity } from '../services/activity.js';
import { normalizeBillingFrequency, normalizeContractStatus } from '../utils/validation.js';

export const MCP_TOOL_CATALOG = [
  {
    name: 'add_contract',
    description: 'Creates a new contract or subscription in RenewalRadar.',
    inputs: ['name', 'vendor', 'category', 'amount', 'currency', 'billing_frequency', 'start_date', 'renewal_date', 'cancellation_deadline', 'description', 'notes'],
  },
  {
    name: 'list_contracts',
    description: 'Lists contracts belonging to the authenticated user with optional filters.',
    inputs: ['status', 'category', 'vendor'],
  },
  {
    name: 'get_contract',
    description: 'Gets complete details of a single contract by ID, including reminders.',
    inputs: ['id'],
  },
  {
    name: 'update_contract',
    description: 'Updates an existing contract (name, vendor, amount, renewal_date, cancellation_deadline, status, category, description, notes).',
    inputs: ['id', 'name', 'vendor', 'amount', 'currency', 'billing_frequency', 'renewal_date', 'cancellation_deadline', 'status', 'category', 'description', 'notes'],
  },
  {
    name: 'delete_contract',
    description: 'Deletes a contract after verifying ownership.',
    inputs: ['id'],
  },
  {
    name: 'get_upcoming_renewals',
    description: 'Returns contracts renewing within the specified number of days.',
    inputs: ['days'],
  },
  {
    name: 'get_spending_summary',
    description: 'Returns total monthly recurring cost, annualized cost, active contract count, spending by category, and upcoming commitments.',
    inputs: [],
  },
  {
    name: 'add_reminder',
    description: 'Creates a database-backed reminder associated with a contract.',
    inputs: ['contract_id', 'reminder_date', 'message'],
  },
  {
    name: 'list_reminders',
    description: 'Returns all reminders belonging to the authenticated user.',
    inputs: ['status'],
  },
];

function jsonResult(data) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(message, details = undefined) {
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: JSON.stringify({ success: false, error: message, ...(details ? { details } : {}) }, null, 2),
      },
    ],
  };
}

function parseDateSafe(input, fallback = null) {
  if (!input) return fallback;
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatReminderDoc(doc) {
  const plain = doc.toJSON();
  const populated =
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
    contractId: populated ? populated.id : plain.contractId,
    contract: populated,
  };
}

/**
 * Registers all 9 RenewalRadar tools onto an McpServer instance,
 * strictly scoped to the authenticated user's userId.
 */
export function registerRenewalRadarTools(server, user) {
  const userId = user.id;

  // TOOL 1: add_contract
  server.tool(
    'add_contract',
    'Creates a new contract or subscription in RenewalRadar for the authenticated user.',
    {
      name: z.string().min(1).describe('Contract or subscription name, e.g. AWS Cloud Hosting'),
      vendor: z.string().min(1).describe('Vendor or provider name, e.g. AWS'),
      category: z.string().min(1).default('Software').describe('Category, e.g. Cloud Infrastructure'),
      amount: z.coerce.number().min(0).describe('Billing amount per cycle'),
      currency: z.string().default('INR').describe('ISO currency code, e.g. INR, USD'),
      billing_frequency: z
        .string()
        .default('Monthly')
        .describe('One of: Monthly, Quarterly, Half-yearly, Yearly, One-time'),
      start_date: z.string().optional().describe('Contract start date (YYYY-MM-DD). Defaults to today.'),
      renewal_date: z.string().describe('Next renewal date (YYYY-MM-DD or ISO-8601).'),
      cancellation_deadline: z.string().optional().describe('Optional cancellation notice deadline (YYYY-MM-DD).'),
      description: z.string().optional().describe('Short description of what the contract covers.'),
      notes: z.string().optional().describe('Optional notes.'),
      owner: z.string().optional().describe('Optional internal owner or team name.'),
      status: z.string().optional().describe('Active, Pending, Expiring, or Cancelled. Defaults to Active.'),
    },
    async (args) => {
      try {
        const planInfo = getPlanLimit(user.plan);
        if (Number.isFinite(planInfo.maxContracts)) {
          const count = await Contract.countDocuments({ userId });
          if (count >= planInfo.maxContracts) {
            return errorResult(
              `Plan limit reached: your ${planInfo.name} plan allows up to ${planInfo.maxContracts} contracts.`
            );
          }
        }

        const renewalDate = parseDateSafe(args.renewal_date);
        if (!renewalDate) {
          return errorResult('Invalid renewal_date. Please provide a valid date such as 2027-02-15.');
        }

        const startDate = args.start_date ? parseDateSafe(args.start_date) : new Date();
        if (!startDate) {
          return errorResult('Invalid start_date. Please provide a valid date such as 2026-02-15.');
        }

        let cancellationDeadline = null;
        if (args.cancellation_deadline) {
          cancellationDeadline = parseDateSafe(args.cancellation_deadline);
          if (!cancellationDeadline) {
            return errorResult('Invalid cancellation_deadline. Please provide a valid date.');
          }
        }

        const billingFrequency = normalizeBillingFrequency(args.billing_frequency);
        const status = normalizeContractStatus(args.status || 'Active');

        const contractDoc = await Contract.create({
          userId,
          name: args.name.trim(),
          vendor: args.vendor.trim(),
          category: args.category.trim(),
          amount: args.amount,
          currency: (args.currency || 'INR').toUpperCase().trim(),
          billingFrequency,
          startDate,
          renewalDate,
          cancellationDeadline,
          status,
          owner: args.owner?.trim() || null,
          description: args.description?.trim() || null,
          notes: args.notes?.trim() || null,
        });

        const contract = serializeContract(contractDoc);

        await logActivity({
          userId,
          action: 'CONTRACT_CREATED',
          description: `Added contract "${contract.name}" (${contract.vendor}) via Claude MCP for ${contract.currency} ${contract.amount.toLocaleString('en-IN')} / ${contract.billingFrequency}.`,
          source: 'MCP',
        });

        return jsonResult({
          success: true,
          message: `Contract "${contract.name}" created successfully in RenewalRadar.`,
          contract_id: contract.id,
          contract,
        });
      } catch (err) {
        return errorResult('Failed to create contract.', err.message);
      }
    }
  );

  // TOOL 2: list_contracts
  server.tool(
    'list_contracts',
    'Lists contracts belonging to the authenticated user. Supports optional filters by status, category, or vendor.',
    {
      status: z.string().optional().describe('Optional filter: Active, Pending, Expiring, or Cancelled'),
      category: z.string().optional().describe('Optional category filter'),
      vendor: z.string().optional().describe('Optional vendor filter (partial match supported)'),
    },
    async (args) => {
      try {
        const filter = { userId };
        if (args.status) filter.status = normalizeContractStatus(args.status);
        if (args.category) filter.category = { $regex: escapeRegex(args.category.trim()), $options: 'i' };
        if (args.vendor) filter.vendor = { $regex: escapeRegex(args.vendor.trim()), $options: 'i' };

        const contracts = await Contract.find(filter).sort({ renewalDate: 1 });

        return jsonResult({
          success: true,
          count: contracts.length,
          contracts: contracts.map(serializeContract),
        });
      } catch (err) {
        return errorResult('Failed to list contracts.', err.message);
      }
    }
  );

  // TOOL 3: get_contract
  server.tool(
    'get_contract',
    'Gets complete details of a contract using its ID, including any associated reminders.',
    {
      id: z.string().min(1).describe('The contract ID'),
    },
    async ({ id }) => {
      try {
        if (!isValidObjectId(id)) {
          return errorResult(`Invalid contract ID format: "${id}".`);
        }

        const contract = await Contract.findOne({ _id: id, userId });
        if (!contract) {
          return errorResult(`Contract with ID "${id}" was not found for your account.`);
        }

        const reminders = await Reminder.find({ contractId: contract._id, userId }).sort({ reminderDate: 1 });

        return jsonResult({
          success: true,
          contract: {
            ...serializeContract(contract),
            reminders: reminders.map((r) => r.toJSON()),
          },
        });
      } catch (err) {
        return errorResult('Failed to retrieve contract.', err.message);
      }
    }
  );

  // TOOL 4: update_contract
  server.tool(
    'update_contract',
    'Updates an existing contract owned by the authenticated user.',
    {
      id: z.string().min(1).describe('The ID of the contract to update'),
      name: z.string().optional(),
      vendor: z.string().optional(),
      amount: z.coerce.number().min(0).optional(),
      currency: z.string().optional(),
      billing_frequency: z.string().optional(),
      renewal_date: z.string().optional(),
      cancellation_deadline: z.string().nullable().optional(),
      status: z.string().optional(),
      category: z.string().optional(),
      description: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
      owner: z.string().nullable().optional(),
    },
    async (args) => {
      try {
        if (!isValidObjectId(args.id)) {
          return errorResult(`Invalid contract ID format: "${args.id}".`);
        }

        const updateData = {};
        if (args.name !== undefined) updateData.name = args.name.trim();
        if (args.vendor !== undefined) updateData.vendor = args.vendor.trim();
        if (args.amount !== undefined) updateData.amount = args.amount;
        if (args.currency !== undefined) updateData.currency = args.currency.trim().toUpperCase();
        if (args.billing_frequency !== undefined) {
          updateData.billingFrequency = normalizeBillingFrequency(args.billing_frequency);
        }
        if (args.renewal_date !== undefined) {
          const parsed = parseDateSafe(args.renewal_date);
          if (!parsed) return errorResult('Invalid renewal_date format.');
          updateData.renewalDate = parsed;
        }
        if (args.cancellation_deadline !== undefined) {
          if (args.cancellation_deadline === null || args.cancellation_deadline === '') {
            updateData.cancellationDeadline = null;
          } else {
            const parsed = parseDateSafe(args.cancellation_deadline);
            if (!parsed) return errorResult('Invalid cancellation_deadline format.');
            updateData.cancellationDeadline = parsed;
          }
        }
        if (args.status !== undefined) updateData.status = normalizeContractStatus(args.status);
        if (args.category !== undefined) updateData.category = args.category.trim();
        if (args.description !== undefined) updateData.description = args.description;
        if (args.notes !== undefined) updateData.notes = args.notes;
        if (args.owner !== undefined) updateData.owner = args.owner;

        if (Object.keys(updateData).length === 0) {
          return errorResult('No fields provided to update.');
        }

        const updatedDoc = await Contract.findOneAndUpdate(
          { _id: args.id, userId },
          { $set: updateData },
          { new: true, runValidators: true }
        );

        if (!updatedDoc) {
          return errorResult(`Contract with ID "${args.id}" was not found for your account.`);
        }

        const updated = serializeContract(updatedDoc);

        await logActivity({
          userId,
          action: 'CONTRACT_UPDATED',
          description: `Updated contract "${updated.name}" (${updated.vendor}) via Claude MCP.`,
          source: 'MCP',
        });

        return jsonResult({
          success: true,
          message: `Contract "${updated.name}" updated successfully.`,
          contract: updated,
        });
      } catch (err) {
        return errorResult('Failed to update contract.', err.message);
      }
    }
  );

  // TOOL 5: delete_contract
  server.tool(
    'delete_contract',
    'Deletes a contract belonging to the authenticated user after verifying ownership.',
    {
      id: z.string().min(1).describe('The ID of the contract to delete'),
    },
    async ({ id }) => {
      try {
        if (!isValidObjectId(id)) {
          return errorResult(`Invalid contract ID format: "${id}".`);
        }

        const existing = await Contract.findOneAndDelete({ _id: id, userId });
        if (!existing) {
          return errorResult(`Contract with ID "${id}" was not found for your account.`);
        }

        await Promise.all([
          Reminder.deleteMany({ contractId: existing._id, userId }),
          Notification.deleteMany({ contractId: existing._id, userId }),
        ]);

        await logActivity({
          userId,
          action: 'CONTRACT_DELETED',
          description: `Deleted contract "${existing.name}" (${existing.vendor}) via Claude MCP.`,
          source: 'MCP',
        });

        return jsonResult({
          success: true,
          message: `Contract "${existing.name}" has been deleted.`,
          deleted_id: existing._id.toString(),
        });
      } catch (err) {
        return errorResult('Failed to delete contract.', err.message);
      }
    }
  );

  // TOOL 6: get_upcoming_renewals
  server.tool(
    'get_upcoming_renewals',
    'Returns active/pending/expiring contracts renewing within the specified number of days.',
    {
      days: z.coerce.number().int().min(1).max(730).default(30).describe('Number of days ahead to check (default 30)'),
    },
    async ({ days }) => {
      try {
        const now = new Date();
        const horizon = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

        const contracts = await Contract.find({
          userId,
          status: { $ne: 'Cancelled' },
          renewalDate: { $gte: now, $lte: horizon },
        }).sort({ renewalDate: 1 });

        return jsonResult({
          success: true,
          window_days: days,
          count: contracts.length,
          renewals: contracts.map(serializeContract),
        });
      } catch (err) {
        return errorResult('Failed to fetch upcoming renewals.', err.message);
      }
    }
  );

  // TOOL 7: get_spending_summary
  server.tool(
    'get_spending_summary',
    'Returns total monthly recurring cost, annualized recurring cost, active contract count, spending by category, and upcoming financial commitments.',
    {},
    async () => {
      try {
        const contracts = await Contract.find({ userId }).sort({ renewalDate: 1 });
        const summary = buildSpendingSummary(contracts.map(serializeContract));

        return jsonResult({
          success: true,
          currency_note: 'Amounts are summed across active/expiring contracts; primary display currency is INR.',
          ...summary,
        });
      } catch (err) {
        return errorResult('Failed to generate spending summary.', err.message);
      }
    }
  );

  // TOOL 8: add_reminder
  server.tool(
    'add_reminder',
    'Creates a reminder associated with a contract in RenewalRadar.',
    {
      contract_id: z.string().min(1).describe('ID of the associated contract'),
      reminder_date: z.string().describe('Date when the reminder should trigger (YYYY-MM-DD or ISO-8601)'),
      message: z.string().min(1).describe('Reminder message text'),
    },
    async ({ contract_id, reminder_date, message }) => {
      try {
        if (!isValidObjectId(contract_id)) {
          return errorResult(`Invalid contract_id format: "${contract_id}".`);
        }

        const contract = await Contract.findOne({ _id: contract_id, userId });
        if (!contract) {
          return errorResult(`Contract with ID "${contract_id}" was not found for your account.`);
        }

        const parsedDate = parseDateSafe(reminder_date);
        if (!parsedDate) {
          return errorResult('Invalid reminder_date. Please provide a valid date such as 2027-02-01.');
        }

        const reminderDoc = await Reminder.create({
          userId,
          contractId: contract._id,
          reminderDate: parsedDate,
          message: message.trim(),
          status: 'Pending',
        });

        await reminderDoc.populate('contractId', 'name vendor renewalDate status');

        await logActivity({
          userId,
          action: 'REMINDER_CREATED',
          description: `Scheduled reminder for "${contract.name}" via Claude MCP on ${parsedDate.toISOString().split('T')[0]}.`,
          source: 'MCP',
        });

        return jsonResult({
          success: true,
          message: `Reminder created for "${contract.name}".`,
          reminder: formatReminderDoc(reminderDoc),
        });
      } catch (err) {
        return errorResult('Failed to create reminder.', err.message);
      }
    }
  );

  // TOOL 9: list_reminders
  server.tool(
    'list_reminders',
    'Returns all reminders belonging to the authenticated user.',
    {
      status: z.string().optional().describe('Optional filter: Pending, Sent, or Completed'),
    },
    async (args) => {
      try {
        const filter = { userId };
        if (args.status) filter.status = args.status;

        const reminders = await Reminder.find(filter)
          .populate('contractId', 'name vendor renewalDate status')
          .sort({ reminderDate: 1 });

        return jsonResult({
          success: true,
          count: reminders.length,
          reminders: reminders.map(formatReminderDoc),
        });
      } catch (err) {
        return errorResult('Failed to list reminders.', err.message);
      }
    }
  );
}
