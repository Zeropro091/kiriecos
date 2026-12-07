import React, { Suspense, lazy } from 'react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { RequireAdmin, RequireAuth } from './guards';
import { NotFound } from './NotFound';
import { EntityProfileRoute } from './EntityProfileRoute';
import { Page01Home } from '../pages/Page01Home';
import { Page02Directory } from '../pages/Page02Directory';

function lazyPage<K extends string>(
  loader: () => Promise<Record<K, React.ComponentType>>,
  name: K,
) {
  return lazy(() => loader().then((m) => ({ default: m[name] })));
}

const Page08JoinSelect = lazyPage(() => import('../pages/Page08JoinSelect'), 'Page08JoinSelect');
const Page09RegisterCreator = lazyPage(() => import('../pages/Page09RegisterCreator'), 'Page09RegisterCreator');
const Page10RegisterCommunity = lazyPage(() => import('../pages/Page10RegisterCommunity'), 'Page10RegisterCommunity');
const Page11RegisterBusiness = lazyPage(() => import('../pages/Page11RegisterBusiness'), 'Page11RegisterBusiness');
const Page12RegisterMedia = lazyPage(() => import('../pages/Page12RegisterMedia'), 'Page12RegisterMedia');
const Page13RegisterPartner = lazyPage(() => import('../pages/Page13RegisterPartner'), 'Page13RegisterPartner');
const Page14MembershipPayment = lazyPage(() => import('../pages/Page14MembershipPayment'), 'Page14MembershipPayment');
const Page14ACreatorPricing = lazyPage(() => import('../pages/Page14ACreatorPricing'), 'Page14ACreatorPricing');
const Page14BBusinessPricing = lazyPage(() => import('../pages/Page14BBusinessPricing'), 'Page14BBusinessPricing');
const Page15Login = lazyPage(() => import('../pages/Page15Login'), 'Page15Login');
const Page16DashboardUser = lazyPage(() => import('../pages/Page16DashboardUser'), 'Page16DashboardUser');
const Page17ProfileEditor = lazyPage(() => import('../pages/Page17ProfileEditor'), 'Page17ProfileEditor');
const Page18DashboardCommunity = lazyPage(() => import('../pages/Page18DashboardCommunity'), 'Page18DashboardCommunity');
const Page19CommunityMembers = lazyPage(() => import('../pages/Page19CommunityMembers'), 'Page19CommunityMembers');
const Page20CollabGateway = lazyPage(() => import('../pages/Page20CollabGateway'), 'Page20CollabGateway');
const Page21CollabBriefForm = lazyPage(() => import('../pages/Page21CollabBriefForm'), 'Page21CollabBriefForm');
const Page22CollabSuccess = lazyPage(() => import('../pages/Page22CollabSuccess'), 'Page22CollabSuccess');
const Page23MyCollaborations = lazyPage(() => import('../pages/Page23MyCollaborations'), 'Page23MyCollaborations');
const Page24LoginAdmin = lazyPage(() => import('../pages/Page24LoginAdmin'), 'Page24LoginAdmin');
const Page25DashboardAdmin = lazyPage(() => import('../pages/Page25DashboardAdmin'), 'Page25DashboardAdmin');
const Page26AdminReviews = lazyPage(() => import('../pages/Page26AdminReviews'), 'Page26AdminReviews');
const Page27RequestFlowchart = lazyPage(() => import('../pages/Page27RequestFlowchart'), 'Page27RequestFlowchart');
const Page28BrandLandingPage = lazyPage(() => import('../pages/Page28BrandLandingPage'), 'Page28BrandLandingPage');
const Page29Broadcast = lazyPage(() => import('../pages/Page29Broadcast'), 'Page29Broadcast');
const Page30MemberCard = lazyPage(() => import('../pages/Page30MemberCard'), 'Page30MemberCard');
const Page31LandingOrder = lazyPage(() => import('../pages/Page31LandingOrder'), 'Page31LandingOrder');
const Page32Chat = lazyPage(() => import('../pages/Page32Chat'), 'Page32Chat');

const PageFallback: React.FC = () => (
  <div className="max-w-lg mx-auto px-4 py-24 text-center text-sm text-muted-foreground" role="status">
    Memuat halaman…
  </div>
);

type Guard = 'public' | 'auth' | 'admin';

const guarded = (element: React.ReactNode, guard: Guard): React.ReactNode => {
  const wrapped = <Suspense fallback={<PageFallback />}>{element}</Suspense>;
  if (guard === 'auth') return <RequireAuth>{wrapped}</RequireAuth>;
  if (guard === 'admin') return <RequireAdmin>{wrapped}</RequireAdmin>;
  return wrapped;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={guarded(<Page01Home />, 'public')} />
    <Route path="/direktori" element={guarded(<Page02Directory />, 'public')} />
    <Route path="/komunitas/:id/anggota" element={guarded(<Page19CommunityMembers />, 'auth')} />
    <Route path="/:type/:id" element={guarded(<EntityProfileRoute />, 'public')} />

    <Route path="/daftar" element={guarded(<Page08JoinSelect />, 'public')} />
    <Route path="/daftar/kreator" element={guarded(<Page09RegisterCreator />, 'public')} />
    <Route path="/daftar/komunitas" element={guarded(<Page10RegisterCommunity />, 'public')} />
    <Route path="/daftar/usaha" element={guarded(<Page11RegisterBusiness />, 'public')} />
    <Route path="/daftar/media" element={guarded(<Page12RegisterMedia />, 'public')} />
    <Route path="/daftar/partner" element={guarded(<Page13RegisterPartner />, 'public')} />
    <Route path="/harga/kreator" element={guarded(<Page14ACreatorPricing />, 'public')} />
    <Route path="/harga/usaha" element={guarded(<Page14BBusinessPricing />, 'public')} />
    <Route path="/masuk" element={guarded(<Page15Login />, 'public')} />
    <Route path="/alur" element={guarded(<Page27RequestFlowchart />, 'public')} />
    <Route path="/siaran" element={guarded(<Page29Broadcast />, 'public')} />
    <Route path="/landing/:id" element={guarded(<Page28BrandLandingPage />, 'public')} />
    <Route path="/kolaborasi" element={guarded(<Page20CollabGateway />, 'public')} />
    <Route path="/kolaborasi/brief" element={guarded(<Page21CollabBriefForm />, 'public')} />
    <Route path="/kolaborasi/sukses" element={guarded(<Page22CollabSuccess />, 'public')} />

    <Route path="/pembayaran" element={guarded(<Page14MembershipPayment />, 'auth')} />
    <Route path="/dasbor" element={guarded(<Page16DashboardUser />, 'auth')} />
    <Route path="/dasbor/profil" element={guarded(<Page17ProfileEditor />, 'auth')} />
    <Route path="/dasbor/komunitas" element={guarded(<Page18DashboardCommunity />, 'auth')} />
    <Route path="/kolaborasi/saya" element={guarded(<Page23MyCollaborations />, 'auth')} />
    <Route path="/kartu" element={guarded(<Page30MemberCard />, 'auth')} />
    <Route path="/pesan-landing" element={guarded(<Page31LandingOrder />, 'auth')} />
    <Route path="/chat" element={guarded(<Page32Chat />, 'auth')} />

    <Route path="/admin/masuk" element={guarded(<Page24LoginAdmin />, 'public')} />
    <Route
      path="/admin"
      element={
        <RequireAdmin>
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </RequireAdmin>
      }
    >
      <Route index element={<Page25DashboardAdmin />} />
      <Route path="review" element={<Page26AdminReviews />} />
    </Route>

    <Route path="*" element={<NotFound />} />
  </Routes>
);
