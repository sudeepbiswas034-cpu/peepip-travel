const fs = require('fs');

let html = fs.readFileSync('public/customer.html', 'utf8');

// 1. Ensure Leaflet CSS & JS are present in <head>
if (!html.includes('leaflet.css')) {
    html = html.replace('</head>', '<link rel="stylesheet" href="https://unpkg.com" />\n<script src="https://unpkg.com"></script>\n</head>');
}

// 2. Make parent map container height 340px so map is big & clear
html = html.replace('height:280px;background:#e2e8f0;', 'height:340px;background:#dbeafe;');

// 3. Inject 100% Self-Contained Direct Google-Style Leaflet Map Engine right before </body>
const directMapScript = `
<script id="peepipDirectMapEngine">
(function() {
    function bootPeepipMap() {
        const box = document.getElementById('peepipLeafletMap');
        if (!box || !window.L) {
            setTimeout(bootPeepipMap, 300);
            return;
        }
        if (box._leaflet_id) return; // Already loaded

        const defaultLat = 19.9145; // Kapsi, Kanker, Chhattisgarh
        const defaultLng = 80.7511;

        const map = L.map('peepipLeafletMap', { zoomControl: true }).setView([defaultLat, defaultLng], 15);
        window._peepipMap = map;

        // Google Maps Hindi+English Street & Satellite Layers
        const gStreet = L.tileLayer('https://google.com{x}&y={y}&z={z}', { maxZoom: 20 });
        const gSat = L.tileLayer('https://google.com{x}&y={y}&z={z}', { maxZoom: 20 });
        gStreet.addTo(map);
        L.control.layers({ "🗺️ Map": gStreet, "🛰️ Satellite": gSat }, null, { position: 'topleft' }).addTo(map);

        const blueIcon = L.divIcon({
            className: '',
            html: '<div class="gmap-blue-dot"></div>',
            iconSize: new Array(24, 24),
            iconAnchor: [12, 12]
        });

        let userPin = null;
        let curLat = defaultLat, curLng = defaultLng;
        let firstZoom = true;

        function setPin(lat, lng, msg) {
            curLat = lat; curLng = lng;
            if (!userPin) {
                userPin = L.marker([lat, lng], { icon: blueIcon, draggable: true }).addTo(map).bindPopup('<b>' + msg + '</b>');
                userPin.on('dragend', function(e) {
                    const p = e.target.getLatLng();
                    setPin(p.lat, p.lng, 'Selected Pin');
                });
            } else {
                userPin.setLatLng([lat, lng]);
            }
            if (firstZoom) {
                map.setView([lat, lng], 15);
                firstZoom = false;
            }
            const gTxt = document.getElementById('gpsTxt');
            if (gTxt) gTxt.innerText = '📍 ' + msg + ' (' + lat.toFixed(4) + ', ' + lng.toFixed(4) + ')';
        }

        window.detectIpAndGps = function(recenter) {
            if (!navigator.geolocation) {
                setPin(defaultLat, defaultLng, 'कापसी, कांकेर, छत्तीसगढ़');
                return;
            }
            navigator.geolocation.getCurrentPosition(
                function(pos) {
                    if (recenter) firstZoom = true;
                    setPin(pos.coords.latitude, pos.coords.longitude, 'Live GPS Active');
                },
                function() {
                    if (!userPin) setPin(defaultLat, defaultLng, 'कापसी, कांकेर (मैप पर टैप करें)');
                },
                { enableHighAccuracy: false, timeout: 8000, maximumAge: 5000 }
            );
        };

        // Tap anywhere on map to drop pin, calculate KM/fare & book directly
        let tapPin = null, tapLine = null;
        map.on('click', async function(e) {
            const dLat = e.latlng.lat, dLng = e.latlng.lng;
            if (tapPin) map.removeLayer(tapPin);
            tapPin = L.marker([dLat, dLng]).addTo(map).bindPopup('⏳ दूरी निकाल रहे हैं...').openPopup();

            let place = dLat.toFixed(4) + ', ' + dLng.toFixed(4);
            try {
                const g = await fetch('https://openstreetmap.org' + dLat + '&lon=' + dLng + '&accept-language=hi,en').then(r => r.json());
                if (g && g.display_name) place = g.display_name.split(',').slice(0, 3).join(', ');
            } catch (err) {}

            const dInp = document.getElementById('drop');
            if (dInp) dInp.value = place;

            let km = 1, mins = 4, coords = [[curLat, curLng], [dLat, dLng]];
            try {
                const r = await fetch('https://project-osrm.org' + curLng + ',' + curLat + ';' + dLng + ',' + dLat + '?overview=full&geometries=geojson').then(res => res.json());
                if (r && r.routes && r.routes[0]) {
                    km = Math.max(1, +(r.routes[0].distance / 1000).toFixed(1));
                    mins = Math.max(2, Math.round(r.routes[0].duration / 60));
                    coords = r.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
                }
            } catch (err) {}

            window.lastCalculatedKm = km;
            if (tapLine) map.removeLayer(tapLine);
            tapLine = L.polyline(coords, { color: '#1a73e8', weight: 6, opacity: 0.9 }).addTo(map);

            const bikeF = window.calculatePeepipFare ? window.calculatePeepipFare('bike', km, 1) : 55;
            tapPin.setPopupContent(
                '<div style="text-align:center;min-width:170px;">' +
                '<div style="font-weight:bold;font-size:13px;">🏁 ' + place + '</div>' +
                '<div style="color:#1d4ed8;font-weight:bold;font-size:12px;margin:4px 0;">🛣️ ' + km + ' km (~' + mins + ' min) • Bike ₹' + bikeF + '</div>' +
                '<button type="button" onclick="window.bookFromMapTap()" style="width:100%;padding:7px;background:#0f172a;color:#facc15;border:none;border-radius:7px;font-weight:bold;cursor:pointer;">🚀 यहाँ की राइड बुक करें</button>' +
                '</div>'
            ).openPopup();
        });

        // Fix grey screen whenever appBox opens
        const appBox = document.getElementById('appBox');
        if (appBox) {
            new MutationObserver(function() {
                if (appBox.style.display !== 'none') {
                    setTimeout(function() {
                        map.invalidateSize();
                        if (userPin) map.setView(userPin.getLatLng(), 15);
                    }, 150);
                }
            }).observe(appBox, { attributes: true, attributeFilter: ['style'] });
        }

        setInterval(function() { map.invalidateSize(); }, 1000);
        window.detectIpAndGps(true);
        setInterval(function() { window.detectIpAndGps(false); }, 3000);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootPeepipMap);
    else bootPeepipMap();
})();
</script>
`;

if (!html.includes('peepipDirectMapEngine')) {
    html = html.replace('</body>', directMapScript + '\n</body>');
}

fs.writeFileSync('public/customer.html', html, 'utf8');
console.log('✅ customer.html mein Direct Self-Contained Google-Style Map Engine lag gaya hai!');
