import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';

const DEFAULT_BRAND = {
  cafe_name: 'Harman Live Bakery',
  tagline: 'Live Cakes, Fresh Breads & Café • Bhaktapur',
  address: 'Kaushaltar–Balkot Road, Bhaktapur',
  phone: '+977 985-1060246',
  pan_vat: 'PAN 601234567',
  currency: 'NPR',
  primary_color: '#1B365D',
  accent_color: '#2C5E7A',
};

const BrandContext = createContext({
  brand: DEFAULT_BRAND,
  refreshBrand: async () => {},
  updateBrandLocal: () => {},
});

function applyThemeVars(brand) {
  const root = document.documentElement;
  root.style.setProperty('--brand-primary', brand.primary_color || '#1B365D');
  root.style.setProperty('--brand-accent', brand.accent_color || '#2C5E7A');
  if (brand.cafe_name) {
    document.title = `${brand.cafe_name}${brand.address ? ` — ${brand.address}` : ''}`;
  }
}

export function BrandProvider({ children }) {
  const [brand, setBrand] = useState(DEFAULT_BRAND);

  const refreshBrand = async () => {
    try {
      const { data } = await api.get('/settings');
      if (data?.settings) {
        const merged = { ...DEFAULT_BRAND, ...data.settings };
        setBrand(merged);
        applyThemeVars(merged);
      }
    } catch {
      applyThemeVars(DEFAULT_BRAND);
    }
  };

  const updateBrandLocal = (next) => {
    const merged = { ...brand, ...next };
    setBrand(merged);
    applyThemeVars(merged);
  };

  useEffect(() => {
    refreshBrand();
  }, []);

  return (
    <BrandContext.Provider value={{ brand, refreshBrand, updateBrandLocal }}>
      {children}
    </BrandContext.Provider>
  );
}

export function useBrand() {
  return useContext(BrandContext);
}
