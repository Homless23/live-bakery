import { X, CheckCircle2, Download } from 'lucide-react';
import api from '../../api';

export default function GuestCheckoutModal({
  checkoutOrder,
  brand,
  sessionToken,
  paymentMethod,
  setPaymentMethod,
  splitAmount,
  setSplitAmount,
  paying,
  onClose,
  onCheckout,
}) {
  if (!checkoutOrder) return null;

  const remaining = Math.max(
    0,
    Math.round((checkoutOrder.total_amount - (checkoutOrder.paid_amount || 0)) * 100) / 100
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-[#1C1917] text-lg">
            Pay for Order {checkoutOrder.order_code}
          </h3>
          <button onClick={onClose} aria-label="Close payment window">
            <X className="w-5 h-5 text-stone-400" />
          </button>
        </div>

        {checkoutOrder.status === 'Paid' ? (
          <div className="text-center space-y-3 py-4">
            <CheckCircle2 className="w-12 h-12 text-[#059669] mx-auto" />
            <p className="font-bold text-[#1C1917]">
              Payment received — thank you for dining with us!
            </p>
            <p className="text-xs text-stone-500">
              Thank you for dining with us. Your receipt is ready below.
            </p>
            <a
              href={`${api.defaults.baseURL}/orders/${checkoutOrder._id}/receipt?token=${encodeURIComponent(sessionToken)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#059669] text-white text-sm font-bold"
            >
              <Download className="w-4 h-4" /> Download PDF Bill
            </a>
          </div>
        ) : (
          <>
            <div className="p-3.5 rounded-2xl bg-[#FAFAF9] border border-stone-200 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-stone-600">Total Amount</span>
                <span className="font-bold text-[#1C1917]">
                  {brand.currency} {checkoutOrder.total_amount}
                </span>
              </div>
              {(checkoutOrder.paid_amount || 0) > 0 && (
                <div className="flex justify-between text-xs text-[#059669] font-semibold">
                  <span>Paid So Far</span>
                  <span>
                    - {brand.currency} {checkoutOrder.paid_amount}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1 border-t border-stone-200">
                <span className="text-stone-700 font-semibold">Remaining Balance</span>
                <span className="font-extrabold text-[#1C1917]">
                  {brand.currency} {remaining}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-stone-500">Split Bill (Optional)</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Full', val: '' },
                  { label: 'Split ÷ 2', val: String(Math.ceil((remaining / 2) * 100) / 100) },
                  { label: 'Split ÷ 3', val: String(Math.ceil((remaining / 3) * 100) / 100) },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setSplitAmount(opt.val)}
                    className={`py-1.5 px-2 rounded-xl border text-xs font-semibold transition ${
                      splitAmount === opt.val
                        ? 'border-[#EA580C] bg-orange-50 text-[#EA580C]'
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1}
                max={remaining}
                step="0.01"
                placeholder={`Custom amount (1 - ${remaining})`}
                value={splitAmount}
                onChange={(e) => setSplitAmount(e.target.value)}
                className="w-full px-3 py-2 border border-stone-200 rounded-xl text-xs"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-stone-500">Select Payment Method</p>
              {[
                { id: 'eSewa', label: 'eSewa Wallet', desc: 'Pay digitally with eSewa' },
                { id: 'Khalti', label: 'Khalti Wallet', desc: 'Pay digitally with Khalti' },
                { id: 'Cash', label: 'Pay Cash to Waiter', desc: 'Settle your bill at the table' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setPaymentMethod(m.id)}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition ${
                    paymentMethod === m.id ? 'border-[#EA580C] bg-orange-50' : 'border-stone-200'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm text-[#1C1917]">{m.label}</div>
                    <div className="text-xs text-stone-500">{m.desc}</div>
                  </div>
                  <span
                    className={`w-4 h-4 rounded-full border-2 ${
                      paymentMethod === m.id
                        ? 'border-[#EA580C] bg-[#EA580C]'
                        : 'border-stone-300'
                    }`}
                  />
                </button>
              ))}
            </div>

            <button
              onClick={onCheckout}
              disabled={paying}
              className="w-full py-3.5 rounded-2xl bg-[#EA580C] hover:bg-orange-700 text-white font-bold text-sm disabled:opacity-60 transition"
            >
              {paying
                ? 'Processing...'
                : `Confirm ${paymentMethod} (${brand.currency} ${splitAmount || remaining})`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
