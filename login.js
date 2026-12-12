const b = { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD };
(async () => {
  const r = await fetch('http://127.0.0.1:4000/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b)
  });
  const j = await r.json();
  console.log('LOGIN', r.status, Object.keys(j).join(','));
  const t = j.token || j.accessToken || (j.data && j.data.token);
  if (!t) { console.log('BODY', JSON.stringify(j).slice(0, 200)); return; }
  for (const p of ['/api/members', '/api/entities', '/api/broadcasts']) {
    const r2 = await fetch('http://127.0.0.1:4000' + p, { headers: { Authorization: 'Bearer ' + t } });
    const txt = await r2.text();
    let n = -1;
    try { const j2 = JSON.parse(txt); n = Array.isArray(j2) ? j2.length : (j2.data || j2.members || j2.items || j2.entities || []).length; } catch (e) {}
    console.log(p, r2.status, 'count=' + n);
  }
})();
