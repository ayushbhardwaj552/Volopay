export const BILLING_FREQUENCIES = ['Monthly', 'Quarterly', 'Half-yearly', 'Yearly', 'One-time'];
export const CONTRACT_STATUSES = ['Active', 'Pending', 'Expiring', 'Cancelled'];
export const REMINDER_STATUSES = ['Pending', 'Sent', 'Completed'];

export const PLAN_LIMITS = {
  STARTER: { name: 'Starter', price: 0, maxContracts: 5 },
  PRO: { name: 'Pro', price: 499, maxContracts: 100 },
  BUSINESS: { name: 'Business', price: 1499, maxContracts: Infinity },
};

/**
 * Normalizes a contract amount into monthly recurring cost.
 * One-time contracts are excluded from recurring spend.
 */
export function toMonthlyAmount(amount, billingFrequency) {
  const num = Number(amount) || 0;
  switch (billingFrequency) {
    case 'Monthly':
      return num;
    case 'Quarterly':
      return num / 3;
    case 'Half-yearly':
      return num / 6;
    case 'Yearly':
      return num / 12;
    case 'One-time':
      return 0;
    default:
      return num;
  }
}

export function toAnnualAmount(amount, billingFrequency) {
  const num = Number(amount) || 0;
  switch (billingFrequency) {
    case 'Monthly':
      return num * 12;
    case 'Quarterly':
      return num * 4;
    case 'Half-yearly':
      return num * 2;
    case 'Yearly':
      return num;
    case 'One-time':
      return 0;
    default:
      return num * 12;
  }
}

export function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function getPlanLimit(plan) {
  const normalized = (plan || 'STARTER').toUpperCase();
  return PLAN_LIMITS[normalized] || PLAN_LIMITS.STARTER;
}

export function serializeContract(contract) {
  if (!contract) return null;
  const plain = typeof contract.toJSON === 'function' ? contract.toJSON() : { ...contract };
  if (plain._id && !plain.id) {
    plain.id = plain._id.toString();
    delete plain._id;
  }
  if (plain.userId && typeof plain.userId === 'object' && plain.userId.toString) {
    plain.userId = plain.userId.toString();
  }
  return {
    ...plain,
    amount: Number(plain.amount),
    monthlyEquivalent: roundCurrency(toMonthlyAmount(plain.amount, plain.billingFrequency)),
    annualEquivalent: roundCurrency(toAnnualAmount(plain.amount, plain.billingFrequency)),
  };
}

/**
 * Builds spending summary from a list of user contracts.
 * Excludes Cancelled contracts from active recurring totals.
 */
export function buildSpendingSummary(contracts, now = new Date()) {
  const activeContracts = contracts.filter((c) => c.status === 'Active' || c.status === 'Expiring');
  const activeOnly = contracts.filter((c) => c.status === 'Active');

  let totalMonthlyRecurring = 0;
  let totalAnnualizedRecurring = 0;
  const byCategoryMap = new Map();
  const byVendorMap = new Map();
  const byStatusMap = { Active: 0, Pending: 0, Expiring: 0, Cancelled: 0 };

  for (const contract of contracts) {
    byStatusMap[contract.status] = (byStatusMap[contract.status] || 0) + 1;
  }

  for (const contract of activeContracts) {
    const monthly = toMonthlyAmount(contract.amount, contract.billingFrequency);
    const annual = toAnnualAmount(contract.amount, contract.billingFrequency);
    totalMonthlyRecurring += monthly;
    totalAnnualizedRecurring += annual;

    const category = contract.category || 'Uncategorized';
    const catEntry = byCategoryMap.get(category) || {
      category,
      monthlyCost: 0,
      annualCost: 0,
      contractCount: 0,
    };
    catEntry.monthlyCost += monthly;
    catEntry.annualCost += annual;
    catEntry.contractCount += 1;
    byCategoryMap.set(category, catEntry);

    const vendor = contract.vendor || 'Unknown';
    const vendorEntry = byVendorMap.get(vendor) || {
      vendor,
      monthlyCost: 0,
      annualCost: 0,
      contractCount: 0,
    };
    vendorEntry.monthlyCost += monthly;
    vendorEntry.annualCost += annual;
    vendorEntry.contractCount += 1;
    byVendorMap.set(vendor, vendorEntry);
  }

  const endOf30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const endOf90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  const upcomingCommitments = activeContracts
    .filter((c) => {
      const r = new Date(c.renewalDate);
      return r >= now && r <= endOf90Days;
    })
    .sort((a, b) => new Date(a.renewalDate) - new Date(b.renewalDate))
    .map((c) => ({
      id: c.id,
      name: c.name,
      vendor: c.vendor,
      amount: Number(c.amount),
      currency: c.currency,
      billingFrequency: c.billingFrequency,
      renewalDate: c.renewalDate,
      cancellationDeadline: c.cancellationDeadline,
      status: c.status,
      within30Days: new Date(c.renewalDate) <= endOf30Days,
    }));

  const commitments30Days = upcomingCommitments
    .filter((c) => c.within30Days)
    .reduce((sum, c) => sum + Number(c.amount), 0);

  const commitments90Days = upcomingCommitments.reduce((sum, c) => sum + Number(c.amount), 0);

  return {
    totalContracts: contracts.length,
    totalActiveContracts: activeContracts.length,
    activeStatusCount: activeOnly.length,
    totalMonthlyRecurringCost: roundCurrency(totalMonthlyRecurring),
    annualizedRecurringCost: roundCurrency(totalAnnualizedRecurring),
    upcomingCommitments30Days: roundCurrency(commitments30Days),
    upcomingCommitments90Days: roundCurrency(commitments90Days),
    spendingByCategory: Array.from(byCategoryMap.values())
      .map((item) => ({
        ...item,
        monthlyCost: roundCurrency(item.monthlyCost),
        annualCost: roundCurrency(item.annualCost),
      }))
      .sort((a, b) => b.monthlyCost - a.monthlyCost),
    spendingByVendor: Array.from(byVendorMap.values())
      .map((item) => ({
        ...item,
        monthlyCost: roundCurrency(item.monthlyCost),
        annualCost: roundCurrency(item.annualCost),
      }))
      .sort((a, b) => b.monthlyCost - a.monthlyCost),
    statusDistribution: Object.entries(byStatusMap).map(([status, count]) => ({
      status,
      count,
    })),
    upcomingCommitments,
  };
}
