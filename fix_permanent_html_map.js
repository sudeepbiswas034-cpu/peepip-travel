const fs = require('fs');

// 1. Update public/customer.html directly: replace osmLiveFrame with peepipLeafletMap & add ?v=99 cache buster
let html = fs.readFileSync('public/customer.html', 'utf8');

html = html.replace(
    /<iframe[^>]*id="osmLiveFrame"[^>]*><\/iframe>/gi,
    '<div id="peepipLeafletMap" style="width:100%;height:100%;position:absolute;top:0;left:0;z-index:1;"></div>'
);

html = html.replace(
    /\/live_leaflet_map\.js(\?v=[0-9]+)?/g,
    '/live_leaflet_map.js?v=99'
);

// Ensure Service Worker unregisters old cache so latest map loads immediately
const swClearScript = `<script>if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(r=>r.forEach(reg=>reg.unregister()));}</script>\n</body>`;
if (!html.includes('getRegistrations')) {
    html = html.replace('</body>', swClearScript);
}

fs.writeFileSync('public/customer.html', html, 'utf8');
console.log('✅ customer.html mein direct peepipLeafletMap aur cache-buster (?v=99) lag gaya!');

// 2. Also update public/control.html with ?v=99
if (fs.existsSync('public/control.html')) {
    let ctrl = fs.readFileSync('public/control.html', 'utf8');
    ctrl = ctrl.replace(/\/live_leaflet_map\.js(\?v=[0-9]+)?/g, '/live_leaflet_map.js?v=99');
    fs.writeFileSync('public/control.html', ctrl, 'utf8');
    console.log('✅ control.html mein bhi ?v=99 update ho gaya!');
}

// 3. Update public/live_leaflet_map.js so it works directly on #peepipLeafletMap without needing osmLiveFrame
let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');
mapJs = mapJs.replace(
    "const frame = document.getElementById('osmLiveFrame');",
    "const frame = document.getElementById('osmLiveFrame'); const existingDiv = document.getElementById('peepipLeafletMap'); if (existingDiv) { if (existingDiv.parentElement) { existingDiv.parentElement.style.height = '54vh'; existingDiv.parentElement.style.minHeight = '350px'; } mapTarget = 'peepipLeafletMap'; }"
);
fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
console.log('✅ live_leaflet_map.js ab direct #peepipLeafletMap par chalega!');
