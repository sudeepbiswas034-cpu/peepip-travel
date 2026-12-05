const fs = require('fs');

// 1. server.js में नाम और 10-अंकों के मोबाइल नंबर की सख्त जाँच (Strict Validation)
let srv = fs.readFileSync('server.js', 'utf8');
srv = srv.replace(
  /app\.post\('\/api\/customer\/send-otp'[\s\S]*?res\.json\(\{ success: true, demoOtp: otp, message: 'OTP भेजा गया!' \}\);\n\}\);/,
  `app.post('/api/customer/send-otp', (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').replace(/\\D/g, '');
  if (name.length < 2) {
    return res.status(400).json({ error: 'बिना नाम डाले OTP नहीं मिलेगा! कृपया अपना पूरा नाम लिखें।' });
  }
  if (!/^[6-9]\\d{9}$/.test(phone)) {
    return res.status(400).json({ error: 'कृपया 10 अंकों का सही मोबाइल नंबर डालें।' });
  }
  const otp = Math.floor(1000 + Math.random() * 9000).toString();
  customerOtps[phone] = { otp, name, exp: Date.now() + 600000 };
  res.json({ success: true, demoOtp: otp, message: 'एक ही बार में OTP भेज दिया गया है!' });
});`
);
fs.writeFileSync('server.js', srv);

// 2. customer.html में बिना नाम डाले OTP ब्लॉक करना और एक ही बार में तुरंत OTP दिखाना
let cust = fs.readFileSync('public/customer.html', 'utf8');

const strictGateFn = `async function gateSendOtp() {
    const name = document.getElementById('gateName').value.trim();
    const phone = document.getElementById('gatePhone').value.replace(/\\D/g, '');
    document.getElementById('gatePhone').value = phone;

    if (!name || name.length < 2) {
      document.getElementById('gateName').focus();
      return alert('⚠️ बिना नाम डाले OTP नहीं आएगा! कृपया पहले अपना पूरा नाम लिखें।');
    }
    if (!/^[6-9]\\d{9}$/.test(phone)) {
      document.getElementById('gatePhone').focus();
      return alert('⚠️ कृपया 10 अंकों का सही मोबाइल नंबर डालें।');
    }

    const btn = document.getElementById('gateSendBtn');
    btn.disabled = true;
    btn.innerText = '⏳ OTP भेजा जा रहा है...';

    try {
      const r = await fetch('/api/customer/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone })
      });
      const d = await r.json();
      if (!d.success) {
        btn.disabled = false;
        btn.innerText = '📲 OTP प्राप्त करें';
        return alert('❌ ' + d.error);
      }
      btn.innerText = '✅ OTP भेजा गया (नीचे डालें)';
      btn.disabled = false;
      document.getElementById('gateOtpArea').style.display = 'block';
      document.getElementById('gateOtpMsg').innerText = '📩 ' + name + ' जी, आपका OTP है: ' + d.demoOtp;
      document.getElementById('gateOtpCode').focus();
    } catch (e) {
      btn.disabled = false;
      btn.innerText = '📲 OTP प्राप्त करें';
      alert('⚠️ नेटवर्क धीमा है, कृपया एक बार फिर दबाएं।');
    }
  }`;

cust = cust.replace(/async function gateSendOtp\(\) \{[\s\S]*?document\.getElementById\('gateOtpMsg'\)\.innerText =[^;]+;\n  \}/, strictGateFn);

fs.writeFileSync('public/customer.html', cust);
console.log('✅ Strict Name + Mobile Validation और Instant Single-Click OTP सेट हो गया!');
