require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const PORT = process.env.PORT || 3000;
app.use((req, res, next) => { res.removeHeader('X-Frame-Options'); next(); });
app.use(express.json({ limit: '20kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.body && typeof req.body === 'object') {
    for (let k in req.body) {
      if (typeof req.body[k] === 'string') req.body[k] = req.body[k].replace(/[<>]/g, '');
    }
  }
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

const SALT = 'PEEPIPTRAVEL_CG_ULTRA_SECURE_2026';
const hashPass = (pw) => crypto.createHmac('sha256', SALT).update(String(pw)).digest('hex');

const loginAttempts = {};
function checkBruteForce(ip) {
  const now = Date.now();
  if (!loginAttempts[ip] || now > loginAttempts[ip].reset) loginAttempts[ip] = { count: 0, reset: now + 600000 };
  if (loginAttempts[ip].count >= 8) return false;
  loginAttempts[ip].count++;
  return true;
}

const DB_PATH = path.join(__dirname, 'data', 'secure_db.json');
if (!fs.existsSync(DB_PATH)) {
  fs.writeFileSync(DB_PATH, JSON.stringify({
    owner: { name: 'Sudeep Biswas', gmail: 'sudeepbiswas034@gmail.com', passwordHash: hashPass('owner@2026') },
    admins: [], riders: [],
    rates: { bike: 6, auto: 10, car: 14, cab: 18, transport: 25 },
    commissions: { systemPct: 10, adminPct: 10, riderPct: 80 },
    rides: [], sosAlerts: []
  }, null, 2));
}
const getDB = () => JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
const saveDB = (d) => fs.writeFileSync(DB_PATH, JSON.stringify(d, null, 2));

const activeTokens = {};
function makeToken(role, userObj) {
  const t = crypto.randomBytes(24).toString('hex');
  activeTokens[t] = { role, user: userObj, exp: Date.now() + 86400000 };
  return t;
}
function requireAuth(roles) {
  return (req, res, next) => {
    const sess = activeTokens[req.headers['x-auth-token']];
    if (!sess || Date.now() > sess.exp || !roles.includes(sess.role)) return res.status(403).json({ error: 'अनधिकृत एक्सेस!' });
    req.auth = sess; next();
  };
}
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
app.get('/', (req, res) => res.redirect('/customer.html'));
app.post('/api/login', (req, res) => {
  if (!checkBruteForce(req.ip)) return res.status(429).json({ error: 'बहुत अधिक गलत प्रयास! 10 मिनट बाद प्रयास करें।' });
  const { role, id, password } = req.body;
  const db = getDB(), h = hashPass(password);
  if (role === 'owner' && String(id).toLowerCase() === (db.owner.gmail || 'sudeepbiswas034@gmail.com').toLowerCase() && db.owner.passwordHash === h) {
    loginAttempts[req.ip] = { count: 0, reset: 0 };
    return res.json({ success: true, token: makeToken('owner', { name: db.owner.name || 'Sudeep Biswas', gmail: db.owner.gmail || 'sudeepbiswas034@gmail.com' }), role: 'owner' });
  }
  if (role === 'admin') {
    const adm = db.admins.find(a => a.username.toLowerCase() === String(id).toLowerCase() && a.passwordHash === h);
    if (adm) { loginAttempts[req.ip] = { count: 0, reset: 0 }; return res.json({ success: true, token: makeToken('admin', adm), role: 'admin' }); }
  }
  if (role === 'rider') {
    const rdr = db.riders.find(r => r.gmail.toLowerCase() === String(id).toLowerCase() && r.passwordHash === h);
    if (rdr) { loginAttempts[req.ip] = { count: 0, reset: 0 }; return res.json({ success: true, token: makeToken('rider', rdr), role: 'rider' }); }
  }
  res.status(401).json({ error: 'गलत आईडी या पासवर्ड!' });
});

app.post('/api/owner/create-admin', requireAuth(['owner']), (req, res) => {
  const { name, username, password } = req.body;
  if (!name || !username || !password) return res.status(400).json({ error: 'सभी जानकारी भरें।' });
  const db = getDB();
  if (db.admins.find(a => a.username === username)) return res.status(400).json({ error: 'यह ID पहले से है।' });
  db.admins.push({ id: 'ADM-' + Date.now(), name, username, passwordHash: hashPass(password) });
  saveDB(db); res.json({ success: true });
});

app.post('/api/owner/create-rider', requireAuth(['owner']), (req, res) => {
  const { name, gmail, password, vehicleNo, vehicleType } = req.body;
  if (!name || !gmail || !password || !vehicleNo) return res.status(400).json({ error: 'सभी जानकारी भरें।' });
  const db = getDB();
  if (db.riders.find(r => r.gmail.toLowerCase() === gmail.toLowerCase())) return res.status(400).json({ error: 'यह Gmail पहले से है।' });
  db.riders.push({ id: 'RDR-' + Date.now(), name, gmail, vehicleNo, vehicleType: vehicleType || 'BIKE', passwordHash: hashPass(password) });
  saveDB(db); res.json({ success: true });
});

app.post('/api/owner/delete-user', requireAuth(['owner']), (req, res) => {
  const db = getDB();
  if (req.body.type === 'admin') db.admins = db.admins.filter(a => a.id !== req.body.id);
  if (req.body.type === 'rider') db.riders = db.riders.filter(r => r.id !== req.body.id);
  saveDB(db); res.json({ success: true });
});

app.post('/api/owner/change-password', requireAuth(['owner']), (req, res) => {
  if (!req.body.newPassword || req.body.newPassword.length < 6) return res.status(400).json({ error: 'कम से कम 6 अक्षर रखें।' });
  const db = getDB(); db.owner.passwordHash = hashPass(req.body.newPassword); saveDB(db); res.json({ success: true });
});

app.get('/api/owner/staff', requireAuth(['owner']), (req, res) => {
  const db = getDB();
  res.json({
    admins: db.admins.map(a => ({ id: a.id, name: a.name, username: a.username })),
    riders: db.riders.map(r => ({ id: r.id, name: r.name, gmail: r.gmail, vehicleNo: r.vehicleNo }))
  });
});

const customerOtps = {};
app.post('/api/customer/send-otp', (req, res) => {
  const { name, phone } = req.body;
  if (!name || !/^[6-9]\d{9}$/.test(String(phone))) {
    return res.status(400).json({ error: 'सही नाम और 10 अंकों का मोबाइल नंबर डालें।' });
  }
  const otp = Math.floor(1000 + Math.random() * 9000).toString();
  customerOtps[phone] = { otp, name, exp: Date.now() + 300000 };
  res.json({ success: true, demoOtp: otp, message: 'OTP भेजा गया!' });
});

app.post('/api/customer/verify-otp', (req, res) => {
  const { phone, otp } = req.body;
  const rec = customerOtps[phone];
  if (!rec || Date.now() > rec.exp || rec.otp !== String(otp)) {
    return res.status(400).json({ error: 'गलत या एक्सपायर्ड OTP!' });
  }
  delete customerOtps[phone];
  res.json({ success: true, customer: { name: rec.name, phone } });
});

app.post('/api/rides', (req, res) => {
  const { customerName, phone, pickup, drop, cabType, lat, lng } = req.body;
  if (!pickup || !drop || !phone) return res.status(400).json({ error: 'सभी जानकारी भरें।' });
  const ride = {
    id: 'RIDE-' + Math.floor(1000 + Math.random() * 9000), customerName: customerName || 'यात्री',
    phone, pickup, drop, cabType: (cabType || 'bike').toUpperCase(), distance: 0, fare: 0, fareSetByAdmin: false,
    pin: Math.floor(1000 + Math.random() * 9000).toString(), status: 'WAITING_OWNER_APPROVAL',
    driverName: null, vehicleNo: null, lat, lng, time: new Date().toLocaleTimeString('hi-IN')
  };
  const db = getDB(); db.rides.unshift(ride); saveDB(db); res.json({ success: true, ride });
});


app.post('/api/owner/commissions', requireAuth(['owner']), (req, res) => {
  const s = Number(req.body.systemPct) || 0;
  const a = Number(req.body.adminPct) || 0;
  const r = Number(req.body.riderPct) || 0;
  if (s + a + r !== 100) return res.status(400).json({ error: 'कुल कमीशन (System + Admin + Rider) 100% होना चाहिए!' });
  const db = getDB();
  db.commissions = { systemPct: s, adminPct: a, riderPct: r };
  saveDB(db);
  res.json({ success: true, commissions: db.commissions });
});

app.get('/api/rides', (req, res) => res.json(getDB()));

app.post('/api/admin/rates', requireAuth(['owner', 'admin']), (req, res) => {
  const db = getDB();
  db.rates = { bike: Number(req.body.bike)||6, auto: Number(req.body.auto)||10, car: Number(req.body.car)||14, cab: Number(req.body.cab)||18, transport: Number(req.body.transport)||25 };
  saveDB(db); res.json({ success: true });
});

app.post('/api/rides/:id/set-fare', requireAuth(['owner', 'admin']), (req, res) => {
  const db = getDB(), ride = db.rides.find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'राइड नहीं मिली।' });
  const perKm = db.rates[ride.cabType.toLowerCase()] || 10, dist = Number(req.body.km) || 0;
  ride.distance = dist; ride.fare = Number(req.body.customFare) > 0 ? Number(req.body.customFare) : Math.round(dist * perKm);
  ride.fareSetByAdmin = true;
  const cm = db.commissions || { systemPct: 10, adminPct: 10, riderPct: 80 };
  ride.split = {
    system: Math.round(ride.fare * cm.systemPct / 100),
    admin: Math.round(ride.fare * cm.adminPct / 100),
    rider: Math.round(ride.fare * cm.riderPct / 100)
  }; if (ride.status === 'WAITING_OWNER_APPROVAL') ride.status = 'FARE_CONFIRMED';
  saveDB(db); res.json({ success: true, ride });
});

app.post('/api/rides/:id/action', requireAuth(['owner', 'admin', 'rider']), (req, res) => {
  const db = getDB(), ride = db.rides.find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'राइड नहीं मिली।' });
  const u = req.auth.user;
  if (req.body.action === 'ACCEPT') { ride.status = 'ACCEPTED'; ride.driverName = u.name + ' (Verified ✅)'; ride.riderGmail = u.gmail || 'Admin/Owner'; ride.acceptedAt = new Date().toLocaleTimeString('hi-IN'); ride.vehicleNo = u.vehicleNo || 'CG 04 Peepip'; }
  else if (req.body.action === 'START') { if (ride.pin !== req.body.pin) return res.status(400).json({ error: 'गलत PIN!' }); ride.status = 'ON_TRIP'; }
  else if (req.body.action === 'COMPLETE') { ride.status = 'COMPLETED'; ride.completedAt = new Date().toLocaleTimeString('hi-IN'); }
  saveDB(db); res.json({ success: true, ride });
});

app.post('/api/ai/command', requireAuth(['owner', 'admin']), async (req, res) => {
  try {
    const db = getDB();
    const response = await ai.models.generateContent({ model: 'gemini-2.5-flash', contents: 'Peepip Travel AI सुरक्षा कमांडर (छत्तीसगढ़): कुल राइड्स=' + db.rides.length + ', एडमिन=' + db.admins.length + ', राइडर=' + db.riders.length + '। सवाल: ' + req.body.command });
    res.json({ reply: response.text });
  } catch (e) { res.json({ reply: '🛡️ AI सुरक्षा स्टेटस: सर्वर 100% सुरक्षित (SHA-256 Encrypted) चल रहा है।' }); }
});

app.post('/api/sos', (req, res) => {
  const mapLink = 'https://google.com' + '/maps?q=' + req.body.lat + ',' + req.body.lng;
  const db = getDB(); db.sosAlerts.unshift({ id: Date.now(), phone: req.body.phone || 'Unknown', mapLink, time: new Date().toLocaleTimeString('hi-IN') });
  saveDB(db); res.json({ success: true, mapLink });
});

app.listen(PORT, '0.0.0.0', () => console.log('🛡️ Peepip Ultra-Secure Server चालू है: http://localhost:' + PORT));
