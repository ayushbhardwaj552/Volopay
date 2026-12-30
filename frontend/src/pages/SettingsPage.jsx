import { useState, useEffect, useCallback } from 'react';
import { Save, Database, Bell, CheckCircle2, Trash2, RefreshCw } from 'lucide-react';
import Layout from '../components/Layout.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import api, { getApiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate } from '../utils/format.js';

const PLAN_OPTIONS = [
  { id: 'STARTER', name: 'Starter', price: 'Free', limit: 'Up to 5 contracts' },
  { id: 'PRO', name: 'Pro', price: '₹499/mo', limit: 'Up to 100 contracts' },
  { id: 'BUSINESS', name: 'Business', price: '₹1,499/mo', limit: 'Unlimited contracts' },
];

export default function SettingsPage() {
  const { user, usage, updateUser, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [plan, setPlan] = useState(user?.plan || 'STARTER');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [reminders, setReminders] = useState([]);
  const [checkingDue, setCheckingDue] = useState(false);

  const loadReminders = useCallback(async () => {
    try {
      const { data } = await api.get('/reminders');
      setReminders(data.reminders || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadReminders();
    refreshUser();
  }, [loadReminders, refreshUser]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch('/auth/me', { name: name.trim(), plan });
      updateUser(data.user);
      showToast('Account settings saved.');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      const { data } = await api.post('/auth/load-sample-data');
      showToast(data.message);
      refreshUser();
      loadReminders();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleMarkCompleted = async (id) => {
    try {
      await api.patch(`/reminders/${id}`, { status: 'Completed' });
      showToast('Reminder marked completed.');
      loadReminders();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeleteReminder = async (id) => {
    try {
      await api.delete(`/reminders/${id}`);
      showToast('Reminder deleted.');
      loadReminders();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleCheckDue = async () => {
    setCheckingDue(true);
    try {
      const { data } = await api.post('/reminders/check-due');
      showToast(`Checked due reminders: ${data.remindersProcessed} sent, ${data.alertsCreated} alerts created.`);
      loadReminders();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setCheckingDue(false);
    }
  };

  return (
    <Layout
      title="Settings & Reminders"
      subtitle="Manage your profile, subscription tier, sample data, and scheduled reminders."
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Account & Plan</h2>
            <div>
              <label className="label">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label">Email Address</label>
              <input
                type="email"
                readOnly
                value={user?.email || ''}
                className="input-field bg-slate-50 text-slate-500"
              />
            </div>
            <div>
              <label className="label">Subscription Plan (MVP selector)</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PLAN_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlan(p.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      plan === p.id
                        ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-bold text-slate-900">{p.name}</p>
                    <p className="text-xs font-semibold text-indigo-600">{p.price}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{p.limit}</p>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Current usage: <strong>{usage?.contracts ?? 0}</strong> contracts stored.
              </p>
            </div>
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving…' : 'Save Settings'}
            </button>
          </form>

          <div className="card p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Database className="h-4 w-4 text-indigo-600" />
                Demo Sample Data
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Load 8 realistic SaaS & vendor contracts (AWS Cloud Hosting, Vercel Pro, MongoDB Atlas, Figma Professional, Slack Business, Google Workspace, Domain Registration, and Office Equipment Maintenance) without overwriting any of your existing contracts.
              </p>
            </div>
            <div className="mt-6">
              <button onClick={handleLoadSample} disabled={seeding} className="btn-secondary">
                <Database className="h-4 w-4" />
                {seeding ? 'Loading Sample Data…' : 'Load Sample Data'}
              </button>
            </div>
          </div>
        </div>

        {/* Reminders Management */}
        <div className="card overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Bell className="h-4 w-4 text-indigo-600" />
                Scheduled Reminders
              </h2>
              <p className="text-xs text-slate-500">
                Background scheduler runs every 15 minutes even when Claude is closed.
              </p>
            </div>
            <button onClick={handleCheckDue} disabled={checkingDue} className="btn-secondary py-1.5 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${checkingDue ? 'animate-spin' : ''}`} />
              Run Due Check Now
            </button>
          </div>
          {reminders.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No reminders scheduled yet. Add one from a contract’s detail modal or ask Claude via MCP.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Contract</th>
                    <th className="px-6 py-3">Reminder Date</th>
                    <th className="px-6 py-3">Message</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reminders.map((r) => (
                    <tr key={r.id}>
                      <td className="px-6 py-3 font-semibold text-slate-900 whitespace-nowrap">
                        {r.contract?.name || 'Contract'}
                      </td>
                      <td className="px-6 py-3 text-slate-600 whitespace-nowrap">{formatDate(r.reminderDate)}</td>
                      <td className="px-6 py-3 text-slate-700 max-w-xs truncate">{r.message}</td>
                      <td className="px-6 py-3 whitespace-nowrap"><StatusBadge status={r.status} /></td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {r.status !== 'Completed' && (
                            <button
                              onClick={() => handleMarkCompleted(r.id)}
                              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                              title="Mark completed"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteReminder(r.id)}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Delete reminder"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
