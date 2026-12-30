import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { McpApiToken, Notification, User } from '../src/models/index.js';
import { loadSampleDataForUser } from '../src/services/sampleData.js';
import { generateOpaqueToken, sha256 } from '../src/services/tokenService.js';

async function main() {
  await connectDB();

  const email = env.demoEmail.toLowerCase();
  const passwordHash = await bcrypt.hash(env.demoPassword, 10);

  let user = await User.findOne({ email });

  if (!user) {
    user = await User.create({
      name: 'Demo Admin',
      email,
      passwordHash,
      plan: 'PRO',
    });
    console.log(`Created demo user: ${email}`);
  } else {
    user.plan = 'PRO';
    await user.save();
    console.log(`Demo user already exists: ${email}`);
  }

  const result = await loadSampleDataForUser(user._id);
  console.log('Sample data result:', result);

  const existingToken = await McpApiToken.findOne({ userId: user._id, revokedAt: null });
  if (!existingToken) {
    const rawToken = generateOpaqueToken('rr_mcp_');
    await McpApiToken.create({
      userId: user._id,
      name: 'Demo MCP Token',
      tokenHash: sha256(rawToken),
      tokenPrefix: rawToken.slice(0, 14),
    });
    console.log('Created initial demo MCP token (regenerate in UI to view a fresh token).');
  }

  const notifCount = await Notification.countDocuments({ userId: user._id });
  if (notifCount === 0) {
    await Notification.insertMany([
      {
        userId: user._id,
        title: 'Renewal approaching: Figma Professional',
        message: 'Figma Professional renews in 8 days (₹14,400 / Yearly). Review editor seats before the cancellation window closes.',
        type: 'RENEWAL',
      },
      {
        userId: user._id,
        title: 'Cancellation window alert: AWS Cloud Hosting',
        message: 'AWS Cloud Hosting cancellation deadline is in 11 days. Check reserved instance options.',
        type: 'CANCELLATION',
      },
    ]);
  }

  console.log('MongoDB seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectDB();
  });
