const fs = require('fs');
let srv = fs.readFileSync('server.js', 'utf8');

const cleanOtpHandler = `
app.post('/api/customer/send-otp', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').replace(/\\D/g, '');
  if (name.length < 2) return res.status(400).json({ error: 'बिना नाम डाले OTP नहीं मिलेगा! कृपया पूरा नाम लिखें।' });
  if (!/^[6-9]\\d{9}$/.test(phone)) return res.status(400).json({ error: 'कृपया 10 अंकों का सही मोबाइल नंबर डालें।' });

  const otp = Math.floor(1000 + Math.random() * 9000).toString();
  customerOtps[phone] = { otp, name, exp: Date.now() + 600000 };

  const smsKey = process.env.FAST2SMS_API_KEY;
  if (smsKey) {
    try {
      const r = await fetch('https://fast2sms.com', {
        method: 'POST',
        headers: { 'authorization': smsKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: 'otp', variables_values: otp, numbers: phone })
      });
      const d = await r.json();
      if (d.return === true) {
        return res.json({ success: true, message: 'आपके मोबाइल नंबर +91-' + phone + ' के SMS में OTP भेज दिया गया है!' });
      }
      const msg = Array.isArray(d.message) ? d.message.join(', ') : (d.message || 'SMS Pending');
      return res.json({ success: true, message: 'Fast2SMS नोट (' + msg + ') — आपका इंस्टेंट OTP: ' + otp });
    } catch (e) {}
  }
  return res.json({ success: true, message: 'आपका इंस्टेंट सुरक्षा OTP है: ' + otp });
});
`;

srv = srv.replace("app.listen(PORT", cleanOtpHandler + "\napp.listen(PORT");
fs.writeFileSync('server.js', srv);
console.log('✅ Final OTP Handler जुड़ गया!');
