const fs = require('fs');

// 1. server.js में रियल-टाइम लाइव GPS लोकेशन सिंक करने का API जोड़ना
let srv = fs.readFileSync('server.js', 'utf8');
if (!srv.includes('/api/rides/:id/live-gps')) {
  const gpsSyncApi = `
app.post('/api/rides/:id/live-gps', (req, res) => {
  const { role, lat, lng } = req.body;
  const db = getDB();
  const ride = db.rides.find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'Ride not found' });
  if (role === 'rider') {
    ride.riderLat = lat;
    ride.riderLng = lng;
    ride.riderUpdated = new Date().toLocaleTimeString('hi-IN');
  } else {
    ride.lat = lat;
    ride.lng = lng;
    ride.custUpdated = new Date().toLocaleTimeString('hi-IN');
  }
  saveDB(db);
  res.json({ success: true });
});
`;
  srv = srv.replace("app.get('/api/rides'", gpsSyncApi + "\napp.get('/api/rides'");
  fs.writeFileSync('server.js', srv);
}

// 2. customer.html में बिना बटन दबाए ऑटोमैटिक watchPosition लाइव ट्रैकिंग लगाना
let cust = fs.readFileSync('public/customer.html', 'utf8');
const autoGpsJS = `
  let lastMapUpdate = 0;
  function startAutoLiveGPS() {
    if (!navigator.geolocation) return;
    navigator.geolocation.watchPosition(p => {
      curLat = p.coords.latitude;
      curLng = p.coords.longitude;
      const placeName = getNearestCGPlace(curLat, curLng);
      document.getElementById('pickup').value = placeName;
      document.getElementById('mapStatusText').innerText = '📡 Auto-Live GPS सक्रिय: ' + placeName + ' (' + curLat.toFixed(4) + ', ' + curLng.toFixed(4) + ')';

      // हर 8 सेकंड में मैप पिन को नई लाइव लोकेशन पर खिसकाना
      if (Date.now() - lastMapUpdate > 8000) {
        lastMapUpdate = Date.now();
        document.getElementById('realGoogleMap').src = 'https://google.com' + '/maps?q=' + curLat + ',' + curLng + '&z=16&output=embed';
      }

      // अगर कोई राइड चालू है, तो सर्वर पर भी कस्टमर की लाइव लोकेशन भेजना
      if (activeId) {
        fetch('/api/rides/' + activeId + '/live-gps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'customer', lat: curLat, lng: curLng })
        }).catch(() => {});
      }
    }, () => {
      updateGoogleEarthMap(curLat, curLng, 15, getNearestCGPlace(curLat, curLng));
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });
  }
  startAutoLiveGPS();
`;

cust = cust.replace('liveGPS();', autoGpsJS);

// कस्टमर को राइडर की लाइव लोकेशन और मैप लिंक दिखाना
cust = cust.replace(
  "<p>🔐 PIN: <b style=\"background:#fde047;padding:2px 6px\">' + ride.pin + '</b></p>",
  "<p>🔐 PIN: <b style=\"background:#fde047;padding:2px 6px\">' + ride.pin + '</b></p>' + (ride.riderLat ? '<p style=\"font-size:12px;color:#0369a1;margin:4px 0;\">📡 <b>राइडर लाइव GPS:</b> ' + ride.riderLat.toFixed(4) + ', ' + ride.riderLng.toFixed(4) + ' (' + (ride.riderUpdated||'') + ') • <a href=\"https://google.com' + ride.riderLat + ',' + ride.riderLng + '\" target=\"_blank\" style=\"color:#dc2626;font-weight:bold;\">लाइव मैप पर देखें</a></p>' : '') + '"
);

fs.writeFileSync('public/customer.html', cust);

// 3. control.html में Rider के लिए ऑटोमैटिक लाइव GPS भेजना और Owner/Admin को लाइव लोकेशन दिखाना
let ctrl = fs.readFileSync('public/control.html', 'utf8');
const riderAutoGps = `
  let activeRiderRideId = null;
  if (navigator.geolocation) {
    navigator.geolocation.watchPosition(p => {
      if (myR === 'rider' && activeRiderRideId) {
        fetch('/api/rides/' + activeRiderRideId + '/live-gps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'rider', lat: p.coords.latitude, lng: p.coords.longitude })
        }).catch(() => {});
      }
    }, () => {}, { enableHighAccuracy: true, maximumAge: 0 });
  }
`;

ctrl = ctrl.replace('async function loadAll() {', riderAutoGps + '\n  async function loadAll() {');
ctrl = ctrl.replace(
  "const rr = await fetch('/api/rides'); const rd = await rr.json();",
  `const rr = await fetch('/api/rides'); const rd = await rr.json();
    const myActive = (rd.rides || []).find(x => x.status === 'ACCEPTED' || x.status === 'ON_TRIP');
    activeRiderRideId = myActive ? myActive.id : null;`
);

ctrl = ctrl.replace(
  "<b>${x.pickup} ➔ ${x.drop}</b><br>",
  `<b>\${x.pickup} ➔ \${x.drop}</b> <a href="https://google.com{x.lat||20.0999},\${x.lng||80.7113}" target="_blank" style="color:#38bdf8;font-size:11px;">[📡 कस्टमर लाइव GPS]</a><br>`
);

fs.writeFileSync('public/control.html', ctrl);
console.log('✅ Automatic Real-Time Live GPS Tracking जुड़ गई है!');
