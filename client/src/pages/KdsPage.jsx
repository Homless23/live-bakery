import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChefHat,
  Clock,
  CheckCircle2,
  Flame,
  PackageX,
  Volume2,
  VolumeX,
  Undo2,
  X,
  LogOut,
  Home,
} from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';
import { useSocket } from '../hooks/useSocket';
import { playTicketChime } from '../utils/sound';

function ElapsedTimer({ createdAt }) {
  const [mins, setMins] = useState(0);

  useEffect(() => {
    const calc = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));
      setMins(diff);
    };
    calc();
    const id = setInterval(calc, 15000);
    return () => clearInterval(id);
  }, [createdAt]);

  const badgeClass =
    mins > 15
      ? 'bg-red-500/25 text-red-300 border-red-500/40'
      : mins >= 10
      ? 'bg-amber-500/25 text-amber-300 border-amber-500/40'
      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-mono font-bold px-2.5 py-1 rounded-lg border ${badgeClass}`}
    >
      <Clock className="w-3.5 h-3.5" /> {mins}m
    </span>
  );
}

export default function KdsPage() {
  const { user, logout } = useAuth();
  const { brand } = useBrand();
  const [orders, setOrders] = useState([]);
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stockDrawerOpen, setStockDrawerOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [lastReadyOrderId, setLastReadyOrderId] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadData = async () => {
    try {
      const [ordRes, menuRes] = await Promise.all([
        api.get('/orders?active=true'),
        api.get('/menu'),
      ]);
      setOrders(
        (ordRes.data.orders || []).filter((o) => ['Pending', 'Preparing'].includes(o.status))
      );
      setMenu(menuRes.data.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  useSocket({
    room: 'kitchen',
    handlers: {
      new_order: (order) => {
        if (!muted) playTicketChime();
        const tPad = String(order.table_id?.table_number || 0).padStart(2, '0');
        const itemCount = (order.items || []).reduce((s, i) => s + (i.qty || 1), 0);
        showToast(`New order — Table #${tPad} (${itemCount} ${itemCount === 1 ? 'item' : 'items'})`);
        setOrders((prev) => {
          if (prev.some((o) => o._id === order._id)) return prev;
          return [...prev, order];
        });
      },
      status_update: (payload) => {
        if (!payload?.order) return;
        setOrders((prev) => {
          if (['Ready', 'Served', 'Paid', 'Cancelled'].includes(payload.status)) {
            return prev.filter((o) => o._id !== payload.order._id);
          }
          return prev.map((o) => (o._id === payload.order._id ? payload.order : o));
        });
      },
      stock_update: (updated) => {
        setMenu((prev) => prev.map((m) => (m._id === updated._id ? updated : m)));
      },
    },
  });

  const updateStatus = async (orderId, status) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      if (status === 'Ready') {
        setLastReadyOrderId(orderId);
        setOrders((prev) => prev.filter((o) => o._id !== orderId));
      } else {
        setOrders((prev) => prev.map((o) => (o._id === orderId ? { ...o, status } : o)));
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update order status');
    }
  };

  const undoLastReady = async () => {
    if (!lastReadyOrderId) return;
    try {
      const { data } = await api.patch(`/orders/${lastReadyOrderId}/status`, {
        status: 'Preparing',
      });
      setLastReadyOrderId(null);
      if (data?.order) {
        setOrders((prev) => [...prev, data.order]);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to undo status');
    }
  };

  const toggleStock = async (item) => {
    try {
      const { data } = await api.patch(`/menu/${item._id}/stock`, {
        is_available: !item.is_available,
      });
      setMenu((prev) => prev.map((m) => (m._id === item._id ? data.item : m)));
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to toggle stock');
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#EA580C] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold">
          {toast}
        </div>
      )}
      {/* Dark Mode Header */}
      <header className="bg-[#1E293B] border-b border-slate-700/80 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-[#EA580C] text-white">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-extrabold text-base sm:text-lg tracking-tight text-white">
              {brand.cafe_name} • Kitchen Display
            </h1>
            <p className="text-xs text-slate-400">
              {orders.length} active {orders.length === 1 ? 'ticket' : 'tickets'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastReadyOrderId && (
            <button
              onClick={undoLastReady}
              className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Undo2 className="w-4 h-4" /> Undo Ready
            </button>
          )}
          <button
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (!next) playTicketChime();
            }}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            {muted ? 'Muted' : 'Sound On'}
          </button>
          <button
            onClick={() => setStockDrawerOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
          >
            <PackageX className="w-4 h-4" /> Dish Availability
          </button>
          <Link
            to="/"
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1"
          >
            <Home className="w-3.5 h-3.5" /> Tables
          </Link>
          {user?.role === 'Admin' && (
            <Link
              to="/admin"
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold"
            >
              Manager
            </Link>
          )}
          <button
            onClick={logout}
            aria-label="Sign out"
            className="p-2 rounded-xl bg-slate-800 hover:bg-red-600/80 border border-slate-700 text-slate-300 hover:text-white transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-64 rounded-2xl bg-[#1E293B] animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-[#1E293B] border border-slate-700/80 rounded-3xl p-14 text-center">
            <ChefHat className="w-12 h-12 mx-auto text-slate-500 mb-3" />
            <p className="font-bold text-lg text-white">
              Kitchen is clear! Waiting for the next ticket.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              New dine-in orders will chime and appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {orders.map((ord) => {
              const tablePad = String(ord.table_id?.table_number || 0).padStart(2, '0');
              const isPreparing = ord.status === 'Preparing';
              return (
                <div
                  key={ord._id}
                  className={`bg-[#1E293B] rounded-2xl border-2 shadow-xl overflow-hidden flex flex-col justify-between ${
                    isPreparing ? 'border-[#EA580C]' : 'border-slate-600'
                  }`}
                >
                  <div>
                    <div
                      className={`px-5 py-3.5 flex items-center justify-between border-b border-slate-700/70 ${
                        isPreparing ? 'bg-[#EA580C]/15' : 'bg-slate-800/70'
                      }`}
                    >
                      <div>
                        <span className="font-extrabold text-xl tracking-wide text-white">
                          TABLE {tablePad}
                        </span>
                        <span className="ml-2.5 text-xs font-mono text-slate-400">
                          {ord.order_code}
                        </span>
                      </div>
                      <ElapsedTimer createdAt={ord.created_at} />
                    </div>

                    <div className="p-5 space-y-3">
                      {ord.items.map((it, idx) => (
                        <div
                          key={idx}
                          className="border-b border-slate-700/60 pb-2.5 last:border-0"
                        >
                          <div className="flex items-center justify-between text-base font-bold text-white">
                            <span>
                              {it.qty}x {it.name}
                            </span>
                            {it.variant && it.variant !== 'Standard' && (
                              <span className="text-xs px-2.5 py-0.5 rounded-lg bg-slate-700 text-slate-200 font-semibold">
                                {it.variant}
                              </span>
                            )}
                          </div>
                          {it.notes && (
                            <div className="mt-1.5 inline-block text-xs font-bold text-amber-200 bg-amber-400/20 border border-amber-400/40 px-2.5 py-1 rounded-full">
                              Note: {it.notes}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 bg-slate-900/50 border-t border-slate-700/70">
                    {ord.status === 'Pending' ? (
                      <button
                        onClick={() => updateStatus(ord._id, 'Preparing')}
                        className="w-full py-3.5 rounded-xl bg-[#EA580C] hover:bg-orange-600 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition shadow-md"
                      >
                        <Flame className="w-5 h-5" /> Start Preparing
                      </button>
                    ) : (
                      <button
                        onClick={() => updateStatus(ord._id, 'Ready')}
                        className="w-full py-3.5 rounded-xl bg-[#059669] hover:bg-emerald-600 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition shadow-md"
                      >
                        <CheckCircle2 className="w-5 h-5" /> Mark Ready
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Slide-over Out-of-Stock Drawer */}
      {stockDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex justify-end">
          <div className="bg-[#1E293B] border-l border-slate-700 w-full max-w-sm h-full flex flex-col text-white">
            <div className="px-5 py-4 border-b border-slate-700 flex items-center justify-between">
              <h2 className="font-bold text-base">Dish Availability</h2>
              <button
                onClick={() => setStockDrawerOpen(false)}
                aria-label="Close dish availability"
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {menu.map((item) => (
                <div
                  key={item._id}
                  className="p-3 rounded-xl bg-slate-800/70 border border-slate-700 flex items-center justify-between"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-sm text-white truncate">{item.name}</p>
                    <p className="text-xs text-slate-400">{item.category}</p>
                  </div>
                  <button
                    onClick={() => toggleStock(item)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ${
                      item.is_available
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-red-500/20 text-red-300 border border-red-500/30'
                    }`}
                  >
                    {item.is_available ? 'Available' : 'Sold Out'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
