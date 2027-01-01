import { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  RefreshCw,
  Receipt,
  Utensils,
  Banknote,
  Printer,
} from 'lucide-react';
import api from '../api';
import { useSocket } from '../hooks/useSocket';
import { useBrand } from '../context/BrandContext';
import SaaSSidebar from '../components/SaaSSidebar';
import ThermalReceiptModal from '../components/ThermalReceiptModal';

export default function WaiterPage() {
  const { brand } = useBrand();
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [receiptOrder, setReceiptOrder] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAll = async () => {
    try {
      const [tRes, oRes, aRes] = await Promise.all([
        api.get('/tables'),
        api.get('/orders?active=true'),
        api.get('/alerts'),
      ]);
      setTables(tRes.data.tables || []);
      setOrders(oRes.data.orders || []);
      setAlerts(
        (aRes.data.alerts || []).map((al) => ({
          id: al._id,
          kind: al.type,
          title:
            al.type === 'ready'
              ? `Table ${String(al.table_number).padStart(2, '0')} Order Ready`
              : al.type === 'bill'
              ? `Table ${String(al.table_number).padStart(2, '0')} Requested Bill`
              : `Table ${String(al.table_number).padStart(2, '0')} Called Waiter`,
          detail: al.note || 'Guest requested assistance',
          time: new Date(al.created_at).toLocaleTimeString(),
        }))
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll().catch(console.error);
  }, []);

  useSocket({
    room: 'staff',
    handlers: {
      new_order: (ord) => {
        setOrders((prev) => [ord, ...prev.filter((o) => o._id !== ord._id)]);
        loadAll().catch(() => {});
      },
      status_update: (payload) => {
        if (payload?.status === 'Ready') {
          const tPad = String(payload.table_number || 0).padStart(2, '0');
          showToast(`Order #${payload.order_code} (Table ${tPad}) Ready`);
          setAlerts((prev) => [
            {
              id: `ready-${payload.orderId}-${Date.now()}`,
              kind: 'ready',
              title: `Table ${tPad} Order Ready`,
              detail: `${payload.order_code} is ready for pickup`,
              time: new Date().toLocaleTimeString(),
            },
            ...prev,
          ]);
        }
        loadAll().catch(() => {});
      },
      waiter_call: (payload) => {
        const tPad = String(payload.table_number || 0).padStart(2, '0');
        showToast(`Table #${tPad} is calling for assistance`);
        setAlerts((prev) => [
          {
            id: payload.id || `${Date.now()}`,
            kind: 'waiter',
            title: `Table #${tPad} is calling for assistance`,
            detail: payload.note || 'Guest requested assistance',
            time: new Date().toLocaleTimeString(),
          },
          ...prev,
        ]);
      },
      bill_request: (payload) => {
        const tPad = String(payload.table_number || 0).padStart(2, '0');
        showToast(`Table #${tPad} is ready for the bill`);
        setAlerts((prev) => [
          {
            id: payload.id || `${Date.now()}`,
            kind: 'bill',
            title: `Table #${tPad} is ready for the bill`,
            detail: payload.amount
              ? `Cash bill ${brand.currency} ${payload.amount}`
              : 'Guest would like their bill',
            time: new Date().toLocaleTimeString(),
          },
          ...prev,
        ]);
      },
    },
  });

  const dismissAlert = async (id) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    if (id && /^[a-f\d]{24}$/i.test(id)) {
      api.patch(`/alerts/${id}/ack`).catch(() => {});
    }
  };

  const resetTableSession = async (tableId) => {
    try {
      await api.post(`/tables/${tableId}/reset-session`, { status: 'Free' });
      showToast('Table cleared for new guests');
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to clear table');
    }
  };

  const markServed = async (orderId) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: 'Served' });
      showToast('Order marked as served');
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to mark order served');
    }
  };

  const confirmCashPaid = async (orderId) => {
    try {
      await api.post('/payments/checkout', {
        order_id: orderId,
        method: 'Cash',
        confirm_cash: true,
      });
      showToast('Cash payment recorded and table cleared');
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to confirm cash payment');
    }
  };

  return (
    <SaaSSidebar
      title="Service & Billing"
      subtitle="Live table requests, ready pickups & cashier"
      actions={
        <button
          onClick={loadAll}
          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      }
    >
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1C1917] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 print:hidden">
          <Bell className="w-3.5 h-3.5 text-[#EA580C]" />
          {toast}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          <div className="lg:col-span-2 h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Table Requests */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 h-fit">
            <h2 className="font-bold text-sm text-[#1C1917] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#EA580C]" /> Table Requests ({alerts.length})
            </h2>
            {alerts.length === 0 ? (
              <p className="text-xs text-slate-400 py-10 text-center">No open requests right now</p>
            ) : (
              <div className="space-y-2.5">
                {alerts.map((al) => (
                  <div
                    key={al.id}
                    className={`p-3.5 rounded-xl border flex items-start justify-between gap-2 ${
                      al.kind === 'ready'
                        ? 'bg-emerald-50 border-emerald-200'
                        : al.kind === 'bill'
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-orange-50 border-orange-200'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-xs text-[#1C1917]">{al.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{al.detail}</p>
                      <p className="text-[10px] text-slate-400 mt-1">{al.time}</p>
                    </div>
                    <button
                      onClick={() => dismissAlert(al.id)}
                      className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                      aria-label="Acknowledge request"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Dining Tables & Cashier */}
          <section className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h2 className="font-bold text-sm text-[#1C1917] mb-4 flex items-center gap-2">
                <Utensils className="w-4 h-4 text-[#EA580C]" /> Dining Tables
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {tables.map((t) => (
                  <div
                    key={t._id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#1C1917]">
                        Table #{String(t.table_number).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          t.status === 'Occupied'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-[#059669]'
                        }`}
                      >
                        {t.status === 'Occupied' ? 'Seated' : 'Available'}
                      </span>
                    </div>
                    {t.status === 'Occupied' ? (
                      <button
                        onClick={() => resetTableSession(t._id)}
                        className="w-full py-1.5 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-[#1C1917] hover:bg-slate-100"
                      >
                        Clear Table
                      </button>
                    ) : (
                      <p className="text-[11px] text-slate-400 text-center py-1">
                        Ready for guests
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h2 className="font-bold text-sm text-[#1C1917] mb-4 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#059669]" /> Orders & Billing
              </h2>
              {orders.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No active orders right now</p>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => (
                    <div
                      key={ord._id}
                      className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#1C1917]">
                            Table #{String(ord.table_id?.table_number || 0).padStart(2, '0')} •{' '}
                            {ord.order_code}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-50 text-[#EA580C] font-bold">
                            {ord.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {ord.items.map((i) => `${i.qty}x ${i.name}`).join(', ')} •{' '}
                          <strong className="text-[#1C1917]">
                            {brand.currency}{' '}
                            {Math.max(
                              0,
                              Math.round((ord.total_amount - (ord.paid_amount || 0)) * 100) / 100
                            )}
                          </strong>
                          {(ord.paid_amount || 0) > 0 && (
                            <span className="ml-1.5 text-[#059669] font-semibold">
                              (Paid {brand.currency} {ord.paid_amount} of {ord.total_amount})
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {ord.status === 'Ready' && (
                          <button
                            onClick={() => markServed(ord._id)}
                            className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-xs font-bold hover:bg-orange-700"
                          >
                            Serve Order
                          </button>
                        )}
                        {ord.status !== 'Paid' && (
                          <button
                            onClick={() => confirmCashPaid(ord._id)}
                            className="px-3 py-1.5 rounded-xl bg-[#059669] text-white text-xs font-bold flex items-center gap-1 hover:bg-emerald-700"
                          >
                            <Banknote className="w-3.5 h-3.5" /> Collect Cash
                          </button>
                        )}
                        <button
                          onClick={() => setReceiptOrder(ord)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-[#1C1917] flex items-center gap-1 hover:bg-slate-50"
                        >
                          <Printer className="w-3.5 h-3.5" /> Receipt
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <ThermalReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />
    </SaaSSidebar>
  );
}
