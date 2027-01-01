import { Plus, Trash2, Pencil, Check } from 'lucide-react';
import { resolveAssetUrl } from '../../api';

export default function MenuTab({
  menu,
  brand,
  editingDishId,
  newDish,
  setNewDish,
  uploadingImage,
  onSubmitDish,
  onCancelEdit,
  onUploadImage,
  onStartEdit,
  onDeleteDish,
  onToggleStock,
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={onSubmitDish}
        className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3 h-fit"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-[#1C1917]">
            {editingDishId ? 'Edit Dish' : 'Add New Dish'}
          </h3>
          {editingDishId && (
            <button type="button" onClick={onCancelEdit} className="text-xs text-slate-500 underline">
              Cancel
            </button>
          )}
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Dish Name</label>
          <input
            type="text"
            placeholder="e.g., Blueberry Cheesecake"
            value={newDish.name}
            onChange={(e) => setNewDish({ ...newDish, name: e.target.value })}
            required
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
          <input
            type="text"
            placeholder="e.g., Cakes & Pastries, Beverages"
            value={newDish.category}
            onChange={(e) => setNewDish({ ...newDish, category: e.target.value })}
            required
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Price ({brand.currency})
          </label>
          <input
            type="number"
            placeholder="e.g., 140"
            value={newDish.base_price}
            onChange={(e) => setNewDish({ ...newDish, base_price: e.target.value })}
            required
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Sizes &amp; Prices (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g., Slice:140, 1 Pound:850"
            value={newDish.variantsText}
            onChange={(e) => setNewDish({ ...newDish, variantsText: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Dish Photo (PNG/JPEG/WebP, max 2MB)
          </label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={onUploadImage}
            disabled={uploadingImage}
            className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-orange-50 file:text-[#EA580C] hover:file:bg-orange-100"
          />
          {newDish.image_url && (
            <div className="mt-2 flex items-center gap-2">
              <img
                src={resolveAssetUrl(newDish.image_url)}
                alt="Dish preview"
                className="w-12 h-12 rounded-lg object-cover border border-slate-200"
              />
              <span className="text-[11px] text-emerald-700 font-medium truncate">
                {uploadingImage ? 'Uploading...' : 'Photo ready'}
              </span>
            </div>
          )}
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={newDish.is_veg}
            onChange={(e) => setNewDish({ ...newDish, is_veg: e.target.checked })}
          />
          Vegetarian Dish
        </label>
        <button
          type="submit"
          className="w-full py-2.5 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-sm font-bold flex items-center justify-center gap-1.5"
        >
          {editingDishId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}{' '}
          {editingDishId ? 'Update Dish' : 'Add Dish'}
        </button>
      </form>

      <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-bold text-[#1C1917]">Menu Items ({menu.length})</h3>
        <div className="divide-y divide-slate-100">
          {menu.map((item) => (
            <div key={item._id} className="py-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-sm text-[#1C1917]">
                  {item.name} <span className="text-xs font-normal text-slate-400">({item.category})</span>
                </p>
                <p className="text-xs text-slate-500">
                  {brand.currency} {item.base_price} • {item.is_veg ? 'Veg' : 'Non-Veg'} •{' '}
                  <span className={item.is_available ? 'text-[#059669]' : 'text-red-600'}>
                    {item.is_available ? 'Available' : 'Sold Out'}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                {onToggleStock && (
                  <button
                    onClick={() => onToggleStock(item)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      item.is_available
                        ? 'bg-emerald-100 text-[#059669]'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {item.is_available ? 'Available' : 'Sold Out'}
                  </button>
                )}
                <button
                  onClick={() => onStartEdit(item)}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                  aria-label={`Edit ${item.name}`}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDeleteDish(item._id)}
                  aria-label={`Delete ${item.name}`}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
