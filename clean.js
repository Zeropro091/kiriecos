const B = 'http://localhost:4101/api/v1/operator';
(async () => {
  const lr = await fetch(B + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: '123', password: '123123' }) });
  const { token } = await lr.json();
  const h = { Authorization: 'Bearer ' + token };
  const g = await (await fetch(B + '/crm/leads', { headers: h })).json();
  for (const l of g.data) {
    const d = await fetch(B + '/crm/leads/' + l.id, { method: 'DELETE', headers: h });
    console.log('deleted', l.name, d.status);
  }
  const after = await (await fetch(B + '/crm/leads', { headers: h })).json();
  console.log('final count', after.data.length);
})();
