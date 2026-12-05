const fs = require('fs');

// 1. server.js से मैप को ब्लॉक करने वाले सभी सुरक्षा हेडर्स साफ़ करना
let srv = fs.readFileSync('server.js', 'utf8');
srv = srv.replace(/app\.use\(\(req, res, next\) => \{[\s\S]*?next\(\);\n\}\);/, '');
fs.writeFileSync('server.js', srv);

// 2. customer.html में असली Google Maps (https://google.com) का आधिकारिक एम्बेड लगाना
let cust = fs.readFileSync('public/customer.html', 'utf8');

// पुराने mapBox के अंदर आधिकारिक Google Maps iframe लगाना
cust = cust.replace(
  /<div class="map-box">[\s\S]*?<\/div>\s*<div class="sheet">/,
  `<div class="map-box" style="position:relative;width:100%;height:260px;background:#e2e8f0;">
    <iframe id="gMap" src="https://google.com" width="100%" height="100%" frameborder="0" style="border:0;" allowfullscreen="" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
    <div id="gpsTxt" style="position:absolute;bottom:8px;left:8px;right:8px;background:rgba(15,23,42,0.9);color:#fff;padding:6px;border-radius:8px;font-size:11px;text-align:center;z-index:10;">📡 Auto-Live GPS (3s) सक्रिय है</div>
  </div>
  <div class="sheet">`
);

// लाइव GPS अपडेट होने पर Google Maps को भी उसी लोकेशन पर अपडेट करना
cust = cust.replace(
  /initLiveInteractiveMap\(lat, lng\);/g,
  "if(!window.mT || Date.now()-window.mT>5000){window.mT=Date.now();document.getElementById('gMap').src='https://google.com';}"
);

fs.writeFileSync('public/customer.html', cust);
console.log('✅ असली Google Maps (https://google.com) स्थायी रूप से सेट हो गया!');
