const fs = require('fs');

// 1. server.js में Google Maps Embed को ब्लॉक करने वाले सभी हेडर हटाना
let srv = fs.readFileSync('server.js', 'utf8');
srv = srv.replace(
  "app.use(express.json({ limit: '20kb' }));",
  "app.use((req, res, next) => { res.removeHeader('X-Frame-Options'); next(); });\napp.use(express.json({ limit: '20kb' }));"
);
fs.writeFileSync('server.js', srv);

// 2. customer.html में असली Google Maps / Earth Live View + छत्तीसगढ़ के असली इलाकों के नाम
let html = fs.readFileSync('public/customer.html', 'utf8');

// टूटे हुए satGrid की जगह असली Google Maps / Satellite Live Frame लगाना
html = html.replace(
  /<div class="sat-grid" id="satGrid"><\/div>/,
  '<iframe id="realGoogleMap" src="https://google.com" style="width:100%;height:100%;border:0;display:block;" loading="lazy"></iframe>'
);

// पिन सेंटर हटाना (क्योंकि Google Map खुद असली लाल पिन दिखाता है)
html = html.replace('<div class="pin-center">📍</div>', '');

// स्क्रिप्ट को असली Google Map + छत्तीसगढ़ लोकेशन पहचानने के लिए अपडेट करना
html = html.replace(/<script>[\s\S]*?<\/script>/, `<script>
  const UPI_ID = "7587464644@ybl";
  let vType = 'bike', activeId = null, curLat = 20.0999, curLng = 80.7113;

  // छत्तीसगढ़ के सभी प्रमुख क्षेत्रों और तहसीलों की सटीक पहचान
  const cgPlaces = [
    { name: 'कापसी / पखांजूर, कांकेर (छत्तीसगढ़)', lat: 20.0999, lng: 80.7113 },
    { name: 'कांकेर, छत्तीसगढ़', lat: 20.2719, lng: 81.4932 },
    { name: 'रायपुर, छत्तीसगढ़', lat: 21.2514, lng: 81.6296 },
    { name: 'नवा रायपुर (अटल नगर), छत्तीसगढ़', lat: 21.1610, lng: 81.7864 },
    { name: 'दुर्ग - भिलाई, छत्तीसगढ़', lat: 21.1904, lng: 81.2849 },
    { name: 'बिलासपुर, छत्तीसगढ़', lat: 22.0797, lng: 82.1409 },
    { name: 'जगदलपुर (बस्तर), छत्तीसगढ़', lat: 19.0748, lng: 82.0080 },
    { name: 'अंबिकापुर (सरगुजा), छत्तीसगढ़', lat: 23.1187, lng: 83.1954 },
    { name: 'कोरबा, छत्तीसगढ़', lat: 22.3595, lng: 82.7501 },
    { name: 'रायगढ़, छत्तीसगढ़', lat: 21.8974, lng: 83.3950 },
    { name: 'राजनांदगांव, छत्तीसगढ़', lat: 21.0972, lng: 81.0302 },
    { name: 'धमतरी, छत्तीसगढ़', lat: 20.7072, lng: 81.5498 }
  ];

  function getNearestCGPlace(lat, lng) {
    let best = cgPlaces[0], minD = 999999;
    cgPlaces.forEach(p => {
      const d = Math.hypot(p.lat - lat, p.lng - lng);
      if (d < minD) { minD = d; best = p; }
    });
    return best.name;
  }

  function updateGoogleEarthMap(lat, lng, zoom, label) {
    document.getElementById('realGoogleMap').src = 'https://google.com' + lat + ',' + lng + '&t=k&z=' + zoom + '&output=embed';
    document.getElementById('pickup').value = label;
    document.getElementById('mapStatusText').innerText = '🛰️ लाइव लोकेशन: ' + label;
  }

  function setCity(lat, lng, name) {
    curLat = lat; curLng = lng;
    updateGoogleEarthMap(lat, lng, 15, name);
  }

  function liveGPS() {
    document.getElementById('mapStatusText').innerText = '📡 आपकी लाइव GPS लोकेशन खोजी जा रही है...';
    if (!navigator.geolocation) {
      updateGoogleEarthMap(curLat, curLng, 15, getNearestCGPlace(curLat, curLng));
      return;
    }
    navigator.geolocation.getCurrentPosition(p => {
      curLat = p.coords.latitude;
      curLng = p.coords.longitude;
      const placeName = getNearestCGPlace(curLat, curLng);
      updateGoogleEarthMap(curLat, curLng, 16, placeName);
    }, () => {
      updateGoogleEarthMap(curLat, curLng, 15, getNearestCGPlace(curLat, curLng));
    }, { enableHighAccuracy: true, timeout: 5000 });
  }

  // पेज खुलते ही तुरंत असली लोकेशन नाम और Google सैटेलाइट व्यू दिखाना
  liveGPS();

  function pickV(t, l, el) {
    document.querySelectorAll('.v-card').forEach(c => c.classList.remove('active'));
    el.classList.add('active'); vType = t;
    document.getElementById('ctaBtn').innerText = l + ' बुक करें';
  }

  async function bookRide() {
    const pVal = document.getElementById('pickup').value;
    const dVal = document.getElementById('drop').value;
    if (pVal && dVal) {
      document.getElementById('realGoogleMap').src = 'https://google.com' + encodeURIComponent(pVal) + '&daddr=' + encodeURIComponent(dVal + ', Chhattisgarh') + '&t=k&output=embed';
    }
    const body = { customerName: document.getElementById('cName').value, phone: document.getElementById('cPhone').value, pickup: pVal, drop: dVal, cabType: vType, lat: curLat, lng: curLng };
    const r = await fetch('/api/rides', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
    const d = await r.json(); if(!d.success) return alert(d.error);
    activeId = d.ride.id; refresh();
  }

  async function refresh() {
    if(!activeId) return;
    const r = await fetch('/api/rides'); const d = await r.json();
    const ride = d.rides.find(x => x.id === activeId); if(!ride) return;
    let pay = '<div style="background:#fef9c3;padding:9px;border-radius:8px;margin-top:8px;font-size:13px">⏳ Owner द्वारा दूरी और पेमेंट अपडेट किया जा रहा है...</div>';
    if (ride.fareSetByAdmin && ride.fare > 0) {
      const upi = 'upi://pay?pa=' + UPI_ID + '&pn=Peepip%20Travel&am=' + ride.fare + '&cu=INR';
      const qr = 'https://qrserver.com' + encodeURIComponent(upi);
      pay = '<div style="text-align:center;background:#fff;padding:10px;border-radius:10px;margin-top:8px"><b style="color:green">✅ ' + ride.distance + ' KM | कुल किराया: ₹' + ride.fare + '</b><img src="' + qr + '" style="margin:6px auto;display:block"><a href="' + upi + '" style="background:#5f259f;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:bold;display:inline-block">📱 UPI से ₹' + ride.fare + ' पे करें</a></div>';
    }
    document.getElementById('myRideBox').innerHTML = '<div style="background:#eff6ff;border:1px solid #93c5fd;padding:12px;border-radius:12px;margin-top:10px"><b>' + ride.id + ' (' + ride.cabType + ')</b> • ' + ride.status + '<p>🔐 PIN: <b style="background:#fde047;padding:2px 6px">' + ride.pin + '</b></p>' + (ride.driverName ? '<p style="color:green">✅ ' + ride.driverName + ' (' + ride.vehicleNo + ')</p>' : '') + pay + '</div>';
  }
  setInterval(refresh, 3000);

  function triggerSOS() {
    const b = document.getElementById('sosAlert'); b.style.display = 'block'; b.innerText = '📡 लोकेशन भेजी जा रही है...';
    navigator.geolocation.getCurrentPosition(async p => {
      const r = await fetch('/api/sos', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({phone:document.getElementById('cPhone').value, lat:p.coords.latitude, lng:p.coords.longitude}) });
      const d = await r.json(); b.innerHTML = '🚨 Admin को लोकेशन भेजी गई! <a href="' + d.mapLink + '" target="_blank">मैप</a> | <a href="tel:112">112</a>';
    }, () => b.innerHTML = '🚨 GPS बंद है! <a href="tel:112">112 कॉल करें</a>');
  }
</script>`);

fs.writeFileSync('public/customer.html', html);
console.log('✅ असली Google Maps/Earth और छत्तीसगढ़ लोकेशन नाम सेट हो गया!');
