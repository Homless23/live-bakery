import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  ShieldCheck,
  ChefHat,
  Bell,
  ArrowRight,
  RefreshCw,
  MapPin,
  Phone,
  Sparkles,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../api';
import AppNavbar from '../components/AppNavbar';
import { useBrand } from '../context/BrandContext';

export default function LandingPage() {
  const { brand } = useBrand();
  const [tables, setTables] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [tRes, mRes] = await Promise.all([api.get('/tables'), api.get('/menu')]);
      setTables(tRes.data.tables || []);
      setHighlights((mRes.data.items || []).filter((i) => i.is_available).slice(0, 4));
    } catch (err) {
      console.error('Failed to load tables', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAF9] text-[#1C1917]">
      <AppNavbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {/* Hero Banner */}
        <section
          className="relative overflow-hidden rounded-3xl p-6 sm:p-10 text-white shadow-xl"
          style={{ backgroundColor: 'var(--brand-primary, #1C1917)' }}
        >
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-orange-200 border border-white/10">
              <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
              Open for Dine-In • {brand.tagline}
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Welcome to {brand.cafe_name}
            </h1>
            <p className="text-sm text-stone-300 leading-relaxed">
              Freshly baked breads, live custom celebration cakes, pastries, and café favorites —
              scan or tap your table below to order right from your phone.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-stone-300">
              {brand.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#EA580C]" /> {brand.address}
                </span>
              )}
              {brand.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#EA580C]" /> {brand.phone}
                </span>
              )}
            </div>
          </div>
          <div className="hidden sm:block absolute -right-12 -top-12 w-72 h-72 rounded-full bg-[#EA580C]/20 blur-3xl" />
        </section>

        {/* Fresh Today */}
        {highlights.length > 0 && (
          <section className="space-y-3.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#EA580C]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Fresh Today
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {highlights.map((item) => (
                <div
                  key={item._id}
                  className="bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-sm hover:shadow-md transition"
                >
                  {item.image_url && (
                    <img
                      src={resolveAssetUrl(item.image_url)}
                      alt={item.name}
                      className="w-full h-32 object-cover bg-stone-100"
                    />
                  )}
                  <div className="p-3.5">
                    <p className="font-bold text-[#1C1917] text-sm truncate">{item.name}</p>
                    <p className="text-xs font-bold text-[#EA580C] mt-0.5">
                      {brand.currency} {item.base_price}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Dine-In Tables */}
        <section className="bg-white border border-stone-200 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-orange-50 text-[#EA580C]">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#1C1917]">Dine-In Tables</h2>
                <p className="text-xs text-stone-500">
                  Tap your table to open its live digital menu.
                </p>
              </div>
            </div>
            <button
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-48 rounded-2xl bg-stone-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {tables.map((t) => {
                const cardContent = (
                  <>
                    <div className="w-full flex items-center justify-between mb-2">
                      <span className="font-bold text-[#1C1917] text-sm">
                        Table #{String(t.table_number).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                          t.status === 'Occupied'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-[#059669]'
                        }`}
                      >
                        {t.status === 'Occupied' ? 'Seated' : 'Available'}
                      </span>
                    </div>
                    {t.qr_code_url ? (
                      <img
                        src={t.qr_code_url}
                        alt={`Table ${t.table_number} QR`}
                        className="w-28 aspect-square object-contain rounded-xl bg-white p-1.5 border border-stone-100 my-1"
                      />
                    ) : (
                      <div className="w-28 aspect-square rounded-xl bg-white border border-stone-100 my-1 flex flex-col items-center justify-center text-stone-400">
                        <QrCode className="w-8 h-8 mb-1 text-stone-300" />
                        <span className="text-[10px] font-medium">Scan at table</span>
                      </div>
                    )}
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] group-hover:underline">
                      {t.session_token ? (
                        <>
                          View Menu <ArrowRight className="w-3 h-3" />
                        </>
                      ) : (
                        'QR Protected'
                      )}
                    </span>
                  </>
                );

                return t.session_token ? (
                  <Link
                    key={t._id}
                    to={`/table/${t._id}?token=${t.session_token}`}
                    className="group border border-stone-200 rounded-2xl p-4 hover:border-[#EA580C] hover:shadow-md transition flex flex-col items-center text-center bg-[#FAFAF9]"
                  >
                    {cardContent}
                  </Link>
                ) : (
                  <div
                    key={t._id}
                    className="border border-stone-200 rounded-2xl p-4 flex flex-col items-center text-center bg-[#FAFAF9]"
                  >
                    {cardContent}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Staff Workspaces */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/login?role=Kitchen"
            className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-stone-300 transition flex items-start gap-4"
          >
            <div className="p-3 rounded-xl bg-slate-900 text-white">
              <ChefHat className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h2 className="font-bold text-[#1C1917] text-sm">Kitchen Display</h2>
              <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                High-contrast dark ticket board with live timers and stock controls.
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] mt-2.5">
                Open Kitchen <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>

          <Link
            to="/login?role=Waiter"
            className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-stone-300 transition flex items-start gap-4"
          >
            <div className="p-3 rounded-xl bg-orange-50 text-[#EA580C]">
              <Bell className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h2 className="font-bold text-[#1C1917] text-sm">Waiter & Cashier</h2>
              <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                Table requests, ready order alerts, cash collection & 80mm receipts.
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] mt-2.5">
                Open Service Desk <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>

          <Link
            to="/login?role=Admin"
            className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-stone-300 transition flex items-start gap-4"
          >
            <div className="p-3 rounded-xl bg-emerald-50 text-[#059669]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h2 className="font-bold text-[#1C1917] text-sm">Manager Console</h2>
              <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                Sales analytics, menu management, store branding & printable QRs.
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] mt-2.5">
                Open Manager <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>
        </section>
      </main>
    </div>
  );
}
