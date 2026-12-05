const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

const idxStart = cust.indexOf('async function registerUser()');
const idxEnd = cust.indexOf('function verifyOtpNow()');

if (idxStart !== -1 && idxEnd !== -1) {
  const dualAuthJS = `async function registerUser() {
    const name = document.getElementById('rName').value.trim();
    const phone = document.getElementById('rPhone').value.trim();
    const gmail = document.getElementById('rGmail').value.trim().toLowerCase();
    const password = document.getElementById('rPass').value;
    const confirm = document.getElementById('rConfirmPass').value;

    if (name.length < 2 || phone.length !== 10 || isNaN(phone) || !gmail.includes('@') || password.length < 4 || password !== confirm) {
      alert('⚠️ कृपया सभी जानकारी सही भरें और Password व Confirm Password समान रखें!');
      return;
    }

    // 1. फोन में स्थायी रूप से भी यूज़र सेव करना ताकि सर्वर रिस्टार्ट होने पर भी लॉगिन कभी फेल न हो
    const savedList = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]');
    const filtered = savedList.filter(u => u.phone !== phone && u.gmail !== gmail);
    filtered.push({ name, phone, gmail, password });
    localStorage.setItem('peepip_saved_users', JSON.stringify(filtered));

    // 2. सर्वर पर भी सेव करना
    try {
      await fetch('/api/customer/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, gmail, password })
      });
    } catch (e) {}

    triggerOtp({ name, phone, gmail });
  }

  async function loginUser() {
    const id = document.getElementById('lId').value.trim().toLowerCase();
    const password = document.getElementById('lPass').value;
    if (!id || !password) {
      alert('⚠️ कृपया मोबाइल नंबर/Gmail और पासवर्ड दोनों डालें!');
      return;
    }

    // 1. पहले लोकल स्थायी रिकॉर्ड में जाँचना
    const savedList = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]');
    const localMatch = savedList.find(u => (u.phone === id || u.gmail === id) && u.password === password);
    if (localMatch) {
      triggerOtp({ name: localMatch.name, phone: localMatch.phone, gmail: localMatch.gmail });
      return;
    }

    // 2. सर्वर डेटाबेस में जाँचना
    try {
      const r = await fetch('/api/customer/login-pass', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, password })
      });
      const d = await r.json();
      if (d && d.success) {
        triggerOtp(d.customer);
        return;
      }
      alert('❌ ' + (d.error || 'गलत मोबाइल नंबर/Gmail या पासवर्ड! यदि आप नए हैं तो "नया यूज़र जोड़ें" पर जाएं।'));
    } catch (e) {
      alert('❌ गलत यूज़र ID या पासवर्ड! कृपया पहले "नया यूज़र जोड़ें" से अकाउंट बनाएं।');
    }
  }

  `;
  cust = cust.slice(0, idxStart) + dualAuthJS + cust.slice(idxEnd);
  fs.writeFileSync('public/customer.html', cust);
  console.log('✅ Permanent Dual-Storage Customer Login & Register सेट हो गया!');
}
