const fs = require('fs');

// 1. customer.html में लॉगिन बटन के ठीक नीचे Forget Password लिंक और रीसेट बॉक्स जोड़ना
let cust = fs.readFileSync('public/customer.html', 'utf8');
if (!cust.includes('id="forgetBox"')) {
  const target = '<button type="button" class="btn" onclick="loginUser()">🔐 लॉगिन करें और आगे बढ़ें</button></div>';
  const replacement = `<button type="button" class="btn" onclick="loginUser()">🔐 लॉगिन करें और आगे बढ़ें</button>
    <div style="margin-top:12px;text-align:right"><a href="javascript:void(0)" onclick="openCustForget()" style="color:#dc2626;font-size:13px;font-weight:bold;text-decoration:none">🔑 पासवर्ड भूल गए? (Forget Password)</a></div>
  </div>
  <div id="forgetBox" style="display:none;text-align:left;background:#fffbeb;padding:12px;border-radius:12px;border:1.5px solid #facc15;margin-top:8px">
    <b style="font-size:14px;color:#0f172a">📧 Gmail OTP से नया पासवर्ड बनाएं</b>
    <input id="fId" type="email" placeholder="आपकी रजिस्टर्ड Gmail ID डालें" style="margin-top:8px">
    <button type="button" onclick="sendCustResetOtp()" style="width:100%;background:#0f172a;color:#facc15;border:none;padding:10px;border-radius:8px;font-weight:bold;margin-bottom:8px">📧 Gmail पर OTP भेजें</button>
    <div id="fOtpStep" style="display:none">
      <div id="fOtpShow" style="background:#dcfce7;color:#166534;padding:7px;border-radius:6px;font-size:13px;font-weight:bold;margin-bottom:8px"></div>
      <input id="fOtpIn" type="tel" maxlength="4" placeholder="4-अंकों का रीसेट OTP डालें">
      <input id="fNewPass" type="password" placeholder="नया पासवर्ड लिखें">
      <input id="fConfirmPass" type="password" placeholder="नया पासवर्ड दोबारा डालें">
      <button type="button" onclick="submitCustReset()" class="btn btn-y">✅ नया पासवर्ड सेव करें</button>
    </div>
    <div style="margin-top:8px;text-align:center"><a href="javascript:void(0)" onclick="document.getElementById('forgetBox').style.display='none';showTab('login')" style="color:#475569;font-size:12px">← वापस लॉगिन पर जाएं</a></div>
  </div>`;
  cust = cust.replace(target, replacement);
  fs.writeFileSync('public/customer.html', cust);
}

// 2. app.js में Customer Forget Password के फंक्शन जोड़ना
let appJs = fs.readFileSync('public/app.js', 'utf8');
if (!appJs.includes('function openCustForget()')) {
  const custForgetFunctions = `
function openCustForget() {
  document.getElementById('loginBox').style.display = 'none';
  document.getElementById('regBox').style.display = 'none';
  document.getElementById('otpArea').style.display = 'none';
  document.getElementById('forgetBox').style.display = 'block';
  document.getElementById('fOtpStep').style.display = 'none';
}
async function sendCustResetOtp() {
  const gmail = document.getElementById('fId').value.trim().toLowerCase();
  if (gmail.indexOf('@') === -1) { alert('⚠️ कृपया अपनी रजिस्टर्ड Gmail ID डालें'); return; }
  const r = await fetch('/api/auth/send-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role:'customer', gmail:gmail }) });
  const d = await r.json();
  if (!d.success) { alert('❌ ' + (d.error || 'OTP नहीं जा सका')); return; }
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
  fs.writeFileSync('public/app.js', appJs + '\n' + custForgetFunctions);
}

// 3. control.html (Owner, Admin, Rider) में भी Forget Password लिंक जोड़ना
let ctrl = fs.readFileSync('public/control.html', 'utf8');
if (!ctrl.includes('id="staffForgetBox"')) {
  const staffUi = `
  <div style="max-width:440px;margin:10px auto;padding:0 16px;text-align:right">
    <a href="javascript:void(0)" onclick="const b=document.getElementById('staffForgetBox');b.style.display=b.style.display==='none'?'block':'none';" style="color:#facc15;font-size:14px;font-weight:bold;text-decoration:none">🔑 Owner / Admin / Rider पासवर्ड भूल गए?</a>
    <div id="staffForgetBox" style="display:none;margin-top:10px;padding:14px;background:#1e293b;border:1.5px solid #facc15;border-radius:12px;text-align:left">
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
        <input id="sfOtpIn" type="tel" maxlength="4" placeholder="4-अंकों का OTP डालें" style="width:100%;padding:10px;border-radius:8px;margin-bottom:8px">
        <input id="sfNewPass" type="password" placeholder="नया पासवर्ड लिखें" style="width:100%;padding:10px;border-radius:8px;margin-bottom:8px">
        <button type="button" onclick="verifyStaffGmailOtp()" style="width:100%;background:#facc15;color:#0f172a;border:none;padding:11px;border-radius:8px;font-weight:900">✅ OTP वेरिफाई कर पासवर्ड बदलें</button>
      </div>
    </div>
  </div>
  <script>
    async function sendStaffGmailOtp() {
      const role = document.getElementById('sfRole').value, gmail = document.getElementById('sfId').value.trim();
      const r = await fetch('/api/auth/send-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role, gmail }) });
      const d = await r.json(); if (!d.success) { alert('❌ ' + (d.error || 'OTP नहीं जा सका')); return; }
      document.getElementById('sfOtpArea').style.display = 'block'; document.getElementById('sfOtpMsg').innerText = '📩 ' + d.message;
    }
    async function verifyStaffGmailOtp() {
      const role = document.getElementById('sfRole').value, gmail = document.getElementById('sfId').value.trim(), otp = document.getElementById('sfOtpIn').value.trim(), newPassword = document.getElementById('sfNewPass').value;
      const r = await fetch('/api/auth/verify-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role, gmail, otp, newPassword }) });
      const d = await r.json(); if (!d.success) { alert('❌ ' + (d.error || 'गलत OTP')); return; }
      alert('✅ ' + d.message + ' अब नए पासवर्ड से लॉगिन करें।'); document.getElementById('staffForgetBox').style.display = 'none';
    }
  </script>`;
  ctrl = ctrl.replace('</body>', staffUi + '\n</body>');
  fs.writeFileSync('public/control.html', ctrl);
}
console.log('✅ Forget Password UI 100% Injected!');
