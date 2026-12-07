import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CollabRequestModal } from './components/CollabRequestModal';
import { ToastContainer } from './components/ToastContainer';
import { MasterNavDrawer } from './components/MasterNavDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppRoutes } from './routes/AppRoutes';
import { ScrollToTop } from './routes/ScrollToTop';
import { RouteMeta } from './routes/RouteMeta';

const Shell: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    try {
      sessionStorage.removeItem('kiri.chunkReload');
    } catch {
      /* storage unavailable: nothing to clear */
    }
  }, []);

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
