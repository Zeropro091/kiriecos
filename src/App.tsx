import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CollabRequestModal } from './components/CollabRequestModal';
import { ToastContainer } from './components/ToastContainer';
import { MasterNavDrawer } from './components/MasterNavDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WelcomeSplash } from './components/WelcomeSplash';
import { AppRoutes } from './routes/AppRoutes';
import { ScrollToTop } from './routes/ScrollToTop';
import { RouteMeta } from './routes/RouteMeta';

/**
 * Splash "Welcome, {user}." tampil sekali per tab (sessionStorage), tepat setelah
 * login. Disimpan sebagai penanda sesi supaya refresh/reload tidak memutar ulang
 * animasinya di setiap halaman.
 */
const SPLASH_KEY = 'kiri.welcomeSplash';

function claimSplash(): boolean {
  try {
    if (sessionStorage.getItem(SPLASH_KEY)) return false;
    sessionStorage.setItem(SPLASH_KEY, '1');
    return true;
  } catch {
    // Storage unavailable: don't risk showing the overlay on every navigation.
    return false;
  }
}

const Shell: React.FC = () => {
  const location = useLocation();
  const { currentUser } = useApp();
  const [showSplash, setShowSplash] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.removeItem('kiri.chunkReload');
    } catch {
      /* storage unavailable: nothing to clear */
    }
  }, []);

  // Splash muncul begitu sesi ada: baik saat boot (sudah login sebelumnya) maupun
  // tepat setelah login di tab yang sama. `claimSplash()` menjaga agar satu tab
  // hanya memutar animasinya sekali — refresh halaman tidak mengulanginya.
  useEffect(() => {
    if (!currentUser) return;
    if (claimSplash()) setShowSplash(true);
  }, [currentUser]);

  const dismissSplash = useCallback(() => setShowSplash(false), []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground transition-colors duration-200">
      <Navbar />

      <main className="flex-1">
        <ScrollToTop />
        <RouteMeta />
        <ErrorBoundary resetKey={location.key}>
          <AppRoutes />
        </ErrorBoundary>
      </main>

      <Footer />

      <CollabRequestModal />
      <MasterNavDrawer />
      <ToastContainer />
      {showSplash && <WelcomeSplash onDone={dismissSplash} />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Shell />
      </AppProvider>
    </ErrorBoundary>
  );
};

export default App;
