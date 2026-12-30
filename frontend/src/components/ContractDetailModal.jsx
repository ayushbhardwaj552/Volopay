import { useState } from 'react';
import { X, Pencil, Trash2, Calendar, Bell, Building2, Tag, User, FileText } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { formatCurrency, formatDate, formatRelativeDays } from '../utils/format.js';
import api, { getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

export default function ContractDetailModal({ contract, onClose, onEdit, onDelete, onReminderAdded }) {
  const { showToast } = useToast();
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [reminderDate, setReminderDate] = useState('');
  const [reminderMessage, setReminderMessage] = useState('');
  const [submittingReminder, setSubmittingReminder] = useState(false);

  if (!contract) return null;

  const handleAddReminder = async (e) => {
    e.preventDefault();
    if (!reminderDate || !reminderMessage.trim()) return;
    setSubmittingReminder(true);
    try {
      await api.post('/reminders', {
        contractId: contract.id,
        reminderDate,
        message: reminderMessage.trim(),
      });
      showToast('Reminder scheduled successfully.');
      setReminderDate('');
      setReminderMessage('');
      setShowReminderForm(false);
      onReminderAdded?.();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmittingReminder(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900 truncate">{contract.name}</h2>
              <StatusBadge status={contract.status} />
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              {contract.vendor}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5">
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Billing Amount</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatCurrency(contract.amount, contract.currency)}
              </p>
              <p className="text-xs text-slate-500">per {contract.billingFrequency}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Next Renewal</p>
              <p className="mt-1 text-base font-bold text-slate-900">{formatDate(contract.renewalDate)}</p>
              <p className="text-xs font-medium text-indigo-600">{formatRelativeDays(contract.renewalDate)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
            <div className="flex items-start gap-2">
              <Tag className="h-4 w-4 text-slate-400 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Category</p>
                <p className="font-medium text-slate-900">{contract.category}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <User className="h-4 w-4 text-slate-400 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Owner</p>
                <p className="font-medium text-slate-900">{contract.owner || 'Unassigned'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Calendar className="h-4 w-4 text-slate-400 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Start Date</p>
                <p className="font-medium text-slate-900">{formatDate(contract.startDate)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Calendar className="h-4 w-4 text-rose-400 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Cancellation Deadline</p>
                <p className="font-medium text-slate-900">
                  {contract.cancellationDeadline ? formatDate(contract.cancellationDeadline) : 'Not set'}
                </p>
              </div>
            </div>
          </div>

          {contract.description && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Description
              </p>
              <p className="text-sm text-slate-700 leading-relaxed">{contract.description}</p>
            </div>
          )}

          {contract.notes && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 mb-1">Notes</p>
              <p className="text-sm text-amber-900 leading-relaxed">{contract.notes}</p>
            </div>
          )}

          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5" /> Renewal Reminder
              </p>
              <button
                onClick={() => setShowReminderForm((v) => !v)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {showReminderForm ? 'Cancel' : '+ Add Reminder'}
              </button>
            </div>

            {showReminderForm && (
              <form onSubmit={handleAddReminder} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <label className="label">Reminder Date</label>
                  <input
                    type="date"
                    required
                    value={reminderDate}
                    onChange={(e) => setReminderDate(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label">Message</label>
                  <input
                    type="text"
                    required
                    value={reminderMessage}
                    onChange={(e) => setReminderMessage(e.target.value)}
                    placeholder={`Review ${contract.name} before renewal`}
                    className="input-field"
                  />
                </div>
                <button type="submit" disabled={submittingReminder} className="btn-primary w-full py-2">
                  {submittingReminder ? 'Scheduling…' : 'Schedule Reminder'}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
          <button
            onClick={() => onDelete(contract)}
            className="btn-danger py-2"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
          <div className="flex items-center gap-2.5">
            <button onClick={onClose} className="btn-secondary py-2">
              Close
            </button>
            <button
              onClick={() => onEdit(contract)}
              className="btn-primary py-2"
            >
              <Pencil className="h-4 w-4" />
              Edit Contract
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
