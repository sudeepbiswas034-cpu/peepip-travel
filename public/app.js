let curUser = null, pendingUser = null, savedOtp = '', vType = 'bike', rId = null, lat = 20.0999, lng = 80.7113, userIp = '';
const UPI_ID = '7587464644@ybl';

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
  { name: '📍 कोरबा, छत्तीसगढ़', lt: 22.3595, lg: 82.7501 },
  { name: '🏥 नजदीकी सरकारी अस्पताल / मेडिकल', lt: 20.1012, lg: 80.7130 },
  { name: '🚉 नजदीकी रेलवे स्टेशन / बस स्टैंड', lt: 20.0985, lg: 80.7105 }
];

function openDropList() { renderDropItems(dropPlaces); document.getElementById('dropScrollBox').style.display = 'block'; }
function filterDropList(q) {
  const f = dropPlaces.filter(p => p.name.toLowerCase().indexOf(q.toLowerCase()) !== -1);
  renderDropItems(f.length ? f : dropPlaces);
  document.getElementById('dropScrollBox').style.display = 'block';
}
function renderDropItems(arr) {
  document.getElementById('dropScrollBox').innerHTML = arr.map(p =>
    '<div class="drop-item" onclick="selectDropPlace(\'' + p.name + '\',' + p.lt + ',' + p.lg + ')"><span>' + p.name + '</span><span style="color:#16a34a">चुनें ➔</span></div>'
  ).join('');
}
function selectDropPlace(name, dLat, dLng) {
  document.getElementById('drop').value = name.replace(/^[^\w\u0900-\u097F]+/, '').trim();
  document.getElementById('dropScrollBox').style.display = 'none';
  setOsmMap(dLat, dLng);
}

function setOsmMap(lt, lg) {
  const d = 0.014;
  const bbox = (lg - d).toFixed(4) + '%2C' + (lt - d).toFixed(4) + '%2C' + (lg + d).toFixed(4) + '%2C' + (lt + d).toFixed(4);
  const fr = document.getElementById('osmLiveFrame');
  if (fr) fr.src = 'https://openstreetmap.org' + bbox + '&layer=mapnik&marker=' + lt + '%2C' + lg;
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
  document.getElementById('forgetBox').style.display = 'none';
  showTab('login');
  document.getElementById('lId').value = gmail;
  document.getElementById('lPass').value = '';
}
