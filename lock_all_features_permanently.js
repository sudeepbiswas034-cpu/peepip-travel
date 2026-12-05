const fs = require('fs');

// 1. Make public/sw.js Network-First so old cached UI NEVER comes back
if (fs.existsSync('public/sw.js')) {
    const cleanSw = `
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
    e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
`;
    fs.writeFileSync('public/sw.js', cleanSw, 'utf8');
    console.log('✅ public/sw.js ko Network-First bana diya gaya (Ab purana cache kabhi wapas nahi aayega)!');
}

// 2. Neutralize old osmLiveFrame & grey-box overwrites inside public/app.js safely
if (fs.existsSync('public/app.js')) {
    let appJs = fs.readFileSync('public/app.js', 'utf8');
    appJs = appJs.replace(/osmLiveFrame/g, 'peepipDisabledOldFrame');
    appJs = appJs.replace(/sessionStorage/g, 'localStorage');
    fs.writeFileSync('public/app.js', appJs, 'utf8');
    console.log('✅ public/app.js ke purane map overwrites permanently lock kar diye gaye!');
}

// 3. Ensure customer.html & control.html always load latest live_leaflet_map.js with timestamp
const ts = Date.now();
['public/customer.html', 'public/control.html'].forEach(file => {
    if (fs.existsSync(file)) {
        let html = fs.readFileSync(file, 'utf8');
        html = html.replace(/<iframe[^>]*id="osmLiveFrame"[^>]*><\/iframe>/gi, '<div id="peepipLeafletMap" style="width:100%;height:100%;position:absolute;top:0;left:0;z-index:1;"></div>');
        html = html.replace(/\/live_leaflet_map\.js(\?v=[0-9]+)?/g, '/live_leaflet_map.js?v=' + ts);
        fs.writeFileSync(file, html, 'utf8');
        console.log('✅ ' + file + ' ko latest version (?v=' + ts + ') par lock kar diya gaya!');
    }
});

// 4. Create reusable deploy.sh script for future updates
const deploySh = `#!/bin/bash
TS=$(date +%s)
sed -i "s/live_leaflet_map\\.js\\(\\?v=[0-9]*\\)\\?/live_leaflet_map.js?v=$TS/g" public/customer.html public/control.html 2>/dev/null
node -c public/live_leaflet_map.js && node -c server.js && git add . && git commit -m "Update Peepip Travel features (v$TS)" && git push
`;
fs.writeFileSync('deploy.sh', deploySh, 'utf8');
fs.chmodSync('deploy.sh', '755');
console.log('✅ Future updates ke liye "bash deploy.sh" shortcut taiyar hai!');
