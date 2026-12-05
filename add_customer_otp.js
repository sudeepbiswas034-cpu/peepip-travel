const fs = require('fs');

// 1. server.js में Customer OTP भेजने और वेरिफाई करने का API जोड़ना
let srv = fs.readFileSync('server.js', 'utf8');
if (!srv.includes('/api/customer/send-otp')) {
  const otpRoutes = `
const customerOtps = {};
app.post('/api/customer/send-otp', (req, res) => {
  const { name, phone } = req.body;
  if (!name || !/^[6-9]\\d{9}$/.test(String(phone))) {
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
`;
  srv = srv.replace("app.post('/api/rides'", otpRoutes + "\napp.post('/api/rides'");
  fs.writeFileSync('server.js', srv);
}

// 2. customer.html में नाम + मोबाइल नंबर + OTP लॉगिन टॉगल जोड़ना
let cust = fs.readFileSync('public/customer.html', 'utf8');

const otpBoxHTML = `
  <div id="custAuthCard" style="background:#fefce8;border:1.5px solid #facc15;border-radius:14px;padding:12px;margin-bottom:12px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
      <b style="font-size:14px;color:#0f172a;">🔐 कस्टमर लॉगिन (OTP वेरिफिकेशन)</b>
      <label style="font-size:12px;font-weight:bold;cursor:pointer;">
        <input type="checkbox" id="otpToggle" checked onchange="toggleOtpMode()"> OTP चालू
      </label>
    </div>
    <div id="authInputs">
      <div class="row" style="margin:4px 0;">
        <input id="cName" placeholder="आपका पूरा नाम">
        <input id="cPhone" placeholder="मोबाइल नंबर (10 अंक)" maxlength="10">
      </div>
      <div id="otpStep1">
        <button type="button" onclick="sendCustOtp()" style="width:100%;background:#0f172a;color:#facc15;border:none;padding:10px;border-radius:10px;font-weight:bold;font-size:13px;cursor:pointer;">📲 OTP प्राप्त करें और लॉगिन करें</button>
      </div>
      <div id="otpStep2" style="display:none;margin-top:8px;">
        <div id="otpHint" style="background:#dcfce7;color:#166534;padding:6px;border-radius:6px;font-size:12px;font-weight:bold;text-align:center;margin-bottom:6px;"></div>
        <div style="display:flex;gap:6px;">
          <input id="cOtpInput" placeholder="4-अंकों का OTP डालें" maxlength="4" style="flex:1;padding:10px;border:1px solid #cbd5e1;border-radius:8px;text-align:center;font-weight:bold;">
          <button type="button" onclick="verifyCustOtp()" style="background:#16a34a;color:#fff;border:none;padding:0 16px;border-radius:8px;font-weight:bold;cursor:pointer;">✅ वेरिफाई</button>
        </div>
      </div>
    </div>
    <div id="verifiedBadge" style="display:none;justify-content:space-between;align-items:center;background:#dcfce7;padding:8px 12px;border-radius:10px;">
      <span id="verifiedText" style="font-size:13px;font-weight:bold;color:#166534;"></span>
      <button type="button" onclick="resetCustAuth()" style="background:#0f172a;color:#fff;border:none;padding:4px 9px;border-radius:6px;font-size:11px;">बदलें</button>
    </div>
  </div>`;

// पुराने साधारण नाम/फोन बॉक्स को हटाकर नया OTP लॉगिन कार्ड लगाना
cust = cust.replace('<div class="row"><input id="cName" placeholder="आपका नाम"><input id="cPhone" placeholder="मोबाइल नंबर (10 अंक)" maxlength="10"></div>', otpBoxHTML);

// OTP लॉजिक और बुकिंग से पहले वेरिफिकेशन जाँच जोड़ना
const otpJS = `
  let custVerified = JSON.parse(localStorage.getItem('peepip_cust') || 'null');
  function applySavedCust() {
    if (custVerified) {
      document.getElementById('cName').value = custVerified.name;
      document.getElementById('cPhone').value = custVerified.phone;
      document.getElementById('authInputs').style.display = 'none';
      document.getElementById('verifiedBadge').style.display = 'flex';
      document.getElementById('verifiedText').innerText = '✅ Verified: ' + custVerified.name + ' (' + custVerified.phone + ')';
    }
  }
  applySavedCust();

  function toggleOtpMode() {
    const on = document.getElementById('otpToggle').checked;
    document.getElementById('otpStep1').style.display = on ? 'block' : 'none';
    if (!on) document.getElementById('otpStep2').style.display = 'none';
  }

  async function sendCustOtp() {
    const name = document.getElementById('cName').value.trim();
    const phone = document.getElementById('cPhone').value.trim();
    const r = await fetch('/api/customer/send-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ name, phone }) });
    const d = await r.json();
    if (!d.success) return alert('❌ ' + d.error);
    document.getElementById('otpStep2').style.display = 'block';
    document.getElementById('otpHint').innerText = '📩 आपका सुरक्षा OTP है: ' + d.demoOtp;
  }

  async function verifyCustOtp() {
    const phone = document.getElementById('cPhone').value.trim();
    const otp = document.getElementById('cOtpInput').value.trim();
    const r = await fetch('/api/customer/verify-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ phone, otp }) });
    const d = await r.json();
    if (!d.success) return alert('❌ ' + d.error);
    custVerified = d.customer;
    localStorage.setItem('peepip_cust', JSON.stringify(custVerified));
    applySavedCust();
  }

  function resetCustAuth() {
    localStorage.removeItem('peepip_cust');
    custVerified = null;
    document.getElementById('authInputs').style.display = 'block';
    document.getElementById('otpStep2').style.display = 'none';
    document.getElementById('verifiedBadge').style.display = 'none';
  }
`;

cust = cust.replace('async function bookRide(){', otpJS + '\n  async function bookRide(){ if(document.getElementById("otpToggle").checked && !custVerified) return alert("⚠️ कृपया पहले मोबाइल नंबर OTP से वेरिफाई करें!");');

fs.writeFileSync('public/customer.html', cust);
console.log('✅ Customer Name + Mobile OTP Login Toggle जुड़ गया!');
