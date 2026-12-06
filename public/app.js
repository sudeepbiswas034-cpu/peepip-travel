let curUser = null, pendingUser = null, savedOtp = '', vType = 'bike', rId = null, lat = 20.0999, lng = 80.7113, userIp = '';
const UPI_ID = '7587464644@ybl';

function showTab(t) {
  document.getElementById('otpArea').style.display = 'none';
  document.getElementById('forgetBox').style.display = 'none';
  const isL = (t === 'login');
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
}

function registerUser() {
  const name = document.getElementById('rName').value.trim();
  const phone = document.getElementById('rPhone').value.trim();
  const gmail = document.getElementById('rGmail').value.trim().toLowerCase();
  const password = document.getElementById('rPass').value;
  const confirm = document.getElementById('rConfirmPass').value;

  if (name.length < 2) { alert('⚠️ कृपया अपना पूरा नाम लिखें'); return; }
  if (phone.length !== 10 || isNaN(phone)) { alert('⚠️ कृपया 10 अंकों का सही मोबाइल नंबर डालें'); return; }
  if (gmail.indexOf('@') === -1) { alert('⚠️ कृपया सही Gmail ID डालें'); return; }
  if (password.length < 4) { alert('⚠️ कम से कम 4 अक्षर का पासवर्ड बनाएं'); return; }
  if (password !== confirm) { alert('❌ Password और Confirm Password एक जैसा नहीं है'); return; }

  let list = [];
  try { list = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]'); } catch(e) {}
  list = list.filter(u => u.phone !== phone && u.gmail !== gmail);
  list.push({ name: name, phone: phone, gmail: gmail, password: password });
  localStorage.setItem('peepip_saved_users', JSON.stringify(list));

  fetch('/api/customer/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name, phone: phone, gmail: gmail, password: password })
  }).catch(() => {});

  alert('✅ Successful नया यूज़र (' + name + ') बन गया है। अब Login ID (' + phone + ' या ' + gmail + ') और Password डालकर लॉगिन करें।');
  showTab('login');
  document.getElementById('lId').value = phone;
  document.getElementById('lPass').value = '';
}

async function loginUser() {
  const id = document.getElementById('lId').value.trim().toLowerCase();
  const password = document.getElementById('lPass').value;
  if (id === '' || password === '') { alert('⚠️ कृपया Login ID और Password दोनों डालें'); return; }

  let list = [];
  try { list = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]'); } catch(e) {}
  const localU = list.find(u => (u.phone === id || u.gmail === id) && u.password === password);
  if (localU) { triggerOtp(localU); return; }

  try {
    const r = await fetch('/api/customer/login-pass', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, password: password })
    });
    const d = await r.json();
    if (d && d.success) { triggerOtp(d.customer); return; }
  } catch(e) {}

  alert('❌ गलत Login ID या Password पहले नया यूज़र बनाएं।');
}

function verifyOtpNow() {
  if (document.getElementById('gCode').value.trim() !== savedOtp) { alert('❌ गलत OTP'); return; }
  localStorage.setItem('ppt_u', JSON.stringify(pendingUser));
  openApp(pendingUser);
}
function openCustForget() {
  document.getElementById('loginBox').style.display = 'none';
  document.getElementById('regBox').style.display = 'none';
  document.getElementById('otpArea').style.display = 'none';
  document.getElementById('forgetBox').style.display = 'block';
  document.getElementById('fOtpStep').style.display = 'none';
}

async function sendCustResetOtp() {
  const gmail = document.getElementById('fId').value.trim().toLowerCase();
  if (gmail.indexOf('@') === -1) { alert('⚠️ कृपया अपनी रजिस्टर्ड Gmail ID डालें'); return; }
  const r = await fetch('/api/auth/send-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role:'customer', gmail:gmail }) });
  const d = await r.json();
  if (!d.success) { alert('❌ ' + (d.error || 'OTP नहीं जा सका')); return; }
  document.getElementById('fOtpStep').style.display = 'block';
  document.getElementById('fOtpShow').innerText = '📩 ' + d.message;
}

async function submitCustReset() {
  const gmail = document.getElementById('fId').value.trim().toLowerCase();
  const otp = document.getElementById('fOtpIn').value.trim();
  const np = document.getElementById('fNewPass').value;
  const cp = document.getElementById('fConfirmPass').value;
  if (np.length < 4 || np !== cp) { alert('⚠️ नया पासवर्ड कम से कम 4 अक्षर का रखें और दोनों में समान डालें'); return; }

  const r = await fetch('/api/auth/verify-reset-otp', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ role:'customer', gmail:gmail, otp:otp, newPassword:np }) });
  const d = await r.json();
  if (!d.success) { alert('❌ ' + (d.error || 'गलत OTP')); return; }

  let list = []; try { list = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]'); } catch(e) {}
  const idx = list.findIndex(u => u.gmail === gmail || u.phone === gmail);
  if (idx !== -1) { list[idx].password = np; localStorage.setItem('peepip_saved_users', JSON.stringify(list)); }

  alert('✅ ' + d.message + ' अब नए पासवर्ड से लॉगिन करें।');
  showTab('login');
  document.getElementById('lId').value = gmail;
  document.getElementById('lPass').value = '';
}

const dropPlaces = [
  { name: '📍 कापसी मेन मार्केट, कांकेर', lt: 20.0999, lg: 80.7113 },
  { name: '📍 पखांजूर बस स्टैंड, कांकेर', lt: 20.0465, lg: 80.7032 },
  { name: '📍 कांकेर शहर / बस स्टैंड', lt: 20.2719, lg: 81.4932 },
  { name: '📍 रायपुर रेलवे स्टेशन, छत्तीसगढ़', lt: 21.2568, lg: 81.6297 },
  { name: '📍 स्वामी विवेकानंद एयरपोर्ट, रायपुर', lt: 21.1804, lg: 81.7388 },
  { name: '📍 दुर्ग जंक्शन / भिलाई, छत्तीसगढ़', lt: 21.1904, lg: 81.2849 },
  { name: '📍 बिलासपुर रेलवे स्टेशन, छत्तीसगढ़', lt: 22.0797, lg: 82.1409 },
  { name: '📍 जगदलपुर, बस्तर, छत्तीसगढ़', lt: 19.0748, lg: 82.0080 },
  { name: '📍 अंबिकापुर, सरगुजा, छत्तीसगढ़', lt: 23.1187, lg: 83.1954 },
  { name: '📍 कोरबा, छत्तीसगढ़', lt: 22.3595, lg: 82.7501 }
];

function openDropList() { renderDropItems(dropPlaces); document.getElementById('dropScrollBox').style.display = 'block'; }
function filterDropList(q) {
  const f = dropPlaces.filter(p => p.name.toLowerCase().indexOf(q.toLowerCase()) !== -1);
  renderDropItems(f.length ? f : dropPlaces);
  document.getElementById('dropScrollBox').style.display = 'block';
}
function renderDropItems(arr) {
  document.getElementById('dropScrollBox').innerHTML = arr.map(p => '<div class="drop-item" onclick="selectDropPlace(\'' + p.name + '\',' + p.lt + ',' + p.lg + ')"><span>' + p.name + '</span><span style="color:#16a34a">चुनें ➔</span></div>').join('');
}
function selectDropPlace(name, dLat, dLng) {
  document.getElementById('drop').value = name.replace(/^[^\w\u0900-\u097F]+/, '').trim();
  document.getElementById('dropScrollBox').style.display = 'none';
  setOsmMap(dLat, dLng);
}
function setOsmMap(lt, lg) {
  const d = 0.014, bbox = (lg - d).toFixed(4) + '%2C' + (lt - d).toFixed(4) + '%2C' + (lg + d).toFixed(4) + '%2C' + (lt + d).toFixed(4);
  const fr = document.getElementById('peepipDisabledOldFrame');
  if (fr) fr.src = 'https://openstreetmap.org' + bbox + '&layer=mapnik&marker=' + lt + '%2C' + lg;
}
async function resolveAddress(lt, lg, tag) {
  lat = lt; lng = lg; setOsmMap(lt, lg);
  let place = 'कापसी, कांकेर, छत्तीसगढ़';
  try { const r = await fetch('https://openstreetmap.org' + lt + '&lon=' + lg + '&zoom=18'); const g = await r.json(); if (g && g.display_name) place = g.display_name.split(',').slice(0, 4).join(', '); } catch(e) {}
  const pIn = document.getElementById('pickup'); if (pIn && document.activeElement !== pIn) pIn.value = place;
  document.getElementById('gpsTxt').innerText = '📍 [' + tag + (userIp ? ' | IP:' + userIp : '') + '] ' + place;
}
async function detectIpAndGps(force) {
  try { const r = await fetch('/api/my-ip'); const d = await r.json(); if (d && d.ip) userIp = d.ip; } catch(e) {}
  if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => resolveAddress(p.coords.latitude, p.coords.longitude, 'Exact GPS'), () => resolveAddress(lat, lng, 'CG Live'), { enableHighAccuracy: true });
  else resolveAddress(lat, lng, 'CG Live');
}
function openApp(u) {
  curUser = u; document.getElementById('gateBox').style.display = 'none'; document.getElementById('appBox').style.display = 'block';
  document.getElementById('hamBtn').style.display = 'inline'; document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';
  detectIpAndGps(false);
}
function selV(t, l, el) { document.querySelectorAll('.v-card').forEach(x => x.classList.remove('active')); el.classList.add('active'); vType = t; document.getElementById('bookBtn').innerText = l + ' बुक करें'; }
async function bookNow() {
  const drop = document.getElementById('drop').value.trim(); if (drop === '') { alert('कृपया ड्रॉप लोकेशन चुनें'); return; }
  const r = await fetch('/api/rides', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ customerName: curUser.name, phone: curUser.phone, pickup: document.getElementById('pickup').value, drop, cabType: vType, lat, lng }) });
  const d = await r.json(); if (d && d.success) { rId = d.ride.id; document.getElementById('rideStatus').innerHTML = '<div style="background:#ecfdf5;border:2px solid #16a34a;padding:14px;border-radius:14px;margin-top:12px;text-align:center"><div style="color:#166534;font-weight:900;font-size:16px">✅ बुकिंग सफल हुई!</div><div style="font-size:12px;color:#475569;margin-top:6px">बुकिंग नंबर: <b>' + d.ride.id + '</b></div><div style="margin-top:12px;color:#166534;font-size:13px;font-weight:bold">यात्रा शुरू करने का OTP</div><div style="font-size:32px;letter-spacing:9px;font-weight:900;color:#15803d;padding:8px">' + d.ride.pin + '</div><div style="font-size:12px;color:#475569">यात्रा शुरू करते समय यह OTP अपने Rider को बताएँ।</div></div>'; }
}
async function openTab(t) {
  document.getElementById('sideDrawer').style.display = 'none'; document.getElementById('mModal').style.display = 'block';
  const ti = document.getElementById('mTitle'), bo = document.getElementById('mBody');
  if (t === 'pay') { const upi = 'upi://pay?pa=' + UPI_ID + '&pn=Peepip%20Travel&cu=INR'; ti.innerText = '💳 Payment'; bo.innerHTML = '<div style="text-align:center"><p>UPI ID: <b>' + UPI_ID + '</b></p><img src="https://qrserver.com' + encodeURIComponent(upi) + '" style="margin:8px auto;display:block"><a href="' + upi + '" style="background:#5f259f;color:#fff;padding:9px 15px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">📱 UPI ऐप खोलें</a></div>'; }
  else if (t === 'rew') { ti.innerText = '🎁 My Reward (10 Rides = ₹5)'; bo.innerHTML = 'हर <b>10 राइड</b> पूरी होने पर <b>₹5 का रिवॉर्ड अलर्ट</b> मिलेगा'; }
  else { ti.innerText = 'ℹ️ Peepip Travel'; bo.innerHTML = 'इमरजेंसी: <a href="tel:112"><b>112</b></a> | ईमेल: <b>sudeepbiswas034@gmail.com</b>'; }
}
try { curUser = JSON.parse(localStorage.getItem('ppt_u') || 'null'); } catch(e) {}
if (curUser && curUser.phone) openApp(curUser);
