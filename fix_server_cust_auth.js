const fs = require('fs');
let srv = fs.readFileSync('server.js', 'utf8');

if (!srv.includes('/api/customer/register')) {
  const authCode = `
app.post('/api/customer/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').trim();
  const gmail = String(req.body.gmail || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2 || phone.length !== 10 || !gmail.includes('@') || password.length < 4) {
    return res.status(400).json({ error: 'सभी जानकारी सही भरें!' });
  }
  const db = getDB();
  if (!db.customers) db.customers = [];
  const exist = db.customers.find(c => c.phone === phone || c.gmail === gmail);
  if (exist) {
    exist.name = name; exist.passwordHash = hashPass(password);
  } else {
    db.customers.push({ id: 'CUST-' + Date.now(), name, phone, gmail, passwordHash: hashPass(password) });
  }
  saveDB(db);
  res.json({ success: true, customer: { name, phone, gmail } });
});

app.post('/api/customer/login-pass', (req, res) => {
  const id = String(req.body.id || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const db = getDB();
  const list = db.customers || [];
  const found = list.find(c => (c.phone === id || c.gmail === id) && c.passwordHash === hashPass(password));
  if (!found) return res.status(401).json({ error: 'गलत यूज़र ID या पासवर्ड!' });
  res.json({ success: true, customer: { name: found.name, phone: found.phone, gmail: found.gmail } });
});
`;
  srv = srv.replace("app.post('/api/rides'", authCode + "\napp.post('/api/rides'");
  fs.writeFileSync('server.js', srv);
}
console.log('✅ Server Customer Login & Register API जुड़ गया!');
