import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Lock, Mail, ArrowLeft, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBrand } from '../context/BrandContext';

const IS_DEMO = import.meta.env.DEV || import.meta.env.VITE_DEMO_MODE === 'true';

const STAFF_ROLES = [
  { id: 'Admin', label: 'Manager', email: IS_DEMO ? 'admin@smartqr.com' : '', pass: IS_DEMO ? 'admin123' : '' },
  { id: 'Kitchen', label: 'Kitchen', email: IS_DEMO ? 'kitchen@smartqr.com' : '', pass: IS_DEMO ? 'kitchen123' : '' },
  { id: 'Waiter', label: 'Waiter', email: IS_DEMO ? 'waiter@smartqr.com' : '', pass: IS_DEMO ? 'waiter123' : '' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { brand } = useBrand();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');

  const [email, setEmail] = useState(IS_DEMO ? 'admin@smartqr.com' : '');
  const [password, setPassword] = useState(IS_DEMO ? 'admin123' : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (roleParam) {
      const matched = STAFF_ROLES.find((r) => r.id === roleParam);
      if (matched) {
        setEmail(matched.email);
        setPassword(matched.pass);
      }
    }
  }, [roleParam]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role === 'Kitchen') navigate('/kds');
      else if (user.role === 'Waiter') navigate('/waiter');
      else navigate('/admin');
    } catch (err) {
      setError(err.response?.data?.message || 'Incorrect email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF9] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="bg-[#1C1917] px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#EA580C]">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base">{brand.cafe_name}</h1>
              <p className="text-xs text-stone-300">Staff Workspace Sign In</p>
            </div>
          </div>
          <Link to="/" className="text-xs text-stone-300 hover:text-white flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Tables
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          {IS_DEMO && (
            <div>
              <p className="text-xs font-semibold text-stone-500 mb-2">Select Role</p>
              <div className="grid grid-cols-3 gap-2">
                {STAFF_ROLES.map((acc) => {
                  const selected = email === acc.email;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword(acc.pass);
                      }}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition ${
                        selected
                          ? 'border-[#EA580C] bg-[#EA580C] text-white shadow-sm'
                          : 'border-stone-200 text-[#1C1917] hover:bg-stone-50'
                      }`}
                    >
                      {acc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full pl-9 pr-3 py-2.5 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full pl-9 pr-3 py-2.5 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white font-bold text-sm transition shadow-sm disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

          <p className="text-[11px] text-center text-stone-500">
            Forgot your password? Ask your Manager to reset it from the Staff tab.
          </p>
        </form>
      </div>
    </div>
  );
}
