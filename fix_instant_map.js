const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. पहले map-box को 100% Self-Contained Live Map Container से बदलें
const mStart = cust.indexOf('<div class="map-box"');
const sStart = cust.indexOf('<div class="sheet">');

if (mStart !== -1 && sStart !== -1) {
  const selfMapHtml = `<div class="map-box" style="position:relative;width:100%;height:260px;background:#dbeafe;overflow:hidden;">
    <div id="tileGrid" style="position:absolute;top:0;left:0;width:100%;height:100%;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(2,1fr);"></div>
    <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-100%);z-index:20;text-align:center;pointer-events:none;">
      <div id="pinLabel" style="background:#0f172a;color:#facc15;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:10px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.4);margin-bottom:2px;">📍 कापसी, कांकेर</div>
      <div style="font-size:30px;line-height:1;">📍</div>
    </div>
    <div style="position:absolute;top:10px;left:10px;z-index:30;display:flex;flex-direction:column;gap:4px;">
      <button type="button" onclick="zoomMap(1)" style="width:32px;height:32px;background:#fff;border:1px solid #94a3b8;border-radius:8px;font-size:18px;font-weight:bold;box-shadow:0 2px 5px rgba(0,0,0,0.2);">+</button>
      <button type="button" onclick="zoomMap(-1)" style="width:32px;height:32px;background:#fff;border:1px solid #94a3b8;border-radius:8px;font-size:18px;font-weight:bold;box-shadow:0 2px 5px rgba(0,0,0,0.2);">−</button>
    </div>
    <a id="openGMapLink" href="https://google.com" target="_blank" style="position:absolute;top:10px;right:10px;z-index:30;background:#fff;color:#0f172a;padding:6px 10px;border-radius:12px;font-size:11px;font-weight:bold;text-decoration:none;box-shadow:0 2px 6px rgba(0,0,0,0.3);">🗺️ Google Maps में खोलें</a>
    <div id="gpsTxt" style="position:absolute;bottom:8px;left:8px;right:8px;background:rgba(15,23,42,0.92);color:#fff;padding:6px 10px;border-radius:8px;font-size:11px;text-align:center;z-index:30;">📍 कापसी, कांकेर, छत्तीसगढ़ (Auto-Live GPS)</div>
  </div>
  `;
  cust = cust.slice(0, mStart) + selfMapHtml + cust.slice(sStart);
}

// 2. openApp से selV तक का पूरा GPS + Google Map Tile Renderer + Place Name कोड साफ़ लिखना
const oStart = cust.indexOf('function openApp(u)');
const sFnStart = cust.indexOf('function selV(');

if (oStart !== -1 && sFnStart !== -1) {
  const newOpenApp = `let mapZoom = 15, lastSyncTime = 0;
  function latLngToTile(lt, lg, z) {
    const n = Math.pow(2, z);
    const x = Math.floor((lg + 180) / 360 * n);
    const rad = lt * Math.PI / 180;
    const y = Math.floor((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n);
    return { x, y };
  }

  function renderGoogleTiles(lt, lg) {
    const grid = document.getElementById('tileGrid');
    if (!grid) return;
    const center = latLngToTile(lt, lg, mapZoom);
    let html = '';
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = center.x + dx;
        const ty = center.y + dy;
        html += '<img src="https://google.com' + tx + '&y=' + ty + '&z=' + mapZoom + '" style="width:100%;height:100%;object-fit:cover;display:block;">';
      }
    }
    grid.innerHTML = html;
  }

  function zoomMap(delta) {
    mapZoom = Math.min(18, Math.max(11, mapZoom + delta));
    renderGoogleTiles(lat, lng);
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
    renderGoogleTiles(lt, lg);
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
    document.getElementById('pinLabel').innerText = '📍 ' + place.split(',')[0];
    document.getElementById('gpsTxt').innerText = '📍 ' + place + ' (' + lt.toFixed(4) + ', ' + lg.toFixed(4) + ')';
  }

  function openApp(u) {
    curUser = u;
    document.getElementById('gateBox').style.display = 'none';
    document.getElementById('appBox').style.display = 'block';
    document.getElementById('hamBtn').style.display = 'inline';
    document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';
    refreshLocationAndMap(lat, lng, true);
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(p => refreshLocationAndMap(p.coords.latitude, p.coords.longitude, false), () => {}, { enableHighAccuracy: true });
      setInterval(() => navigator.geolocation.getCurrentPosition(p => refreshLocationAndMap(p.coords.latitude, p.coords.longitude, false), () => {}), 3500);
    }
  }

  `;
  cust = cust.slice(0, oStart) + newOpenApp + cust.slice(sFnStart);
}

fs.writeFileSync('public/customer.html', cust);
console.log('✅ 100% Instant Google Map Tile Grid + Real Place Name तैयार!');
