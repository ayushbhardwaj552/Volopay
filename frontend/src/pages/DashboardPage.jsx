import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FileCheck2,
  Wallet,
  CalendarClock,
  AlertCircle,
  Plus,
  Database,
  PlugZap,
  Globe,
  Bot,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import Layout from '../components/Layout.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ContractModal from '../components/ContractModal.jsx';
import api, { getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatCurrency, formatDate, formatRelativeDays } from '../utils/format.js';

const STATUS_COLORS = {
  Active: '#10b981',
  Pending: '#f59e0b',
  Expiring: '#f43f5e',
  Cancelled: '#94a3b8',
};

export default function DashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load dashboard data.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleSaveContract = async (payload) => {
    setSaving(true);
    try {
      await api.post('/contracts', payload);
      showToast('Contract created successfully.');
      setModalOpen(false);
      fetchDashboard();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadSampleData = async () => {
    setSeeding(true);
    try {
      const res = await api.post('/auth/load-sample-data');
      showToast(res.data.message || 'Sample data loaded.');
      fetchDashboard();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const pieData = (data?.statusDistribution || []).filter((item) => item.count > 0);

  return (
    <Layout
      title="Overview"
      subtitle="Real-time contract obligations, recurring spend, and renewal alerts from MongoDB Atlas."
      action={
        <>
          <button
            onClick={handleLoadSampleData}
            disabled={seeding}
            className="btn-secondary py-2"
          >
            <Database className="h-4 w-4" />
            {seeding ? 'Loading…' : 'Load Sample Data'}
          </button>
          <button onClick={() => setModalOpen(true)} className="btn-primary py-2">
            <Plus className="h-4 w-4" />
            Add Contract
          </button>
        </>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card h-28 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total Active Contracts"
              value={data?.stats?.totalActiveContracts ?? 0}
              sublabel={`${data?.stats?.totalContracts ?? 0} total records`}
              icon={FileCheck2}
              accent="indigo"
            />
            <StatCard
              label="Monthly Recurring Cost"
              value={formatCurrency(data?.stats?.monthlyRecurringCost ?? 0)}
              sublabel={`${formatCurrency(data?.stats?.annualizedRecurringCost ?? 0)} / year`}
              icon={Wallet}
              accent="emerald"
            />
            <StatCard
              label="Upcoming Renewals"
              value={data?.stats?.upcomingRenewalsCount ?? 0}
              sublabel="Due in the next 30 days"
              icon={CalendarClock}
              accent="amber"
            />
            <StatCard
              label="Expiring This Month"
              value={data?.stats?.expiringThisMonthCount ?? 0}
              sublabel="Review cancellation windows"
              icon={AlertCircle}
              accent="rose"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card p-5 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Monthly Spending Projection</h2>
                  <p className="text-xs text-slate-500">Normalized recurring spend across active contracts</p>
                </div>
                <Link to="/analytics" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                  Full analytics →
                </Link>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.monthlyTrend || []}>
                    <defs>
                      <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(val) => [formatCurrency(val), 'Monthly Spend']}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="spend"
                      stroke="#4f46e5"
                      strokeWidth={2.5}
                      fill="url(#spendFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="text-base font-bold text-slate-900">Renewal Status Distribution</h2>
              <p className="text-xs text-slate-500 mb-4">Contracts grouped by current status</p>
              {pieData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-sm text-slate-500">
                  No contracts added yet.
                </div>
              ) : (
                <>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="count"
                          nameKey="status"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={76}
                          paddingAngle={3}
                        >
                          {pieData.map((entry) => (
                            <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#64748b'} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {pieData.map((entry) => (
                      <div key={entry.status} className="flex items-center justify-between text-xs px-2 py-1 rounded bg-slate-50">
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: STATUS_COLORS[entry.status] || '#64748b' }}
                          />
                          {entry.status}
                        </span>
                        <span className="font-bold text-slate-900">{entry.count}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Upcoming Renewals & Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card lg:col-span-2 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Upcoming Renewals</h2>
                  <p className="text-xs text-slate-500">Contracts renewing within the next 30 days</p>
                </div>
                <Link to="/contracts" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {data?.upcomingRenewals?.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-slate-500">No contracts renewing in the next 30 days.</p>
                  <button onClick={() => setModalOpen(true)} className="mt-3 btn-secondary py-1.5 text-xs">
                    Add your first contract
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Contract</th>
                        <th className="px-5 py-3">Amount</th>
                        <th className="px-5 py-3">Renewal Date</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.upcomingRenewals.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">{c.name}</p>
                            <p className="text-xs text-slate-500">{c.vendor} • {c.category}</p>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <p className="font-semibold text-slate-900">{formatCurrency(c.amount, c.currency)}</p>
                            <p className="text-xs text-slate-500">{c.billingFrequency}</p>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <p className="font-medium text-slate-900">{formatDate(c.renewalDate)}</p>
                            <p className="text-xs font-medium text-amber-600">{formatRelativeDays(c.renewalDate)}</p>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <StatusBadge status={c.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">Recent Activity</h2>
                <Link to="/mcp" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
                  <PlugZap className="h-3.5 w-3.5" /> MCP
                </Link>
              </div>
              {data?.recentActivity?.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No activity logged yet.</p>
              ) : (
                <div className="space-y-4">
                  {data.recentActivity.slice(0, 7).map((item) => (
                    <div key={item.id} className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          item.source === 'MCP'
                            ? 'bg-indigo-100 text-indigo-700'
                            : item.source === 'SYSTEM'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.source === 'MCP' ? <Bot className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-800 leading-snug">{item.description}</p>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-semibold uppercase text-slate-500">{item.source}</span>
                          <span>•</span>
                          <span>{formatDate(item.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ContractModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveContract}
        saving={saving}
      />
    </Layout>
  );
}
