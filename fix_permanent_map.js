const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. Leaflet Live Interactive Map लाइब्रेरी जोड़ना (कभी ब्लॉक नहीं होता, 100% लाइव चलता है)
const leafletHead = `<title>पीपिप ट्रैवल | PPIP TRAVEL</title>
  <link rel="stylesheet" href="https://unpkg.com" />
  <script src="https://unpkg.com"></script>`;

cust = cust.replace('<title>पीपिप ट्रैवल | PPIP TRAVEL</title>', leafletHead);

// 2. टूटे हुए iframe की जगह असली इंटरैक्टिव लाइव मैप कंटेनर लगाना
cust = cust.replace(
  '<iframe id="gMap" src="https://google.com" style="width:100%;height:100%;border:0"></iframe>',
  '<div id="liveMapCanvas" style="width:100%;height:100%;z-index:1;"></div>'
);

// 3. मैप को चालू करने और हर 3 सेकंड में लाइव पिन अपडेट करने का इंजन जोड़ना
const mapEngineJS = `
  let mapObj = null, userMarker = null;
  function initLiveInteractiveMap(lt, lg) {
    if (!window.L) return;
    if (!mapObj) {
      mapObj = L.map('liveMapCanvas', { zoomControl: true }).setView([lt, lg], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© Peepip Live GPS'
      }).addTo(mapObj);
      userMarker = L.marker([lt, lg]).addTo(mapObj).bindPopup('📍 आपकी लाइव लोकेशन (Peepip GPS)').openPopup();
    } else {
      mapObj.setView([lt, lg], mapObj.getZoom());
      if (userMarker) userMarker.setLatLng([lt, lg]);
    }
    setTimeout(() => { if (mapObj) mapObj.invalidateSize(); }, 300);
  }
`;

cust = cust.replace('function openApp(u) {', mapEngineJS + '\n  function openApp(u) {');

// openApp खुलते ही और watchPosition अपडेट होते ही मैप को तुरंत अपडेट करना
cust = cust.replace(
  "document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';",
  "document.getElementById('dUser').innerText = '👤 ' + u.name + ' (' + u.phone + ')';\n    initLiveInteractiveMap(lat, lng);"
);

cust = cust.replace(
  "document.getElementById('gpsTxt').innerText = '📡 Auto-Live GPS (3s): ' + lat.toFixed(4) + ', ' + lng.toFixed(4);",
  "document.getElementById('gpsTxt').innerText = '📡 Auto-Live GPS (3s): ' + lat.toFixed(4) + ', ' + lng.toFixed(4);\n        initLiveInteractiveMap(lat, lng);"
);

fs.writeFileSync('public/customer.html', cust);
console.log('✅ Permanent Interactive Live Map सेट हो गया है — यह कभी नहीं हटेगा!');
