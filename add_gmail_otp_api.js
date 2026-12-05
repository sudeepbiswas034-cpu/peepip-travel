const fs = require('fs');
let srv = fs.readFileSync('server.js', 'utf8');

if (!srv.includes('nodemailer')) {
  srv = "const nodemailer = require('nodemailer');\n" + srv;
}

const gmailResetCode = `
const resetOtps = {};
app.post('/api/auth/send-reset-otp', async (req, res) => {
  const role = cleanStr(req.body.role || 'customer').toLowerCase();
  const gmail = cleanStr(req.body.gmail).toLowerCase();
  if (!gmail || gmail.indexOf('@') === -1) return res.status(400).json({ error: 'कृपया सही Gmail ID डालें' });

  const db = getDB();
  let exists = false;
  if (role === 'customer') exists = !!(db.customers || []).find(c => c.gmail === gmail || c.phone === gmail);
  else if (role === 'owner') exists = (gmail === ((db.owner && db.owner.gmail) || 'sudeepbiswas034@gmail.com').toLowerCase());
  else if (role === 'admin') exists = !!(db.admins || []).find(a => a.username.toLowerCase() === gmail);
  else if (role === 'rider') exists = !!(db.riders || []).find(r => r.gmail.toLowerCase() === gmail);

  if (!exists && role !== 'customer') return res.status(404).json({ error: 'यह Gmail ID इस रोल में रजिस्टर्ड नहीं है' });

  const otp = String(Math.floor(1000 + Math.random() * 9000));
  resetOtps[role + ':' + gmail] = { otp, exp: Date.now() + 600000 };

  const mailUser = process.env.GMAIL_USER;
  const mailPass = process.env.GMAIL_APP_PASSWORD;

  if (mailUser && mailPass) {
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: mailUser, pass: mailPass }
      });
      await transporter.sendMail({
        from: '"Peepip Travel Security" <' + mailUser + '>',
        to: gmail,
        subject: '🔐 Peepip Travel - Password Reset OTP',
        html: '<div style="font-family:sans-serif;padding:16px;border:2px solid #facc15;border-radius:12px;"><h2>🛵 PPIP TRAVEL सुरक्षा</h2><p>आपका पासवर्ड रीसेट करने का OTP है:</p><h1 style="background:#0f172a;color:#facc15;padding:10px 20px;display:inline-block;border-radius:8px;letter-spacing:4px;">' + otp + '</h1><p>यह OTP 10 मिनट के लिए मान्य है।</p></div>'
      });
      return res.json({ success: true, emailSent: true, message: 'आपकी Gmail ID (' + gmail + ') के इनबॉक्स में 4-अंकों का OTP भेज दिया गया है!' });
    } catch (e) {
      return res.status(500).json({ error: 'Gmail भेजने में त्रुटि: ' + e.message });
    }
  }
  return res.json({ success: true, emailSent: false, backupOtp: otp, message: 'Gmail App Password सेट नहीं है — इंस्टेंट सुरक्षा OTP: ' + otp });
});

app.post('/api/auth/verify-reset-otp', (req, res) => {
  const role = cleanStr(req.body.role || 'customer').toLowerCase();
  const gmail = cleanStr(req.body.gmail).toLowerCase();
  const otp = cleanStr(req.body.otp);
  const newPass = String(req.body.newPassword || '');

  const rec = resetOtps[role + ':' + gmail];
  if (!rec || Date.now() > rec.exp || rec.otp !== otp) {
    return res.status(400).json({ error: 'गलत या एक्सपायर्ड OTP! कृपया अपनी Gmail में आया सही OTP डालें।' });
  }
  if (newPass.length < 4) return res.status(400).json({ error: 'कम से कम 4 अक्षर का नया पासवर्ड रखें' });

  const db = getDB();
  if (role === 'customer') {
    if (!db.customers) db.customers = [];
    const c = db.customers.find(x => x.gmail === gmail || x.phone === gmail);
    if (c) c.passwordHash = hashPass(newPass);
  } else if (role === 'owner') {
    db.owner.passwordHash = hashPass(newPass);
  } else if (role === 'admin') {
    const adm = (db.admins || []).find(a => a.username.toLowerCase() === gmail);
    if (adm) adm.passwordHash = hashPass(newPass);
  } else if (role === 'rider') {
    const rdr = (db.riders || []).find(r => r.gmail.toLowerCase() === gmail);
    if (rdr) rdr.passwordHash = hashPass(newPass);
  }

  delete resetOtps[role + ':' + gmail];
  saveDB(db);
  res.json({ success: true, message: 'पासवर्ड 100% सफलतापूर्वक बदल गया है!' });
});
`;

if (!srv.includes('/api/auth/send-reset-otp')) {
  srv = srv.replace("app.post('/api/login'", gmailResetCode + "\napp.post('/api/login'");
  fs.writeFileSync('server.js', srv);
}
console.log('✅ Server Real Gmail OTP Reset API तैयार!');
