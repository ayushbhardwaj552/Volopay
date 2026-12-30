export function formatCurrency(amount, currency = 'INR') {
  const num = Number(amount) || 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: num % 1 === 0 ? 0 : 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString('en-IN')}`;
  }
}

export function formatDate(dateValue) {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function toInputDate(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().split('T')[0];
}

export function daysUntil(dateValue) {
  if (!dateValue) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateValue);
  target.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - now.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatRelativeDays(dateValue) {
  const days = daysUntil(dateValue);
  if (days === null) return '—';
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

export const CATEGORIES = [
  'Cloud Infrastructure',
  'Database & Storage',
  'Design & Creative',
  'Communication',
  'Productivity',
  'Domains & Security',
  'Operations & Facilities',
  'Analytics & Monitoring',
  'Sales & Marketing',
  'HR & Payroll',
  'Software',
  'Other',
];

export const BILLING_FREQUENCIES = ['Monthly', 'Quarterly', 'Half-yearly', 'Yearly', 'One-time'];
export const CONTRACT_STATUSES = ['Active', 'Pending', 'Expiring', 'Cancelled'];
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'SGD'];
