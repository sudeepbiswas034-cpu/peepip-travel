const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. Google Maps जैसा पूरा टच-इंटरैक्टिव UI (Satellite/Map बटन, My Location बटन, Zoom +/-) लगाना
const mStart = cust.indexOf('<div class="map-box"');
const sStart = cust.indexOf('<div class="sheet">');

if (mStart !== -1 && sStart !== -1) {
  const dittoMapHTML = `<div class="map-box" style="position:relative;width:100%;height:290px;background:#e5e3df;overflow:hidden;touch-action:none;">
    <canvas id="roadCanvas" style="width:100%;height:100%;display:block;cursor:grab;"></canvas>

    <!-- ऊपर बाएँ: Map / Satellite स्विच (डिक्टो Google Maps जैसा) -->
    <div style="position:absolute;top:10px;left:10px;z-index:25;display:flex;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.25);font-size:12px;font-weight:bold;">
      <button id="btnMapMode" type="button" onclick="setMapLayer('road')" style="border:none;padding:7px 11px;background:#0f172a;color:#fff;cursor:pointer;">Map</button>
      <button id="btnSatMode" type="button" onclick="setMapLayer('sat')" style="border:none;padding:7px 11px;background:#fff;color:#0f172a;cursor:pointer;">Satellite</button>
    </div>

    <!-- ऊपर दाएँ: Google Maps में खोलें -->
    <a id="openGMapLink" href="https://google.com" target="_blank" style="position:absolute;top:10px;right:10px;z-index:25;background:#fff;color:#0f172a;padding:7px 10px;border-radius:8px;font-size:11px;font-weight:bold;text-decoration:none;box-shadow:0 2px 6px rgba(0,0,0,0.25);">🗺️ Open App</a>

    <!-- नीचे दाएँ: Google Maps जैसा My Location (🎯) और + / - ज़ूम कंट्रोल -->
    <div style="position:absolute;bottom:38px;right:10px;z-index:25;display:flex;flex-direction:column;gap:6px;align-items:center;">
      <button type="button" onclick="recenterMyGPS()" title="My Location" style="width:36px;height:36px;background:#fff;color:#1a73e8;border:none;border-radius:50%;font-size:18px;font-weight:bold;box-shadow:0 2px 6px rgba(0,0,0,0.3);cursor:pointer;">🎯</button>
      <div style="display:flex;flex-direction:column;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.3);">
        <button type="button" onclick="changeZoom(1)" style="width:36px;height:34px;background:#fff;border:none;border-bottom:1px solid #e2e8f0;font-size:20px;font-weight:bold;color:#334155;">+</button>
        <button type="button" onclick="changeZoom(-1)" style="width:36px;height:34px;background:#fff;border:none;font-size:20px;font-weight:bold;color:#334155;">−</button>
      </div>
    </div>

    <!-- Google Maps वाटरमार्क व लाइव पता पट्टी -->
    <div style="position:absolute;bottom:36px;left:10px;z-index:20;background:rgba(255,255,255,0.92);padding:2px 7px;border-radius:4px;font-size:12px;font-weight:900;color:#4285F4;box-shadow:0 1px 3px rgba(0,0,0,0.2);">G<span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span></div>
    <div id="gpsTxt" style="position:absolute;bottom:6px;left:8px;right:8px;background:rgba(15,23,42,0.92);color:#fff;padding:5px 10px;border-radius:8px;font-size:11px;text-align:center;z-index:20;">📍 कापसी, कांकेर, छत्तीसगढ़ (Auto-Live GPS)</div>
  </div>
  `;
  cust = cust.slice(0, mStart) + dittoMapHTML + cust.slice(sStart);
}

// 2. उंगली से हिलाने (Touch Drag), Satellite मोड, और बिना CORS रुकावट के मैप रेंडरिंग इंजन
const idxStart = cust.indexOf('let cZoom = 14');
const idxEnd = cust.indexOf('const cgPlaces =');

if (idxStart !== -1 && idxEnd !== -1) {
  const dittoEngineJS = `let cZoom = 15, mapLayer = 'road', lastSyncTime = 0, currentPlaceLabel = 'कापसी, कांकेर, छत्तीसगढ़';
  let viewLat = 20.0999, viewLng = 80.7113, isDragging = false, dragStartX = 0, dragStartY = 0, touchBound = false;

  function setMapLayer(mode) {
    mapLayer = mode;
    document.getElementById('btnMapMode').style.background = mode === 'road' ? '#0f172a' : '#fff';
    document.getElementById('btnMapMode').style.color = mode === 'road' ? '#fff' : '#0f172a';
    document.getElementById('btnSatMode').style.background = mode === 'sat' ? '#0f172a' : '#fff';
    document.getElementById('btnSatMode').style.color = mode === 'sat' ? '#fff' : '#0f172a';
    drawCanvasRoadMap(viewLat, viewLng);
  }

  function recenterMyGPS() {
    viewLat = lat; viewLng = lng;
    refreshLocationAndMap(lat, lng, true);
  }

  function bindTouchPan(cvs) {
    if (touchBound) return;
    touchBound = true;
    const onDown = (x, y) => { isDragging = true; dragStartX = x; dragStartY = y; };
    const onMove = (x, y) => {
      if (!isDragging) return;
      const dx = x - dragStartX, dy = y - dragStartY;
      dragStartX = x; dragStartY = y;
      const scale = 360 / (256 * Math.pow(2, cZoom));
      viewLng -= dx * scale;
      viewLat += dy * scale * Math.cos(viewLat * Math.PI / 180);
      drawCanvasRoadMap(viewLat, viewLng);
    };
    const onUp = () => {
      if (isDragging) {
        isDragging = false;
        refreshLocationAndMap(viewLat, viewLng, true);
      }
    };
    cvs.addEventListener('touchstart', e => { if (e.touches[0]) onDown(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    cvs.addEventListener('touchmove', e => { if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    cvs.addEventListener('touchend', onUp);
    cvs.addEventListener('mousedown', e => onDown(e.clientX, e.clientY));
    window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', onUp);
  }

  function drawCanvasRoadMap(lt, lg) {
    viewLat = lt; viewLng = lg;
    const cvs = document.getElementById('roadCanvas');
    if (!cvs) return;
    bindTouchPan(cvs);
    const W = cvs.width = cvs.offsetWidth || 400;
    const H = cvs.height = cvs.offsetHeight || 290;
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
        const tx = tileX + dx;
        const ty = tileY + dy;
        const px = centerX - offX + dx * 256;
        const py = centerY - offY + dy * 256;

        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, px, py, 256, 256);
          drawCenterPin(ctx, centerX, centerY);
        };
        if (mapLayer === 'sat') {
          img.src = 'https://arcgisonline.com' + cZoom + '/' + ty + '/' + tx;
        } else {
          img.src = 'https://cartocdn.com' + cZoom + '/' + tx + '/' + ty + '.png';
        }
      }
    }
    drawCenterPin(ctx, centerX, centerY);
  }

  function drawCenterPin(ctx, cx, cy) {
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(26, 115, 232, 0.25)'; ctx.fill();

    ctx.beginPath(); ctx.arc(cx, cy - 12, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#EA4335'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();

    ctx.beginPath(); ctx.arc(cx, cy - 12, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();

    const shortName = currentPlaceLabel.split(',')[0];
    ctx.font = 'bold 12px sans-serif';
    const tw = ctx.measureText(shortName).width + 16;
    ctx.fillStyle = '#0f172a'; ctx.fillRect(cx - tw / 2, cy - 44, tw, 20);
    ctx.fillStyle = '#facc15'; ctx.textAlign = 'center';
    ctx.fillText(shortName, cx, cy - 30);
  }

  function changeZoom(d) {
    cZoom = Math.min(18, Math.max(10, cZoom + d));
    drawCanvasRoadMap(viewLat, viewLng);
  }

  `;
  cust = cust.slice(0, idxStart) + dittoEngineJS + cust.slice(idxEnd);
  fs.writeFileSync('public/customer.html', cust);
  console.log('✅ डिक्टो Google Maps जैसा टच-इंटरैक्टिव ऑपरेटिंग सिस्टम (Map + Satellite + Drag + Zoom) सेट हो गया!');
}
