const fs = require('fs');

let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const googleMapsLookCode = `

// --- GOOGLE MAPS STYLE FULL-SCREEN UI, HINDI+ENGLISH LABELS & BLUE GPS DOT ---
(function() {
    if (window.location.pathname.includes('control')) return;

    // 1. Inject Google Maps Style CSS (Blue pulsing dot, full-screen map, clean bottom sheet)
    const style = document.createElement('style');
    style.innerHTML = \`
        .gmap-blue-dot {
            width: 18px; height: 18px;
            background: #1a73e8;
            border: 3px solid #ffffff;
            border-radius: 50%;
            box-shadow: 0 0 0 8px rgba(26, 115, 232, 0.25), 0 2px 6px rgba(0,0,0,0.35);
            animation: gmapPulse 2s infinite;
        }
        @keyframes gmapPulse {
            0% { box-shadow: 0 0 0 4px rgba(26, 115, 232, 0.35); }
            70% { box-shadow: 0 0 0 16px rgba(26, 115, 232, 0); }
            100% { box-shadow: 0 0 0 4px rgba(26, 115, 232, 0); }
        }
        #peepipLeafletMap {
            height: 56vh !important;
            min-height: 360px !important;
            width: 100% !important;
            border-radius: 0 0 22px 22px !important;
            box-shadow: 0 4px 14px rgba(0,0,0,0.12) !important;
        }
        .leaflet-control-attribution { display: none !important; }
    \`;
    document.head.appendChild(style);

    window.addEventListener('load', function() {
        setTimeout(function() {
            const mapEl = document.getElementById('peepipLeafletMap');
            if (!mapEl || !window.L) return;

            // Find existing Leaflet map instance
            let map = null;
            for (let k in mapEl) {
                if (mapEl[k] && typeof mapEl[k].addLayer === 'function') {
                    map = mapEl[k];
                    break;
                }
            }
            if (!map) return;

            // 2. Replace tiles with Google Maps Hindi + English Roadmap & Hybrid Satellite
            map.eachLayer(layer => {
                if (layer._url) map.removeLayer(layer);
            });

            const googleStreetHi = L.tileLayer('https://google.com{x}&y={y}&z={z}', {
                maxZoom: 20
            });
            const googleHybridHi = L.tileLayer('https://google.com{x}&y={y}&z={z}', {
                maxZoom: 20
            });

            googleStreetHi.addTo(map);
            L.control.layers({ "🗺️ Google Map (हिंदी)": googleStreetHi, "🛰️ Satellite View": googleHybridHi }, null, { position: 'topright' }).addTo(map);

            // 3. Replace default pin with Google Maps Blue Pulsing Dot
            const blueIcon = L.divIcon({
                className: '',
                html: '<div class="gmap-blue-dot"></div>',
                iconSize:,
                iconAnchor: [12, 12]
            });

            map.eachLayer(layer => {
                if (layer instanceof L.Marker && !(layer.getPopup() && String(layer.getPopup().getContent()).includes('ड्रॉप'))) {
                    layer.setIcon(blueIcon);
                }
            });

            // 4. Add Floating Google-Style "My GPS" Blue Target Button at bottom-right of map
            if (!document.getElementById('gmapGpsFloatBtn')) {
                const gpsBtn = document.createElement('button');
                gpsBtn.id = 'gmapGpsFloatBtn';
                gpsBtn.type = 'button';
                gpsBtn.innerHTML = '🎯';
                gpsBtn.title = 'My Live Location';
                gpsBtn.style.cssText = 'position:absolute;bottom:16px;right:14px;z-index:1000;width:46px;height:46px;border-radius:50%;background:#ffffff;border:none;box-shadow:0 3px 10px rgba(0,0,0,0.28);font-size:22px;cursor:pointer;display:flex;align-items:center;justify-content:center;';
                gpsBtn.onclick = function() {
                    if (typeof window.detectIpAndGps === 'function') window.detectIpAndGps(true);
                };
                mapEl.appendChild(gpsBtn);
            }

            // Ensure map parent container expands cleanly to 56vh
            if (mapEl.parentElement) {
                mapEl.parentElement.style.height = '56vh';
                mapEl.parentElement.style.minHeight = '360px';
            }
            map.invalidateSize();
        }, 1200);
    });
})();
`;

if (!mapJs.includes('GOOGLE MAPS STYLE FULL-SCREEN UI')) {
    mapJs += googleMapsLookCode;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Google Maps Hindi+English Look aur Blue GPS Dot add ho gaya!');
}
