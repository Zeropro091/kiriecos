const B = 'http://localhost:4101/api/v1/operator';
const h = (t) => ({ Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' });
(async () => {
  const lr = await fetch(B + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: '123', password: '123123' }) });
  const { token } = await lr.json();
  console.log('login', lr.status, !!token);

  const g0 = await fetch(B + '/crm/leads', { headers: h(token) });
  console.log('GET', g0.status, JSON.stringify(await g0.json()).slice(0, 80));

  const p = await fetch(B + '/crm/leads', { method: 'POST', headers: h(token), body: JSON.stringify({ name: 'Klinik Test', contact: '0812', venture: 'DGT.LZ' }) });
  const pj = await p.json();
  console.log('POST', p.status, pj.data && pj.data.id ? 'id ok' : JSON.stringify(pj).slice(0, 120));

  const pa = await fetch(B + '/crm/leads/' + pj.data.id, { method: 'PATCH', headers: h(token), body: JSON.stringify({ stage: 'PITCH' }) });
  const paj = await pa.json();
  console.log('PATCH', pa.status, paj.data && paj.data.stage);

  const bad = await fetch(B + '/crm/leads', { method: 'POST', headers: h(token), body: JSON.stringify({ name: '' }) });
  console.log('POST-invalid', bad.status);

  const noauth = await fetch(B + '/crm/leads');
  console.log('no-auth', noauth.status);

  const d = await fetch(B + '/crm/leads/' + pj.data.id, { method: 'DELETE', headers: h(token) });
  console.log('DELETE', d.status);

  const g1 = await fetch(B + '/crm/leads', { headers: h(token) });
  const gj = await g1.json();
  console.log('final count', gj.data.length);
})();
