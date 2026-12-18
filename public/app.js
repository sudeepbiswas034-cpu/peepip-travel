let curUser = null, pendingUser = null, savedOtp = '', authToken = localStorage.getItem('ppt_token') || '', vType = 'bike', rId = null, lat = 20.0999, lng = 80.7113, userIp = '';
const UPI_ID = '7587464644@okbizaxis';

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
  savedOtp = String(Math.floor(100000 + Math.random() * 900000));
  document.getElementById('otpArea').style.display = 'block';
  document.getElementById('otpMsg').innerText = '📩 ' + u.name + ' जी (' + u.phone + '), आपका सुरक्षा OTP है: ' + savedOtp;
}

async function registerUser() {
  const name = document.getElementById('rName').value.trim();
  const phone = document.getElementById('rPhone').value.trim();
  const gmail = document.getElementById('rGmail').value.trim().toLowerCase();
  const password = document.getElementById('rPass').value;
  const confirm = document.getElementById('rConfirmPass').value;

  if (name.length < 2 || !/^\d{10}$/.test(phone) || gmail.indexOf('@') === -1 || password.length < 4) {
    alert('कृपया सभी जानकारी सही भरें।'); return;
  }
  if (password !== confirm) { alert('Password और Confirm Password एक जैसा नहीं है।'); return; }
  if (document.getElementById('customerTermsAccept')?.checked !== true) {
    alert('ग्राहक खाता बनाने से पहले नियम एवं शर्तें पढ़कर टिक करना अनिवार्य है।');
    return;
  }

  try {
    const r = await fetch('/api/customer/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone, gmail, password, acceptedTerms: true })
    });
    const d = await r.json();
    if (!r.ok || !d.success) { alert(d.error || 'Registration असफल हुआ।'); return; }
    alert('Registration सफल हुआ। अब अपने Password से Login करें।');
    showTab('login');
    document.getElementById('lId').value = phone;
    document.getElementById('lPass').value = '';
  } catch (e) {
    alert('Server से संपर्क नहीं हो पाया। कृपया दोबारा प्रयास करें।');
  }
}

async function loginUser() {
  const id = document.getElementById('lId').value.trim().toLowerCase();
  const password = document.getElementById('lPass').value;
  if (!id || !password) { alert('Login ID और Password डालें।'); return; }

  try {
    const r = await fetch('/api/customer/login-pass', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password })
    });
    const d = await r.json();
    if (!r.ok || !d.success || !d.token) {
      alert(d.error || 'गलत Login ID या Password।'); return;
    }
    authToken = d.token;
    localStorage.setItem('ppt_token', authToken);
    localStorage.setItem('ppt_u', JSON.stringify(d.customer));
    openApp(d.customer);
  } catch (e) {
    alert('Server से संपर्क नहीं हो पाया। कृपया दोबारा प्रयास करें।');
  }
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
  window.peepipDropLat = dLat;
  window.peepipDropLng = dLng;
  setOsmMap(dLat, dLng);
  if (typeof window.peepipCalculateRouteTo === 'function') {
    window.peepipCalculateRouteTo(dLat, dLng, document.getElementById('drop').value);
  } else {
    window.lastCalculatedKm = 0;
  }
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
async function detectCustomerAddress(force) {
  try { const r = await fetch('/api/my-ip'); const d = await r.json(); if (d && d.ip) userIp = d.ip; } catch(e) {}
  if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => resolveAddress(p.coords.latitude, p.coords.longitude, 'Exact GPS'), () => resolveAddress(lat, lng, 'CG Live'), { enableHighAccuracy: true });
  else resolveAddress(lat, lng, 'CG Live');
}
function logoutCustomer() {
  if (!confirm('क्या आप Customer अकाउंट से Logout करना चाहते हैं?')) return;

  localStorage.removeItem('ppt_token');
  localStorage.removeItem('ppt_u');

  authToken = '';
  curUser = null;

  window.location.href = '/customer.html?logout=' + Date.now();
}

function openApp(u) {
  curUser = u; document.getElementById('gateBox').style.display = 'none'; document.getElementById('appBox').style.display = 'block';
  document.getElementById('hamBtn').style.display = 'inline'; document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';
  detectCustomerAddress(false);
    const savedRideId = localStorage.getItem('ppt_customer_ride_id');
    if (savedRideId) {
      rId = savedRideId;
      pollCustomerRide(savedRideId);
    }
}
function selV(t, l, el) { document.querySelectorAll('.v-card').forEach(x => x.classList.remove('active')); el.classList.add('active'); vType = t; document.getElementById('bookBtn').innerText = l + ' बुक करें'; }
let ridePollTimer = null;
let ridePollInFlight = false;

function escapeRideText(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])
  );
}

function renderCustomerRide(ride) {
  const box = document.getElementById('rideStatus');
  if (!box || !ride) return;
  const paymentReferenceDraft =
    document.getElementById('customerPaymentReference')?.value || '';

  const labels = {
    WAITING_OWNER_APPROVAL: '⏳ बुकिंग भेज दी गई है — मंजूरी का इंतज़ार',
    FARE_CONFIRMED: '⏳ किराया तय है — Driver के स्वीकार करने का इंतज़ार',
    ACCEPTED: '✅ Driver ने आपकी राइड स्वीकार कर ली है',
    ON_TRIP: '🚕 आपकी यात्रा जारी है',
    COMPLETED: '🏁 आपकी यात्रा पूरी हो गई है',
    CANCELLED: '❌ यह राइड कैंसिल हो गई है'
  };
  const pending = ['WAITING_OWNER_APPROVAL', 'FARE_CONFIRMED'].includes(ride.status);

  let html = '<div style="background:#eff6ff;border:2px solid #3b82f6;padding:14px;border-radius:14px;margin-top:12px;text-align:center">';
  html += '<div style="font-weight:900;font-size:16px">' +
    escapeRideText(labels[ride.status] || ride.status) + '</div>';
  html += '<div style="font-size:12px;margin-top:8px">बुकिंग नंबर: <b>' +
    escapeRideText(ride.id) + '</b></div>';
  if (ride.status === 'CANCELLED' && ride.cancellationReason) {
    html += '<div style="margin-top:12px;padding:10px;background:#fee2e2;color:#991b1b;border-radius:10px;font-weight:700">' +
      escapeRideText(ride.cancellationReason) + '</div>';
  }


  if (ride.status === 'ACCEPTED' || ride.status === 'ON_TRIP' ||
      ride.status === 'COMPLETED') {
    html += '<hr><div>Driver: <b>' + escapeRideText(ride.driverName || 'जानकारी उपलब्ध नहीं') + '</b></div>';
    html += '<div>वाहन: <b>' + escapeRideText(ride.cabType || '') +
      ' / ' + escapeRideText(ride.vehicleNo || 'जानकारी उपलब्ध नहीं') + '</b></div>';
    if (ride.driverPhone) html += '<div>फोन: <b>' + escapeRideText(ride.driverPhone) + '</b></div>';
  }

  if (ride.status === 'ACCEPTED' && ride.pin) {
    html += '<div style="margin-top:12px;font-weight:bold">यात्रा शुरू करने का OTP</div>';
    html += '<div style="font-size:32px;letter-spacing:9px;font-weight:900;color:#15803d;padding:8px">' +
      escapeRideText(ride.pin) + '</div>';
    html += '<small>यात्रा शुरू करते समय यह OTP Driver को बताएँ।</small>';
  }

  if (ride.status === 'COMPLETED') {
    const fare = Number(ride.fare);
    if (ride.paymentStatus === 'PAID') {
      html += '<div style="margin-top:14px;padding:12px;background:#dcfce7;color:#166534;border-radius:10px;font-weight:bold">✅ आपका भुगतान Owner द्वारा सत्यापित हो गया है।</div>';
    } else if (ride.paymentStatus === 'PAYMENT_PENDING') {
      html += '<div style="margin-top:14px;padding:12px;background:#fef3c7;border-radius:10px;color:#92400e"><b>⏳ भुगतान Reference जमा है।</b><br>Owner द्वारा जाँच बाकी है।<br>Reference ID: <b>' +
        escapeRideText(ride.customerPaymentReference || '') + '</b></div>';
    } else if (Number.isFinite(fare) && fare > 0) {
      const upi = 'upi://pay?pa=' + encodeURIComponent(UPI_ID) +
        '&pn=Peepip%20Travel&am=' + encodeURIComponent(fare.toFixed(2)) +
        '&cu=INR&tn=' + encodeURIComponent('Ride ' + ride.id);
      const qr = 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=' +
        encodeURIComponent(upi);
      html += '<div style="margin-top:14px;padding:12px;background:#fff;border:1px solid #cbd5e1;border-radius:12px;color:#111827">';
      html += '<div style="font-size:20px;font-weight:900">अंतिम किराया: ₹' + fare.toFixed(2) + '</div>';
      html += '<div style="margin-top:8px">UPI ID: <b>' + escapeRideText(UPI_ID) + '</b></div>';
      html += '<img src="' + qr + '" alt="UPI Payment QR" style="width:220px;max-width:100%;display:block;margin:12px auto">';
      html += '<a href="' + escapeRideText(upi) + '" style="display:inline-block;background:#5f259f;color:white;padding:11px 18px;border-radius:8px;text-decoration:none;font-weight:bold">📱 Google Pay / PhonePe से भुगतान करें</a>';
      html += '<p style="font-size:13px;margin:12px 0 6px">भुगतान करने के बाद UPI Transaction ID / UTR दर्ज करें:</p>';
      html += '<input id="customerPaymentReference" type="text" maxlength="100" placeholder="Transaction ID / UTR" value="' +
        escapeRideText(paymentReferenceDraft) +
        '" style="width:100%;padding:12px;border:1px solid #94a3b8;border-radius:8px;box-sizing:border-box">';
      html += '<button type="button" class="btn" style="margin-top:10px;width:100%" onclick="submitCustomerPayment(\'' +
        escapeRideText(ride.id) + '\')">भुगतान Reference जमा करें</button>';
      html += '<small style="display:block;margin-top:8px;color:#b91c1c">भुगतान आपके बैंक/UPI ऐप में सफल होने के बाद ही Reference जमा करें।</small>';
      html += '</div>';
    } else {
      html += '<div style="margin-top:12px;color:#b91c1c">अंतिम किराया उपलब्ध नहीं है। कृपया Owner से संपर्क करें।</div>';
    }
  }

  if (pending) {
    html += '<button class="btn" style="margin-top:12px;background:#dc2626;color:white" onclick="cancelMyRide()">राइड कैंसिल करें</button>';
  }
  html += '</div>';
  box.innerHTML = html;
}

async function submitCustomerPayment(id) {
  const field = document.getElementById('customerPaymentReference');
  const reference = field ? field.value.trim() : '';
  if (!reference) return alert('UPI Transaction ID / UTR दर्ज करें।');
  if (!confirm('क्या आपने UPI ऐप में भुगतान सफल होने की पुष्टि कर ली है?')) return;

  try {
    const r = await fetch('/api/rides/' + encodeURIComponent(id) + '/pay', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-auth-token': authToken
      },
      body: JSON.stringify({ paymentMode: 'UPI', reference })
    });
    const d = await r.json();
    if (!r.ok || !d.success) return alert(d.error || 'भुगतान Reference जमा नहीं हुई।');
    alert(d.message || 'भुगतान Reference जमा हो गई। Owner की जाँच बाकी है।');
    await pollCustomerRide(id);
  } catch (e) {
    alert('नेटवर्क समस्या। कृपया दोबारा कोशिश करें।');
  }
}

async function pollCustomerRide(id) {
  if (!id || !authToken) return;
  clearTimeout(ridePollTimer);
  if (ridePollInFlight) return;

  ridePollInFlight = true;
  let terminal = false;

  try {
    const r = await fetch('/api/rides/' + encodeURIComponent(id) + '/status', {
      headers: { 'x-auth-token': authToken }
    });
    const d = await r.json();

    if (r.ok && d.success && d.ride) {
      renderCustomerRide(d.ride);
      terminal = d.ride.status === 'CANCELLED' ||
        (d.ride.status === 'COMPLETED' && d.ride.paymentStatus === 'PAID');

      if (terminal) {
        localStorage.removeItem('ppt_customer_ride_id');
      }
    }
  } catch (e) {
    console.warn('Customer ride sync failed; retrying.');
  } finally {
    ridePollInFlight = false;
    const savedId = rId || localStorage.getItem('ppt_customer_ride_id');
    if (!terminal && savedId === id && authToken) {
      ridePollTimer = setTimeout(() => pollCustomerRide(id), 3000);
    }
  }
}

window.addEventListener('online', () => {
  const id = rId || localStorage.getItem('ppt_customer_ride_id');
  if (id) pollCustomerRide(id);
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    const id = rId || localStorage.getItem('ppt_customer_ride_id');
    if (id) pollCustomerRide(id);
  }
});

async function cancelMyRide() {
  const id = rId || localStorage.getItem('ppt_customer_ride_id');
  if (!id) return;
  if (!confirm('क्या आप यह राइड कैंसिल करना चाहते हैं?')) return;
  try {
    const r = await fetch('/api/rides/' + encodeURIComponent(id) + '/cancel', {
      method: 'POST',
      headers: { 'x-auth-token': authToken }
    });
    const d = await r.json();
    if (!r.ok || !d.success) {
      alert(d.error || 'राइड कैंसिल नहीं हुई।');
      pollCustomerRide(id);
      return;
    }
    clearTimeout(ridePollTimer);
    localStorage.removeItem('ppt_customer_ride_id');
    rId = null;
    renderCustomerRide(d.ride);
    alert('राइड कैंसिल कर दी गई है।');
  } catch (e) {
    alert('कनेक्शन की समस्या। दोबारा कोशिश करें।');
  }
}

async function bookNow() {
  const drop = document.getElementById('drop').value.trim();
  if (drop === '') {
    alert('कृपया ड्रॉप लोकेशन चुनें');
    return;
  }

  const pickupLat = Number(window.peepipPickupLat ?? lat);
  const pickupLng = Number(window.peepipPickupLng ?? lng);
  const dropLat = Number(window.peepipDropLat);
  const dropLng = Number(window.peepipDropLng);

  if (
    !Number.isFinite(pickupLat) || Math.abs(pickupLat) > 90 ||
    !Number.isFinite(pickupLng) || Math.abs(pickupLng) > 180 ||
    !Number.isFinite(dropLat) || Math.abs(dropLat) > 90 ||
    !Number.isFinite(dropLng) || Math.abs(dropLng) > 180 ||
    !Number.isFinite(Number(window.lastCalculatedKm)) ||
    Number(window.lastCalculatedKm) <= 0
  ) {
    alert('कृपया पहले अपनी GPS लोकेशन लें और Drop चुनकर सड़क की दूरी निकलने दें।');
    return;
  }

  const btn = document.getElementById('bookBtn');
  btn.disabled = true;
  try {
    const r = await fetch('/api/rides', {
      method: 'POST',
      headers: {'Content-Type':'application/json', 'x-auth-token':authToken},
      body: JSON.stringify({
        customerName: curUser.name,
        phone: curUser.phone,
        pickup: document.getElementById('pickup').value,
        drop,
        cabType: vType,
        pickupLat: Number(window.peepipPickupLat ?? lat),
        pickupLng: Number(window.peepipPickupLng ?? lng),
        dropLat: Number(window.peepipDropLat),
        dropLng: Number(window.peepipDropLng),
        seats: Number(window.selectedAutoSeats || 1)
      })
    });
    const d = await r.json();
    if (!r.ok || !d.success) {
      alert(d.error || 'बुकिंग नहीं हो सकी।');
      btn.disabled = false;
      return;
    }
    rId = d.ride.id;
    localStorage.setItem('ppt_customer_ride_id', rId);
    renderCustomerRide(d.ride);
    pollCustomerRide(rId);
  } catch (e) {
    alert('सर्वर से कनेक्शन नहीं हुआ।');
    btn.disabled = false;
  }
}

async function openTab(t) {
  document.getElementById('sideDrawer').style.display = 'none'; document.getElementById('mModal').style.display = 'block';
  const ti = document.getElementById('mTitle'), bo = document.getElementById('mBody');
  if (t === 'pay') { const upi = 'upi://pay?pa=' + UPI_ID + '&pn=Peepip%20Travel&cu=INR'; ti.innerText = '💳 Payment'; bo.innerHTML = '<div style="text-align:center"><p>UPI ID: <b>' + UPI_ID + '</b></p><img src="https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=' + encodeURIComponent(upi) + '" style="margin:8px auto;display:block"><a href="' + upi + '" style="background:#5f259f;color:#fff;padding:9px 15px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">📱 UPI ऐप खोलें</a></div>'; }
  else if (t === 'rew') { ti.innerText = '🎁 My Reward (10 Rides = ₹5)'; bo.innerHTML = 'हर <b>10 राइड</b> पूरी होने पर <b>₹5 का रिवॉर्ड अलर्ट</b> मिलेगा'; }
  else if (t === 'help') {
    ti.innerText = '❓ ग्राहक सहायता केंद्र';
    bo.innerHTML = '<div style="line-height:2;text-align:left">' +
      '<p>किसी भी समस्या या सहायता के लिए हमसे संपर्क करें।</p>' +
      '<p>📧 ईमेल: <a href="mailto:peepiptravel@gmail.com"><b>peepiptravel@gmail.com</b></a></p>' +
      '<p>📞 मोबाइल: <a href="tel:9183831535"><b>9183831535</b></a></p>' +
      '</div>';
  }
  else if (t === 'safe') {
    ti.innerText = '🛡️ सुरक्षा सहायता';
    bo.innerHTML = '<div style="line-height:2;text-align:left">' +
      '<p>आपातकालीन स्थिति में तुरंत सहायता के लिए कॉल करें।</p>' +
      '<p>🆘 आपातकालीन नंबर: <a href="tel:112"><b>112</b></a></p>' +
      '</div>';
  }
}
const forceCustomerLogout = new URLSearchParams(window.location.search).has('logout');
if (forceCustomerLogout) {
  localStorage.removeItem('ppt_token');
  localStorage.removeItem('ppt_u');
  authToken = '';
  curUser = null;
  window.history.replaceState({}, document.title, '/customer.html');
} else {
  try { curUser = JSON.parse(localStorage.getItem('ppt_u') || 'null'); } catch(e) {}
  if (curUser && curUser.phone && authToken) openApp(curUser);
  else {
    curUser = null;
    authToken = '';
    localStorage.removeItem('ppt_u');
    localStorage.removeItem('ppt_token');
  }
}

// पुराने लॉगिन में भी सर्वर से स्थायी ग्राहक आईडी प्राप्त करें।
(async function refreshPermanentCustomerId() {
  if (!authToken || !curUser) return;
  try {
    const response = await fetch('/api/customer/me', {
      headers: { 'x-auth-token': authToken }
    });
    if (!response.ok) return;
    const data = await response.json();
    if (data.success && data.customer) {
      curUser = data.customer;
      localStorage.setItem('ppt_u', JSON.stringify(data.customer));
      if (typeof openApp === 'function') openApp(data.customer);
    }
  } catch (error) {
    console.error('ग्राहक आईडी लोड नहीं हुई:', error);
  }
})();

