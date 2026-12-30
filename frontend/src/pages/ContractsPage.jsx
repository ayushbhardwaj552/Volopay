import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Eye, ArrowUpDown, FileSpreadsheet } from 'lucide-react';
import Layout from '../components/Layout.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ContractModal from '../components/ContractModal.jsx';
import ContractDetailModal from '../components/ContractDetailModal.jsx';
import api, { getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { CONTRACT_STATUSES, formatCurrency, formatDate, formatRelativeDays } from '../utils/format.js';

export default function ContractsPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [contracts, setContracts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState('renewalDate');
  const [sortOrder, setSortOrder] = useState('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState(null);
  const [detailContract, setDetailContract] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingContract(null);
      setModalOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const fetchContracts = useCallback(async () => {
    try {
      const { data } = await api.get('/contracts', {
        params: {
          search: search.trim() || undefined,
          status: statusFilter,
          category: categoryFilter,
          sort: sortBy,
          order: sortOrder,
        },
      });
      setContracts(data.contracts || []);
      setCategories(data.categories || []);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load contracts.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryFilter, sortBy, sortOrder, showToast]);

  useEffect(() => {
    const timer = setTimeout(fetchContracts, 150);
    return () => clearTimeout(timer);
  }, [fetchContracts]);

  const handleSave = async (payload) => {
    setSaving(true);
    try {
      if (editingContract) {
        await api.patch(`/contracts/${editingContract.id}`, payload);
        showToast(`Updated "${payload.name}" successfully.`);
      } else {
        await api.post('/contracts', payload);
        showToast(`Created "${payload.name}" successfully.`);
      }
      setModalOpen(false);
      setEditingContract(null);
      fetchContracts();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (contract) => {
    if (!window.confirm(`Delete "${contract.name}" (${contract.vendor})? This also removes its reminders.`)) {
      return;
    }
    try {
      await api.delete(`/contracts/${contract.id}`);
      showToast(`Deleted "${contract.name}".`);
      setDetailContract(null);
      fetchContracts();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  return (
    <Layout
      title="Contracts & Subscriptions"
      subtitle="Create, edit, search, and monitor every vendor contract in one place."
      action={
        <button
          onClick={() => {
            setEditingContract(null);
            setModalOpen(true);
          }}
          className="btn-primary py-2"
        >
          <Plus className="h-4 w-4" />
          Add Contract
        </button>
      }
    >
      {/* Filters */}
      <div className="card p-4 mb-5 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by contract name, vendor, category, or owner…"
            className="input-field pl-9"
          />
        </div>
        <div className="flex flex-wrap sm:flex-nowrap gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field sm:w-40"
          >
            <option value="All">All Statuses</option>
            {CONTRACT_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-field sm:w-48"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button
            onClick={() => toggleSort('renewalDate')}
            className="btn-secondary whitespace-nowrap py-2"
            title="Sort by renewal date"
          >
            <ArrowUpDown className="h-4 w-4" />
            Renewal {sortBy === 'renewalDate' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading contracts…</div>
        ) : contracts.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500 mb-3">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No contracts found</h3>
            <p className="mt-1 text-sm text-slate-500">
              Try adjusting your filters, add a contract manually, or ask Claude via MCP.
            </p>
            <button
              onClick={() => {
                setEditingContract(null);
                setModalOpen(true);
              }}
              className="mt-4 btn-primary"
            >
              <Plus className="h-4 w-4" />
              Add Contract
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Contract / Vendor</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5 cursor-pointer hover:text-slate-800" onClick={() => toggleSort('amount')}>
                    Amount {sortBy === 'amount' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th className="px-5 py-3.5 cursor-pointer hover:text-slate-800" onClick={() => toggleSort('renewalDate')}>
                    Renewal Date {sortBy === 'renewalDate' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th className="px-5 py-3.5">Cancel By</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contracts.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => setDetailContract(c)}
                        className="text-left group"
                      >
                        <p className="font-semibold text-slate-900 group-hover:text-indigo-600 transition">
                          {c.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {c.vendor}
                          {c.owner ? ` • ${c.owner}` : ''}
                        </p>
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">{c.category}</td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-semibold text-slate-900">{formatCurrency(c.amount, c.currency)}</p>
                      <p className="text-xs text-slate-500">{c.billingFrequency}</p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{formatDate(c.renewalDate)}</p>
                      <p className="text-xs text-slate-500">{formatRelativeDays(c.renewalDate)}</p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-slate-600">
                      {c.cancellationDeadline ? formatDate(c.cancellationDeadline) : '—'}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setDetailContract(c)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="View details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingContract(c);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                          title="Edit contract"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete contract"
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

      <ContractModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingContract(null);
        }}
        onSave={handleSave}
        initialData={editingContract}
        saving={saving}
      />

      <ContractDetailModal
        contract={detailContract}
        onClose={() => setDetailContract(null)}
        onEdit={(c) => {
          setDetailContract(null);
          setEditingContract(c);
          setModalOpen(true);
        }}
        onDelete={handleDelete}
        onReminderAdded={fetchContracts}
      />
    </Layout>
  );
}
