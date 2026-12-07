/**
 * Single source of truth for the PageId <-> URL mapping.
 *
 * `ROUTES` is typed as `Record<PageId, RouteDef>`, so coverage is a
 * compile-time guarantee: every PageId needs a route, and no extra keys can
 * exist. routeFor, parsePath and STATIC_PATHS all derive from this table.
 */
import type { PageId } from '../types';

export type Guard = 'public' | 'auth' | 'admin';

export interface RouteDef {
  /** URL pattern. ':id' marks the dynamic segment. */
  readonly pattern: string;
  readonly guard: Guard;
  /** true when the route takes an :id */
  readonly dynamic: boolean;
}

export const ROUTES: Record<PageId, RouteDef> = {
  'page-01-home': { pattern: '/', guard: 'public', dynamic: false },
  'page-02-directory': { pattern: '/direktori', guard: 'public', dynamic: false },
  'page-03-community-profile': { pattern: '/komunitas/:id', guard: 'public', dynamic: true },
  'page-04-creator-profile': { pattern: '/kreator/:id', guard: 'public', dynamic: true },
  'page-05-business-profile': { pattern: '/usaha/:id', guard: 'public', dynamic: true },
  'page-06-media-profile': { pattern: '/media/:id', guard: 'public', dynamic: true },
  'page-07-partner-profile': { pattern: '/partner/:id', guard: 'public', dynamic: true },
  'page-08-join-select': { pattern: '/daftar', guard: 'public', dynamic: false },
  'page-09-register-creator': { pattern: '/daftar/kreator', guard: 'public', dynamic: false },
  'page-10-register-community': {
    pattern: '/daftar/komunitas',
    guard: 'public',
    dynamic: false,
  },
  'page-11-register-business': { pattern: '/daftar/usaha', guard: 'public', dynamic: false },
  'page-12-register-media': { pattern: '/daftar/media', guard: 'public', dynamic: false },
  'page-13-register-partner': { pattern: '/daftar/partner', guard: 'public', dynamic: false },
  'page-14-membership-payment': { pattern: '/pembayaran', guard: 'auth', dynamic: false },
  'page-14a-creator-pricing': { pattern: '/harga/kreator', guard: 'public', dynamic: false },
  'page-14b-business-pricing': { pattern: '/harga/usaha', guard: 'public', dynamic: false },
  'page-15-login': { pattern: '/masuk', guard: 'public', dynamic: false },
  'page-16-dashboard-user': { pattern: '/dasbor', guard: 'auth', dynamic: false },
  'page-17-profile-editor': { pattern: '/dasbor/profil', guard: 'auth', dynamic: false },
  'page-18-dashboard-community': { pattern: '/dasbor/komunitas', guard: 'auth', dynamic: false },
  'page-19-community-members': {
    pattern: '/komunitas/:id/anggota',
    guard: 'auth',
    dynamic: true,
  },
  'page-20-collab-request-modal': { pattern: '/kolaborasi', guard: 'public', dynamic: false },
  'page-21-collab-brief-form': { pattern: '/kolaborasi/brief', guard: 'public', dynamic: false },
  'page-22-collab-success': { pattern: '/kolaborasi/sukses', guard: 'public', dynamic: false },
  'page-23-my-collaborations': { pattern: '/kolaborasi/saya', guard: 'auth', dynamic: false },
  'page-24-login-admin': { pattern: '/admin/masuk', guard: 'public', dynamic: false },
  'page-25-dashboard-admin': { pattern: '/admin', guard: 'admin', dynamic: false },
  'page-26-admin-reviews': { pattern: '/admin/review', guard: 'admin', dynamic: false },
  'page-27-request-flowchart': { pattern: '/alur', guard: 'public', dynamic: false },
  'page-28-brand-landing-page': { pattern: '/landing/:id', guard: 'public', dynamic: true },
  'page-29-broadcast': { pattern: '/siaran', guard: 'public', dynamic: false },
  'page-30-member-card': { pattern: '/kartu', guard: 'auth', dynamic: false },
  'page-31-landing-order': { pattern: '/pesan-landing', guard: 'auth', dynamic: false },
  'page-32-chat': { pattern: '/chat', guard: 'auth', dynamic: false },
};

const DYNAMIC_SEGMENT = ':id';

function isPageId(value: string): value is PageId {
  return value in ROUTES;
}

const PAGE_IDS: readonly PageId[] = Object.keys(ROUTES).filter(isPageId);

/** All fully static public paths (no ':id'), used for sitemap/normalisation. */
export const STATIC_PATHS: readonly string[] = (() => {
  const seen = new Set<string>();
  const paths: string[] = [];
  for (const page of PAGE_IDS) {
    const route = ROUTES[page];
    if (route.dynamic || route.guard !== 'public' || seen.has(route.pattern)) continue;
    seen.add(route.pattern);
    paths.push(route.pattern);
  }
  return paths;
})();

function patternSegments(pattern: string): string[] {
  return pattern.split('/').slice(1);
}

function matchesStatic(pattern: string, segments: readonly string[]): boolean {
  const expected = patternSegments(pattern);
  if (expected.length !== segments.length) return false;
  for (let index = 0; index < expected.length; index += 1) {
    const part = expected[index];
    const actual = segments[index];
    if (part === undefined || actual === undefined) return false;
    if (part !== actual) return false;
  }
  return true;
}

function matchDynamic(pattern: string, segments: readonly string[]): string | null {
  const expected = patternSegments(pattern);
  if (expected.length !== segments.length) return null;
  let entityId: string | null = null;
  for (let index = 0; index < expected.length; index += 1) {
    const part = expected[index];
    const actual = segments[index];
    if (part === undefined || actual === undefined) return null;
    if (part === DYNAMIC_SEGMENT) {
      if (actual.length === 0) return null;
      entityId = actual;
    } else if (part !== actual) {
      return null;
    }
  }
  return entityId;
}

function patternSegmentCount(pattern: string): number {
  return patternSegments(pattern).length;
}

function decodeSegments(path: string): string[] | null {
  const raw = path.slice(1).split('/');
  const decoded: string[] = [];
  try {
    for (const segment of raw) {
      decoded.push(decodeURIComponent(segment));
    }
  } catch {
    return null;
  }
  return decoded;
}

/** PageId (+ optional entity id) -> concrete URL. Throws never; returns a string. */
export function routeFor(page: PageId, entityId?: string): string {
  const route = ROUTES[page];
  if (!route.dynamic) return route.pattern;
  if (typeof entityId === 'string' && entityId.length > 0) {
    return route.pattern.replace(DYNAMIC_SEGMENT, encodeURIComponent(entityId));
  }
  // No id: cut the pattern at the dynamic segment so a 3-segment route such as
  // /komunitas/:id/anggota degrades to /komunitas, never /komunitas/anggota
  // (which parsePath would wrongly resolve to the community profile page).
  const parts = route.pattern.split('/');
  const cut = parts.indexOf(DYNAMIC_SEGMENT);
  return parts.slice(0, cut === -1 ? parts.length : cut).join('/') || '/';
}

/** pathname -> { page, entityId } or null when the path is unknown/ambiguous. */
export function parsePath(pathname: string): { page: PageId; entityId?: string } | null {
  if (typeof pathname !== 'string') return null;

  let path = pathname;

  const cut = path.search(/[?#]/);
  if (cut !== -1) path = path.slice(0, cut);

  if (path === '') path = '/';
  if (!path.startsWith('/')) return null;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  if (path === '/') return { page: 'page-01-home' };

  const segments = decodeSegments(path);
  if (segments === null) return null;
  if (segments.length === 0) return null;
  if (segments.some((segment) => segment.length === 0)) return null;

  for (const page of PAGE_IDS) {
    const route = ROUTES[page];
    if (route.dynamic) continue;
    if (matchesStatic(route.pattern, segments)) return { page };
  }

  const dynamicPages = PAGE_IDS.filter((page) => ROUTES[page].dynamic).sort(
    (a, b) => patternSegmentCount(ROUTES[b].pattern) - patternSegmentCount(ROUTES[a].pattern),
  );

  for (const page of dynamicPages) {
    const entityId = matchDynamic(ROUTES[page].pattern, segments);
    if (entityId !== null) return { page, entityId };
  }

  return null;
}
