import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

/**
 * End-to-end MCP verification script.
 * Usage:
 *   $env:MCP_URL="http://localhost:4000/mcp"
 *   $env:MCP_TOKEN="rr_mcp_..."
 *   node scripts/test-mcp.js
 */
const MCP_URL = process.env.MCP_URL || 'http://localhost:4000/mcp';
const MCP_TOKEN = process.env.MCP_TOKEN || '';

if (!MCP_TOKEN) {
  console.error('Missing MCP_TOKEN environment variable.');
  console.error('Generate a token in RenewalRadar -> MCP Integration, then run:');
  console.error('  MCP_TOKEN=rr_mcp_... node scripts/test-mcp.js');
  process.exit(1);
}

async function callTool(client, name, args = {}) {
  console.log(`\n→ Calling tool: ${name}`);
  const result = await client.callTool({ name, arguments: args });
  const text = result.content?.[0]?.text || '';
  if (result.isError) {
    throw new Error(`Tool ${name} returned error: ${text}`);
  }
  const parsed = JSON.parse(text);
  console.log(`✓ ${name} succeeded`);
  return parsed;
}

async function main() {
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${MCP_TOKEN}`,
      },
    },
  });

  const client = new Client({ name: 'renewalradar-test-client', version: '1.0.0' });
  await client.connect(transport);
  console.log(`Connected to RenewalRadar MCP server at ${MCP_URL}`);

  // 1. Discover tools
  const { tools } = await client.listTools();
  console.log(`Discovered ${tools.length} tools:`, tools.map((t) => t.name).join(', '));

  // 2. Test assignment scenario: add AWS Cloud Hosting
  const created = await callTool(client, 'add_contract', {
    name: 'AWS Cloud Hosting (MCP Test)',
    vendor: 'AWS',
    category: 'Cloud Infrastructure',
    amount: 12000,
    currency: 'INR',
    billing_frequency: 'Monthly',
    renewal_date: '2027-02-15',
    description: 'Created during end-to-end MCP verification.',
  });
  const contractId = created.contract_id;
  console.log(`  Created contract_id: ${contractId}`);

  // 3. List contracts
  const listed = await callTool(client, 'list_contracts', { vendor: 'AWS' });
  console.log(`  Matched contracts: ${listed.count}`);

  // 4. Get contract
  await callTool(client, 'get_contract', { id: contractId });

  // 5. Update contract
  const updated = await callTool(client, 'update_contract', {
    id: contractId,
    amount: 10000,
    notes: 'Updated via MCP verification test',
  });
  console.log(`  Updated amount: ${updated.contract.amount}`);

  // 6. Get upcoming renewals
  const upcoming = await callTool(client, 'get_upcoming_renewals', { days: 60 });
  console.log(`  Upcoming renewals (60d): ${upcoming.count}`);

  // 7. Spending summary
  const summary = await callTool(client, 'get_spending_summary');
  console.log(`  Monthly recurring: INR ${summary.totalMonthlyRecurringCost}`);

  // 8. Add reminder
  const reminder = await callTool(client, 'add_reminder', {
    contract_id: contractId,
    reminder_date: '2027-02-01',
    message: 'Review AWS Cloud Hosting renewal before Feb 15.',
  });
  console.log(`  Created reminder: ${reminder.reminder.id}`);

  // 9. List reminders
  const reminders = await callTool(client, 'list_reminders');
  console.log(`  Total reminders: ${reminders.count}`);

  // 10. Cleanup test contract (cascades its reminder)
  if (!process.env.KEEP_TEST_RECORD) {
    await callTool(client, 'delete_contract', { id: contractId });
    console.log('  Cleaned up test contract.');
  }

  await client.close();
  console.log('\nAll 9 MCP tools verified successfully.');
}

main().catch((err) => {
  console.error('\nMCP test failed:', err.message);
  process.exit(1);
});
