const fs = require('fs');

// 1. app.js में Customer Gmail OTP Reset अपडेट करना
let appJs = fs.readFileSync('public/app.js', 'utf8');
const idxCust = appJs.indexOf('let resetOtpCode =');
if (idxCust !== -1) {
  const realCustResetJS = `async function sendCustResetOtp() {
  const gmail = document.getElementById('fId').value.trim().toLowerCase();
  if (gmail.indexOf('@') === -1) { alert('⚠️ कृपया अपनी रजिस्टर्ड Gmail ID डालें (जैसे: name@gmail.com)'); return; }
  const r = await fetch('/api/auth/send-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role:'customer', gmail:gmail }) });
  const d = await r.json();
  if (!d.success) { alert('❌ ' + (d.error || 'Gmail पर OTP नहीं जा सका')); return; }
  document.getElementById('fOtpStep').style.display = 'block';
  document.getElementById('fOtpShow').innerText = '📩 ' + d.message;
}
async function submitCustReset() {
  const gmail = document.getElementById('fId').value.trim().toLowerCase();
  const otp = document.getElementById('fOtpIn').value.trim();
  const np = document.getElementById('fNewPass').value;
  const cp = document.getElementById('fConfirmPass').value;
  if (np.length < 4 || np !== cp) { alert('⚠️ नया पासवर्ड कम से कम 4 अक्षर का रखें और दोनों में समान डालें'); return; }

  const r = await fetch('/api/auth/verify-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role:'customer', gmail:gmail, otp:otp, newPassword:np }) });
  const d = await r.json();
  if (!d.success) { alert('❌ ' + (d.error || 'गलत OTP')); return; }

  let list = []; try { list = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]'); } catch(e) {}
  const idx = list.findIndex(u => u.gmail === gmail || u.phone === gmail);
  if (idx !== -1) { list[idx].password = np; localStorage.setItem('peepip_saved_users', JSON.stringify(list)); }

  alert('✅ ' + d.message + ' अब नए पासवर्ड से लॉगिन करें।');
  document.getElementById('forgetBox').style.display = 'none';
  showTab('login');
  document.getElementById('lId').value = gmail;
  document.getElementById('lPass').value = '';
}
`;
  appJs = appJs.slice(0, idxCust) + realCustResetJS;
  fs.writeFileSync('public/app.js', appJs);
}

// 2. control.html में Owner, Admin, Rider के लिए Gmail OTP Reset अपडेट करना
let ctrl = fs.readFileSync('public/control.html', 'utf8');
const sIdx = ctrl.indexOf('<div id="staffForgetBox"');
if (sIdx !== -1) {
  const newStaffHtml = `<div id="staffForgetBox" style="display:none;margin-top:12px;padding:12px;background:#1e293b;border:1px solid #facc15;border-radius:12px;text-align:left">
    <b style="color:#facc15;font-size:14px">📧 Gmail OTP से पासवर्ड रीसेट करें</b>
    <select id="sfRole" style="width:100%;padding:10px;border-radius:8px;margin:8px 0;font-weight:bold">
      <option value="owner">👑 Owner (Sudeep Biswas)</option>
      <option value="admin">🛡️ Admin</option>
      <option value="rider">🏍️ Rider / Driver</option>
    </select>
    <input id="sfId" placeholder="आपकी रजिस्टर्ड Gmail ID डालें" style="width:100%;padding:10px;border-radius:8px;margin-bottom:8px">
    <button type="button" onclick="sendStaffGmailOtp()" style="width:100%;background:#0f172a;color:#facc15;border:1px solid #facc15;padding:10px;border-radius:8px;font-weight:bold;margin-bottom:8px">📧 Gmail पर OTP भेजें</button>
    <div id="sfOtpArea" style="display:none">
      <div id="sfOtpMsg" style="background:#dcfce7;color:#166534;padding:6px;border-radius:6px;font-size:12px;font-weight:bold;margin-bottom:8px"></div>
      <input id="sfOtpIn" type="tel" maxlength="4" placeholder="Gmail में आया 4-अंकों का OTP डालें" style="width:100%;padding:10px;border-radius:8px;margin-bottom:8px">
      <input id="sfNewPass" type="password" placeholder="नया पासवर्ड लिखें" style="width:100%;padding:10px;border-radius:8px;margin-bottom:8px">
      <button type="button" onclick="verifyStaffGmailOtp()" style="width:100%;background:#facc15;color:#0f172a;border:none;padding:11px;border-radius:8px;font-weight:900">✅ OTP वेरिफाई कर पासवर्ड बदलें</button>
    </div>
  </div>
  <script>
    async function sendStaffGmailOtp() {
      const role = document.getElementById('sfRole').value;
      const gmail = document.getElementById('sfId').value.trim();
      const r = await fetch('/api/auth/send-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role, gmail }) });
      const d = await r.json();
      if (!d.success) { alert('❌ ' + (d.error || 'OTP नहीं जा सका')); return; }
      document.getElementById('sfOtpArea').style.display = 'block';
      document.getElementById('sfOtpMsg').innerText = '📩 ' + d.message;
    }
    async function verifyStaffGmailOtp() {
      const role = document.getElementById('sfRole').value;
      const gmail = document.getElementById('sfId').value.trim();
      const otp = document.getElementById('sfOtpIn').value.trim();
      const newPassword = document.getElementById('sfNewPass').value;
      const r = await fetch('/api/auth/verify-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role, gmail, otp, newPassword }) });
      const d = await r.json();
      if (!d.success) { alert('❌ ' + (d.error || 'गलत OTP')); return; }
      alert('✅ ' + d.message + ' अब नए पासवर्ड से लॉगिन करें।');
      document.getElementById('staffForgetBox').style.display = 'none';
    }
  </script>
</body>`;
  ctrl = ctrl.slice(0, sIdx) + newStaffHtml;
  fs.writeFileSync('public/control.html', ctrl);
}
console.log('✅ All 4 Roles Gmail OTP UI Connected!');
