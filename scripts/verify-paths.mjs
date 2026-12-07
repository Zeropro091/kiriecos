const mod = await import('./src/routes/paths.ts');
const { ROUTES, routeFor, parsePath, STATIC_PATHS } = mod;
const pages = Object.keys(ROUTES);
const failures = [];

for (const page of pages) {
  const dynamic = ROUTES[page].dynamic;
  const id = dynamic ? 'abc-123' : undefined;
  const url = routeFor(page, id);
  const back = parsePath(url);
  if (!back) {
    failures.push(`ROUNDTRIP ${page} -> ${url} -> null`);
    continue;
  }
  if (back.page !== page) {
    failures.push(`ROUNDTRIP ${page} -> ${url} -> ${back.page}`);
    continue;
  }
  if (dynamic && back.entityId !== id) {
    failures.push(`ENTITY ${page} -> ${url} -> ${JSON.stringify(back.entityId)}`);
  }
}

const negatives = [
  ['/kreator', null],
  ['/nope', null],
  ['/komunitas/', null],
  ['/FOO', null],
  ['/direktori/', 'page-02-directory'],
  ['/komunitas/abc/anggota', 'page-19-community-members'],
  ['/komunitas/abc', 'page-03-community-profile'],
  ['/admin/masuk', 'page-24-login-admin'],
  ['/admin', 'page-25-dashboard-admin'],
  ['/daftar/kreator', 'page-09-register-creator'],
  ['/landing/xyz', 'page-28-brand-landing-page'],
  ['/chat?dengan=u1', 'page-32-chat'],
  ['/', 'page-01-home'],
];
for (const [path, expected] of negatives) {
  const got = parsePath(path);
  const gotPage = got ? got.page : null;
  if (gotPage !== expected) failures.push(`PARSE ${path} -> ${gotPage} (expected ${expected})`);
}

const staticMust = ['/', '/direktori', '/daftar', '/masuk', '/alur', '/siaran'];
for (const p of staticMust) {
  if (!STATIC_PATHS.includes(p)) failures.push(`STATIC missing ${p}`);
}
const staticForbidden = ['/dasbor', '/admin', '/pembayaran', '/chat', '/kartu'];
for (const p of staticForbidden) {
  if (STATIC_PATHS.includes(p)) failures.push(`STATIC leaked guarded path ${p}`);
}
const dynLeak = STATIC_PATHS.filter((p) => p.includes(':'));
if (dynLeak.length) failures.push(`STATIC has dynamic ${dynLeak.join(',')}`);

console.log('PAGES=' + pages.length);
console.log('STATIC_COUNT=' + STATIC_PATHS.length);
console.log('STATIC=' + STATIC_PATHS.join(' '));
if (failures.length) {
  console.log('FAILURES=' + failures.length);
  for (const f of failures) console.log('  ' + f);
  process.exitCode = 1;
} else {
  console.log('ALL_PASS');
}
