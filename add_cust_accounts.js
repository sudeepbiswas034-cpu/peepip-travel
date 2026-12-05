const fs = require('fs');
let srv = fs.readFileSync('server.js', 'utf8');

if (!srv.includes('/api/customer/register')) {
  const custAuthRoutes = `
app.post('/api/customer/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').replace(/\\D/g, '');
  const gmail = String(req.body.gmail || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2) return res.status(400).json({ error: 'कृपया अपना पूरा नाम लिखें।' });
  if (!/^[6-9]\\d{9}$/.test(phone)) return res.status(400).json({ error: 'कृपया 10 अंकों का सही मोबाइल नंबर डालें।' });
  if (!gmail.includes('@')) return res.status(400).json({ error: 'कृपया सही Gmail ID डालें।' });
  if (password.length < 4) return res.status(400).json({ error: 'कम से कम 4 अक्षर का पासवर्ड रखें।' });

  const db = getDB();
  if (!db.customers) db.customers = [];
  if (db.customers.find(c => c.phone === phone || c.gmail === gmail)) {
    return res.status(400).json({ error: 'यह मोबाइल नंबर या Gmail पहले से रजिस्टर्ड है! कृपया लॉगिन टैब से लॉगिन करें।' });
  }
  const newCust = { id: 'CUST-' + Date.now(), name, phone, gmail, passwordHash: hashPass(password) };
  db.customers.push(newCust);
  saveDB(db);
  res.json({ success: true, customer: { name, phone, gmail } });
});

app.post('/api/customer/login-pass', (req, res) => {
  const id = String(req.body.id || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const db = getDB();
  const list = db.customers || [];
  const h = hashPass(password);
  const found = list.find(c => (c.phone === id || c.gmail === id) && c.passwordHash === h);
  if (!found) return res.status(401).json({ error: 'गलत मोबाइल नंबर/Gmail या पासवर्ड! यदि आप नए हैं तो "नया यूज़र जोड़ें" पर जाएं।' });
  res.json({ success: true, customer: { name: found.name, phone: found.phone, gmail: found.gmail } });
});
`;
  srv = srv.replace("app.post('/api/rides'", custAuthRoutes + "\napp.post('/api/rides'");
  fs.writeFileSync('server.js', srv);
}
console.log('✅ Customer Register & Password Login API तैयार!');
