const B = 'http://localhost:4101/api/v1/operator';
const h = (t) => ({ Authorization: 'Bearer ' + t });
(async () => {
  const lr = await fetch(B + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: '123', password: '123123' }) });
  const { token } = await lr.json();
  const p = await fetch(B + '/crm/leads', { method: 'POST', headers: { ...h(token), 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Klinik Hapus', venture: 'KIRI' }) });
  const pj = await p.json();
  const d = await fetch(B + '/crm/leads/' + pj.data.id, { method: 'DELETE', headers: h(token) });
  console.log('DELETE(no CT)', d.status, JSON.stringify(await d.json()));
  const g = await fetch(B + '/crm/leads', { headers: h(token) });
  console.log('count after', (await g.json()).data.length);
})();
