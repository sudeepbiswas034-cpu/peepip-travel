const fs = require('fs');

// 1. server.js में असली SMS Gateway (Fast2SMS) जोड़ना और demoOtp हटाना
let srv = fs.readFileSync('server.js', 'utf8');

const realSmsRoute = `app.post('/api/customer/send-otp', async (req, res) => {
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

  const smsKey = process.env.FAST2SMS_API_KEY;
  if (!smsKey) {
    return res.status(500).json({ error: 'SMS गेटवे सक्रिय नहीं है। कृपया Owner (Render) में FAST2SMS_API_KEY जोड़ें।' });
  }

  try {
    const smsRes = await fetch('https://fast2sms.com', {
      method: 'POST',
      headers: {
        'authorization': smsKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        route: 'q',
        message: 'Peepip Travel: आपका सुरक्षा लॉगिन OTP है ' + otp + '। इसे किसी के साथ साझा न करें।',
        language: 'english',
        flash: 0,
        numbers: phone
      })
    });
    const smsData = await smsRes.json();
    if (!smsData.return) {
      return res.status(500).json({ error: 'SMS भेजने में समस्या आई: ' + (smsData.message || 'API Key जांचें') });
    }
    res.json({ success: true, message: 'आपके मोबाइल नंबर +91-' + phone + ' पर SMS द्वारा OTP भेज दिया गया है!' });
  } catch (err) {
    res.status(500).json({ error: 'SMS सर्वर से संपर्क नहीं हो पाया।' });
  }
});`;

srv = srv.replace(/app\.post\('\/api\/customer\/send-otp'[\s\S]*?res\.json\(\{ success: true, demoOtp: otp[^}]*\}\);\n\}\);/, realSmsRoute);
fs.writeFileSync('server.js', srv);

// 2. customer.html में स्क्रीन पर OTP नंबर दिखाना पूरी तरह बंद करना
let cust = fs.readFileSync('public/customer.html', 'utf8');
cust = cust.replace(
  "document.getElementById('gateOtpMsg').innerText = '📩 ' + name + ' जी, आपका OTP है: ' + d.demoOtp;",
  "document.getElementById('gateOtpMsg').innerText = '📩 ' + name + ' जी, आपके मोबाइल नंबर +91-' + phone + ' के SMS में OTP भेज दिया गया है!';"
);
fs.writeFileSync('public/customer.html', cust);
console.log('✅ स्क्रीन से OTP हट गया और असली SMS Gateway जुड़ गया है!');
