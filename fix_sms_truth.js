const fs = require('fs');
let srv = fs.readFileSync('server.js', 'utf8');

const trueSmsLogic = `app.post('/api/customer/send-otp', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').replace(/\\D/g, '');
  if (name.length < 2) return res.status(400).json({ error: 'बिना नाम डाले OTP नहीं मिलेगा! कृपया अपना पूरा नाम लिखें।' });
  if (!/^[6-9]\\d{9}$/.test(phone)) return res.status(400).json({ error: 'कृपया 10 अंकों का सही मोबाइल नंबर डालें।' });

  const otp = Math.floor(1000 + Math.random() * 9000).toString();
  customerOtps[phone] = { otp, name, exp: Date.now() + 600000 };

  const smsKey = process.env.FAST2SMS_API_KEY;
  if (!smsKey) return res.status(500).json({ error: 'FAST2SMS_API_KEY सेट नहीं है।' });

  try {
    const url = 'https://fast2sms.com' + encodeURIComponent(smsKey) + '&route=otp&variables_values=' + otp + '&flash=0&numbers=' + phone;
    const r = await fetch(url);
    const d = await r.json();
    if (d && d.return === true) {
      return res.json({ success: true, message: 'आपके मोबाइल नंबर +91-' + phone + ' के SMS में असली OTP भेज दिया गया है!' });
    }
    const reason = d && d.message ? (Array.isArray(d.message) ? d.message.join(', ') : String(d.message)) : 'Fast2SMS Verification/Recharge Pending';
    return res.status(400).json({ error: 'SMS नहीं जा सका: ' + reason });
  } catch (e) {
    return res.status(500).json({ error: 'SMS सर्वर से संपर्क नहीं हो पाया।' });
  }
});`;

srv = srv.replace(/app\.post\('\/api\/customer\/send-otp'[\s\S]*?return res\.json\(\{ success: true, message: 'आपका इंस्टेंट सुरक्षा OTP है: ' \+ otp \}\);\n\}\);/, trueSmsLogic);
fs.writeFileSync('server.js', srv);
console.log('✅ True SMS API (GET OTP Route) अपडेट हो गया!');
