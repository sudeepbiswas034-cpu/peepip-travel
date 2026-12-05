const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

const sIdx = cust.indexOf('function showTab(t)');
const eIdx = cust.indexOf('function updateStreetImage(');

if (sIdx !== -1 && eIdx !== -1) {
  const stepByStepAuthJS = `function showTab(t) {
    document.getElementById('otpArea').style.display = 'none';
    const isL = t === 'login';
    document.getElementById('loginBox').style.display = isL ? 'block' : 'none';
    document.getElementById('regBox').style.display = isL ? 'none' : 'block';
    document.getElementById('tabLogin').style.background = isL ? '#0f172a' : '#e2e8f0';
    document.getElementById('tabLogin').style.color = isL ? '#facc15' : '#0f172a';
    document.getElementById('tabReg').style.background = isL ? '#e2e8f0' : '#0f172a';
    document.getElementById('tabReg').style.color = isL ? '#0f172a' : '#facc15';
  }

  function triggerOtp(u) {
    pendingUser = u;
    savedOtp = String(Math.floor(1000 + Math.random() * 9000));
    document.getElementById('otpArea').style.display = 'block';
    document.getElementById('otpMsg').innerText = '📩 ' + u.name + ' जी (' + u.phone + '), आपका सुरक्षा OTP है: ' + savedOtp;
    document.getElementById('gCode').focus();
  }

  async function registerUser() {
    const name = document.getElementById('rName').value.trim();
    const phone = document.getElementById('rPhone').value.trim();
    const gmail = document.getElementById('rGmail').value.trim().toLowerCase();
    const password = document.getElementById('rPass').value;
    const confirm = document.getElementById('rConfirmPass').value;

    if (name.length < 2) { alert('⚠️ कृपया अपना पूरा नाम लिखें।'); return; }
    if (phone.length !== 10 || isNaN(phone)) { alert('⚠️ कृपया 10 अंकों का सही मोबाइल नंबर डालें।'); return; }
    if (!gmail.includes('@')) { alert('⚠️ कृपया सही Gmail ID डालें।'); return; }
    if (password.length < 4) { alert('⚠️ कम से कम 4 अक्षर का पासवर्ड बनाएं।'); return; }
    if (password !== confirm) { alert('❌ Password और Confirm Password एक जैसा नहीं है!'); return; }

    // फोन के स्थायी स्टोरेज में सेव करना
    let list = [];
    try { list = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]'); } catch(e) { list = []; }
    list = list.filter(u => u.phone !== phone && u.gmail !== gmail);
    list.push({ name: name, phone: phone, gmail: gmail, password: password });
    localStorage.setItem('peepip_saved_users', JSON.stringify(list));

    // सर्वर पर भी सेव करना
    fetch('/api/customer/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, phone: phone, gmail: gmail, password: password })
    }).catch(() => {});

    // यूज़र बनने के बाद Successful दिखाकर Login टैब पर भेजना
    alert('✅ Successful! नया यूज़र (' + name + ') बन गया है। अब अपनी Login ID (' + phone + ' या ' + gmail + ') और Password डालकर लॉगिन करें।');
    showTab('login');
    document.getElementById('lId').value = phone;
    document.getElementById('lPass').value = '';
    document.getElementById('lPass').focus();
  }

  async function loginUser() {
    const id = document.getElementById('lId').value.trim().toLowerCase();
    const password = document.getElementById('lPass').value;
    if (!id || !password) { alert('⚠️ कृपया Login ID (मोबाइल नंबर या Gmail) और Password दोनों डालें!'); return; }

    let list = [];
    try { list = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]'); } catch(e) { list = []; }
    const localUser = list.find(u => (u.phone === id || u.gmail === id) && u.password === password);
    if (localUser) {
      triggerOtp(localUser);
      return;
    }

    try {
      const r = await fetch('/api/customer/login-pass', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id, password: password })
      });
      const d = await r.json();
      if (d && d.success) {
        triggerOtp(d.customer);
        return;
      }
      alert('❌ ' + (d.error || 'गलत Login ID या Password! पहले नया यूज़र बनाएं।'));
    } catch (e) {
      alert('❌ गलत Login ID या Password! कृपया पहले "नया यूज़र जोड़ें" से अकाउंट बनाएं।');
    }
  }

  function verifyOtpNow() {
    if (document.getElementById('gCode').value.trim() !== savedOtp) { alert('❌ गलत OTP! कृपया ऊपर दिखाया गया 4-अंकों का OTP डालें।'); return; }
    sessionStorage.setItem('ppt_u', JSON.stringify(pendingUser));
    openApp(pendingUser);
  }

  `;
  cust = cust.slice(0, sIdx) + stepByStepAuthJS + cust.slice(eIdx);
  fs.writeFileSync('public/customer.html', cust);
  console.log('✅ Step-by-Step User Registration -> Successful Alert -> Login ID & Password -> Screen OTP सेट हो गया!');
}
