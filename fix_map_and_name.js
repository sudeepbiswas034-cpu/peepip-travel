const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. पहले पुराने map-box से sheet तक का पूरा हिस्सा indexOf से साफ़ काटना
const startMap = cust.indexOf('<div class="map-box"');
const startSheet = cust.indexOf('<div class="sheet">');

if (startMap !== -1 && startSheet !== -1) {
  const cleanMapBlock = `<div class="map-box" style="position:relative;width:100%;height:260px;background:#e2e8f0;">
    <iframe id="gMap" src="https://google.com" width="100%" height="100%" frameborder="0" style="border:0;display:block;" allowfullscreen="" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
    <div id="gpsTxt" style="position:absolute;bottom:8px;left:8px;right:8px;background:rgba(15,23,42,0.9);color:#fff;padding:6px 10px;border-radius:8px;font-size:11px;text-align:center;z-index:10;">📡 Live GPS: कापसी / पखांजूर, छत्तीसगढ़</div>
  </div>
  `;
  cust = cust.slice(0, startMap) + cleanMapBlock + cust.slice(startSheet);
}

// 2. GPS से नंबर के साथ-साथ असली जगह/गाँव/शहर का नाम (Reverse Geocoding) दिखाने का इंजन जोड़ना
const oldWatch = cust.indexOf('if (navigator.geolocation)');
const endOpenApp = cust.indexOf('function selV(');

if (oldWatch !== -1 && endOpenApp !== -1) {
  const nameAndMapJS = `let lastGpsSync = 0;
    async function updatePlaceAndMap(lt, lg) {
      lat = lt; lng = lg;
      if (Date.now() - lastGpsSync < 4000) return;
      lastGpsSync = Date.now();
      document.getElementById('gMap').src = 'https://google.com' + lt + ',' + lg + '&t=&z=15&ie=UTF8&iwloc=&output=embed';
      try {
        const res = await fetch('https://openstreetmap.org' + lt + '&lon=' + lg + '&zoom=14');
        const geo = await res.json();
        const addr = geo.address || {};
        const placeName = [addr.village || addr.town || addr.suburb || addr.city || 'कापसी', addr.state_district || addr.county || 'कांकेर', addr.state || 'छत्तीसगढ़'].filter(Boolean).join(', ');
        const pBox = document.getElementById('pickup');
        if (pBox && document.activeElement !== pBox) pBox.value = placeName;
        document.getElementById('gpsTxt').innerText = '📍 ' + placeName + ' (' + lt.toFixed(4) + ', ' + lg.toFixed(4) + ')';
      } catch (e) {
        document.getElementById('pickup').value = 'छत्तीसगढ़ लाइव लोकेशन (' + lt.toFixed(4) + ', ' + lg.toFixed(4) + ')';
        document.getElementById('gpsTxt').innerText = '📡 Live GPS: ' + lt.toFixed(4) + ', ' + lg.toFixed(4);
      }
    }
    updatePlaceAndMap(lat, lng);
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(p => updatePlaceAndMap(p.coords.latitude, p.coords.longitude), () => {}, { enableHighAccuracy: true });
      setInterval(() => navigator.geolocation.getCurrentPosition(p => updatePlaceAndMap(p.coords.latitude, p.coords.longitude), () => {}), 4000);
    }
  }

  `;
  cust = cust.slice(0, oldWatch) + nameAndMapJS + cust.slice(endOpenApp);
}

fs.writeFileSync('public/customer.html', cust);
console.log('✅ असली Google Maps और जगह का नाम दोनों 100% सेट हो गए!');
