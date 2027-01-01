import { Link } from 'react-router-dom';
import { MapPin, Printer, Plus } from 'lucide-react';

export default function TablesTab({ tables, geofence, onToggleGeofence, onAddTable }) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <MapPin className="w-5 h-5 text-[#EA580C]" />
          <div>
            <h3 className="font-bold text-[#1C1917] text-sm">
              In-Bakery Location Check ({geofence.maxRadius}m)
            </h3>
            <p className="text-xs text-slate-500">
              Require guests to be inside the bakery to place an order
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {tables[0] && (
            <>
              <Link
                to={`/table/${tables[0]._id}?token=${tables[0].session_token}&lat=${geofence.lat}&lon=${geofence.lon}`}
                className="px-3 py-2 rounded-xl border border-emerald-300 text-[#059669] text-xs font-bold hover:bg-emerald-50"
              >
                Test Inside
              </Link>
              <Link
                to={`/table/${tables[0]._id}?token=${tables[0].session_token}&lat=${geofence.lat + 0.002}&lon=${geofence.lon}`}
                className="px-3 py-2 rounded-xl border border-red-300 text-red-700 text-xs font-bold hover:bg-red-50"
              >
                Test Outside
              </Link>
            </>
          )}
          <button
            onClick={onToggleGeofence}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              geofence.enabled ? 'bg-[#059669] text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {geofence.enabled ? 'Location Check: On' : 'Location Check: Off'}
          </button>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl border border-slate-300 text-[#1C1917] text-xs font-bold flex items-center gap-1"
          >
            <Printer className="w-4 h-4" /> Print Table QRs
          </button>
          <button
            onClick={onAddTable}
            className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Add Table
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {tables.map((t) => (
          <div
            key={t._id}
            className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm text-center space-y-2"
          >
            <p className="font-bold text-[#1C1917]">Table #{t.table_number}</p>
            {t.qr_code_url && (
              <img
                src={t.qr_code_url}
                alt={`QR Table ${t.table_number}`}
                className="w-32 aspect-square object-contain mx-auto"
              />
            )}
            <a
              href={t.qr_code_url}
              download={`table-${t.table_number}-qr.png`}
              className="inline-block text-xs font-bold text-[#EA580C] hover:underline print:hidden"
            >
              Save QR Image
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
