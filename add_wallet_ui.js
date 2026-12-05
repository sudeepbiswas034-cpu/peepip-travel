const fs = require('fs');
let ctrl = fs.readFileSync('public/control.html', 'utf8');

// 1. डैशबोर्ड में सबसे ऊपर P-Travel Live Wallet & Instant Bank Transfer कार्ड जोड़ना
const walletCard = `
    <div class="card" style="background:linear-gradient(135deg,#0f172a,#1e293b);border:2px solid #facc15;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h3 style="margin:0;color:#facc15;">💳 P-Travel लाइव वॉलेट</h3>
        <span id="payoutTimeBadge" style="background:#16a34a;color:#fff;padding:3px 8px;border-radius:10px;font-size:11px;font-weight:bold;">INSTANT</span>
      </div>
      <div style="font-size:28px;font-weight:900;color:#4ade80;margin:8px 0;" id="myWalletBal">₹0</div>
      <small style="color:#cbd5e1;display:block;margin-bottom:8px;">कमीशन कटने के बाद आपकी शुद्ध कमाई (तुरंत अपने बैंक/UPI में भेजें)</small>
      <div style="display:flex;gap:6px;">
        <input id="wdAmt" type="number" placeholder="राशि (₹)" style="margin:0;flex:1;">
        <input id="wdUpi" placeholder="आपकी UPI ID (@ybl/@okicici)" style="margin:0;flex:2;">
      </div>
      <button class="btn btn-g" style="margin-top:8px;" onclick="withdrawNow()">💸 तुरंत अपने खाते (UPI) में ट्रांसफर करें</button>
      <div id="wdResult" style="margin-top:8px;"></div>
    </div>`;

ctrl = ctrl.replace('<div id="ownerSec" class="hidden">', walletCard + '\n    <div id="ownerSec" class="hidden">');

// 2. Owner कमीशन कार्ड में Payout टाइमिंग (Instant / Daily / Weekly) और Master UPI जोड़ना
ctrl = ctrl.replace(
  '<div><small>🏍️ Rider कमीशन (%)</small><input id="cm_rdr" type="number" value="80"></div>',
  `<div><small>🏍️ Rider कमीशन (%)</small><input id="cm_rdr" type="number" value="80"></div>
   <div><small>⏱️ पेमेंट सेटलमेंट समय</small><select id="cm_time" style="margin:6px 0;"><option value="INSTANT (तुरंत)">⚡ INSTANT (तुरंत ऑटो-क्रेडिट)</option><option value="DAILY (रोज़ शाम 8 बजे)">📅 DAILY (दैनिक सेटलमेंट)</option><option value="WEEKLY (साप्ताहिक)">🗓️ WEEKLY (साप्ताहिक)</option></select></div>`
);

ctrl = ctrl.replace(
  'async function svComm(){const body={systemPct:document.getElementById("cm_sys").value,adminPct:document.getElementById("cm_adm").value,riderPct:document.getElementById("cm_rdr").value};const r=await fetch("/api/owner/commissions",{method:"POST",headers:{"Content-Type":"application/json","x-auth-token":tok},body:JSON.stringify(body)});',
  'async function svComm(){const body={systemPct:document.getElementById("cm_sys").value,adminPct:document.getElementById("cm_adm").value,riderPct:document.getElementById("cm_rdr").value,payoutMode:document.getElementById("cm_time").value};const r=await fetch("/api/owner/wallet-settings",{method:"POST",headers:{"Content-Type":"application/json","x-auth-token":tok},body:JSON.stringify(body)});'
);

// 3. वॉलेट बैलेंस दिखाने और विद्ड्रॉ करने का जावास्क्रिप्ट जोड़ना
const wdScript = `
  async function withdrawNow() {
    const amount = document.getElementById('wdAmt').value;
    const upiId = document.getElementById('wdUpi').value.trim();
    const r = await fetch('/api/wallet/withdraw', { method:'POST', headers:{'Content-Type':'application/json','x-auth-token':tok}, body:JSON.stringify({ amount, upiId }) });
    const d = await r.json();
    if (!d.success) return alert('❌ ' + d.error);
    const qr = 'https://qrserver.com' + encodeURIComponent(d.upiPayLink);
    document.getElementById('wdResult').innerHTML = '<div style="background:#fff;color:#0f172a;padding:10px;border-radius:10px;text-align:center;"><b>✅ ₹' + amount + ' सेटलमेंट तैयार!</b><img src="' + qr + '" style="margin:6px auto;display:block;"><a href="' + d.upiPayLink + '" style="background:#5f259f;color:#fff;padding:7px 12px;border-radius:8px;text-decoration:none;font-size:12px;font-weight:bold;display:inline-block;">📱 UPI ऐप से सीधे खाते में भेजें</a></div>';
    loadAll();
  }
`;

ctrl = ctrl.replace('async function loadAll() {', wdScript + '\n  async function loadAll() {');

ctrl = ctrl.replace(
  "const rr = await fetch('/api/rides'); const rd = await rr.json();",
  `const rr = await fetch('/api/rides'); const rd = await rr.json();
    if (rd.commissions && rd.commissions.payoutMode) document.getElementById('payoutTimeBadge').innerText = rd.commissions.payoutMode;
    if (rd.wallets) {
      let bal = 0;
      if (myR === 'owner') bal = rd.wallets.owner || 0;
      else if (myR === 'admin') bal = Object.values(rd.wallets.admins || {}).reduce((a,b)=>a+b, 0);
      else if (myR === 'rider') bal = Object.values(rd.wallets.riders || {}).reduce((a,b)=>a+b, 0);
      document.getElementById('myWalletBal').innerText = '₹' + bal;
    }`
);

fs.writeFileSync('public/control.html', ctrl);
console.log('✅ P-Travel Wallet UI और Instant Payout तैयार!');
