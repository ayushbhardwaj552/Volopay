import { useState, useEffect } from 'react';
import { Building2 } from 'lucide-react';
import Layout from '../components/Layout.jsx';
import api, { getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

export default function VendorsPage() {
  const { showToast } = useToast();
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/contracts/vendors')
      .then((res) => setVendors(res.data.vendors || []))
      .catch((err) => showToast(getApiErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <Layout
      title="Vendors"
      subtitle="Consolidated view of every vendor, active subscription count, and recurring spend."
    >
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading vendors…</div>
      ) : vendors.length === 0 ? (
        <div className="card p-12 text-center">
          <Building2 className="h-8 w-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">No vendors yet</p>
          <p className="text-xs text-slate-500 mt-1">Vendors appear automatically as you add contracts.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {vendors.map((v) => (
            <div key={v.vendor} className="card p-5 flex flex-col justify-between transition hover:border-indigo-200">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white font-bold text-sm">
                    {v.vendor.charAt(0).toUpperCase()}
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {v.activeCount} active
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{v.vendor}</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {v.categories.map((cat) => (
                    <span key={cat} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {cat}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Monthly Spend</p>
                  <p className="mt-0.5 font-bold text-slate-900">{formatCurrency(v.monthlySpend)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Annualized</p>
                  <p className="mt-0.5 font-bold text-slate-900">{formatCurrency(v.annualSpend)}</p>
                </div>
                <div className="col-span-2 flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span>Next renewal</span>
                  <span className="font-semibold text-slate-700">
                    {v.nextRenewal ? formatDate(v.nextRenewal) : '—'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
