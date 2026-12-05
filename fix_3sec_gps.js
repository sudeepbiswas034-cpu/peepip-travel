const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// हर 3 सेकंड में लाइव GPS और शहर/गाँव का नाम खुद-ब-खुद अपडेट करने वाला इंजन
const fastGpsEngine = `
  let lastMapUpdate = 0;
  function syncLiveLocation(lat, lng) {
    curLat = lat;
    curLng = lng;
    const placeName = getNearestCGPlace(curLat, curLng);
    const pInput = document.getElementById('pickup');
    if (pInput && document.activeElement !== pInput) {
      pInput.value = placeName;
    }
    const statusEl = document.getElementById('mapStatusText');
    if (statusEl) {
      statusEl.innerText = '📡 Live GPS (3s Auto): ' + placeName + ' [' + curLat.toFixed(4) + ', ' + curLng.toFixed(4) + ']';
    }
    if (Date.now() - lastMapUpdate >= 3000) {
      lastMapUpdate = Date.now();
      const mapFrame = document.getElementById('realGoogleMap');
      if (mapFrame) {
        mapFrame.src = 'https://google.com' + '/maps?q=' + curLat + ',' + curLng + '&z=16&output=embed';
      }
      if (activeId) {
        fetch('/api/rides/' + activeId + '/live-gps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'customer', lat: curLat, lng: curLng })
        }).catch(() => {});
      }
    }
  }

  function startAutoLiveGPS() {
    if (!navigator.geolocation) return;
    navigator.geolocation.watchPosition(
      p => syncLiveLocation(p.coords.latitude, p.coords.longitude),
      () => syncLiveLocation(curLat, curLng),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 }
    );
    setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        p => syncLiveLocation(p.coords.latitude, p.coords.longitude),
        () => {},
        { enableHighAccuracy: true, maximumAge: 0, timeout: 4000 }
      );
    }, 3000);
  }
  startAutoLiveGPS();
`;

cust = cust.replace(/let lastMapUpdate = 0;[\s\S]*?startAutoLiveGPS\(\);/, fastGpsEngine);
fs.writeFileSync('public/customer.html', cust);
console.log('3-Second Automatic Live GPS Tracking सेट हो गई है!');
