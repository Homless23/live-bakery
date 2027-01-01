export default function BrandingTab({
  brandForm,
  setBrandForm,
  themePresets,
  savingBrand,
  onSaveBrand,
}) {
  return (
    <form
      onSubmit={onSaveBrand}
      className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm max-w-2xl space-y-5"
    >
      <div>
        <h3 className="font-bold text-[#1C1917] text-base">Store &amp; Branding</h3>
        <p className="text-xs text-slate-500">
          Customize your café name, contact details, and theme. Changes apply live across the guest
          menu, staff workspaces, and receipts.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Café / Bakery Name
          </label>
          <input
            type="text"
            value={brandForm.cafe_name || ''}
            onChange={(e) => setBrandForm({ ...brandForm, cafe_name: e.target.value })}
            required
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Tagline</label>
          <input
            type="text"
            value={brandForm.tagline || ''}
            onChange={(e) => setBrandForm({ ...brandForm, tagline: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Address</label>
          <input
            type="text"
            value={brandForm.address || ''}
            onChange={(e) => setBrandForm({ ...brandForm, address: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
          <input
            type="text"
            value={brandForm.phone || ''}
            onChange={(e) => setBrandForm({ ...brandForm, phone: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">PAN / VAT Number</label>
          <input
            type="text"
            value={brandForm.pan_vat || ''}
            onChange={(e) => setBrandForm({ ...brandForm, pan_vat: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Currency</label>
          <input
            type="text"
            value={brandForm.currency || 'NPR'}
            onChange={(e) => setBrandForm({ ...brandForm, currency: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-600 mb-2">Theme Color Preset</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {themePresets.map((preset) => {
            const active =
              brandForm.primary_color === preset.primary &&
              brandForm.accent_color === preset.accent;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  setBrandForm({
                    ...brandForm,
                    primary_color: preset.primary,
                    accent_color: preset.accent,
                  })
                }
                className={`p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 ${
                  active ? 'border-[#EA580C] ring-2 ring-orange-200' : 'border-slate-200'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full shrink-0"
                  style={{ backgroundColor: preset.accent }}
                />
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="submit"
        disabled={savingBrand}
        className="px-6 py-2.5 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-sm font-bold disabled:opacity-60"
      >
        {savingBrand ? 'Saving...' : 'Save Store Branding'}
      </button>
    </form>
  );
}
