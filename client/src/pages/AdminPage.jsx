import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  UtensilsCrossed,
  QrCode,
  Users,
  Store,
} from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';
import SaaSSidebar from '../components/SaaSSidebar';
import AnalyticsTab from '../components/admin/AnalyticsTab';
import MenuTab from '../components/admin/MenuTab';
import TablesTab from '../components/admin/TablesTab';
import StaffTab from '../components/admin/StaffTab';
import BrandingTab from '../components/admin/BrandingTab';

const THEME_PRESETS = [
  { name: 'Warm Hospitality', primary: '#1C1917', accent: '#EA580C' },
  { name: 'Classic Navy', primary: '#1B365D', accent: '#2C5E7A' },
  { name: 'Espresso Roast', primary: '#3E2723', accent: '#8D5524' },
  { name: 'Fresh Emerald', primary: '#064E3B', accent: '#059669' },
];

export default function AdminPage() {
  const { user } = useAuth();
  const { brand, updateBrandLocal } = useBrand();
  const [tab, setTab] = useState('analytics');
  const [analytics, setAnalytics] = useState(null);
  const [menu, setMenu] = useState([]);
  const [tables, setTables] = useState([]);
  const [staff, setStaff] = useState([]);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [geofence, setGeofence] = useState({
    enabled: false,
    lat: 27.7172,
    lon: 85.324,
    maxRadius: 50,
  });
  const [brandForm, setBrandForm] = useState(brand);
  const [savingBrand, setSavingBrand] = useState(false);

  useEffect(() => {
    setBrandForm(brand);
  }, [brand]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const [editingDishId, setEditingDishId] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newDish, setNewDish] = useState({
    name: '',
    category: 'Breads & Rolls',
    base_price: '',
    is_veg: true,
    description: '',
    variantsText: '',
    image_url: '',
  });

  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Waiter',
  });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadAll = async () => {
    try {
      const [aRes, mRes, tRes, sRes, gRes] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/menu'),
        api.get('/tables'),
        api.get('/admin/staff'),
        api.get('/admin/geofence'),
      ]);
      setAnalytics(aRes.data);
      setMenu(mRes.data.items || []);
      setTables(tRes.data.tables || []);
      setStaff(sRes.data.staff || []);
      setGeofence(gRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll().catch(console.error);
  }, []);

  useEffect(() => {
    setBrandForm(brand);
  }, [brand]);

  const handleSaveBrand = async (e) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      const { data } = await api.put('/settings', brandForm);
      if (data?.settings) {
        updateBrandLocal(data.settings);
        showToast('Store branding updated across the app!');
      }
    } finally {
      setSavingBrand(false);
    }
  };

  const handleExportCsv = async () => {
    const res = await api.get('/admin/export-csv', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sales-report.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const parseVariants = (txt) => {
    if (!txt || !txt.trim()) return [];
    return txt
      .split(',')
      .map((part) => {
        const [label, price] = part.split(':').map((s) => s.trim());
        return label && !Number.isNaN(Number(price))
          ? { label, price: Number(price) }
          : null;
      })
      .filter(Boolean);
  };

  const handleAddDish = async (e) => {
    e.preventDefault();
    const payload = {
      name: newDish.name,
      category: newDish.category,
      base_price: Number(newDish.base_price),
      is_veg: newDish.is_veg,
      description: newDish.description,
      variants: parseVariants(newDish.variantsText),
      image_url: newDish.image_url,
    };
    if (editingDishId) {
      await api.put(`/menu/${editingDishId}`, payload);
      setEditingDishId(null);
      showToast('Dish updated');
    } else {
      await api.post('/menu', payload);
      showToast('Dish added to menu');
    }
    setNewDish({
      name: '',
      category: 'Breads & Rolls',
      base_price: '',
      is_veg: true,
      description: '',
      variantsText: '',
      image_url: '',
    });
    loadAll();
  };

  const handleDishImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Image must be under 2MB');
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const { data } = await api.post('/menu/upload-image', { dataUrl });
      setNewDish((prev) => ({ ...prev, image_url: data.image_url }));
      showToast('Dish photo uploaded');
    } catch (err) {
      showToast(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const startEditDish = (item) => {
    setEditingDishId(item._id);
    setNewDish({
      name: item.name,
      category: item.category,
      base_price: String(item.base_price),
      is_veg: item.is_veg,
      description: item.description || '',
      variantsText: (item.variants || []).map((v) => `${v.label}:${v.price}`).join(', '),
      image_url: item.image_url || '',
    });
  };

  const handleDeleteDish = async (id) => {
    try {
      await api.delete(`/menu/${id}`);
      showToast('Dish removed');
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete dish');
    }
  };

  const handleToggleStock = async (item) => {
    try {
      await api.patch(`/menu/${item._id}/stock`, { is_available: !item.is_available });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update stock');
    }
  };

  const handleAddTable = async () => {
    try {
      const nextNum = tables.length > 0 ? Math.max(...tables.map((t) => t.table_number)) + 1 : 1;
      await api.post('/tables', { table_number: nextNum });
      showToast(`Table #${nextNum} created`);
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to add table');
    }
  };

  const handleToggleGeofence = async () => {
    try {
      const { data } = await api.post('/admin/geofence', { enabled: !geofence.enabled });
      setGeofence(data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update location check');
    }
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/staff', newStaff);
      setNewStaff({ name: '', email: '', password: '', role: 'Waiter' });
      showToast('Team member added');
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to add team member');
    }
  };

  const handleToggleStaff = async (member) => {
    try {
      await api.patch(`/admin/staff/${member._id}`, { active: !member.active });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update staff status');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await api.patch(`/admin/staff/${resetTarget._id}/password`, { password: resetPassword });
      showToast(`Password reset for ${resetTarget.name}`);
      setResetTarget(null);
      setResetPassword('');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to reset password');
    }
  };

  return (
    <SaaSSidebar
      title="Manager Console"
      subtitle="Sales overview, menu, tables, team & store branding"
    >
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#1C1917] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold print:hidden">
          {toast}
        </div>
      )}

      <div className="space-y-6">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 print:hidden">
          {[
            { id: 'analytics', label: 'Overview', icon: LayoutDashboard },
            { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
            { id: 'tables', label: 'Tables & QR', icon: QrCode },
            { id: 'staff', label: 'Staff', icon: Users },
            { id: 'branding', label: 'Store & Branding', icon: Store },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  tab === t.id
                    ? 'bg-[#EA580C] text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {tab === 'analytics' && (
              <AnalyticsTab
                analytics={analytics}
                brand={brand}
                onExportCsv={handleExportCsv}
              />
            )}

            {tab === 'menu' && (
              <MenuTab
                menu={menu}
                brand={brand}
                editingDishId={editingDishId}
                newDish={newDish}
                setNewDish={setNewDish}
                uploadingImage={uploadingImage}
                onSubmitDish={handleAddDish}
                onCancelEdit={() => {
                  setEditingDishId(null);
                  setNewDish({
                    name: '',
                    category: 'Breads & Rolls',
                    base_price: '',
                    is_veg: true,
                    description: '',
                    variantsText: '',
                    image_url: '',
                  });
                }}
                onUploadImage={handleDishImageUpload}
                onStartEdit={startEditDish}
                onDeleteDish={handleDeleteDish}
                onToggleStock={handleToggleStock}
              />
            )}

            {tab === 'tables' && (
              <TablesTab
                tables={tables}
                geofence={geofence}
                onToggleGeofence={handleToggleGeofence}
                onAddTable={handleAddTable}
              />
            )}

            {tab === 'staff' && (
              <StaffTab
                staff={staff}
                currentUserId={user?.id}
                newStaff={newStaff}
                setNewStaff={setNewStaff}
                resetTarget={resetTarget}
                setResetTarget={setResetTarget}
                resetPassword={resetPassword}
                setResetPassword={setResetPassword}
                onAddStaff={handleAddStaff}
                onToggleStaff={handleToggleStaff}
                onResetPassword={handleResetPassword}
              />
            )}

            {tab === 'branding' && (
              <BrandingTab
                brandForm={brandForm}
                setBrandForm={setBrandForm}
                themePresets={THEME_PRESETS}
                savingBrand={savingBrand}
                onSaveBrand={handleSaveBrand}
              />
            )}
          </>
        )}
      </div>
    </SaaSSidebar>
  );
}
