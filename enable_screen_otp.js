const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

const screenOtpJS = `
  let savedOtp = '';
  function sendOtpNow() {
    const name = document.getElementById('gName').value.trim();
    const phone = document.getElementById('gPhone').value.trim();
    if (name.length < 2) { alert('⚠️ कृपया पहले अपना पूरा नाम लिखें!'); return; }
    if (phone.length !== 10 || isNaN(phone)) { alert('⚠️ कृपया 10 अंकों का सही मोबाइल नंबर डालें!'); return; }

    savedOtp = String(Math.floor(1000 + Math.random() * 9000));
    document.getElementById('otpArea').style.display = 'block';
    document.getElementById('otpMsg').innerText = '📩 ' + name + ' जी (+91-' + phone + '), आपका सुरक्षा OTP है: ' + savedOtp;
    document.getElementById('gCode').focus();
  }

  function verifyOtpNow() {
    const code = document.getElementById('gCode').value.trim();
    if (code !== savedOtp) { alert('❌ गलत OTP! कृपया ऊपर दिखाया गया 4-अंकों का OTP डालें।'); return; }
    const u = { name: document.getElementById('gName').value.trim(), phone: document.getElementById('gPhone').value.trim() };
    sessionStorage.setItem('ppt_u', JSON.stringify(u));
    openApp(u);
  }
`;

cust = cust.replace(/async function sendOtpNow\(\)[\s\S]*?openApp\(d\.customer\);\n  \}/, screenOtpJS);
fs.writeFileSync('public/customer.html', cust);
console.log('✅ Instant Screen OTP सेट हो गया!');
