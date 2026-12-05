const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. पहले map-box में एक सिंगल स्मूथ Canvas मैप कंटेनर लगाना
const mStart = cust.indexOf('<div class="map-box"');
const sStart = cust.indexOf('<div class="sheet">');

if (mStart !== -1 && sStart !== -1) {
  const canvasMapHtml = `<div class="map-box" style="position:relative;width:100%;height:270px;background:#e5e3df;overflow:hidden;">
    <canvas id="roadCanvas" style="width:100%;height:100%;display:block;"></canvas>
    <div style="position:absolute;top:10px;left:10px;z-index:20;display:flex;flex-direction:column;gap:5px;">
      <button type="button" onclick="changeZoom(1)" style="width:32px;height:32px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;font-size:18px;font-weight:bold;box-shadow:0 2px 5px rgba(0,0,0,0.2);">+</button>
      <button type="button" onclick="changeZoom(-1)" style="width:32px;height:32px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;font-size:18px;font-weight:bold;box-shadow:0 2px 5px rgba(0,0,0,0.2);">−</button>
    </div>
    <div style="position:absolute;bottom:34px;left:8px;z-index:20;background:rgba(255,255,255,0.92);padding:2px 7px;border-radius:4px;font-size:11px;font-weight:900;color:#4285F4;box-shadow:0 1px 3px rgba(0,0,0,0.2);">G<span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span> <span style="color:#475569;font-weight:600">Maps Live</span></div>
    <a id="openGMapLink" href="https://google.com" target="_blank" style="position:absolute;top:10px;right:10px;z-index:20;background:#fff;color:#0f172a;padding:6px 10px;border-radius:12px;font-size:11px;font-weight:bold;text-decoration:none;box-shadow:0 2px 6px rgba(0,0,0,0.25);">🗺️ Google Maps में खोलें</a>
    <div id="gpsTxt" style="position:absolute;bottom:6px;left:8px;right:8px;background:rgba(15,23,42,0.92);color:#fff;padding:5px 10px;border-radius:8px;font-size:11px;text-align:center;z-index:20;">📍 कापसी, कांकेर, छत्तीसगढ़ (Auto-Live GPS)</div>
  </div>
  `;
  cust = cust.slice(0, mStart) + canvasMapHtml + cust.slice(sStart);
}

// 2. Canvas पर बिना किसी जोड़/बक्से के स्मूथ सड़कें, लोकेशन पिन और शहर/गाँव का नाम बनाने वाला कोड लगाना
const oStart = cust.indexOf('let glMap = null');
const sFnStart = cust.indexOf('function selV(');

if (oStart !== -1 && sFnStart !== -1) {
  const canvasMapJS = `let cZoom = 14, lastSyncTime = 0, currentPlaceLabel = 'कापसी, कांकेर, छत्तीसगढ़';

  function drawCanvasRoadMap(lt, lg) {
    const cvs = document.getElementById('roadCanvas');
    if (!cvs) return;
    const W = cvs.width = cvs.offsetWidth || 400;
    const H = cvs.height = cvs.offsetHeight || 270;
    const ctx = cvs.getContext('2d');

    const n = Math.pow(2, cZoom);
    const exactX = (lg + 180) / 360 * n;
    const rad = lt * Math.PI / 180;
    const exactY = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n;

    const tileX = Math.floor(exactX);
    const tileY = Math.floor(exactY);
    const offX = (exactX - tileX) * 256;
    const offY = (exactY - tileY) * 256;

    const centerX = W / 2;
    const centerY = H / 2;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const img = new Image();
        const px = centerX - offX + dx * 256;
        const py = centerY - offY + dy * 256;
        img.onload = () => {
          ctx.drawImage(img, px, py, 256, 256);
          drawCenterPin(ctx, centerX, centerY);
        };
        img.src = '/api/map-tile/' + cZoom + '/' + (tileX + dx) + '/' + (tileY + dy);
      }
    }
    drawCenterPin(ctx, centerX, centerY);
  }

  function drawCenterPin(ctx, cx, cy) {
    // नीला GPS रडार घेरा
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.25)';
    ctx.fill();

    // लाल Google Map पिन
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#EA4335';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy - 12, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // पिन के ऊपर जगह का नाम बैज
    const shortName = currentPlaceLabel.split(',')[0];
    ctx.font = 'bold 12px sans-serif';
    const tw = ctx.measureText(shortName).width + 16;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - tw / 2, cy - 44, tw, 20);
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'center';
    ctx.fillText(shortName, cx, cy - 30);
  }

  function changeZoom(d) {
    cZoom = Math.min(17, Math.max(11, cZoom + d));
    drawCanvasRoadMap(lat, lng);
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
    document.getElementById('openGMapLink').href = 'https://google.com' + lt + ',' + lg;

    let place = getCGName(lt, lg);
    try {
      const r = await fetch('https://openstreetmap.org' + lt + '&lon=' + lg + '&zoom=14');
      const g = await r.json();
      const a = g.address || {};
      const realName = [a.village || a.town || a.suburb || a.city, a.state_district || a.county, a.state].filter(Boolean).join(', ');
      if (realName) place = realName;
    } catch (e) {}

    currentPlaceLabel = place;
    const pIn = document.getElementById('pickup');
    if (pIn && document.activeElement !== pIn) pIn.value = place;
    document.getElementById('gpsTxt').innerText = '📍 ' + place + ' (' + lt.toFixed(4) + ', ' + lg.toFixed(4) + ')';
    drawCanvasRoadMap(lt, lg);
  }

  function openApp(u) {
    curUser = u;
    document.getElementById('gateBox').style.display = 'none';
    document.getElementById('appBox').style.display = 'block';
    document.getElementById('hamBtn').style.display = 'inline';
    document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';
    setTimeout(() => refreshLocationAndMap(lat, lng, true), 100);
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(p => refreshLocationAndMap(p.coords.latitude, p.coords.longitude, false), () => {}, { enableHighAccuracy: true });
      setInterval(() => navigator.geolocation.getCurrentPosition(p => refreshLocationAndMap(p.coords.latitude, p.coords.longitude, false), () => {}), 3500);
    }
  }

  `;
  cust = cust.slice(0, oStart) + canvasMapJS + cust.slice(sFnStart);
}

fs.writeFileSync('public/customer.html', cust);
console.log('✅ 100% Self-Hosted Smooth Road Canvas Map सेट हो गया!');
