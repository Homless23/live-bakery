import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  ChefHat,
  Bell,
  LayoutDashboard,
  LogOut,
  LogIn,
  Home,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';

export default function AppNavbar() {
  const { user, logout } = useAuth();
  const { brand } = useBrand();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate('/');
  };

  const navLinks = [
    { to: '/', label: 'Tables', icon: Home, roles: null },
    { to: '/kds', label: 'Kitchen', icon: ChefHat, roles: ['Kitchen', 'Admin'] },
    { to: '/waiter', label: 'Service & Billing', icon: Bell, roles: ['Waiter', 'Admin'] },
    { to: '/admin', label: 'Manager', icon: LayoutDashboard, roles: ['Admin'] },
  ];

  const visibleLinks = navLinks.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  return (
    <header className="bg-white/90 backdrop-blur-md border-b border-stone-200 sticky top-0 z-40 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-6 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div
              className="p-2 rounded-xl text-white shadow-sm transition"
              style={{ backgroundColor: 'var(--brand-accent, #EA580C)' }}
            >
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-[#1C1917] block leading-none">
                {brand.cafe_name}
              </span>
              <span className="text-[11px] text-stone-500">{brand.address}</span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 whitespace-nowrap">
            {visibleLinks.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-orange-50'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-[#1C1917]'
                  }`}
                  style={active ? { color: 'var(--brand-accent, #EA580C)' } : undefined}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs text-stone-600 font-medium">
                {user.name.split(' ')[0]}{' '}
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-semibold">
                  {user.role === 'Admin' ? 'Manager' : user.role}
                </span>
              </span>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-xl border border-stone-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-xs font-semibold text-stone-700 flex items-center gap-1 transition"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
              style={{ backgroundColor: 'var(--brand-primary, #1C1917)' }}
            >
              <LogIn className="w-3.5 h-3.5" /> Staff Sign In
            </Link>
          )}

          {visibleLinks.length > 1 && (
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-100 transition"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {mobileOpen && visibleLinks.length > 1 && (
        <nav className="lg:hidden border-t border-stone-200 bg-white px-4 py-2.5 space-y-1">
          {visibleLinks.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  active ? 'bg-orange-50' : 'text-stone-700 hover:bg-stone-100'
                }`}
                style={active ? { color: 'var(--brand-accent, #EA580C)' } : undefined}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
