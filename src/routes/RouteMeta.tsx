import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { parsePath } from './paths';
import type { PageId } from '../types';

const BRAND = 'KIRI PROJECT';

interface Meta {
  title: string;
  description: string;
  indexable: boolean;
}

const DEFAULT_DESCRIPTION =
  'Ekosistem kolaborasi kreator, brand UMKM, komunitas, dan partner strategis Indonesia.';

const META: Partial<Record<PageId, Meta>> = {
  'page-01-home': {
    title: `${BRAND} — Connect. Collaborate. Impact.`,
    description: DEFAULT_DESCRIPTION,
    indexable: true,
  },
  'page-02-directory': {
    title: `Direktori Kreator & UMKM — ${BRAND}`,
    description: 'Telusuri kreator, komunitas, UMKM, media partner, dan mitra strategis terkurasi di Bali.',
    indexable: true,
  },
  'page-08-join-select': {
    title: `Bergabung — ${BRAND}`,
    description: 'Pilih peran dan mulai bangun profil kolaborasi Anda di ekosistem KIRI PROJECT.',
    indexable: true,
  },
  'page-09-register-creator': { title: `Daftar Kreator — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
  'page-10-register-community': { title: `Daftarkan Komunitas — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
  'page-11-register-business': { title: `Daftarkan UMKM — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
  'page-12-register-media': { title: `Daftarkan Media — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
  'page-13-register-partner': { title: `Daftarkan Mitra Strategis — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
  'page-14a-creator-pricing': { title: `Harga Kreator — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
  'page-14b-business-pricing': { title: `Harga UMKM — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
  'page-27-request-flowchart': { title: `Alur Kerja Sama — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
  'page-29-broadcast': { title: `Siaran Komunitas — ${BRAND}`, description: DEFAULT_DESCRIPTION, indexable: true },
};

const setRobots = (indexable: boolean): void => {
  let meta = document.head.querySelector('meta[name="robots"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'robots');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', indexable ? 'index, follow' : 'noindex, nofollow');
};

const setDescription = (description: string): void => {
  let meta = document.head.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'description');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', description);
};

const setCanonical = (pathname: string): void => {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', `${window.location.origin}${pathname}`);
};

export const RouteMeta: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const parsed = parsePath(pathname);
    const meta = parsed ? META[parsed.page] : undefined;
    const isEntityProfile = Boolean(parsed?.entityId);
    const indexable = Boolean(meta?.indexable) && !isEntityProfile;

    document.title = meta?.title ?? `${BRAND} — Connect. Collaborate. Impact.`;
    setDescription(meta?.description ?? DEFAULT_DESCRIPTION);
    setRobots(indexable);
    setCanonical(pathname);
  }, [pathname]);

  return null;
};
