const fs = require('fs');

let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const mapClickBookingCode = `

// --- TAP ON MAP ANYWHERE TO SET DROP, CALCULATE KM/FARE & BOOK RIDE ---
(function() {
    if (window.location.pathname.includes('control')) return;

    window.bookFromMapTap = function() {
        const bookBtn = document.getElementById('bookBtn');
        if (bookBtn) {
            bookBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (typeof window.bookNow === 'function') {
                window.bookNow();
            } else {
                bookBtn.click();
            }
        }
    };

    window.addEventListener('load', function() {
        setTimeout(function() {
            const mapEl = document.getElementById('peepipLeafletMap');
            if (!mapEl || !window.L) return;

            let map = null;
            for (let k in mapEl) {
                if (mapEl[k] && typeof mapEl[k].addLayer === 'function') {
                    map = mapEl[k];
                    break;
                }
            }
            if (!map) return;

            let tapDropMarker = null;
            let tapRouteLine = null;

            // Remove old generic click listeners so map tap sets Drop destination cleanly
            map.off('click');

            map.on('click', async function(e) {
                const dLat = e.latlng.lat;
                const dLng = e.latlng.lng;

                // Show instant loading popup at tapped location
                if (tapDropMarker) map.removeLayer(tapDropMarker);
                tapDropMarker = L.marker([dLat, dLng]).addTo(map)
                    .bindPopup('⏳ जगह की जानकारी और दूरी निकाल रहे हैं...').openPopup();

                // 1. Reverse Geocode tapped coordinates to get real village/place name
                let placeName = dLat.toFixed(4) + ', ' + dLng.toFixed(4);
                try {
                    const geoRes = await fetch('https://openstreetmap.org' + dLat + '&lon=' + dLng + '&accept-language=hi,en');
                    const geoData = await geoRes.json();
                    if (geoData && geoData.display_name) {
                        placeName = geoData.display_name.split(',').slice(0, 3).join(', ');
                    }
                } catch (err) {}

                // Fill #drop input box automatically
                const dInput = document.getElementById('drop');
                if (dInput) {
                    dInput.value = placeName;
                }

                // 2. Find Pickup coordinates from existing blue GPS dot
                let pLat = 19.9145, pLng = 80.7511;
                map.eachLayer(layer => {
                    if (layer instanceof L.Marker && layer !== tapDropMarker) {
                        const ll = layer.getLatLng();
                        if (ll) { pLat = ll.lat; pLng = ll.lng; }
                    }
                });

                // 3. Calculate Road Distance (km) & Draw Blue Route Line via OSRM
                let km = 1;
                let mins = 4;
                let latlngs = [[pLat, pLng], [dLat, dLng]];
                try {
                    const osrmUrl = 'https://project-osrm.org' +
                        pLng + ',' + pLat + ';' + dLng + ',' + dLat + '?overview=full&geometries=geojson';
                    const rRes = await fetch(osrmUrl);
                    const rData = await rRes.json();
                    if (rData && rData.routes && rData.routes.length > 0) {
                        const route = rData.routes[0];
                        km = Math.max(1, +(route.distance / 1000).toFixed(1));
                        mins = Math.max(2, Math.round(route.duration / 60));
                        latlngs = route.geometry.coordinates.map(c => [c[1], c[0]]);
                    }
                } catch (err) {}

                window.lastCalculatedKm = km;

                if (tapRouteLine) map.removeLayer(tapRouteLine);
                tapRouteLine = L.polyline(latlngs, { color: '#1a73e8', weight: 6, opacity: 0.9 }).addTo(map);

                const seats = window.selectedAutoSeats || 1;
                const bikeF = window.calculatePeepipFare ? window.calculatePeepipFare('bike', km, 1) : 55;
                const autoF = window.calculatePeepipFare ? window.calculatePeepipFare('auto', km, seats) : 55;
                const carF = window.calculatePeepipFare ? window.calculatePeepipFare('car', km, 1) : 20;

                // Update vehicle cards & KM banner
                document.querySelectorAll('.v-card').forEach(card => {
                    const txt = card.innerHTML;
                    if (txt.includes('Bike')) card.innerHTML = '🏍️ <b>Bike (1 सीट)</b><span>' + km + ' km • <b>₹' + bikeF + '</b></span>';
                    else if (txt.includes('Auto')) card.innerHTML = '🛺 <b>Auto (' + seats + ' सीट)</b><span>' + km + ' km • <b>₹' + autoF + '</b></span>';
                    else if (txt.includes('Cars')) card.innerHTML = '🚗 <b>Cars (4 सीट)</b><span>' + km + ' km • <b>₹' + carF + '</b></span>';
                    else if (txt.includes('Transport')) card.innerHTML = '🚚 <b>Transport / Parcel</b><span>' + km + ' km • <b>₹' + carF + '</b></span>';
                });

                const kmBanner = document.getElementById('peepipKmBanner');
                if (kmBanner) {
                    kmBanner.style.display = 'block';
                    kmBanner.innerHTML = \`
                        <div style="font-size:12px; color:#94a3b8;">📍 चुनी गई मंजिल: <b>\${placeName}</b></div>
                        <div style="font-size:18px; font-weight:900; color:#facc15; margin:2px 0;">🛣️ \${km} km <span style="font-size:12px; color:#e2e8f0; font-weight:normal;">(~\${mins} मिनट)</span></div>
                        <div style="font-size:12px; color:#bbf7d0; margin-top:4px; border-top:1px solid #334155; padding-top:4px;">
                            🏍️ Bike: <b>₹\${bikeF}</b> &nbsp;|&nbsp; 🛺 Auto: <b>₹\${autoF}</b> &nbsp;|&nbsp; 🚗 Car: <b>₹\${carF}</b>
                        </div>
                    \`;
                }

                // 4. Show Interactive "Book Ride Here" Popup directly on the tapped map spot!
                const popupHtml = \`
                    <div style="min-width:190px; font-family:sans-serif; text-align:center;">
                        <div style="font-weight:900; font-size:13px; color:#0f172a; margin-bottom:3px;">🏁 \${placeName}</div>
                        <div style="font-size:12px; color:#1d4ed8; font-weight:bold; margin-bottom:6px;">🛣️ \${km} km (~ \${mins} min) • Bike ₹\${bikeF}</div>
                        <button type="button" onclick="window.bookFromMapTap()" style="width:100%; padding:8px 10px; background:#0f172a; color:#facc15; border:none; border-radius:8px; font-weight:900; font-size:13px; cursor:pointer;">🚀 यहाँ की राइड बुक करें</button>
                    </div>
                \`;
                tapDropMarker.setPopupContent(popupHtml).openPopup();
            });
        }, 1500);
    });
})();
`;

if (!mapJs.includes('TAP ON MAP ANYWHERE TO SET DROP')) {
    mapJs += mapClickBookingCode;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Map par click karke seedha us jagah ki ride book karne ka feature add ho gaya!');
}
