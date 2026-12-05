const fs = require('fs');

// 1. server.js में Owner/Admin के लिए Direct Account Settlement और केवल Rider के लिए Wallet रखना
let srv = fs.readFileSync('server.js', 'utf8');

srv = srv.replace(
  "app.post('/api/owner/create-admin', requireAuth(['owner']), (req, res) => {\n  const { name, username, password } = req.body;",
  "app.post('/api/owner/create-admin', requireAuth(['owner']), (req, res) => {\n  const { name, username, password, upiId } = req.body;"
);
srv = srv.replace(
  "db.admins.push({ id: 'ADM-' + Date.now(), name, username, passwordHash: hashPass(password) });",
  "db.admins.push({ id: 'ADM-' + Date.now(), name, username, upiId: upiId || '', passwordHash: hashPass(password) });"
);

// केवल Rider के वॉलेट में कमाई जोड़ना; Owner और Admin का हिस्सा Direct Bank/UPI में मार्क करना
const directSplitLogic = `else if (req.body.action === 'COMPLETE') {
    ride.status = 'COMPLETED';
    ride.completedAt = new Date().toLocaleTimeString('hi-IN');
    if (!ride.walletCredited && ride.fare > 0) {
      if (!db.wallets) db.wallets = { riders: {} };
      if (!db.wallets.riders) db.wallets.riders = {};
      const cm = db.commissions || { systemPct: 10, adminPct: 10, riderPct: 80 };
      const owShare = Math.round(ride.fare * cm.systemPct / 100);
      const adShare = Math.round(ride.fare * cm.adminPct / 100);
      const rdShare = ride.fare - owShare - adShare;
      const targetRdr = db.riders.find(r => r.gmail === ride.riderGmail) || db.riders[0];
      if (targetRdr) db.wallets.riders[targetRdr.id] = (db.wallets.riders[targetRdr.id] || 0) + rdShare;
      ride.walletCredited = true;
      ride.split = {
        system: owShare + ' (Direct Owner Account ✅)',
        admin: adShare + ' (Direct Admin Account ✅)',
        rider: rdShare + ' (Rider Wallet 💳)'
      };
    }
  }`;

srv = srv.replace(/else if \(req\.body\.action === 'COMPLETE'\) \{[\s\S]*?\n  \}/, directSplitLogic);
fs.writeFileSync('server.js', srv);

// 2. control.html में वॉलेट कार्ड को केवल Rider (myR === 'rider') के लिए दिखाना
let ctrl = fs.readFileSync('public/control.html', 'utf8');

ctrl = ctrl.replace(
  '<div class="card" style="background:linear-gradient(135deg,#0f172a,#1e293b);border:2px solid #facc15;">',
  '<div id="riderWalletCard" class="card hidden" style="background:linear-gradient(135deg,#0f172a,#1e293b);border:2px solid #facc15;">'
);

// Admin बनाते समय उसकी Direct Bank UPI ID भरने का बॉक्स जोड़ना
ctrl = ctrl.replace(
  '<input id="aPass" type="password" placeholder="Admin पासवर्ड">',
  '<input id="aPass" type="password" placeholder="Admin पासवर्ड"><input id="aUpi" placeholder="Admin Direct UPI ID (जैसे: admin@ybl)">'
);
ctrl = ctrl.replace(
  "body:JSON.stringify({name:document.getElementById('aName').value, username:document.getElementById('aUser').value, password:document.getElementById('aPass').value})",
  "body:JSON.stringify({name:document.getElementById('aName').value, username:document.getElementById('aUser').value, password:document.getElementById('aPass').value, upiId:document.getElementById('aUpi').value})"
);

// Owner के कमीशन कार्ड में Owner Direct UPI ID बॉक्स जोड़ना
ctrl = ctrl.replace(
  '<div><small>🏢 System कमीशन (%)</small><input id="cm_sys" type="number" value="10"></div>',
  '<div><small>👑 Owner Direct UPI ID</small><input id="ow_upi" value="7587464644@ybl"></div><div><small>🏢 Owner कमीशन (%)</small><input id="cm_sys" type="number" value="10"></div>'
);
ctrl = ctrl.replace(
  'payoutMode:document.getElementById("cm_time").value',
  'payoutMode:document.getElementById("cm_time").value, ownerUpi:document.getElementById("ow_upi").value'
);

// openDash में केवल Rider को वॉलेट दिखाना (Owner और Admin को वॉलेट छिपाना)
ctrl = ctrl.replace(
  "if (myR === 'owner') document.getElementById('ownerSec').classList.remove('hidden');",
  "if (myR === 'rider') document.getElementById('riderWalletCard').classList.remove('hidden');\n    if (myR === 'owner') document.getElementById('ownerSec').classList.remove('hidden');"
);

fs.writeFileSync('public/control.html', ctrl);
console.log('✅ Wallet केवल Rider के लिए और Owner/Admin के लिए Direct Account सेट हो गया!');
