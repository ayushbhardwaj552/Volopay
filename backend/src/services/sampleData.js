import { Activity, Contract, Reminder } from '../models/index.js';

function daysFromNow(days) {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

function monthsAgo(months) {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setMonth(d.getMonth() - months);
  return d;
}

export function getSampleContractsData() {
  return [
    {
      name: 'AWS Cloud Hosting',
      vendor: 'Amazon Web Services',
      category: 'Cloud Infrastructure',
      description: 'Production EC2, RDS PostgreSQL, S3 storage, and CloudFront CDN hosting.',
      amount: 24500,
      currency: 'INR',
      billingFrequency: 'Monthly',
      startDate: monthsAgo(11),
      renewalDate: daysFromNow(18),
      cancellationDeadline: daysFromNow(11),
      status: 'Expiring',
      owner: 'DevOps Team',
      notes: 'Review reserved instance pricing before renewal to save up to 28%.',
    },
    {
      name: 'Vercel Pro',
      vendor: 'Vercel',
      category: 'Cloud Infrastructure',
      description: 'Frontend hosting, preview deployments, and edge network bandwidth.',
      amount: 1650,
      currency: 'INR',
      billingFrequency: 'Monthly',
      startDate: monthsAgo(8),
      renewalDate: daysFromNow(12),
      cancellationDeadline: daysFromNow(7),
      status: 'Active',
      owner: 'Frontend Engineering',
      notes: '2 Pro team seats currently active.',
    },
    {
      name: 'MongoDB Atlas',
      vendor: 'MongoDB',
      category: 'Database & Storage',
      description: 'Managed M10 analytics cluster with automated daily snapshots.',
      amount: 4800,
      currency: 'INR',
      billingFrequency: 'Monthly',
      startDate: monthsAgo(6),
      renewalDate: daysFromNow(24),
      cancellationDeadline: daysFromNow(19),
      status: 'Active',
      owner: 'Backend Team',
      notes: 'Backup retention configured for 14 days.',
    },
    {
      name: 'Figma Professional',
      vendor: 'Figma',
      category: 'Design & Creative',
      description: 'Collaborative UI/UX design platform with Dev Mode seats.',
      amount: 14400,
      currency: 'INR',
      billingFrequency: 'Yearly',
      startDate: monthsAgo(11),
      renewalDate: daysFromNow(8),
      cancellationDeadline: daysFromNow(3),
      status: 'Expiring',
      owner: 'Product Design',
      notes: 'Audit inactive editor seats before annual renewal auto-charges.',
    },
    {
      name: 'Slack Business',
      vendor: 'Slack Technologies',
      category: 'Communication',
      description: 'Team messaging, huddles, workflow automation, and unlimited history.',
      amount: 8750,
      currency: 'INR',
      billingFrequency: 'Monthly',
      startDate: monthsAgo(14),
      renewalDate: daysFromNow(27),
      cancellationDeadline: daysFromNow(20),
      status: 'Active',
      owner: 'Operations',
      notes: '12 active full members and 3 single-channel guests.',
    },
    {
      name: 'Google Workspace',
      vendor: 'Google',
      category: 'Productivity',
      description: 'Business Standard email, Drive storage, Calendar, and Meet.',
      amount: 10200,
      currency: 'INR',
      billingFrequency: 'Quarterly',
      startDate: monthsAgo(9),
      renewalDate: daysFromNow(45),
      cancellationDeadline: daysFromNow(38),
      status: 'Active',
      owner: 'IT Admin',
      notes: 'Includes 15 company mailboxes with 2TB pooled storage each.',
    },
    {
      name: 'Domain Registration',
      vendor: 'Namecheap',
      category: 'Domains & Security',
      description: 'Annual renewal for primary SaaS domain and DNSSEC protection.',
      amount: 3200,
      currency: 'INR',
      billingFrequency: 'Yearly',
      startDate: monthsAgo(10),
      renewalDate: daysFromNow(62),
      cancellationDeadline: daysFromNow(48),
      status: 'Active',
      owner: 'IT Admin',
      notes: 'Auto-renew enabled on corporate card ending 4242.',
    },
    {
      name: 'Office Equipment Maintenance',
      vendor: 'UrbanTech Services',
      category: 'Operations & Facilities',
      description: 'Quarterly preventive maintenance for laptops, monitors, and networking gear.',
      amount: 18000,
      currency: 'INR',
      billingFrequency: 'Half-yearly',
      startDate: monthsAgo(4),
      renewalDate: daysFromNow(78),
      cancellationDeadline: daysFromNow(60),
      status: 'Pending',
      owner: 'Admin Team',
      notes: 'Awaiting revised SLA quote for additional workstation coverage.',
    },
  ];
}

/**
 * Adds sample contracts, reminders, and activities for a user WITHOUT overwriting
 * existing records. Skips contracts that already exist with the same name & vendor.
 */
export async function loadSampleDataForUser(userId) {
  const existing = await Contract.find({ userId }, 'name vendor').lean();
  const existingKeys = new Set(
    existing.map((c) => `${c.name.toLowerCase()}::${c.vendor.toLowerCase()}`)
  );

  const sampleContracts = getSampleContractsData().filter(
    (c) => !existingKeys.has(`${c.name.toLowerCase()}::${c.vendor.toLowerCase()}`)
  );

  const createdContracts = [];
  for (const data of sampleContracts) {
    const contract = await Contract.create({
      ...data,
      userId,
    });
    createdContracts.push(contract);
  }

  let createdReminders = 0;
  for (const contract of createdContracts.slice(0, 4)) {
    const reminderDate = new Date(contract.renewalDate);
    reminderDate.setDate(reminderDate.getDate() - 7);
    await Reminder.create({
      userId,
      contractId: contract._id,
      reminderDate,
      message: `Review ${contract.name} (${contract.vendor}) renewal before ${contract.renewalDate.toISOString().split('T')[0]}.`,
      status: 'Pending',
    });
    createdReminders += 1;
  }

  if (createdContracts.length > 0) {
    await Activity.create({
      userId,
      action: 'SAMPLE_DATA_LOADED',
      description: `Loaded ${createdContracts.length} sample contracts and ${createdReminders} reminders.`,
      source: 'SYSTEM',
    });
  }

  return {
    addedContracts: createdContracts.length,
    addedReminders: createdReminders,
    skippedContracts: 8 - createdContracts.length,
  };
}
