import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { BILLING_FREQUENCIES, CATEGORIES, CONTRACT_STATUSES, CURRENCIES, toInputDate } from '../utils/format.js';

const EMPTY_FORM = {
  name: '',
  vendor: '',
  category: 'Cloud Infrastructure',
  description: '',
  amount: '',
  currency: 'INR',
  billingFrequency: 'Monthly',
  startDate: new Date().toISOString().split('T')[0],
  renewalDate: '',
  cancellationDeadline: '',
  status: 'Active',
  owner: '',
  notes: '',
};

export default function ContractModal({ isOpen, onClose, onSave, initialData = null, saving = false }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setForm({
        name: initialData.name || '',
        vendor: initialData.vendor || '',
        category: initialData.category || 'Software',
        description: initialData.description || '',
        amount: initialData.amount ?? '',
        currency: initialData.currency || 'INR',
        billingFrequency: initialData.billingFrequency || 'Monthly',
        startDate: toInputDate(initialData.startDate) || new Date().toISOString().split('T')[0],
        renewalDate: toInputDate(initialData.renewalDate),
        cancellationDeadline: toInputDate(initialData.cancellationDeadline),
        status: initialData.status || 'Active',
        owner: initialData.owner || '',
        notes: initialData.notes || '',
      });
    } else {
      const nextMonth = new Date();
      nextMonth.setDate(nextMonth.getDate() + 30);
      setForm({
        ...EMPTY_FORM,
        renewalDate: nextMonth.toISOString().split('T')[0],
      });
    }
    setErrors({});
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Contract name is required.';
    if (!form.vendor.trim()) next.vendor = 'Vendor name is required.';
    if (!form.category.trim()) next.category = 'Category is required.';
    if (form.amount === '' || Number.isNaN(Number(form.amount)) || Number(form.amount) < 0) {
      next.amount = 'Enter a valid amount (0 or higher).';
    }
    if (!form.startDate) next.startDate = 'Start date is required.';
    if (!form.renewalDate) next.renewalDate = 'Renewal date is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSave({
      ...form,
      amount: Number(form.amount),
      cancellationDeadline: form.cancellationDeadline || null,
      description: form.description.trim() || null,
      owner: form.owner.trim() || null,
      notes: form.notes.trim() || null,
    });
  };

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {initialData ? 'Edit Contract' : 'Add New Contract'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes persist directly to MongoDB Atlas and sync immediately with Claude MCP.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Contract Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                placeholder="e.g. AWS Cloud Hosting"
                className="input-field"
              />
              {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
            </div>

            <div>
              <label className="label">Vendor *</label>
              <input
                type="text"
                value={form.vendor}
                onChange={(e) => setField('vendor', e.target.value)}
                placeholder="e.g. Amazon Web Services"
                className="input-field"
              />
              {errors.vendor && <p className="mt-1 text-xs text-rose-600">{errors.vendor}</p>}
            </div>

            <div>
              <label className="label">Category *</label>
              <select
                value={CATEGORIES.includes(form.category) ? form.category : 'Other'}
                onChange={(e) => setField('category', e.target.value)}
                className="input-field"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              {errors.category && <p className="mt-1 text-xs text-rose-600">{errors.category}</p>}
            </div>

            <div>
              <label className="label">Status</label>
              <select
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
                className="input-field"
              >
                {CONTRACT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Amount *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.amount}
                onChange={(e) => setField('amount', e.target.value)}
                placeholder="12000"
                className="input-field"
              />
              {errors.amount && <p className="mt-1 text-xs text-rose-600">{errors.amount}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Currency</label>
                <select
                  value={form.currency}
                  onChange={(e) => setField('currency', e.target.value)}
                  className="input-field"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Frequency</label>
                <select
                  value={form.billingFrequency}
                  onChange={(e) => setField('billingFrequency', e.target.value)}
                  className="input-field"
                >
                  {BILLING_FREQUENCIES.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label">Start Date *</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setField('startDate', e.target.value)}
                className="input-field"
              />
              {errors.startDate && <p className="mt-1 text-xs text-rose-600">{errors.startDate}</p>}
            </div>

            <div>
              <label className="label">Renewal Date *</label>
              <input
                type="date"
                value={form.renewalDate}
                onChange={(e) => setField('renewalDate', e.target.value)}
                className="input-field"
              />
              {errors.renewalDate && <p className="mt-1 text-xs text-rose-600">{errors.renewalDate}</p>}
            </div>

            <div>
              <label className="label">Cancellation Deadline</label>
              <input
                type="date"
                value={form.cancellationDeadline}
                onChange={(e) => setField('cancellationDeadline', e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="label">Owner / Team</label>
              <input
                type="text"
                value={form.owner}
                onChange={(e) => setField('owner', e.target.value)}
                placeholder="e.g. DevOps Team"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="label">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder="What does this contract or subscription cover?"
              className="input-field resize-none"
            />
          </div>

          <div>
            <label className="label">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setField('notes', e.target.value)}
              placeholder="Renewal negotiation tips, seat count, payment card info..."
              className="input-field resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : initialData ? 'Save Changes' : 'Create Contract'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
