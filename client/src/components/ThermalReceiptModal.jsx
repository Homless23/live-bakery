import { Printer, Download, X } from 'lucide-react';
import api from '../api';
import { useBrand } from '../context/BrandContext';

export default function ThermalReceiptModal({ order, onClose }) {
  const { brand } = useBrand();
  if (!order) return null;

  const tableNum =
    order.table_id && typeof order.table_id === 'object'
      ? order.table_id.table_number
      : order.table_number || '-';

  const handleDownloadPdf = async () => {
    try {
      const { data } = await api.get(`/orders/${order._id}/receipt`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${order.order_code}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore download error
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between print:hidden">
          <h3 className="font-bold text-sm text-[#1C1917]">80mm Thermal Receipt</h3>
          <button onClick={onClose} aria-label="Close receipt preview">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="p-5 bg-slate-50 flex justify-center">
          <div className="thermal-receipt w-[76mm] bg-white p-4 border border-slate-200 rounded-lg font-mono text-[11px] text-black space-y-2 shadow-sm">
            <div className="text-center border-b border-dashed border-slate-400 pb-2">
              <p className="font-bold text-sm">{brand.cafe_name}</p>
              <p className="text-[10px]">{brand.address}</p>
              {brand.phone && <p className="text-[10px]">{brand.phone}</p>}
              {brand.pan_vat && <p className="text-[10px]">{brand.pan_vat}</p>}
            </div>

            <div className="space-y-0.5 text-[10px] border-b border-dashed border-slate-400 pb-2">
              <div className="flex justify-between">
                <span>Order:</span>
                <span className="font-bold">{order.order_code}</span>
              </div>
              <div className="flex justify-between">
                <span>Table:</span>
                <span>#{tableNum}</span>
              </div>
              <div className="flex justify-between">
                <span>Date:</span>
                <span>{new Date(order.created_at || Date.now()).toLocaleString()}</span>
              </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-400 pb-2">
              {(order.items || []).map((it, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <span className="truncate">
                    {it.qty}x {it.name}
                    {it.variant && it.variant !== 'Standard' ? ` (${it.variant})` : ''}
                  </span>
                  <span className="shrink-0">
                    {brand.currency} {it.qty * it.unit_price}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-between font-bold text-xs pt-1">
              <span>TOTAL</span>
              <span>
                {brand.currency} {order.total_amount}
              </span>
            </div>

            <p className="text-center text-[10px] pt-2 border-t border-dashed border-slate-400">
              Thank you for visiting {brand.cafe_name}, Bhaktapur! Visit us again.
            </p>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 flex items-center gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="flex-1 py-2.5 rounded-xl bg-[#1C1917] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-black transition"
          >
            <Printer className="w-3.5 h-3.5" /> Print 80mm
          </button>
          <button
            onClick={handleDownloadPdf}
            className="flex-1 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-orange-700 transition"
          >
            <Download className="w-3.5 h-3.5" /> PDF Bill
          </button>
        </div>
      </div>
    </div>
  );
}
