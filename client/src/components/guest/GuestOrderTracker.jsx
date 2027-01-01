import { Clock, RotateCcw, Download } from 'lucide-react';
import api from '../../api';

export default function GuestOrderTracker({
  activeOrders,
  statusSteps,
  statusLabels,
  brand,
  sessionToken,
  onReorder,
  onPayOrder,
}) {
  if (!activeOrders || activeOrders.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-[#EA580C]" /> Live Order Status
      </h2>
      {activeOrders.map((ord) => {
        const stepIdx = statusSteps.indexOf(ord.status);
        return (
          <div
            key={ord._id}
            className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="font-extrabold text-[#1C1917] text-sm">{ord.order_code}</span>
                <span className="ml-2 text-xs text-stone-500">
                  {ord.items.length} item(s) • {brand.currency} {ord.total_amount}
                </span>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                  ord.status === 'Paid'
                    ? 'bg-emerald-100 text-[#059669]'
                    : ord.status === 'Ready'
                    ? 'bg-orange-100 text-[#EA580C]'
                    : 'bg-stone-100 text-[#1C1917]'
                }`}
              >
                {statusLabels[ord.status] || ord.status}
              </span>
            </div>

            {ord.status !== 'Paid' && (
              <div className="grid grid-cols-4 gap-2 pt-1">
                {statusSteps.map((st, idx) => {
                  const isCurrent = idx === stepIdx;
                  const isDone = idx <= stepIdx;
                  return (
                    <div key={st} className="text-center">
                      <div
                        className={`h-2 rounded-full mb-1.5 transition-all ${
                          isCurrent
                            ? 'bg-[#EA580C] animate-pulse'
                            : isDone
                            ? 'bg-[#059669]'
                            : 'bg-stone-200'
                        }`}
                      />
                      <span
                        className={`text-[11px] font-semibold ${
                          isCurrent
                            ? 'text-[#EA580C]'
                            : isDone
                            ? 'text-[#059669]'
                            : 'text-stone-400'
                        }`}
                      >
                        {statusLabels[st] || st}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => onReorder(ord)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
              >
                <RotateCcw className="w-3 h-3" /> Order Again
              </button>
              {ord.status !== 'Paid' ? (
                <button
                  onClick={() => onPayOrder(ord)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#EA580C] text-white text-xs font-bold hover:bg-orange-700"
                >
                  Pay Now ({brand.currency}{' '}
                  {Math.max(
                    0,
                    Math.round((ord.total_amount - (ord.paid_amount || 0)) * 100) / 100
                  )}
                  )
                </button>
              ) : (
                <a
                  href={`${api.defaults.baseURL}/orders/${ord._id}/receipt?token=${encodeURIComponent(sessionToken)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#059669] text-white text-xs font-bold hover:bg-emerald-700"
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF Bill
                </a>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
