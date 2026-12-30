import { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalIcon, AlertTriangle } from 'lucide-react';
import Layout from '../components/Layout.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import api, { getApiErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dateKey(d) {
  const dt = new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export default function CalendarPage() {
  const { showToast } = useToast();
  const [contracts, setContracts] = useState([]);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedKey, setSelectedKey] = useState(() => dateKey(new Date()));

  useEffect(() => {
    api
      .get('/contracts')
      .then((res) => setContracts(res.data.contracts || []))
      .catch((err) => showToast(getApiErrorMessage(err), 'error'));
  }, [showToast]);

  const eventsByDay = useMemo(() => {
    const map = {};
    for (const c of contracts) {
      if (c.status === 'Cancelled') continue;
      if (c.renewalDate) {
        const k = dateKey(c.renewalDate);
        map[k] = map[k] || [];
        map[k].push({ type: c.status === 'Expiring' ? 'expiring' : 'renewal', contract: c });
      }
      if (c.cancellationDeadline) {
        const k = dateKey(c.cancellationDeadline);
        map[k] = map[k] || [];
        map[k].push({ type: 'cancellation', contract: c });
      }
    }
    return map;
  }, [contracts]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));

  const selectedEvents = eventsByDay[selectedKey] || [];
  const monthLabel = currentDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <Layout
      title="Renewal Calendar"
      subtitle="Visualize upcoming renewals, expiring contracts, and cancellation deadlines."
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-slate-900">{monthLabel}</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
                className="btn-secondary p-2"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  setCurrentDate(now);
                  setSelectedKey(dateKey(now));
                }}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                Today
              </button>
              <button
                onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
                className="btn-secondary p-2"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 mb-4">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Renewal
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Expiring
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Cancellation Deadline
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-2">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1">{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((dayObj, idx) => {
              if (!dayObj) return <div key={`empty-${idx}`} className="h-20 rounded-lg bg-slate-50/50" />;
              const k = dateKey(dayObj);
              const evts = eventsByDay[k] || [];
              const isSelected = selectedKey === k;
              const isToday = k === dateKey(new Date());

              return (
                <button
                  key={k}
                  onClick={() => setSelectedKey(k)}
                  className={`h-20 rounded-lg border p-1.5 text-left flex flex-col justify-between transition ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday ? 'bg-indigo-600 text-white' : 'text-slate-700'
                    }`}
                  >
                    {dayObj.getDate()}
                  </span>
                  {evts.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {evts.slice(0, 4).map((e, i) => (
                        <span
                          key={i}
                          className={`h-2 w-2 rounded-full ${
                            e.type === 'expiring'
                              ? 'bg-rose-500'
                              : e.type === 'cancellation'
                              ? 'bg-amber-500'
                              : 'bg-indigo-500'
                          }`}
                        />
                      ))}
                      {evts.length > 4 && (
                        <span className="text-[10px] font-bold text-slate-500">+{evts.length - 4}</span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Details */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalIcon className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">{formatDate(selectedKey)}</h3>
          </div>

          {selectedEvents.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No renewals or cancellation deadlines on this date.
            </div>
          ) : (
            <div className="space-y-3">
              {selectedEvents.map((evt, idx) => (
                <div key={`${evt.contract.id}-${evt.type}-${idx}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide ${
                        evt.type === 'cancellation'
                          ? 'text-amber-700'
                          : evt.type === 'expiring'
                          ? 'text-rose-700'
                          : 'text-indigo-700'
                      }`}
                    >
                      {evt.type === 'cancellation' && <AlertTriangle className="h-3 w-3" />}
                      {evt.type === 'cancellation'
                        ? 'Cancel Deadline'
                        : evt.type === 'expiring'
                        ? 'Expiring Renewal'
                        : 'Contract Renewal'}
                    </span>
                    <StatusBadge status={evt.contract.status} />
                  </div>
                  <p className="text-sm font-bold text-slate-900">{evt.contract.name}</p>
                  <p className="text-xs text-slate-500">{evt.contract.vendor}</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {formatCurrency(evt.contract.amount, evt.contract.currency)}{' '}
                    <span className="text-xs font-normal text-slate-500">/ {evt.contract.billingFrequency}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
