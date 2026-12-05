const fs = require('fs');
let h = fs.readFileSync('public/customer.html', 'utf8');

const base = "https://google.com" + "/maps";

h = h.replace(
  /<iframe id="realGoogleMap"[^>]*><\/iframe>/,
  '<iframe id="realGoogleMap" src="' + base + '?q=20.0999,80.7113&z=15&output=embed" style="width:100%;height:100%;border:0;display:block;" loading="lazy"></iframe>'
);

h = h.replace(
  /document\.getElementById\('realGoogleMap'\)\.src = [^;]+;/g,
  "document.getElementById('realGoogleMap').src = '" + base + "?q=' + lat + ',' + lng + '&z=' + zoom + '&output=embed';"
);

fs.writeFileSync('public/customer.html', h);
console.log('Safe Google Maps URL lag gaya');
