const fs = require('fs');

let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const routeEngineCode = `

// --- AUTOMATIC ROUTE LINE, ROAD DISTANCE (KM) & LIVE FARE ENGINE ---
(function() {
    if (window.location.pathname.includes('control')) return;

    let pickupCoords = null;
    let dropCoords = null;
    let dropMarker = null;
    let routeLine = null;
    window.lastCalculatedKm = 1;
    window.lastCalculatedFare = 55;

    function getMapInstance() {
        const el = document.getElementById('peepipLeafletMap');
        if (!el || !window.L) return null;
        for (let k in el) {
            if (el[k] && typeof el[k].addLayer === 'function') return el[k];
        }
        return window._peepipMap || null;
    }

    // Geocoding: Location name se Lat/Lng nikalna (Chhattisgarh/India priority)
    async function geocodePlace(query) {
        if (!query || query.trim().length < 2) return null;
        try {
            const q = encodeURIComponent(query.trim() + ', Chhattisgarh, India');
            const res = await fetch('https://openstreetmap.org' + q);
            const data = await res.json();
            if (data && data.length > 0) {
                return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), name: data[0].display_name };
            }
            const res2 = await fetch('https://openstreetmap.org' + encodeURIComponent(query.trim()));
            const data2 = await res2.json();
            if (data2 && data2.length > 0) {
                return { lat: parseFloat(data2[0].lat), lng: parseFloat(data2[0].lon), name: data2[0].display_name };
            }
        } catch (e) {}
        return null;
    }

    // OSRM Road Route aur Distance (km) nikalna
    async function drawRoadRouteAndFare() {
        const pInput = document.getElementById('pickup');
        const dInput = document.getElementById('drop');
        if (!pInput || !dInput) return;

        if (!pickupCoords && pInput.value.trim()) {
            pickupCoords = await geocodePlace(pInput.value);
        }
        if (dInput.value.trim()) {
            dropCoords = await geocodePlace(dInput.value);
        }

        if (!pickupCoords || !dropCoords) return;

        let km = 1;
        let mins = 5;
        let latlngs = [[pickupCoords.lat, pickupCoords.lng], [dropCoords.lat, dropCoords.lng]];

        try {
            const url = 'https://project-osrm.org' +
                pickupCoords.lng + ',' + pickupCoords.lat + ';' +
                dropCoords.lng + ',' + dropCoords.lat + '?overview=full&geometries=geojson';
            const res = await fetch(url);
            const data = await res.json();
            if (data && data.routes && data.routes.length > 0) {
                const route = data.routes[0];
                km = Math.max(1, +(route.distance / 1000).toFixed(1));
                mins = Math.max(2, Math.round(route.duration / 60));
                latlngs = route.geometry.coordinates.map(c => [c[1], c[0]]);
            }
        } catch (e) {}

        window.lastCalculatedKm = km;
        updateAllVehicleFares(km, mins);

        // Draw route line on Leaflet map
        const map = getMapInstance();
        if (map) {
            if (dropMarker) map.removeLayer(dropMarker);
            dropMarker = L.marker([dropCoords.lat, dropCoords.lng]).addTo(map).bindPopup('🏁 ड्रॉप: ' + dInput.value).openPopup();

            if (routeLine) map.removeLayer(routeLine);
            routeLine = L.polyline(latlngs, { color: '#2563eb', weight: 6, opacity: 0.85 }).addTo(map);
            map.fitBounds(routeLine.getBounds(), { padding: [35, 35] });
        }
    }

    function updateAllVehicleFares(km, mins) {
        const seats = window.selectedAutoSeats || 1;
        const bikeFare = window.calculatePeepipFare('bike', km, 1);
        const autoFare = window.calculatePeepipFare('auto', km, seats);
        const carFare = window.calculatePeepipFare('car', km, 1);
        const transFare = window.calculatePeepipFare('transport', km, 1);

        document.querySelectorAll('.v-card').forEach(card => {
            const txt = card.innerHTML;
            if (txt.includes('Bike')) {
                card.innerHTML = '🏍️ <b>Bike (1 सीट)</b><span>' + km + ' km • <b>₹' + bikeFare + '</b></span>';
            } else if (txt.includes('Auto')) {
                card.innerHTML = '🛺 <b>Auto (' + seats + ' सीट)</b><span>' + km + ' km • <b>₹' + autoFare + '</b></span>';
            } else if (txt.includes('Cars')) {
                card.innerHTML = '🚗 <b>Cars (4 सीट)</b><span>' + km + ' km • <b>₹' + carFare + '</b></span>';
            } else if (txt.includes('Transport')) {
                card.innerHTML = '🚚 <b>Transport / Parcel</b><span>' + km + ' km • <b>₹' + transFare + '</b></span>';
            }
        });

        // Update Auto seat buttons with live km fare
        const s1 = window.calculatePeepipFare('auto', km, 1);
        const s2 = window.calculatePeepipFare('auto', km, 2);
        const s3 = window.calculatePeepipFare('auto', km, 3);
        document.querySelectorAll('.seat-btn').forEach(b => {
            const s = Number(b.getAttribute('data-seats'));
            if (s === 1) b.innerText = '1 सीट (₹' + s1 + ')';
            if (s === 2) b.innerText = '2 सीट (₹' + s2 + ')';
            if (s === 3) b.innerText = '3 सीट (₹' + s3 + ')';
        });

        // Show Route Summary Strip above vehicle cards
        let summary = document.getElementById('peepipRouteSummary');
        const dInput = document.getElementById('drop');
        if (!summary && dInput && dInput.parentNode) {
            summary = document.createElement('div');
            summary.id = 'peepipRouteSummary';
            summary.style.cssText = 'background:#0f172a;color:#facc15;padding:9px 12px;border-radius:10px;margin:8px 0;font-size:13px;font-weight:bold;display:flex;justify-content:space-between;align-items:center;';
            dInput.parentNode.insertBefore(summary, dInput.nextSibling);
        }
        if (summary) {
            summary.innerHTML = '<span>🛣️ दूरी: ' + km + ' km (~' + mins + ' min)</span><span>💰 Bike ₹' + bikeFare + ' | Auto ₹' + autoFare + '</span>';
        }
    }

    window.addEventListener('load', function() {
        const pInput = document.getElementById('pickup');
        const dInput = document.getElementById('drop');
        let timer = null;

        function triggerCalc() {
            clearTimeout(timer);
            timer = setTimeout(drawRoadRouteAndFare, 900);
        }

        if (pInput) {
            pInput.addEventListener('change', () => { pickupCoords = null; triggerCalc(); });
            pInput.addEventListener('blur', () => { pickupCoords = null; triggerCalc(); });
        }
        if (dInput) {
            dInput.addEventListener('input', triggerCalc);
            dInput.addEventListener('change', triggerCalc);
            dInput.addEventListener('blur', triggerCalc);
        }

        // Jab Auto seat badle tab bhi live kiraya update ho
        document.addEventListener('click', function(e) {
            if (e.target && e.target.classList && e.target.classList.contains('seat-btn')) {
                updateAllVehicleFares(window.lastCalculatedKm || 1, 5);
            }
        });
    });
})();
`;

if (!mapJs.includes('AUTOMATIC ROUTE LINE, ROAD DISTANCE')) {
    mapJs += routeEngineCode;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Automatic Road Route Line, Distance (km) aur Live Fare Engine ready ho gaya!');
}
