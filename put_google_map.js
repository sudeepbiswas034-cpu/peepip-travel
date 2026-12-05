const fs = require('fs');
let h = fs.readFileSync('public/customer.html', 'utf8');

// 1. डिफ़ॉल्ट मैप को आधिकारिक Google Maps पर सेट करना
h = h.replace(
  /<iframe id="realGoogleMap"[^>]*><\/iframe>/,
  '<iframe id="realGoogleMap" src="https://google.com" style="width:100%;height:100%;border:0;display:block;" loading="lazy"></iframe>'
);

// 2. लाइव GPS और शहर बदलने पर Google Maps अपडेट करना
h = h.replace(
  /function updateGoogleEarthMap\(lat, lng, zoom, label\) \{[\s\S]*?\}/,
  `function updateGoogleEarthMap(lat, lng, zoom, label) {
    document.getElementById('realGoogleMap').src = 'https://google.com' + lat + ',' + lng + '&z=' + zoom + '&output=embed';
    document.getElementById('pickup').value = label;
    document.getElementById('mapStatusText').innerText = '🗺️ Google Maps लाइव: ' + label;
  }`
);

// 3. बुकिंग के समय Google Maps पर पिकअप से ड्रॉप तक का रास्ता दिखाना
h = h.replace(
  /document\.getElementById\('realGoogleMap'\)\.src = 'https:\/\/www\.google\.com\/maps\?saddr=[^;]+;/,
  "document.getElementById('realGoogleMap').src = 'https://google.com' + encodeURIComponent(pVal) + '&daddr=' + encodeURIComponent(dVal + ', Chhattisgarh') + '&output=embed';"
);

fs.writeFileSync('public/customer.html', h);
console.log('Google Maps lag gaya hai');
