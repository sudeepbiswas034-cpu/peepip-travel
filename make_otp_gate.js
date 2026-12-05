const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. पहले पूरे मुख्य ऐप (मैप, शहर पट्टी, और बुकिंग शीट) को एक छिपे हुए कंटेनर 'mainAppContainer' में बंद करना
cust = cust.replace(
  '<div class="map-box"',
  `<!-- 1. पहली स्क्रीन: केवल नाम + मोबाइल नंबर + OTP लॉगिन गेट -->
<div id="loginGateScreen" style="max-width:440px;margin:30px auto;padding:0 16px;">
  <div style="background:#fff;border:2px solid #facc15;border-radius:20px;padding:22px 18px;box-shadow:0 10px 25px rgba(0,0,0,0.08);text-align:center;">
    <div style="width:64px;height:64px;background:#0f172a;color:#facc15;border-radius:18px;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:900;margin:0 auto 12px;">P</div>
    <h2 style="margin:0 0 4px;color:#0f172a;font-size:21px;">पीपिप ट्रैवल में स्वागत है</h2>
    <p style="margin:0 0 18px;color:#64748b;font-size:13px;">आगे बढ़ने और लाइव GPS बुकिंग के लिए अपना नाम और मोबाइल नंबर OTP से वेरिफाई करें</p>

    <input id="gateName" placeholder="आपका पूरा नाम लिखें" style="width:100%;padding:12px 14px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:15px;font-weight:600;margin-bottom:10px;outline:none;">
    <input id="gatePhone" type="tel" placeholder="10 अंकों का मोबाइल नंबर" maxlength="10" style="width:100%;padding:12px 14px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:15px;font-weight:600;margin-bottom:12px;outline:none;">

    <button id="gateSendBtn" type="button" onclick="gateSendOtp()" style="width:100%;background:#0f172a;color:#facc15;border:none;padding:14px;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;">📲 OTP प्राप्त करें</button>

    <div id="gateOtpArea" style="display:none;margin-top:14px;padding-top:14px;border-top:1px dashed #cbd5e1;">
      <div id="gateOtpMsg" style="background:#dcfce7;color:#166534;padding:8px;border-radius:8px;font-size:13px;font-weight:bold;margin-bottom:10px;"></div>
      <input id="gateOtpCode" type="number" placeholder="4-अंकों का OTP डालें" maxlength="4" style="width:100%;padding:12px;border:2px solid #16a34a;border-radius:12px;font-size:18px;font-weight:900;text-align:center;letter-spacing:4px;margin-bottom:10px;outline:none;">
      <button type="button" onclick="gateVerifyOtp()" style="width:100%;background:#facc15;color:#0f172a;border:none;padding:14px;border-radius:12px;font-size:16px;font-weight:900;cursor:pointer;">✅ OTP वेरिफाई करें और ऐप खोलें</button>
    </div>
  </div>
</div>

<!-- 2. दूसरी स्क्रीन: OTP लॉगिन होने के बाद खुलने वाला पूरा ऐप -->
<div id="mainAppContainer" style="display:none;">
<div class="map-box"`
);

// 2. mainAppContainer को </body> से ठीक पहले बंद करना
cust = cust.replace('<script>', '</div>\n<script>');

// 3. अंदर वाले पुराने लॉगिन कार्ड, Power Pass और Cab को पूरी तरह साफ करना
cust = cust.replace(/<div id="custAuthCard"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/, '');
cust = cust.replace(/<button type="button" onclick="openMenuTab\('powerpass'\)"[^>]*>⚡ Power Pass<\/button>/g, '');
cust = cust.replace(/<div class="v-card" onclick="pickV\('cab'[\s\S]*?<\/div><\/div>/g, '');

// 4. हेडर में टूटे img की जगह साफ SVG बैज लगाना और हेडर के मेन्यू बटन को लॉगिन के बाद ही दिखाना
cust = cust.replace(
  '<img src="/logo.svg" style="width:30px;height:30px;border-radius:8px;">',
  '<span style="background:#0f172a;color:#facc15;width:28px;height:28px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">P</span>'
);

// 5. OTP Gate लॉजिक जोड़ना (OTP वेरिफाई होते ही पूरा ऐप और 3-सेकंड Live GPS खुलेगा)
const gateJS = `
  let loggedCustomer = JSON.parse(localStorage.getItem('peepip_cust') || 'null');

  function unlockFullApp(custObj) {
    loggedCustomer = custObj;
    document.getElementById('loginGateScreen').style.display = 'none';
    document.getElementById('mainAppContainer').style.display = 'block';
    if (typeof startAutoLiveGPS === 'function') startAutoLiveGPS();
  }

  if (loggedCustomer && loggedCustomer.phone) {
    unlockFullApp(loggedCustomer);
  }

  async function gateSendOtp() {
    const name = document.getElementById('gateName').value.trim();
    const phone = document.getElementById('gatePhone').value.trim();
    const r = await fetch('/api/customer/send-otp', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone })
    });
    const d = await r.json();
    if (!d.success) return alert('❌ ' + d.error);
    document.getElementById('gateOtpArea').style.display = 'block';
    document.getElementById('gateOtpMsg').innerText = '📩 आपका सुरक्षा OTP: ' + d.demoOtp;
  }

  async function gateVerifyOtp() {
    const phone = document.getElementById('gatePhone').value.trim();
    const otp = document.getElementById('gateOtpCode').value.trim();
    const r = await fetch('/api/customer/verify-otp', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, otp })
    });
    const d = await r.json();
    if (!d.success) return alert('❌ ' + d.error);
    localStorage.setItem('peepip_cust', JSON.stringify(d.customer));
    unlockFullApp(d.customer);
  }

  function logoutCustomer() {
    localStorage.removeItem('peepip_cust');
    location.reload();
  }
`;

// बुकिंग फंक्शन में loggedCustomer का नाम और फोन इस्तेमाल करना
cust = cust.replace(
  "customerName: document.getElementById('cName').value, phone: document.getElementById('cPhone').value,",
  "customerName: loggedCustomer ? loggedCustomer.name : 'यात्री', phone: loggedCustomer ? loggedCustomer.phone : '',"
);
cust = cust.replace("if(document.getElementById(\"otpToggle\").checked && !custVerified) return alert(\"⚠️ कृपया पहले मोबाइल नंबर OTP से वेरिफाई करें!\");", "");
cust = cust.replace("const myPhone = document.getElementById('cPhone').value.trim();", "const myPhone = loggedCustomer ? loggedCustomer.phone : '';");
cust = cust.replace("phone:document.getElementById('cPhone').value", "phone: loggedCustomer ? loggedCustomer.phone : ''");

// पेज खुलते ही तब तक GPS न चलाना जब तक OTP लॉगिन न हो जाए
cust = cust.replace("startAutoLiveGPS();", "// GPS starts after OTP login");
cust = cust.replace("const UPI_ID =", gateJS + "\n  const UPI_ID =");

// साइड मेनू में लॉगआउट बटन भी जोड़ना
cust = cust.replace(
  "<div onclick=\"openMenuTab('help')\"",
  "<div onclick=\"logoutCustomer()\" style=\"padding:12px 10px;border-radius:10px;margin-bottom:6px;background:#7f1d1d;color:#fecaca;cursor:pointer;font-weight:bold;\">🚪 लॉगआउट (नंबर बदलें)</div>\n    <div onclick=\"openMenuTab('help')\""
);

fs.writeFileSync('public/customer.html', cust);
console.log('✅ OTP Login Gate और Clean App View तैयार!');
