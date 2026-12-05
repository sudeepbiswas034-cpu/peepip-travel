const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

const newGateHTML = `<div id="gateBox" style="padding:0 14px">
  <div class="card">
    <div style="width:60px;height:60px;background:#0f172a;color:#facc15;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:900;margin:0 auto 10px">P</div>
    <h2 style="margin:0 0 12px">पीपिप ट्रैवल कस्टमर पोर्टल</h2>

    <div style="display:flex;gap:6px;margin-bottom:14px">
      <button id="tabLogin" type="button" onclick="switchAuthTab('login')" style="flex:1;padding:10px;border:none;border-radius:10px;background:#0f172a;color:#facc15;font-weight:bold;cursor:pointer">🔑 यूज़र लॉगिन</button>
      <button id="tabReg" type="button" onclick="switchAuthTab('reg')" style="flex:1;padding:10px;border:none;border-radius:10px;background:#e2e8f0;color:#0f172a;font-weight:bold;cursor:pointer">📝 नया यूज़र जोड़ें</button>
    </div>

    <!-- पहले से रजिस्टर्ड यूज़र लॉगिन -->
    <div id="loginFormBox">
      <input id="lUserId" placeholder="मोबाइल नंबर या Gmail ID डालें">
      <input id="lUserPass" type="password" placeholder="अपना पासवर्ड डालें">
      <button type="button" class="btn" onclick="doCustLogin()">🔐 लॉगिन करें और आगे बढ़ें</button>
    </div>

    <!-- नया यूज़र रजिस्ट्रेशन -->
    <div id="regFormBox" style="display:none">
      <input id="rName" placeholder="आपका पूरा नाम लिखें">
      <input id="rPhone" type="tel" maxlength="10" placeholder="10 अंकों का मोबाइल नंबर">
      <input id="rGmail" type="email" placeholder="आपकी Gmail ID (जैसे: name@gmail.com)">
      <input id="rPass" type="password" placeholder="नया पासवर्ड बनाएं">
      <button type="button" class="btn" onclick="doCustRegister()">➕ नया अकाउंट बनाएं और आगे बढ़ें</button>
    </div>

    <!-- अंदर का स्क्रीन OTP बॉक्स -->
    <div id="otpArea" style="display:none;margin-top:14px;padding-top:14px;border-top:1px dashed #cbd5e1">
      <div id="otpMsg" style="background:#dcfce7;color:#166534;padding:8px;border-radius:8px;font-size:14px;font-weight:bold;margin-bottom:10px"></div>
      <input id="gCode" type="tel" maxlength="4" placeholder="ऊपर दिखाया गया 4-अंकों का OTP डालें" style="text-align:center;font-size:18px;letter-spacing:4px;border-color:#16a34a">
      <button type="button" class="btn btn-y" onclick="verifyOtpNow()">✅ OTP वेरिफाई करें और ऐप खोलें</button>
    </div>
  </div>
</div>`;

cust = cust.replace(/<div id="gateBox"[\s\S]*?<\/div>\s*<\/div>/, newGateHTML);

const newAuthJS = `
  let pendingUser = null, savedOtp = '';
  function switchAuthTab(mode) {
    document.getElementById('otpArea').style.display = 'none';
    if (mode === 'login') {
      document.getElementById('loginFormBox').style.display = 'block';
      document.getElementById('regFormBox').style.display = 'none';
      document.getElementById('tabLogin').style.background = '#0f172a';
      document.getElementById('tabLogin').style.color = '#facc15';
      document.getElementById('tabReg').style.background = '#e2e8f0';
      document.getElementById('tabReg').style.color = '#0f172a';
    } else {
      document.getElementById('loginFormBox').style.display = 'none';
      document.getElementById('regFormBox').style.display = 'block';
      document.getElementById('tabReg').style.background = '#0f172a';
      document.getElementById('tabReg').style.color = '#facc15';
      document.getElementById('tabLogin').style.background = '#e2e8f0';
      document.getElementById('tabLogin').style.color = '#0f172a';
    }
  }

  function showScreenOtp(userObj) {
    pendingUser = userObj;
    savedOtp = String(Math.floor(1000 + Math.random() * 9000));
    document.getElementById('otpArea').style.display = 'block';
    document.getElementById('otpMsg').innerText = '📩 ' + userObj.name + ' जी (' + userObj.phone + '), आपका सुरक्षा OTP है: ' + savedOtp;
    document.getElementById('gCode').focus();
  }

  async function doCustLogin() {
    const id = document.getElementById('lUserId').value.trim();
    const password = document.getElementById('lUserPass').value;
    if (!id || !password) { alert('⚠️ कृपया मोबाइल नंबर/Gmail और पासवर्ड दोनों डालें!'); return; }
    const r = await fetch('/api/customer/login-pass', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ id, password }) });
    const d = await r.json();
    if (!d.success) { alert('❌ ' + d.error); return; }
    showScreenOtp(d.customer);
  }

  async function doCustRegister() {
    const name = document.getElementById('rName').value.trim();
    const phone = document.getElementById('rPhone').value.trim();
    const gmail = document.getElementById('rGmail').value.trim();
    const password = document.getElementById('rPass').value;
    const r = await fetch('/api/customer/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ name, phone, gmail, password }) });
    const d = await r.json();
    if (!d.success) { alert('❌ ' + d.error); return; }
    showScreenOtp(d.customer);
  }

  function verifyOtpNow() {
    const code = document.getElementById('gCode').value.trim();
    if (code !== savedOtp) { alert('❌ गलत OTP! कृपया ऊपर दिखाया गया 4-अंकों का OTP डालें।'); return; }
    sessionStorage.setItem('ppt_u', JSON.stringify(pendingUser));
    openApp(pendingUser);
  }
`;

cust = cust.replace(/function sendOtpNow\(\)[\s\S]*?openApp\(u\);\n  \}/, newAuthJS);
fs.writeFileSync('public/customer.html', cust);
console.log('✅ Customer Login + New User Add + Screen OTP UI तैयार!');
