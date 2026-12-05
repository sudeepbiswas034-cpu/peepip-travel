const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. पहले <head> में Leaflet CSS और JS (बिना iframe वाला असली मैप इंजन) जोड़ना
if (!cust.includes('leaflet.js')) {
  cust = cust.replace(
    '<title>पीपिप ट्रैवल | PPIP TRAVEL</title>',
    `<title>पीपिप ट्रैवल | PPIP TRAVEL</title>
  <link rel="stylesheet" href="https://cloudflare.com" />
  <script src="https://cloudflare.com"></script>`
  );
}

// 2. टूटे हुए <iframe> को पूरी तरह हटाकर असली <div id="realMapDiv"> लगाना
const mStart = cust.indexOf('<div class="map-box"');
const sStart = cust.indexOf('<div class="sheet">');
if (mStart !== -1 && sStart !== -1) {
  const newMapHtml = `<div class="map-box" style="position:relative;width:100%;height:260px;background:#cbd5e1;overflow:hidden;">
    <div id="realMapDiv" style="width:100%;height:100%;z-index:1;"></div>
    <a id="openGMapLink" href="https://google.com" target="_blank" style="position:absolute;top:10px;right:10px;z-index:500;background:#fff;color:#0f172a;padding:6px 10px;border-radius:12px;font-size:11px;font-weight:bold;text-decoration:none;box-shadow:0 2px 6px rgba(0,0,0,0.3);">🗺️ Google Maps में खोलें</a>
    <div id="gpsTxt" style="position:absolute;bottom:8px;left:8px;right:8px;background:rgba(15,23,42,0.9);color:#fff;padding:6px 10px;border-radius:8px;font-size:11px;text-align:center;z-index:500;">📍 कापसी, कांकेर, छत्तीसगढ़ (Live GPS)</div>
  </div>
  `;
  cust = cust.slice(0, mStart) + newMapHtml + cust.slice(sStart);
}

// 3. मैप और जगह के असली नाम (Reverse Geocoding + Offline Fallback) का इंजन लगाना
const fnStart = cust.indexOf('let lastGpsSync = 0;');
const fnEnd = cust.indexOf('function selV(');

if (fnStart !== -1 && fnEnd !== -1) {
  const realMapEngine = `let lastGpsSync = 0, lMap = null, lPin = null;
    const cgTowns = [
      { n: 'कापसी, कांकेर, छत्तीसगढ़', lt: 20.0999, lg: 80.7113 },
      { n: 'पखांजूर, कांकेर, छत्तीसगढ़', lt: 20.0465, lg: 80.7032 },
      { n: 'कांकेर, छत्तीसगढ़', lt: 20.2719, lg: 81.4932 },
      { n: 'रायपुर, छत्तीसगढ़', lt: 21.2514, lg: 81.6296 },
      { n: 'दुर्ग-भिलाई, छत्तीसगढ़', lt: 21.1904, lg: 81.2849 },
      { n: 'बिलासपुर, छत्तीसगढ़', lt: 22.0797, lg: 82.1409 },
      { n: 'जगदलपुर, छत्तीसगढ़', lt: 19.0748, lg: 82.0080 }
    ];
    function getNearestTown(lt, lg) {
      let b = cgTowns[0], md = 9999;
      cgTowns.forEach(c => { const d = Math.hypot(c.lt - lt, c.lg - lg); if (d < md) { md = d; b = c; } });
      return b.n;
    }

    function drawRealMap(lt, lg, label) {
      if (!window.L) return;
      if (!lMap) {
        lMap = L.map('realMapDiv').setView([lt, lg], 15);
        L.tileLayer('https://google.com{x}&y={y}&z={z}', { maxZoom: 20, attribution: 'Google Maps' }).addTo(lMap);
        lPin = L.marker([lt, lg]).addTo(lMap).bindPopup('📍 ' + label).openPopup();
      } else {
        lMap.setView([lt, lg], lMap.getZoom());
        if (lPin) lPin.setLatLng([lt, lg]).setPopupContent('📍 ' + label);
      }
      setTimeout(() => { if (lMap) lMap.invalidateSize(); }, 250);
    }

    async function updatePlaceAndMap(lt, lg, force) {
      lat = lt; lng = lg;
      if (!force && Date.now() - lastGpsSync < 4000) return;
      lastGpsSync = Date.now();
      document.getElementById('openGMapLink').href = 'https://google.com' + lt + ',' + lg;

      let placeName = getNearestTown(lt, lg);
      try {
        const res = await fetch('https://openstreetmap.org' + lt + '&lon=' + lg + '&zoom=14');
        const geo = await res.json();
        const a = geo.address || {};
        const fetched = [a.village || a.town || a.suburb || a.city, a.state_district || a.county, a.state].filter(Boolean).join(', ');
        if (fetched) placeName = fetched;
      } catch (e) {}

      const pBox = document.getElementById('pickup');
      if (pBox && document.activeElement !== pBox) pBox.value = placeName;
      document.getElementById('gpsTxt').innerText = '📍 ' + placeName + ' [' + lt.toFixed(4) + ', ' + lg.toFixed(4) + ']';
      drawRealMap(lt, lg, placeName);
    }

    updatePlaceAndMap(lat, lng, true);
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(p => updatePlaceAndMap(p.coords.latitude, p.coords.longitude, false), () => {}, { enableHighAccuracy: true });
      setInterval(() => navigator.geolocation.getCurrentPosition(p => updatePlaceAndMap(p.coords.latitude, p.coords.longitude, false), () => {}), 4000);
    }
  }

  `;
  cust = cust.slice(0, fnStart) + realMapEngine + cust.slice(fnEnd);
}

fs.writeFileSync('public/customer.html', cust);
console.log('✅ Direct Google Map Tiles + Real Place Name Engine सेट हो गया!');
