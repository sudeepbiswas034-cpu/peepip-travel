const fs = require('fs');

// 1. customer.html में असली Google Earth Live सैटेलाइट मैप लगाना
let cust = fs.readFileSync('public/customer.html', 'utf8');
cust = cust.replace(
  /<div id="earthMap"[^>]*><\/div>/,
  '<iframe id="earthMap" src="https://google.com" style="height:290px; width:100%; border-radius:10px; border:2px solid #0284c7;" allowfullscreen loading="lazy"></iframe>'
);
cust = cust.replace(
  /function flyToCity\(lat, lng, name\) \{[\s\S]*?\}/,
  `function flyToCity(lat, lng, name) {
    document.getElementById('earthMap').src = \`https://google.com{lat},\${lng}&t=k&z=15&ie=UTF8&iwloc=&output=embed\`;
    document.getElementById('gpsCoordsText').innerText = \`🛰️ Google Earth लाइव: \${name}, छत्तीसगढ़\`;
  }`
);
cust = cust.replace(
  /function startLiveTracking\(\) \{[\s\S]*?startLiveTracking\(\);/,
  `function startLiveTracking() {
    if (!navigator.geolocation) return alert('GPS उपलब्ध नहीं है');
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude, longitude } = pos.coords;
      document.getElementById('earthMap').src = \`https://google.com{latitude},\${longitude}&t=k&z=17&ie=UTF8&iwloc=&output=embed\`;
      document.getElementById('gpsCoordsText').innerText = \`📡 लाइव GPS सक्रिय: \${latitude.toFixed(5)}, \${longitude.toFixed(5)} (CG)\`;
    }, () => {}, { enableHighAccuracy: true });
  }`
);
fs.writeFileSync('public/customer.html', cust);

// 2. control.html (ड्राइवर + एडमिन) में भी असली Google Earth Live सैटेलाइट मैप लगाना
let ctrl = fs.readFileSync('public/control.html', 'utf8');
ctrl = ctrl.replace(
  /<div id="controlMap"[^>]*><\/div>/,
  '<iframe id="controlMap" src="https://google.com" style="height:250px; width:100%; border-radius:10px; border:2px solid #0f172a;" allowfullscreen loading="lazy"></iframe>'
);
fs.writeFileSync('public/control.html', ctrl);
console.log('✅ Google Earth Live Satellite Map सेट हो गया!');
