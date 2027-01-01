import { X, Minus, Plus, Sparkles } from 'lucide-react';

export default function GuestCartDrawer({
  open,
  cart,
  cartTotal,
  recommendations,
  brand,
  onClose,
  onUpdateQty,
  onQuickAddRecommendation,
  onPlaceOrder,
}) {
  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <h3 className="font-extrabold text-[#1C1917] text-lg">Your Order</h3>
          <button onClick={onClose} aria-label="Close cart">
            <X className="w-5 h-5 text-stone-400" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {cart.length === 0 && (
            <p className="text-center text-sm text-stone-500 py-8">
              Nothing on your plate yet — tap + Add on any dish to start.
            </p>
          )}
          {cart.map((c, idx) => (
            <div
              key={`${c.item_id}-${c.variant}-${idx}`}
              className="flex items-center justify-between border-b border-stone-100 pb-3"
            >
              <div className="min-w-0 pr-3">
                <p className="font-bold text-sm text-[#1C1917] truncate">
                  {c.name}{' '}
                  {c.variant !== 'Standard' && (
                    <span className="text-xs font-medium text-stone-500">({c.variant})</span>
                  )}
                </p>
                {c.notes && (
                  <p className="text-xs font-semibold text-amber-700 mt-0.5">Note: {c.notes}</p>
                )}
                <p className="text-xs font-bold text-[#EA580C] mt-0.5">
                  {brand.currency} {c.unit_price * c.qty}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => onUpdateQty(idx, -1)}
                  aria-label={`Decrease quantity of ${c.name}`}
                  className="w-7 h-7 rounded-lg border border-stone-200 flex items-center justify-center text-stone-700"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-sm font-extrabold w-5 text-center">{c.qty}</span>
                <button
                  onClick={() => onUpdateQty(idx, 1)}
                  aria-label={`Increase quantity of ${c.name}`}
                  className="w-7 h-7 rounded-lg border border-stone-200 flex items-center justify-center text-stone-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {recommendations.length > 0 && (
            <div className="bg-[#FAFAF9] rounded-2xl p-3.5 border border-stone-200 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]">
                <Sparkles className="w-4 h-4 text-[#EA580C]" />
                Diners also pair this with
              </div>
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {recommendations.map((rec) => (
                  <div
                    key={rec._id}
                    className="min-w-[140px] bg-white rounded-xl p-2.5 border border-stone-200 flex flex-col justify-between shrink-0"
                  >
                    <div>
                      <p className="font-bold text-xs text-[#1C1917] truncate">{rec.name}</p>
                      <p className="text-[11px] font-bold text-[#EA580C] mt-0.5">
                        {brand.currency} {rec.base_price}
                      </p>
                    </div>
                    <button
                      onClick={() => onQuickAddRecommendation(rec)}
                      className="mt-2 w-full py-1.5 rounded-lg bg-orange-50 text-[#EA580C] text-[11px] font-extrabold hover:bg-[#EA580C] hover:text-white transition"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-5 border-t border-stone-200 bg-[#FAFAF9] flex items-center justify-between">
          <div>
            <p className="text-xs text-stone-500">Total</p>
            <p className="text-lg font-extrabold text-[#1C1917]">
              {brand.currency} {cartTotal}
            </p>
          </div>
          <button
            onClick={onPlaceOrder}
            className="px-6 py-3 rounded-2xl bg-[#EA580C] hover:bg-orange-700 text-white font-bold text-sm shadow-sm transition"
          >
            Place Order
          </button>
        </div>
      </div>
    </div>
  );
}
