import crypto from 'crypto';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { OAuthAccessToken, OAuthAuthCode, OAuthClient, McpApiToken } from '../src/models/index.js';

const BASE = env.backendUrl || `http://localhost:${env.port}`;

async function apiJson(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

async function callMcpTool(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content?.[0]?.text || '';
  if (result.isError) {
    throw new Error(`MCP tool ${name} failed: ${text}`);
  }
  return JSON.parse(text);
}

async function run() {
  console.log(`\n=== RenewalRadar MongoDB Atlas E2E Verification (${BASE}) ===\n`);
  await connectDB();

  // 1. Health check
  const health = await apiJson('/health');
  assert.equal(health.status, 200, 'Health check should return 200');
  assert.ok(health.data.database.includes('MongoDB'), 'Health should report MongoDB connected');
  console.log('✓ 1. Health endpoint & MongoDB Atlas connection verified');

  // 2. Demo login & /api/auth/me
  const login = await apiJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: env.demoEmail, password: env.demoPassword }),
  });
  assert.equal(login.status, 200, 'Demo login should succeed');
  const jwt = login.data.token;
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${jwt}`,
  };

  const me = await apiJson('/api/auth/me', { headers: authHeaders });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, env.demoEmail.toLowerCase());
  console.log('✓ 2. Auth login & /api/auth/me verified');

  // 3. Dashboard, Analytics, Vendors, Notifications, Reminders
  const dash = await apiJson('/api/dashboard', { headers: authHeaders });
  assert.equal(dash.status, 200);
  assert.ok(dash.data.stats.totalContracts >= 8, 'Expected at least 8 seeded contracts');
  console.log(`✓ 3. Dashboard verified (${dash.data.stats.totalContracts} contracts, MRR ₹${dash.data.stats.monthlyRecurringCost})`);

  const analytics = await apiJson('/api/analytics', { headers: authHeaders });
  assert.equal(analytics.status, 200);
  assert.ok(Array.isArray(analytics.data.monthlyProjection));
  console.log('✓ 4. Analytics endpoint verified');

  const vendors = await apiJson('/api/contracts/vendors', { headers: authHeaders });
  assert.equal(vendors.status, 200);
  assert.ok(vendors.data.vendors.length >= 6);
  console.log(`✓ 5. Vendors endpoint verified (${vendors.data.vendors.length} vendors)`);

  const notifs = await apiJson('/api/notifications', { headers: authHeaders });
  assert.equal(notifs.status, 200);
  console.log('✓ 6. Notifications endpoint verified');

  // 4. Create temporary MCP API token
  const mcpStatus = await apiJson('/api/mcp/status', { headers: authHeaders });
  assert.equal(mcpStatus.status, 200);
  assert.equal(mcpStatus.data.tools.length, 9);

  const tokenRes = await apiJson('/api/mcp/tokens', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ name: 'E2E Test Token', revokePrevious: false }),
  });
  assert.equal(tokenRes.status, 201);
  const mcpToken = tokenRes.data.token;
  const mcpTokenId = tokenRes.data.record.id;
  console.log('✓ 7. MCP token generation verified');

  // 5. Connect to /mcp using official MCP SDK StreamableHTTPClientTransport (Bearer token)
  const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${mcpToken}` } },
  });
  const mcpClient = new Client({ name: 'renewalradar-e2e', version: '1.0.0' });
  await mcpClient.connect(transport);

  const { tools } = await mcpClient.listTools();
  assert.equal(tools.length, 9, 'Should expose all 9 MCP tools');
  console.log('✓ 8. MCP Streamable HTTP connected & discovered all 9 tools');

  // 6. Assignment acceptance test: create AWS Cloud Hosting via MCP
  const created = await callMcpTool(mcpClient, 'add_contract', {
    name: 'AWS Cloud Hosting (E2E)',
    vendor: 'AWS',
    category: 'Cloud Infrastructure',
    amount: 12000,
    currency: 'INR',
    billing_frequency: 'Monthly',
    renewal_date: '2027-02-15',
    description: 'E2E MCP creation test',
  });
  assert.equal(created.success, true);
  const contractId = created.contract_id;
  console.log(`✓ 9. MCP add_contract saved to MongoDB Atlas (id: ${contractId})`);

  // Verify immediately visible in REST dashboard & contracts
  const listRest = await apiJson('/api/contracts?search=AWS%20Cloud%20Hosting%20(E2E)', { headers: authHeaders });
  assert.equal(listRest.status, 200);
  assert.equal(listRest.data.contracts.length, 1);
  assert.equal(listRest.data.contracts[0].amount, 12000);
  console.log('✓ 10. Newly created MCP contract immediately visible in Dashboard/REST API');

  // Manually edit amount from ₹12,000 -> ₹10,000 via REST PATCH
  const editRes = await apiJson(`/api/contracts/${contractId}`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ amount: 10000 }),
  });
  assert.equal(editRes.status, 200);
  assert.equal(editRes.data.contract.amount, 10000);

  // Re-fetch via REST GET & MCP get_contract to prove persistence
  const refetchRest = await apiJson(`/api/contracts/${contractId}`, { headers: authHeaders });
  assert.equal(refetchRest.data.contract.amount, 10000);
  const fetchedMcp = await callMcpTool(mcpClient, 'get_contract', { id: contractId });
  assert.equal(fetchedMcp.contract.amount, 10000);
  console.log('✓ 11. Manual edit (₹12,000 → ₹10,000) persisted in MongoDB Atlas & verified via REST + MCP');

  // Test remaining MCP tools
  const listedMcp = await callMcpTool(mcpClient, 'list_contracts', { vendor: 'AWS' });
  assert.ok(listedMcp.count >= 1);

  const updatedMcp = await callMcpTool(mcpClient, 'update_contract', {
    id: contractId,
    notes: 'Updated via MCP tool during E2E test',
  });
  assert.equal(updatedMcp.contract.notes, 'Updated via MCP tool during E2E test');

  const upcomingMcp = await callMcpTool(mcpClient, 'get_upcoming_renewals', { days: 90 });
  assert.ok(upcomingMcp.count >= 1);

  const summaryMcp = await callMcpTool(mcpClient, 'get_spending_summary');
  assert.ok(summaryMcp.totalMonthlyRecurringCost > 0);

  const reminderMcp = await callMcpTool(mcpClient, 'add_reminder', {
    contract_id: contractId,
    reminder_date: '2027-02-01',
    message: 'Review AWS E2E renewal',
  });
  assert.equal(reminderMcp.success, true);

  const listRemindersMcp = await callMcpTool(mcpClient, 'list_reminders');
  assert.ok(listRemindersMcp.count >= 1);

  // Delete test contract (cascades reminder)
  const deletedMcp = await callMcpTool(mcpClient, 'delete_contract', { id: contractId });
  assert.equal(deletedMcp.success, true);
  console.log('✓ 12. All remaining MCP tools (list, update, upcoming, summary, add_reminder, list_reminders, delete) verified');

  await mcpClient.close();

  // 7. Full OAuth 2.1 + PKCE S256 test
  const prm = await apiJson('/.well-known/oauth-protected-resource');
  assert.equal(prm.status, 200);
  const asm = await apiJson('/.well-known/oauth-authorization-server');
  assert.equal(asm.status, 200);

  const redirectUri = 'https://claude.ai/api/mcp/auth_callback';
  const reg = await apiJson('/oauth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'E2E OAuth Test Client',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code'],
      token_endpoint_auth_method: 'none',
    }),
  });
  assert.equal(reg.status, 201);
  const clientId = reg.data.client_id;

  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

  const authPage = await fetch(
    `${BASE}/oauth/authorize?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=S256&state=xyz`
  );
  assert.equal(authPage.status, 200);

  const authSubmit = await fetch(`${BASE}/oauth/authorize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    redirect: 'manual',
    body: new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      state: 'xyz',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      scope: 'mcp',
      email: env.demoEmail,
      password: env.demoPassword,
    }),
  });
  assert.equal(authSubmit.status, 302, 'OAuth authorize should redirect with code');
  const location = new URL(authSubmit.headers.get('location'));
  const code = location.searchParams.get('code');
  assert.ok(code, 'OAuth redirect should include auth code');

  const tokenExchange = await apiJson('/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: verifier,
    }),
  });
  assert.equal(tokenExchange.status, 200);
  const oauthAccessToken = tokenExchange.data.access_token;
  assert.ok(oauthAccessToken, 'Should return OAuth access token');

  // Verify OAuth token works against /mcp
  const oauthTransport = new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${oauthAccessToken}` } },
  });
  const oauthClient = new Client({ name: 'oauth-e2e', version: '1.0.0' });
  await oauthClient.connect(oauthTransport);
  const oauthTools = await oauthClient.listTools();
  assert.equal(oauthTools.tools.length, 9);
  await oauthClient.close();
  console.log('✓ 13. Full OAuth 2.1 flow (DCR + PKCE S256 + token exchange + /mcp access) verified');

  // 8. Cleanup E2E tokens & OAuth records
  await Promise.all([
    McpApiToken.deleteOne({ _id: mcpTokenId }),
    OAuthClient.deleteOne({ clientId }),
    OAuthAuthCode.deleteMany({ clientId }),
    OAuthAccessToken.deleteMany({ clientId }),
  ]);

  await disconnectDB();
  console.log('\n🎉 ALL E2E TESTS PASSED AGAINST LIVE MONGODB ATLAS!\n');
}

run().catch(async (err) => {
  console.error('\n❌ E2E test failed:', err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
