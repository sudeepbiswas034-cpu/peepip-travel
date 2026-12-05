const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. <head> में MapLibre GL (स्मूथ फुल-स्क्रीन वेक्टर/स्ट्रीट मैप, बिना किसी बक्से के) जोड़ना
cust = cust.replace(/<link rel="stylesheet" href="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/leaflet\/1\.9\.4\/leaflet\.min\.css" \/>\s*<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/leaflet\/1\.9\.4\/leaflet\.min\.js"><\/script>/g, '');
if (!cust.includes('maplibre-gl.js')) {
  cust = cust.replace(
    '<title>पीपिप ट्रैवल | PPIP TRAVEL</title>',
    `<title>पीपिप ट्रैवल | PPIP TRAVEL</title>
  <link href="https://unpkg.com" rel="stylesheet" />
  <script src="https://unpkg.com"></script>`
  );
}

// 2. बक्सा-बक्सा (tileGrid) को पूरी तरह हटाकर सिंगल फुल-स्क्रीन मैप कंटेनर लगाना
const mStart = cust.indexOf('<div class="map-box"');
const sStart = cust.indexOf('<div class="sheet">');

if (mStart !== -1 && sStart !== -1) {
  const fullMapHtml = `<div class="map-box" style="position:relative;width:100%;height:270px;background:#e5e3df;overflow:hidden;">
    <div id="smoothMap" style="width:100%;height:100%;"></div>
    <div style="position:absolute;bottom:34px;left:8px;z-index:20;background:rgba(255,255,255,0.92);padding:2px 7px;border-radius:4px;font-size:11px;font-weight:900;color:#4285F4;box-shadow:0 1px 3px rgba(0,0,0,0.2);">G<span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span> <span style="color:#475569;font-weight:600">Maps Live</span></div>
    <a id="openGMapLink" href="https://google.com" target="_blank" style="position:absolute;top:10px;right:10px;z-index:20;background:#fff;color:#0f172a;padding:6px 10px;border-radius:12px;font-size:11px;font-weight:bold;text-decoration:none;box-shadow:0 2px 6px rgba(0,0,0,0.25);">🗺️ Google Maps में खोलें</a>
    <div id="gpsTxt" style="position:absolute;bottom:6px;left:8px;right:8px;background:rgba(15,23,42,0.92);color:#fff;padding:5px 10px;border-radius:8px;font-size:11px;text-align:center;z-index:20;">📍 कापसी, कांकेर, छत्तीसगढ़ (Auto-Live GPS)</div>
  </div>
  `;
  cust = cust.slice(0, mStart) + fullMapHtml + cust.slice(sStart);
}

// 3. सिंगल फुल-स्क्रीन रोड मैप इंजन (बिना बक्से के स्मूथ सड़कें व पिन) लगाना
const oStart = cust.indexOf('let mapZoom = 15');
const sFnStart = cust.indexOf('function selV(');

if (oStart !== -1 && sFnStart !== -1) {
  const smoothMapJS = `let glMap = null, glMarker = null, lastSyncTime = 0;

  function renderSmoothMap(lt, lg) {
    if (!window.maplibregl) return;
    if (!glMap) {
      glMap = new maplibregl.Map({
        container: 'smoothMap',
        style: {
          version: 8,
          sources: {
            'osm-roads': {
              type: 'raster',
              tiles: ['https://openstreetmap.org{z}/{x}/{y}.png', 'https://openstreetmap.org{z}/{x}/{y}.png'],
              tileSize: 256
            }
          },
          layers: [{ id: 'osm-roads-layer', type: 'raster', source: 'osm-roads', minzoom: 0, maxzoom: 19 }]
        },
        center: [lg, lt],
        zoom: 15
      });
      glMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
      glMarker = new maplibregl.Marker({ color: '#EA4335' }).setLngLat([lg, lt]).addTo(glMap);
    } else {
      glMap.setCenter([lg, lt]);
      if (glMarker) glMarker.setLngLat([lg, lt]);
    }
  }

  const cgPlaces = [
    { n: 'कापसी, कांकेर, छत्तीसगढ़', lt: 20.0999, lg: 80.7113 },
    { n: 'पखांजूर, कांकेर, छत्तीसगढ़', lt: 20.0465, lg: 80.7032 },
    { n: 'कांकेर, छत्तीसगढ़', lt: 20.2719, lg: 81.4932 },
    { n: 'रायपुर, छत्तीसगढ़', lt: 21.2514, lg: 81.6296 },
    { n: 'दुर्ग-भिलाई, छत्तीसगढ़', lt: 21.1904, lg: 81.2849 },
    { n: 'बिलासपुर, छत्तीसगढ़', lt: 22.0797, lg: 82.1409 },
    { n: 'जगदलपुर, छत्तीसगढ़', lt: 19.0748, lg: 82.0080 }
  ];
  function getCGName(lt, lg) {
    let best = cgPlaces[0], minD = 9999;
    cgPlaces.forEach(c => { const d = Math.hypot(c.lt - lt, c.lg - lg); if (d < minD) { minD = d; best = c; } });
    return best.n;
  }

  async function refreshLocationAndMap(lt, lg, immediate) {
    lat = lt; lng = lg;
    if (!immediate && Date.now() - lastSyncTime < 3500) return;
    lastSyncTime = Date.now();
    renderSmoothMap(lt, lg);
    document.getElementById('openGMapLink').href = 'https://google.com' + lt + ',' + lg;

    let place = getCGName(lt, lg);
    try {
      const r = await fetch('https://openstreetmap.org' + lt + '&lon=' + lg + '&zoom=14');
      const g = await r.json();
      const a = g.address || {};
      const realName = [a.village || a.town || a.suburb || a.city, a.state_district || a.county, a.state].filter(Boolean).join(', ');
      if (realName) place = realName;
    } catch (e) {}

    const pIn = document.getElementById('pickup');
    if (pIn && document.activeElement !== pIn) pIn.value = place;
    document.getElementById('gpsTxt').innerText = '📍 ' + place + ' (' + lt.toFixed(4) + ', ' + lg.toFixed(4) + ')';
  }

  function openApp(u) {
    curUser = u;
    document.getElementById('gateBox').style.display = 'none';
    document.getElementById('appBox').style.display = 'block';
    document.getElementById('hamBtn').style.display = 'inline';
    document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';
    setTimeout(() => refreshLocationAndMap(lat, lng, true), 150);
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(p => refreshLocationAndMap(p.coords.latitude, p.coords.longitude, false), () => {}, { enableHighAccuracy: true });
      setInterval(() => navigator.geolocation.getCurrentPosition(p => refreshLocationAndMap(p.coords.latitude, p.coords.longitude, false), () => {}), 3500);
    }
  }

  `;
  cust = cust.slice(0, oStart) + smoothMapJS + cust.slice(sFnStart);
}

fs.writeFileSync('public/customer.html', cust);
console.log('✅ बक्सा-बक्सा हट गया और स्मूथ फुल-स्क्रीन रोड मैप + Google Maps बैज सेट हो गया!');
