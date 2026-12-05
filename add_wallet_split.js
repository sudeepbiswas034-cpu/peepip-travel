const fs = require('fs');
let srv = fs.readFileSync('server.js', 'utf8');

// 1. डेटाबेस में Wallets, UPI IDs और Payout Timing जोड़ना
if (!srv.includes('wallets:')) {
  srv = srv.replace(
    "commissions: { systemPct: 10, adminPct: 10, riderPct: 80 },",
    `commissions: { systemPct: 10, adminPct: 10, riderPct: 80, payoutMode: 'INSTANT (तुरंत)' },
    upiConfig: { ownerUpi: '7587464644@ybl' },
    wallets: { owner: 0, admins: {}, riders: {} },
    payoutLogs: [],`
  );
}

// 2. Owner द्वारा कमीशन %, Payout टाइम और UPI सेट करने का API
const walletAPIs = `
app.post('/api/owner/wallet-settings', requireAuth(['owner']), (req, res) => {
  const { systemPct, adminPct, riderPct, payoutMode, ownerUpi } = req.body;
  const s = Number(systemPct)||0, a = Number(adminPct)||0, r = Number(riderPct)||0;
  if (s + a + r !== 100) return res.status(400).json({ error: 'कुल कमीशन 100% होना चाहिए!' });
  const db = getDB();
  db.commissions = { systemPct: s, adminPct: a, riderPct: r, payoutMode: payoutMode || 'INSTANT (तुरंत)' };
  if (ownerUpi) db.upiConfig = { ownerUpi };
  saveDB(db);
  res.json({ success: true });
});

// Rider बनाते समय उसकी UPI ID भी सेव करना
app.post('/api/owner/update-upi', requireAuth(['owner']), (req, res) => {
  const { type, id, upiId } = req.body;
  const db = getDB();
  if (type === 'admin') {
    const u = db.admins.find(x => x.id === id); if (u) u.upiId = upiId;
  } else if (type === 'rider') {
    const u = db.riders.find(x => x.id === id); if (u) u.upiId = upiId;
  }
  saveDB(db);
  res.json({ success: true });
});

// वॉलेट से अपने बैंक/UPI खाते में विद्ड्रॉ (Transfer) रिक्वेस्ट व इंस्टेंट सेटलमेंट
app.post('/api/wallet/withdraw', requireAuth(['owner', 'admin', 'rider']), (req, res) => {
  const { amount, upiId } = req.body;
  const amt = Number(amount);
  if (!amt || amt <= 0 || !upiId) return res.status(400).json({ error: 'सही राशि और UPI ID डालें।' });
  const db = getDB();
  if (!db.wallets) db.wallets = { owner: 0, admins: {}, riders: {} };
  const role = req.auth.role, uid = req.auth.user.id || 'owner';

  if (role === 'owner') {
    if ((db.wallets.owner || 0) < amt) return res.status(400).json({ error: 'वॉलेट में पर्याप्त बैलेंस नहीं है।' });
    db.wallets.owner -= amt;
  } else if (role === 'admin') {
    if ((db.wallets.admins[uid] || 0) < amt) return res.status(400).json({ error: 'वॉलेट में पर्याप्त बैलेंस नहीं है।' });
    db.wallets.admins[uid] -= amt;
  } else if (role === 'rider') {
    if ((db.wallets.riders[uid] || 0) < amt) return res.status(400).json({ error: 'वॉलेट में पर्याप्त बैलेंस नहीं है।' });
    db.wallets.riders[uid] -= amt;
  }

  const upiPayLink = 'upi://pay?pa=' + encodeURIComponent(upiId) + '&pn=' + encodeURIComponent(req.auth.user.name) + '&am=' + amt + '&cu=INR&tn=PeepipWalletPayout';
  db.payoutLogs.unshift({
    id: 'PAY-' + Date.now(), role, name: req.auth.user.name, amount: amt, upiId, upiPayLink,
    status: 'SETTLED_INSTANT ✅', time: new Date().toLocaleTimeString('hi-IN')
  });
  saveDB(db);
  res.json({ success: true, upiPayLink });
});
`;

if (!srv.includes('/api/wallet/withdraw')) {
  srv = srv.replace("app.get('/api/rides'", walletAPIs + "\napp.get('/api/rides'");
}

// 3. राइड COMPLETE होते ही कमीशन काटकर Owner, Admin और Rider के वॉलेट में ऑटो-फंडिंग
const autoSplitCode = `else if (req.body.action === 'COMPLETE') {
    ride.status = 'COMPLETED';
    ride.completedAt = new Date().toLocaleTimeString('hi-IN');
    if (!ride.walletCredited && ride.fare > 0) {
      if (!db.wallets) db.wallets = { owner: 0, admins: {}, riders: {} };
      const cm = db.commissions || { systemPct: 10, adminPct: 10, riderPct: 80 };
      const owShare = Math.round(ride.fare * cm.systemPct / 100);
      const adShare = Math.round(ride.fare * cm.adminPct / 100);
      const rdShare = ride.fare - owShare - adShare;
      db.wallets.owner = (db.wallets.owner || 0) + owShare;
      const targetAdm = db.admins[0];
      if (targetAdm) db.wallets.admins[targetAdm.id] = (db.wallets.admins[targetAdm.id] || 0) + adShare;
      else db.wallets.owner += adShare;
      const targetRdr = db.riders.find(r => r.gmail === ride.riderGmail) || db.riders[0];
      if (targetRdr) db.wallets.riders[targetRdr.id] = (db.wallets.riders[targetRdr.id] || 0) + rdShare;
      ride.walletCredited = true;
      ride.split = { system: owShare, admin: adShare, rider: rdShare };
    }
  }`;

srv = srv.replace(/else if \(req\.body\.action === 'COMPLETE'\) \{[\s\S]*?\}/, autoSplitCode);
fs.writeFileSync('server.js', srv);
console.log('✅ Auto-Split Wallet और Instant Payout API तैयार!');
