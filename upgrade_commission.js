const fs = require('fs');
let srv = fs.readFileSync('server.js', 'utf8');

// 1. डिफ़ॉल्ट कमीशन स्ट्रक्चर जोड़ना (System %, Admin %, Rider %)
srv = srv.replace(
  "rates: { bike: 6, auto: 10, car: 14, cab: 18, transport: 25 },",
  "rates: { bike: 6, auto: 10, car: 14, cab: 18, transport: 25 },\n    commissions: { systemPct: 10, adminPct: 10, riderPct: 80 },"
);

// 2. Owner द्वारा कमीशन सेट करने का सुरक्षित API जोड़ना
const commApi = `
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
`;
srv = srv.replace("app.get('/api/rides'", commApi + "\napp.get('/api/rides'");

// 3. किराया तय होते ही और राइड पूरी होते ही कमीशन बंटवारा और टाइमस्टैम्प सेव करना
srv = srv.replace(
  "ride.fareSetByAdmin = true;",
  `ride.fareSetByAdmin = true;
  const cm = db.commissions || { systemPct: 10, adminPct: 10, riderPct: 80 };
  ride.split = {
    system: Math.round(ride.fare * cm.systemPct / 100),
    admin: Math.round(ride.fare * cm.adminPct / 100),
    rider: Math.round(ride.fare * cm.riderPct / 100)
  };`
);

srv = srv.replace(
  "if (req.body.action === 'ACCEPT') { ride.status = 'ACCEPTED'; ride.driverName = u.name + ' (Verified ✅)'; ride.vehicleNo = u.vehicleNo || 'CG 04 Peepip'; }",
  "if (req.body.action === 'ACCEPT') { ride.status = 'ACCEPTED'; ride.driverName = u.name + ' (Verified ✅)'; ride.riderGmail = u.gmail || 'Admin/Owner'; ride.acceptedAt = new Date().toLocaleTimeString('hi-IN'); ride.vehicleNo = u.vehicleNo || 'CG 04 Peepip'; }"
);

srv = srv.replace(
  "else if (req.body.action === 'COMPLETE') { ride.status = 'COMPLETED'; }",
  "else if (req.body.action === 'COMPLETE') { ride.status = 'COMPLETED'; ride.completedAt = new Date().toLocaleTimeString('hi-IN'); }"
);

fs.writeFileSync('server.js', srv);
console.log('✅ Owner Commission और Live Audit लॉजिक server.js में जुड़ गया!');
