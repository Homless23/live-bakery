import { Download } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export default function AnalyticsTab({ analytics, brand, onExportCsv }) {
  if (!analytics) return null;

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={onExportCsv}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#1C1917] hover:bg-slate-50 flex items-center gap-1.5 shadow-sm"
        >
          <Download className="w-3.5 h-3.5 text-[#EA580C]" /> Export Sales CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500 font-semibold">Today&apos;s Revenue</p>
          <p className="text-2xl font-extrabold text-[#1C1917] mt-1">
            {brand.currency} {analytics.kpis.todayRevenue}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500 font-semibold">Active Orders</p>
          <p className="text-2xl font-extrabold text-[#EA580C] mt-1">
            {analytics.kpis.activeOrders}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500 font-semibold">Occupied Tables</p>
          <p className="text-2xl font-extrabold text-[#1C1917] mt-1">
            {analytics.kpis.occupiedTables} / {analytics.kpis.totalTables}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500 font-semibold">Avg Prep Time</p>
          <p className="text-2xl font-extrabold text-[#059669] mt-1">
            {analytics.kpis.avgPrepMinutes} min
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <h3 className="font-bold text-[#1C1917] text-sm mb-4">
            7-Day Revenue ({brand.currency})
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.dailyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#EA580C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <h3 className="font-bold text-[#1C1917] text-sm mb-4">Top Selling Dishes</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.topItems} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="qty" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
