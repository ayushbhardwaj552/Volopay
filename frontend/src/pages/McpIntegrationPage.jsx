import { useState, useEffect, useCallback } from 'react';
import {
  PlugZap,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  ShieldCheck,
  KeyRound,
  Terminal,
  Plus,
} from 'lucide-react';
import Layout from '../components/Layout.jsx';
import api, { MCP_ENDPOINT_URL, getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate } from '../utils/format.js';

export default function McpIntegrationPage() {
  const { showToast } = useToast();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [newlyGeneratedToken, setNewlyGeneratedToken] = useState('');
  const [generating, setGenerating] = useState(false);
  const [tokenName, setTokenName] = useState('Claude MCP Token');

  const fetchStatus = useCallback(async () => {
    try {
      const { data } = await api.get('/mcp/status');
      setStatus(data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const mcpUrl = status?.mcpUrl || MCP_ENDPOINT_URL;

  const copyText = async (text, setter, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      showToast(`${label} copied to clipboard.`);
      setTimeout(() => setter(false), 2000);
    } catch {
      showToast('Could not copy automatically. Please copy manually.', 'error');
    }
  };

  const handleGenerateToken = async (revokePrevious = false) => {
    setGenerating(true);
    try {
      const { data } = await api.post('/mcp/tokens', {
        name: tokenName.trim() || 'Claude MCP Token',
        revokePrevious,
      });
      setNewlyGeneratedToken(data.token);
      showToast(
        revokePrevious
          ? 'Access token regenerated. Previous tokens have been revoked.'
          : 'New MCP access token created.'
      );
      fetchStatus();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleRevokeToken = async (id) => {
    if (!window.confirm('Revoke this MCP access token? Any client using it will be disconnected.')) return;
    try {
      await api.delete(`/mcp/tokens/${id}`);
      showToast('Token revoked.');
      fetchStatus();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const claudeCodeSnippet = JSON.stringify(
    {
      mcpServers: {
        renewalradar: {
          type: 'http',
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${newlyGeneratedToken || 'YOUR_RENEWALRADAR_MCP_TOKEN'}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <Layout
      title="MCP Integration"
      subtitle="Connect your own Claude subscription to RenewalRadar over Streamable HTTP MCP."
    >
      <div className="space-y-6">
        {/* Server Status & Endpoint Card */}
        <div className="card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <PlugZap className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold text-slate-900">Remote MCP Server</h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {loading ? 'Checking…' : status?.status === 'online' ? 'Online' : 'Offline'}
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-0.5">
                  Transport: <strong>{status?.transport || 'Streamable HTTP'}</strong> • Auth: OAuth 2.1 (PKCE) &amp; Bearer Tokens • Tool Calls Logged: <strong>{status?.mcpToolCallsLogged ?? 0}</strong>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <label className="label">MCP Server URL</label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                readOnly
                value={mcpUrl}
                className="input-field font-mono text-sm bg-slate-50 flex-1"
              />
              <button
                onClick={() => copyText(mcpUrl, setCopiedUrl, 'MCP URL')}
                className="btn-navy whitespace-nowrap"
              >
                {copiedUrl ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                {copiedUrl ? 'Copied' : 'Copy URL'}
              </button>
            </div>
          </div>
        </div>

        {/* Claude Custom Connector Instructions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-6">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              Option 1: Claude.ai Custom Connector (OAuth 2.1)
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Recommended for Claude Web, Desktop, and Mobile apps.
            </p>
            <ol className="mt-4 space-y-3 text-sm text-slate-700 list-decimal list-inside">
              <li>
                Open Claude and go to <strong>Settings → Connectors → Add custom connector</strong>.
              </li>
              <li>
                Paste your RenewalRadar MCP Server URL: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono">{mcpUrl}</code>
              </li>
              <li>
                Claude automatically discovers RenewalRadar’s OAuth 2.1 metadata (Dynamic Client Registration + PKCE S256).
              </li>
              <li>
                Click <strong>Connect</strong> and sign in with your RenewalRadar email and password on the authorization screen.
              </li>
              <li>
                All 9 contract and reminder tools become immediately available inside your Claude chat!
              </li>
            </ol>
            <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-900">
              Active OAuth connections: <strong>{status?.activeOAuthConnections ?? 0}</strong>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Terminal className="h-4 w-4 text-indigo-600" />
              Option 2: Claude Code / MCP Client (Bearer Token)
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              For Claude Code, Cursor, MCP Inspector, or automated scripts using a static API token.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs text-slate-100 font-mono leading-relaxed">
              {claudeCodeSnippet}
            </pre>
            <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
              <strong>Try this prompt in Claude:</strong>
              <p className="mt-1 italic">
                “Add a new contract to RenewalRadar. The vendor is AWS. The contract name is AWS Cloud Hosting. The monthly cost is ₹12,000. It renews on 15 February 2027. Set the category to Cloud Infrastructure.”
              </p>
            </div>
          </div>
        </div>

        {/* Token Management */}
        <div className="card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-indigo-600" />
                API Access Tokens
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tokens are SHA-256 hashed in MongoDB Atlas. Plaintext values are only displayed once upon generation.
              </p>
            </div>
            <button
              onClick={() => handleGenerateToken(true)}
              disabled={generating}
              className="btn-secondary py-2"
            >
              <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
              Regenerate Token
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 mb-5">
            <input
              type="text"
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="Token label (e.g. MacBook Claude Code)"
              className="input-field flex-1"
            />
            <button
              onClick={() => handleGenerateToken(false)}
              disabled={generating}
              className="btn-primary whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Create New Token
            </button>
          </div>

          {newlyGeneratedToken && (
            <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-800 mb-1.5">
                Copy your new token now (won’t be shown again)
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={newlyGeneratedToken}
                  className="input-field font-mono text-xs bg-white flex-1"
                />
                <button
                  onClick={() => copyText(newlyGeneratedToken, setCopiedToken, 'Access token')}
                  className="btn-navy py-2 text-xs whitespace-nowrap"
                >
                  {copiedToken ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedToken ? 'Copied' : 'Copy Token'}
                </button>
              </div>
            </div>
          )}

          {status?.tokens?.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No active API tokens yet. Create one above to connect Bearer-token clients.</p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Token Prefix</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3">Last Used</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(status?.tokens || []).map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{t.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{t.tokenPrefix}••••••••</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(t.createdAt)}</td>
                      <td className="px-4 py-3 text-slate-600">{t.lastUsedAt ? formatDate(t.lastUsedAt) : 'Never'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleRevokeToken(t.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Available MCP Tools */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">Available MCP Tools ({status?.tools?.length || 9})</h3>
            <p className="text-xs text-slate-500">Discoverable automatically by Claude when connected.</p>
          </div>
          <div className="divide-y divide-slate-100">
            {(status?.tools || []).map((tool) => (
              <div key={tool.name} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <code className="text-sm font-bold text-indigo-700 font-mono">{tool.name}</code>
                  <p className="text-xs text-slate-600 mt-0.5">{tool.description}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:justify-end max-w-sm">
                  {tool.inputs.length === 0 ? (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-500">no params</span>
                  ) : (
                    tool.inputs.map((inp) => (
                      <span key={inp} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-700">
                        {inp}
                      </span>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
