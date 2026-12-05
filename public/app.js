let curUser = null, pendingUser = null, savedOtp = '', vType = 'bike', rId = null, lat = 20.0999, lng = 80.7113, mZoom = 16, mLayer = 'map', userIp = '';

function showTab(t) {
  document.getElementById('otpArea').style.display = 'none';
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
  if (name.length < 2 || phone.length !== 10 || isNaN(phone) || gmail.indexOf('@') === -1 || password.length < 4 || password !== confirm) {
    alert('⚠️ कृपया सभी जानकारी सही भरें और Password व Confirm Password समान रखें'); return;
  }
  let list = [];
  try { list = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]'); } catch(e) {}
  list = list.filter(u => u.phone !== phone && u.gmail !== gmail);
  list.push({ name, phone, gmail, password });
  localStorage.setItem('peepip_saved_users', JSON.stringify(list));
  fetch('/api/customer/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name, phone, gmail, password}) }).catch(()=>{});
  alert('✅ Successful नया यूज़र (' + name + ') बन गया है। अब अपनी Login ID (' + phone + ' या ' + gmail + ') और Password डालकर लॉगिन करें।');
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
    const r = await fetch('/api/customer/login-pass', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, password}) });
    const d = await r.json();
    if (d && d.success) { triggerOtp(d.customer); return; }
  } catch(e) {}
  alert('❌ गलत Login ID या Password पहले नया यूज़र बनाएं।');
}

function verifyOtpNow() {
  if (document.getElementById('gCode').value.trim() !== savedOtp) { alert('❌ गलत OTP'); return; }
  sessionStorage.setItem('ppt_u', JSON.stringify(pendingUser));
  openApp(pendingUser);
}


function updateStreetImage(lt, lg) {
  lat = lt;
  lng = lg;
  const img = document.getElementById('streetBuildingMap');
  if (img && img.parentNode) {
    let box = document.getElementById('liveRadarBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'liveRadarBox';
      box.style.cssText = 'width:100%;height:100%;background:radial-gradient(circle at center, #1e293b 0%, #0f172a 100%);position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;overflow:hidden;';
      img.style.display = 'none';
      img.parentNode.insertBefore(box, img);
    }
    const cityTitle = (document.getElementById('pickup') && document.getElementById('pickup').value) || 'कापसी, कांकेर, छत्तीसगढ़';
    box.innerHTML =
      '<div style="position:absolute;width:220px;height:220px;border:1.5px solid rgba(250,204,21,0.25);border-radius:50%;"></div>' +
      '<div style="position:absolute;width:140px;height:140px;border:1.5px solid rgba(56,189,248,0.35);border-radius:50%;"></div>' +
      '<div style="position:absolute;width:70px;height:70px;background:rgba(34,197,94,0.18);border:1.5px solid #22c55e;border-radius:50%;"></div>' +
      '<div style="font-size:34px;z-index:2;filter:drop-shadow(0 0 8px #facc15);">📍</div>' +
      '<div style="z-index:2;background:#facc15;color:#0f172a;padding:4px 12px;border-radius:14px;font-weight:900;font-size:13px;margin-top:4px;box-shadow:0 2px 8px rgba(0,0,0,0.4);">' + cityTitle + '</div>' +
      '<div style="z-index:2;color:#94a3b8;font-size:11px;margin-top:5px;">🛰️ Live GPS Active: ' + lt.toFixed(4) + '° N, ' + lg.toFixed(4) + '° E</div>';
  }
  const lnk = document.getElementById('openGMapLink');
  if (lnk) lnk.href = 'https://google.com' + lt + ',' + lg;
}


function switchMapType(t) {
  mLayer = t;
  document.getElementById('btnMapMode').style.background = (t === 'map') ? '#0f172a' : '#fff';
  document.getElementById('btnMapMode').style.color = (t === 'map') ? '#fff' : '#0f172a';
  document.getElementById('btnSatMode').style.background = (t !== 'map') ? '#0f172a' : '#fff';
  document.getElementById('btnSatMode').style.color = (t !== 'map') ? '#fff' : '#0f172a';
  updateStreetImage(lat, lng);
}

function zoomStreetMap(d) { mZoom = Math.min(18, Math.max(10, mZoom + d)); updateStreetImage(lat, lng); }
async function resolveAddress(lt, lg, tag) {
  updateStreetImage(lt, lg);
  let place = 'कापसी, कांकेर, छत्तीसगढ़';
  try {
    const r = await fetch('https://openstreetmap.org' + lt + '&lon=' + lg + '&zoom=18');
    const g = await r.json();
    if (g && g.display_name) place = g.display_name.split(',').slice(0, 4).join(', ');
  } catch(e) {}
  document.getElementById('pickup').value = place;
  document.getElementById('gpsTxt').innerText = '📍 [' + tag + (userIp ? ' | IP:' + userIp : '') + '] ' + place;
}

async function detectIpAndGps(force) {
  try {
    const r = await fetch('https://ipwho.is'); const d = await r.json();
    if (d && d.success) { userIp = d.ip || ''; if (force === false && d.latitude) resolveAddress(d.latitude, d.longitude, 'IP'); }
  } catch(e) {}
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(p => resolveAddress(p.coords.latitude, p.coords.longitude, 'Exact GPS'), () => resolveAddress(lat, lng, 'CG Live'), { enableHighAccuracy: true });
  } else resolveAddress(lat, lng, 'CG Live');
}

function openApp(u) {
  curUser = u;
  document.getElementById('gateBox').style.display = 'none';
  document.getElementById('appBox').style.display = 'block';
  document.getElementById('hamBtn').style.display = 'inline';
  document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';
  detectIpAndGps(false);
  if (navigator.geolocation) navigator.geolocation.watchPosition(p => resolveAddress(p.coords.latitude, p.coords.longitude, 'Live GPS'), () => {}, { enableHighAccuracy: true });
}

function selV(t, l, el) { document.querySelectorAll('.v-card').forEach(x => x.classList.remove('active')); el.classList.add('active'); vType = t; document.getElementById('bookBtn').innerText = l + ' बुक करें'; }

async function bookNow() {
  const drop = document.getElementById('drop').value.trim();
  if (drop === '') { alert('कृपया ड्रॉप लोकेशन लिखें'); return; }
  const r = await fetch('/api/rides', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ customerName: curUser.name, phone: curUser.phone, pickup: document.getElementById('pickup').value, drop, cabType: vType, lat, lng }) });
  const d = await r.json();
  if (d && d.success) { rId = d.ride.id; document.getElementById('rideStatus').innerHTML = '<div style="background:#eff6ff;padding:12px;border-radius:12px;margin-top:10px"><b>✅ बुकिंग सफल: ' + d.ride.id + '</b> | PIN: <b>' + d.ride.pin + '</b></div>'; }
}

function openTab(t) {
  document.getElementById('sideDrawer').style.display = 'none'; document.getElementById('mModal').style.display = 'block';
  const ti = document.getElementById('mTitle'), bo = document.getElementById('mBody');
  if (t === 'pay') { ti.innerText = '💳 Payment'; bo.innerHTML = 'UPI ID: <b>7587464644@ybl</b>'; }
  else if (t === 'rew') { ti.innerText = '🎁 My Reward'; bo.innerHTML = 'हर <b>10 राइड</b> पूरी होने पर <b>₹5 का रिवॉर्ड अलर्ट</b> मिलेगा'; }
  else { ti.innerText = 'ℹ️ Peepip Travel'; bo.innerHTML = 'सहायता: sudeepbiswas034@gmail.com | इमरजेंसी: 112'; }
}

try { curUser = JSON.parse(sessionStorage.getItem('ppt_u') || 'null'); } catch(e) {}
if (curUser && curUser.phone) openApp(curUser);
function registerUser() {
  const name = document.getElementById('rName').value.trim();
  const phone = document.getElementById('rPhone').value.trim();
  const gmail = document.getElementById('rGmail').value.trim().toLowerCase();
  const password = document.getElementById('rPass').value;
  const confirm = document.getElementById('rConfirmPass').value;
  if (name.length < 2 || phone.length !== 10 || isNaN(phone) || gmail.indexOf('@') === -1 || password.length < 4 || password !== confirm) {
    alert('⚠️ कृपया सभी जानकारी सही भरें और Password व Confirm Password समान रखें'); return;
  }
  let list = [];
  try { list = JSON.parse(localStorage.getItem('peepip_saved_users') || '[]'); } catch(e) {}
  list = list.filter(u => u.phone !== phone && u.gmail !== gmail);
  list.push({ name, phone, gmail, password });
  localStorage.setItem('peepip_saved_users', JSON.stringify(list));
  fetch('/api/customer/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name, phone, gmail, password}) }).catch(()=>{});
  alert('✅ Successful नया यूज़र (' + name + ') बन गया है। अब अपनी Login ID (' + phone + ' या ' + gmail + ') और Password डालकर लॉगिन करें।');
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
    const r = await fetch('/api/customer/login-pass', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, password}) });
    const d = await r.json();
    if (d && d.success) { triggerOtp(d.customer); return; }
  } catch(e) {}
  alert('❌ गलत Login ID या Password पहले नया यूज़र बनाएं।');
}
function verifyOtpNow() {
  if (document.getElementById('gCode').value.trim() !== savedOtp) { alert('❌ गलत OTP'); return; }
  sessionStorage.setItem('ppt_u', JSON.stringify(pendingUser));
  openApp(pendingUser);
}
function updateStreetImage(lt, lg) {
  lat = lt; lng = lg;
  document.getElementById('streetBuildingMap').src = 'https://yandex.ru' + lg + ',' + lt + '&z=' + mZoom + '&l=' + mLayer + '&size=450,300&pt=' + lg + ',' + lt + ',pm2rdm';
  document.getElementById('openGMapLink').href = 'https://google.com' + lt + ',' + lg;
}
function switchMapType(t) {
  mLayer = t;
  document.getElementById('btnMapMode').style.background = (t === 'map') ? '#0f172a' : '#fff';
  document.getElementById('btnMapMode').style.color = (t === 'map') ? '#fff' : '#0f172a';
  document.getElementById('btnSatMode').style.background = (t !== 'map') ? '#0f172a' : '#fff';
  document.getElementById('btnSatMode').style.color = (t !== 'map') ? '#fff' : '#0f172a';
  updateStreetImage(lat, lng);
}
function zoomStreetMap(d) { mZoom = Math.min(18, Math.max(10, mZoom + d)); updateStreetImage(lat, lng); }
async function resolveAddress(lt, lg, tag) {
  updateStreetImage(lt, lg);
  let place = 'कापसी, कांकेर, छत्तीसगढ़';
  try {
    const r = await fetch('https://openstreetmap.org' + lt + '&lon=' + lg + '&zoom=18');
    const g = await r.json();
    if (g && g.display_name) place = g.display_name.split(',').slice(0, 4).join(', ');
  } catch(e) {}
  document.getElementById('pickup').value = place;
  document.getElementById('gpsTxt').innerText = '📍 [' + tag + (userIp ? ' | IP:' + userIp : '') + '] ' + place;
}
async function detectIpAndGps(force) {
  try {
    const r = await fetch('https://ipwho.is'); const d = await r.json();
    if (d && d.success) { userIp = d.ip || ''; if (force === false && d.latitude) resolveAddress(d.latitude, d.longitude, 'IP'); }
  } catch(e) {}
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(p => resolveAddress(p.coords.latitude, p.coords.longitude, 'Exact GPS'), () => resolveAddress(lat, lng, 'CG Live'), { enableHighAccuracy: true });
  } else resolveAddress(lat, lng, 'CG Live');
}
function openApp(u) {
  curUser = u;
  document.getElementById('gateBox').style.display = 'none';
  document.getElementById('appBox').style.display = 'block';
  document.getElementById('hamBtn').style.display = 'inline';
  document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';
  detectIpAndGps(false);
  if (navigator.geolocation) navigator.geolocation.watchPosition(p => resolveAddress(p.coords.latitude, p.coords.longitude, 'Live GPS'), () => {}, { enableHighAccuracy: true });
}
function selV(t, l, el) { document.querySelectorAll('.v-card').forEach(x => x.classList.remove('active')); el.classList.add('active'); vType = t; document.getElementById('bookBtn').innerText = l + ' बुक करें'; }
async function bookNow() {
  const drop = document.getElementById('drop').value.trim();
  if (drop === '') { alert('कृपया ड्रॉप लोकेशन लिखें'); return; }
  const r = await fetch('/api/rides', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ customerName: curUser.name, phone: curUser.phone, pickup: document.getElementById('pickup').value, drop, cabType: vType, lat, lng }) });
  const d = await r.json();
  if (d && d.success) { rId = d.ride.id; document.getElementById('rideStatus').innerHTML = '<div style="background:#eff6ff;padding:12px;border-radius:12px;margin-top:10px"><b>✅ बुकिंग सफल: ' + d.ride.id + '</b> | PIN: <b>' + d.ride.pin + '</b></div>'; }
}
function openTab(t) {
  document.getElementById('sideDrawer').style.display = 'none'; document.getElementById('mModal').style.display = 'block';
  const ti = document.getElementById('mTitle'), bo = document.getElementById('mBody');
  if (t === 'pay') { ti.innerText = '💳 Payment'; bo.innerHTML = 'UPI ID: <b>7587464644@ybl</b>'; }
  else if (t === 'rew') { ti.innerText = '🎁 My Reward'; bo.innerHTML = 'हर <b>10 राइड</b> पूरी होने पर <b>₹5 का रिवॉर्ड अलर्ट</b> मिलेगा'; }
  else { ti.innerText = 'ℹ️ Peepip Travel'; bo.innerHTML = 'सहायता: sudeepbiswas034@gmail.com | इमरजेंसी: 112'; }
}
try { curUser = JSON.parse(sessionStorage.getItem('ppt_u') || 'null'); } catch(e) {}
if (curUser && curUser.phone) openApp(curUser);
