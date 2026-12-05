const fs = require('fs');
let h = fs.readFileSync('public/customer.html', 'utf8');

const gateStart = h.indexOf('<div id="gateBox"');
const appStart = h.indexOf('<div id="appBox"');

if (gateStart !== -1 && appStart !== -1) {
  const cleanGate = `<div id="gateBox" style="padding:0 14px"><div class="card">
  <div style="width:56px;height:56px;background:#0f172a;color:#facc15;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;margin:0 auto 8px">P</div>
  <h2 style="margin:0 0 12px;font-size:20px">पीपिप ट्रैवल कस्टमर पोर्टल</h2>

  <div style="display:flex;gap:6px;margin-bottom:14px">
    <button id="tabLogin" type="button" onclick="showTab('login')" style="flex:1;padding:10px;border:none;border-radius:10px;background:#0f172a;color:#facc15;font-weight:bold;cursor:pointer">🔑 यूज़र लॉगिन</button>
    <button id="tabReg" type="button" onclick="showTab('reg')" style="flex:1;padding:10px;border:none;border-radius:10px;background:#e2e8f0;color:#0f172a;font-weight:bold;cursor:pointer">📝 नया यूज़र जोड़ें</button>
  </div>

  <div id="loginBox">
    <input id="lId" placeholder="मोबाइल नंबर या Gmail ID डालें">
    <input id="lPass" type="password" placeholder="अपना पासवर्ड डालें">
    <button type="button" class="btn" onclick="loginUser()">🔐 लॉगिन करें और आगे बढ़ें</button>
    <div style="margin-top:12px;text-align:right"><a href="javascript:void(0)" onclick="openCustForget()" style="color:#dc2626;font-size:13px;font-weight:bold;text-decoration:none">🔑 पासवर्ड भूल गए? (Forget Password)</a></div>
  </div>

  <div id="regBox" style="display:none">
    <input id="rName" placeholder="आपका पूरा नाम लिखें">
    <input id="rPhone" type="tel" maxlength="10" placeholder="10 अंकों का मोबाइल नंबर">
    <input id="rGmail" type="email" placeholder="आपकी Gmail ID">
    <input id="rPass" type="password" placeholder="नया पासवर्ड बनाएं">
    <input id="rConfirmPass" type="password" placeholder="Confirm Password (दोबारा डालें)">
    <button type="button" class="btn" onclick="registerUser()">➕ नया यूज़र बनाएं और आगे बढ़ें</button>
  </div>

  <div id="forgetBox" style="display:none;text-align:left;background:#fffbeb;padding:12px;border-radius:12px;border:1.5px solid #facc15;margin-top:8px">
    <b style="font-size:14px;color:#0f172a">📧 Gmail OTP से नया पासवर्ड बनाएं</b>
    <input id="fId" type="email" placeholder="आपकी रजिस्टर्ड Gmail ID डालें" style="margin-top:8px">
    <button type="button" onclick="sendCustResetOtp()" style="width:100%;background:#0f172a;color:#facc15;border:none;padding:10px;border-radius:8px;font-weight:bold;margin-bottom:8px;cursor:pointer">📧 Gmail पर OTP भेजें</button>
    <div id="fOtpStep" style="display:none">
      <div id="fOtpShow" style="background:#dcfce7;color:#166534;padding:7px;border-radius:6px;font-size:13px;font-weight:bold;margin-bottom:8px"></div>
      <input id="fOtpIn" type="tel" maxlength="4" placeholder="4-अंकों का रीसेट OTP डालें">
      <input id="fNewPass" type="password" placeholder="नया पासवर्ड लिखें">
      <input id="fConfirmPass" type="password" placeholder="नया पासवर्ड दोबारा डालें">
      <button type="button" onclick="submitCustReset()" class="btn btn-y">✅ नया पासवर्ड सेव करें</button>
    </div>
    <div style="margin-top:8px;text-align:center"><a href="javascript:void(0)" onclick="showTab('login')" style="color:#475569;font-size:12px">← वापस लॉगिन पर जाएं</a></div>
  </div>

  <div id="otpArea" style="display:none;margin-top:14px;padding-top:14px;border-top:1px dashed #cbd5e1">
    <div id="otpMsg" style="background:#dcfce7;color:#166534;padding:8px;border-radius:8px;font-size:14px;font-weight:bold;margin-bottom:10px"></div>
    <input id="gCode" type="tel" maxlength="4" placeholder="4-अंकों का OTP डालें" style="text-align:center;font-size:18px;letter-spacing:4px;border-color:#16a34a">
    <button type="button" class="btn btn-y" onclick="verifyOtpNow()">✅ OTP वेरिफाई करें और ऐप खोलें</button>
  </div>
</div></div>

`;
  fs.writeFileSync('public/customer.html', h.slice(0, gateStart) + cleanGate + h.slice(appStart));
  console.log('✅ HTML Gate 100% Clean!');
}
