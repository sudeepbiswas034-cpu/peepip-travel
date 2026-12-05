const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

const realSmsJS = `
  async function sendOtpNow() {
    const name = document.getElementById('gName').value.trim();
    const phone = document.getElementById('gPhone').value.trim();
    if (name.length < 2) { alert('⚠️ कृपया पहले अपना पूरा नाम लिखें!'); return; }
    if (phone.length !== 10 || isNaN(phone)) { alert('⚠️ कृपया 10 अंकों का सही मोबाइल नंबर डालें!'); return; }

    const btn = document.getElementById('gBtn');
    btn.disabled = true; btn.innerText = '⏳ SMS भेजा जा रहा है...';

    try {
      const r = await fetch('/api/customer/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone })
      });
      const d = await r.json();
      btn.disabled = false; btn.innerText = '📲 SMS पर OTP भेजें';
      if (!d.success) { alert('❌ ' + d.error); return; }
      document.getElementById('otpArea').style.display = 'block';
      document.getElementById('otpMsg').innerText = '📩 ' + name + ' जी, आपके मोबाइल नंबर +91-' + phone + ' के SMS इनबॉक्स में OTP भेज दिया गया है!';
    } catch (e) {
      btn.disabled = false; btn.innerText = '📲 SMS पर OTP भेजें';
      alert('⚠️ नेटवर्क त्रुटि! कृपया फिर से प्रयास करें।');
    }
  }

  async function verifyOtpNow() {
    const phone = document.getElementById('gPhone').value.trim();
    const otp = document.getElementById('gCode').value.trim();
    if (otp.length !== 4) { alert('⚠️ कृपया SMS में आया 4-अंकों का OTP डालें।'); return; }

    const r = await fetch('/api/customer/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, otp })
    });
    const d = await r.json();
    if (!d.success) { alert('❌ ' + (d.error || 'गलत OTP!')); return; }
    sessionStorage.setItem('ppt_u', JSON.stringify(d.customer));
    openApp(d.customer);
  }
`;

cust = cust.replace(/async function sendOtpNow\(\)[\s\S]*?openApp\(u\);\n  \}/, realSmsJS);
fs.writeFileSync('public/customer.html', cust);
console.log('✅ On-screen OTP हटा दिया गया — अब केवल Mobile SMS में OTP जाएगा!');
