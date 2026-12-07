import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isAdmin } from '../lib/access';

const loginTarget = (base: string, pathname: string, search: string): string =>
  `${base}?next=${encodeURIComponent(pathname + search)}`;

export const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useApp();
  const location = useLocation();
  if (!currentUser) {
    return <Navigate to={loginTarget('/masuk', location.pathname, location.search)} replace />;
  }
  return <>{children}</>;
};

export const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useApp();
  const location = useLocation();
  if (!currentUser) {
    return <Navigate to={loginTarget('/admin/masuk', location.pathname, location.search)} replace />;
  }
  if (!isAdmin(currentUser)) {
    return <AdminAccessDenied />;
  }
  return <>{children}</>;
};

const AdminAccessDenied: React.FC = () => {
  const { navigateTo } = useApp();
  return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-4">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <h1 className="font-serif text-2xl font-bold text-foreground">Akses Ditolak</h1>
      <p className="text-sm text-muted-foreground">
        Akun Anda tidak memiliki hak administrator KIRI untuk membuka halaman ini.
      </p>
      <button
        onClick={() => navigateTo('page-01-home')}
        className="px-6 py-2.5 rounded-xl bg-granite-900 text-white dark:bg-olive-500 dark:text-granite-950 text-xs font-bold"
      >
        Kembali ke Beranda
      </button>
    </div>
  );
};
