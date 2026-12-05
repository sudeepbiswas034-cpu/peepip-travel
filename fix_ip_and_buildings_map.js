const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. map-box को 100% गारंटीशुदा हाई-डिटेल रोड व बिल्डिंग मैप व्यूअर से बदलना
const mStart = cust.indexOf('<div class="map-box"');
const sStart = cust.indexOf('<div class="sheet">');

if (mStart !== -1 && sStart !== -1) {
  const realBuildingMapHTML = `<div class="map-box" style="position:relative;width:100%;height:290px;background:#e5e3df;overflow:hidden;">
    <img id="streetBuildingMap" src="https://yandex.ru" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.onerror=null;this.src='https://openstreetmap.de';">

    <!-- ऊपर बाएँ: Map / Satellite स्विच -->
    <div style="position:absolute;top:10px;left:10px;z-index:25;display:flex;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.25);font-size:12px;font-weight:bold;">
      <button id="btnMapMode" type="button" onclick="switchMapType('map')" style="border:none;padding:7px 11px;background:#0f172a;color:#fff;cursor:pointer;">Map</button>
      <button id="btnSatMode" type="button" onclick="switchMapType('sat,skl')" style="border:none;padding:7px 11px;background:#fff;color:#0f172a;cursor:pointer;">Satellite</button>
    </div>

    <!-- ऊपर दाएँ: Google Maps ऐप में खोलें -->
    <a id="openGMapLink" href="https://google.com" target="_blank" style="position:absolute;top:10px;right:10px;z-index:25;background:#fff;color:#0f172a;padding:7px 10px;border-radius:8px;font-size:11px;font-weight:bold;text-decoration:none;box-shadow:0 2px 6px rgba(0,0,0,0.25);">🗺️ Google Maps</a>

    <!-- नीचे दाएँ: My Location (🎯) और + / - ज़ूम -->
    <div style="position:absolute;bottom:38px;right:10px;z-index:25;display:flex;flex-direction:column;gap:6px;align-items:center;">
      <button type="button" onclick="detectIpAndGps(true)" title="My Location" style="width:36px;height:36px;background:#fff;color:#1a73e8;border:none;border-radius:50%;font-size:18px;font-weight:bold;box-shadow:0 2px 6px rgba(0,0,0,0.3);cursor:pointer;">🎯</button>
      <div style="display:flex;flex-direction:column;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.3);">
        <button type="button" onclick="zoomStreetMap(1)" style="width:36px;height:34px;background:#fff;border:none;border-bottom:1px solid #e2e8f0;font-size:20px;font-weight:bold;color:#334155;">+</button>
        <button type="button" onclick="zoomStreetMap(-1)" style="width:36px;height:34px;background:#fff;border:none;font-size:20px;font-weight:bold;color:#334155;">−</button>
      </div>
    </div>

    <!-- Google Maps बैज व IP/GPS लाइव पता -->
    <div style="position:absolute;bottom:36px;left:10px;z-index:20;background:rgba(255,255,255,0.92);padding:2px 7px;border-radius:4px;font-size:12px;font-weight:900;color:#4285F4;box-shadow:0 1px 3px rgba(0,0,0,0.2);">G<span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span></div>
    <div id="gpsTxt" style="position:absolute;bottom:6px;left:8px;right:8px;background:rgba(15,23,42,0.92);color:#fff;padding:5px 10px;border-radius:8px;font-size:11px;text-align:center;z-index:20;">📡 IP + GPS लोकेशन लोड हो रही है...</div>
  </div>
  `;
  cust = cust.slice(0, mStart) + realBuildingMapHTML + cust.slice(sStart);
}

// 2. IP Address + GPS लोकेशन डिटेक्शन और घर/सड़क मैप अपडेट इंजन लगाना
const oStart = cust.indexOf('let cZoom =');
const sFnStart = cust.indexOf('function selV(');

if (oStart !== -1 && sFnStart !== -1) {
  const ipGpsEngineJS = `let mZoom = 16, mLayer = 'map', userIp = '';

  function updateStreetImage(lt, lg) {
    lat = lt; lng = lg;
    const imgEl = document.getElementById('streetBuildingMap');
    if (imgEl) {
      imgEl.src = 'https://yandex.ru' + lg + ',' + lt + '&z=' + mZoom + '&l=' + mLayer + '&size=450,300&pt=' + lg + ',' + lt + ',pm2rdm';
    }
    const linkEl = document.getElementById('openGMapLink');
    if (linkEl) linkEl.href = 'https://google.com' + lt + ',' + lg;
  }

  function switchMapType(t) {
    mLayer = t;
    document.getElementById('btnMapMode').style.background = t === 'map' ? '#0f172a' : '#fff';
    document.getElementById('btnMapMode').style.color = t === 'map' ? '#fff' : '#0f172a';
    document.getElementById('btnSatMode').style.background = t !== 'map' ? '#0f172a' : '#fff';
    document.getElementById('btnSatMode').style.color = t !== 'map' ? '#fff' : '#0f172a';
    updateStreetImage(lat, lng);
  }

  function zoomStreetMap(d) {
    mZoom = Math.min(18, Math.max(10, mZoom + d));
    updateStreetImage(lat, lng);
  }

  async function resolveAddress(lt, lg, sourceTag) {
    updateStreetImage(lt, lg);
    let place = 'कापसी, कांकेर, छत्तीसगढ़';
    try {
      const r = await fetch('https://openstreetmap.org' + lt + '&lon=' + lg + '&zoom=18');
      const g = await r.json();
      if (g && g.display_name) {
        place = g.display_name.split(',').slice(0, 4).join(', ');
      }
    } catch (e) {}
    const pIn = document.getElementById('pickup');
    if (pIn && document.activeElement !== pIn) pIn.value = place;
    document.getElementById('gpsTxt').innerText = '📍 [' + sourceTag + (userIp ? ' | IP:' + userIp : '') + '] ' + place;
  }

  async function detectIpAndGps(forceGps) {
    // 1. पहले IP Address से तुरंत लोकेशन और शहर पकड़ना
    try {
      const ipRes = await fetch('https://ipwho.is');
      const ipData = await ipRes.json();
      if (ipData && ipData.success) {
        userIp = ipData.ip || '';
        if (!forceGps && ipData.latitude && ipData.longitude) {
          resolveAddress(ipData.latitude, ipData.longitude, 'IP Location');
        }
      }
    } catch (e) {}

    // 2. फिर सटीक GPS से घर/सड़क तक पिन सेट करना
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        p => resolveAddress(p.coords.latitude, p.coords.longitude, 'Exact GPS'),
        () => resolveAddress(lat, lng, 'CG Live'),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      resolveAddress(lat, lng, 'CG Live');
    }
  }

  function openApp(u) {
    curUser = u;
    document.getElementById('gateBox').style.display = 'none';
    document.getElementById('appBox').style.display = 'block';
    document.getElementById('hamBtn').style.display = 'inline';
    document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';
    detectIpAndGps(false);
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(p => resolveAddress(p.coords.latitude, p.coords.longitude, 'Live GPS'), () => {}, { enableHighAccuracy: true });
    }
  }

  `;
  cust = cust.slice(0, oStart) + ipGpsEngineJS + cust.slice(sFnStart);
  fs.writeFileSync('public/customer.html', cust);
  console.log('✅ IP Address + Exact GPS + High-Detail Road & Building Map सेट हो गया!');
}
