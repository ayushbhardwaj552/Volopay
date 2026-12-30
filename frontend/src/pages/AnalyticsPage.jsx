import { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from 'recharts';
import { Wallet, TrendingUp, CalendarClock, Layers } from 'lucide-react';
import Layout from '../components/Layout.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import api, { getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

export default function AnalyticsPage() {
  const { showToast } = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics')
      .then((res) => setAnalytics(res.data))
      .catch((err) => showToast(getApiErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <Layout
      title="Spend Analytics"
      subtitle="Database-driven recurring expenditure, vendor breakdown, and upcoming commitments."
    >
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading analytics…</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Monthly Recurring"
              value={formatCurrency(analytics?.totalMonthlyRecurringCost || 0)}
              icon={Wallet}
              accent="indigo"
            />
            <StatCard
              label="Annualized Spend"
              value={formatCurrency(analytics?.annualizedRecurringCost || 0)}
              icon={TrendingUp}
              accent="emerald"
            />
            <StatCard
              label="Commitments (30d)"
              value={formatCurrency(analytics?.upcomingCommitments30Days || 0)}
              icon={CalendarClock}
              accent="amber"
            />
            <StatCard
              label="Commitments (90d)"
              value={formatCurrency(analytics?.upcomingCommitments90Days || 0)}
              icon={Layers}
              accent="rose"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h2 className="text-base font-bold text-slate-900">Spending by Vendor (Monthly)</h2>
              <p className="text-xs text-slate-500 mb-4">Top vendors normalized to monthly cost</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={(analytics?.spendingByVendor || []).slice(0, 8)} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                    <YAxis type="category" dataKey="vendor" width={110} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip formatter={(val) => [formatCurrency(val), 'Monthly Cost']} />
                    <Bar dataKey="monthlyCost" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="text-base font-bold text-slate-900">Spending by Category (Monthly)</h2>
              <p className="text-xs text-slate-500 mb-4">Normalized recurring spend by category</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.spendingByCategory || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748b' }} interval={0} angle={-15} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(val) => [formatCurrency(val), 'Monthly Cost']} />
                    <Bar dataKey="monthlyCost" fill="#0f172a" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="text-base font-bold text-slate-900">12-Month Recurring Expenditure Forecast</h2>
            <p className="text-xs text-slate-500 mb-4">Steady-state normalized recurring cost vs. renewals due</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics?.monthlyProjection || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Line type="monotone" dataKey="recurring" name="Monthly Recurring" stroke="#4f46e5" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="renewalsDue" name="Cash Outflow Due" stroke="#10b981" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Upcoming Financial Commitments (90 Days)</h2>
            </div>
            {analytics?.upcomingCommitments?.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No upcoming commitments in the next 90 days.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Contract</th>
                      <th className="px-5 py-3">Vendor</th>
                      <th className="px-5 py-3">Renewal Date</th>
                      <th className="px-5 py-3">Amount Due</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.upcomingCommitments.map((c) => (
                      <tr key={c.id}>
                        <td className="px-5 py-3 font-semibold text-slate-900">{c.name}</td>
                        <td className="px-5 py-3 text-slate-600">{c.vendor}</td>
                        <td className="px-5 py-3 text-slate-700">{formatDate(c.renewalDate)}</td>
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          {formatCurrency(c.amount, c.currency)} ({c.billingFrequency})
                        </td>
                        <td className="px-5 py-3"><StatusBadge status={c.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
