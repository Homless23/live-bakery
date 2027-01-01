import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BrandProvider } from './context/BrandContext';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import GuestTablePage from './pages/GuestTablePage';
import KdsPage from './pages/KdsPage';
import WaiterPage from './pages/WaiterPage';

const loadAdminPage = () => import('./pages/AdminPage');
const AdminPage = lazy(loadAdminPage);

function ProtectedRoute({ allowedRoles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function AnimatedRoutes() {
  const location = useLocation();

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAdminPage().catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div key={location.pathname} className="animate-page-enter">
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
            Loading...
          </div>
        }
      >
        <Routes location={location}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/table/:tableId" element={<GuestTablePage />} />
          <Route
            path="/kds"
            element={
              <ProtectedRoute allowedRoles={['Kitchen', 'Admin']}>
                <KdsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/waiter"
            element={
              <ProtectedRoute allowedRoles={['Waiter', 'Admin']}>
                <WaiterPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['Admin']}>
                <AdminPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <BrandProvider>
      <AuthProvider>
        <BrowserRouter>
          <AnimatedRoutes />
        </BrowserRouter>
      </AuthProvider>
    </BrandProvider>
  );
}
