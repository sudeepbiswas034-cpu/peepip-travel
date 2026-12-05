(function() {
    const isControl = window.location.pathname.includes('control');

    // Inject Google Maps Blue Pulsing Dot & Clean Map CSS
    const st = document.createElement('style');
    st.innerHTML = `
        .gmap-blue-dot {
            width: 18px; height: 18px; background: #1a73e8; border: 3px solid #fff;
            border-radius: 50%; box-shadow: 0 0 0 8px rgba(26,115,232,0.28);
            animation: gPulse 2s infinite;
        }
        @keyframes gPulse {
            0% { box-shadow: 0 0 0 4px rgba(26,115,232,0.35); }
            70% { box-shadow: 0 0 0 16px rgba(26,115,232,0); }
            100% { box-shadow: 0 0 0 4px rgba(26,115,232,0); }
        }
        .leaflet-control-attribution { display: none !important; }
    `;
    document.head.appendChild(st);

    // Global Fare Calculator (Bike 1-5km 55, 8km+ 7/km | Auto 55/seat | Car/Transport 20/km)
    window.selectedAutoSeats = 1;
    window.lastCalculatedKm = 1;

    window.calculatePeepipFare = function(vehicle, kmInput, seatsInput) {
        const v = String(vehicle || 'bike').toLowerCase();
        const km = Math.max(1, Number(kmInput) || 1);
        const seats = Math.max(1, Math.min(3, Number(seatsInput || window.selectedAutoSeats) || 1));
        if (v === 'bike') {
            if (km <= 5) return 55;
            if (km < 8) return Math.round(55 + (km - 5) * 8);
            return Math.round(km * 7);
        }
        if (v === 'auto') {
            const single = km <= 5 ? 55 : Math.round(55 + (km - 5) * 10);
            return single * seats;
        }
        return Math.round(km * 20);
    };

    function initAll() {
        let mapTarget = null;
        const frame = document.getElementById('osmLiveFrame'); const existingDiv = document.getElementById('peepipLeafletMap'); if (existingDiv) { if (existingDiv.parentElement) { existingDiv.parentElement.style.height = '54vh'; existingDiv.parentElement.style.minHeight = '350px'; } mapTarget = 'peepipLeafletMap'; }

        if (frame) {
            const mapDiv = document.createElement('div');
            mapDiv.id = 'peepipLeafletMap';
            mapDiv.style.cssText = 'width:100%; height:100%; position:absolute; top:0; left:0; z-index:1;';
            if (frame.parentElement) {
                frame.parentElement.style.height = '54vh';
                frame.parentElement.style.minHeight = '350px';
            }
            frame.parentNode.replaceChild(mapDiv, frame);
            mapTarget = 'peepipLeafletMap';
        } else if (isControl) {
            const wrap = document.createElement('div');
            wrap.id = 'controlMapWrap';
            wrap.style.cssText = 'max-width:440px; margin:12px auto; padding:0 16px;';
            wrap.innerHTML = `
                <div style="background:#0f172a;color:#fff;padding:8px 12px;border-radius:10px 10px 0 0;font-size:13px;font-weight:bold;display:flex;justify-content:space-between;align-items:center;">
                    <span id="ctrlGpsTxt">🛰️ Live Rider & Customer Map</span>
                    <button type="button" onclick="window.detectIpAndGps(true)" style="background:#facc15;color:#000;border:none;padding:4px 10px;border-radius:6px;font-weight:bold;cursor:pointer;">🎯 My GPS</button>
                </div>
                <div id="peepipLeafletMap" style="width:100%;height:260px;border-radius:0 0 10px 10px;border:2px solid #0f172a;z-index:1;"></div>
            `;
            const targetBox = document.querySelector('.card, .box, #staffLoginBox') || document.body.firstElementChild;
            if (targetBox && targetBox.parentNode) targetBox.parentNode.insertBefore(wrap, targetBox.nextSibling);
            else document.body.prepend(wrap);
            mapTarget = 'peepipLeafletMap';
        }

        if (!mapTarget || !window.L) return;

        // Google Maps Hindi+English Roadmap & Satellite Layers
        const defaultLat = 19.9145;
        const defaultLng = 80.7511;
        const map = L.map(mapTarget, { zoomControl: true }).setView([defaultLat, defaultLng], 15);
        window._peepipMap = map;

        const gStreet = L.tileLayer('https://google.com{x}&y={y}&z={z}', { maxZoom: 20 });
        const gHybrid = L.tileLayer('https://google.com{x}&y={y}&z={z}', { maxZoom: 20 });
        gStreet.addTo(map);
        L.control.layers({ "🗺️ Google Map": gStreet, "🛰️ Satellite": gHybrid }, null, { position: 'topleft' }).addTo(map);

        const blueIcon = L.divIcon({
            className: '',
            html: '<div class="gmap-blue-dot"></div>',
            iconSize: new Array(24, 24),
            iconAnchor: [12, 12]
        });

        let userMarker = null;
        let dropMarker = null;
        let routeLine = null;
        let otherMarkers = {};
        let firstLoad = true;
        let currentLat = defaultLat;
        let currentLng = defaultLng;
        const myId = localStorage.getItem('userId') || (isControl ? 'rider_' : 'cust_') + Math.floor(Math.random() * 9000 + 1000);

        function setUserLocation(lat, lng, label) {
            currentLat = lat;
            currentLng = lng;
            if (!userMarker) {
                userMarker = L.marker([lat, lng], { icon: blueIcon, draggable: true }).addTo(map).bindPopup('<b>' + label + '</b>');
                userMarker.on('dragend', function(e) {
                    const p = e.target.getLatLng();
                    setUserLocation(p.lat, p.lng, 'Manual Pin');
                });
            } else {
                userMarker.setLatLng([lat, lng]);
            }

            if (firstLoad) {
                map.setView([lat, lng], 15);
                firstLoad = false;
            }

            const gpsTxt = document.getElementById('gpsTxt') || document.getElementById('ctrlGpsTxt');
            if (gpsTxt) gpsTxt.innerText = '📍 ' + label + ' (' + lat.toFixed(4) + ', ' + lng.toFixed(4) + ')';

            fetch('/api/update-location', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: myId, role: isControl ? 'rider' : 'customer', latitude: lat, longitude: lng })
            })
            .then(() => fetch('/api/live-locations'))
            .then(r => r.json())
            .then(all => {
                Object.keys(all).forEach(id => {
                    if (id === myId) return;
                    const u = all[id];
                    if (Date.now() - u.updatedAt > 120000) return;
                    const title = u.role === 'rider' ? '🏍️ Rider (' + id + ')' : '🙋 Customer (' + id + ')';
                    if (!otherMarkers[id]) {
                        otherMarkers[id] = L.circleMarker([u.latitude, u.longitude], {
                            radius: 8, color: u.role === 'rider' ? '#dc2626' : '#2563eb', fillOpacity: 0.9
                        }).addTo(map).bindPopup(title);
                    } else {
                        otherMarkers[id].setLatLng([u.latitude, u.longitude]);
                    }
                });
            }).catch(() => {});
        }

        window.detectIpAndGps = function(recenter) {
            if (!navigator.geolocation) {
                setUserLocation(defaultLat, defaultLng, 'Kapsi, Kanker');
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (recenter) firstLoad = true;
                    setUserLocation(pos.coords.latitude, pos.coords.longitude, isControl ? 'Rider Live GPS' : 'Live GPS Active');
                },
                () => {
                    if (!userMarker) setUserLocation(defaultLat, defaultLng, 'Kapsi, Kanker');
                },
                { enableHighAccuracy: false, timeout: 8000, maximumAge: 5000 }
            );
        };

        // Route & Fare Update Function
        async function calculateRouteTo(dLat, dLng, placeName) {
            const dInput = document.getElementById('drop');
            if (dInput && placeName) dInput.value = placeName;

            if (dropMarker) map.removeLayer(dropMarker);
            dropMarker = L.marker([dLat, dLng]).addTo(map).bindPopup('⏳ दूरी निकाल रहे हैं...').openPopup();

            let km = 1, mins = 4;
            let latlngs = [[currentLat, currentLng], [dLat, dLng]];
            try {
                const url = 'https://project-osrm.org' + currentLng + ',' + currentLat + ';' + dLng + ',' + dLat + '?overview=full&geometries=geojson';
                const r = await fetch(url).then(res => res.json());
                if (r && r.routes && r.routes[0]) {
                    km = Math.max(1, +(r.routes[0].distance / 1000).toFixed(1));
                    mins = Math.max(2, Math.round(r.routes[0].duration / 60));
                    latlngs = r.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
                }
            } catch (e) {}

            window.lastCalculatedKm = km;
            if (routeLine) map.removeLayer(routeLine);
            routeLine = L.polyline(latlngs, { color: '#1a73e8', weight: 6, opacity: 0.9 }).addTo(map);
            map.fitBounds(routeLine.getBounds(), { padding: [30, 30] });

            refreshFareUI(km, mins, placeName || 'Selected Spot');

            const bikeF = window.calculatePeepipFare('bike', km, 1);
            dropMarker.setPopupContent(
                '<div style="text-align:center;min-width:170px;">' +
                '<div style="font-weight:bold;font-size:13px;">🏁 ' + (placeName || 'मंजिल') + '</div>' +
                '<div style="color:#1d4ed8;font-weight:bold;font-size:12px;margin:4px 0;">🛣️ ' + km + ' km (~' + mins + ' min) • Bike ₹' + bikeF + '</div>' +
                '<button type="button" onclick="window.bookFromMapTap()" style="width:100%;padding:7px;background:#0f172a;color:#facc15;border:none;border-radius:7px;font-weight:bold;cursor:pointer;">🚀 यहाँ की राइड बुक करें</button>' +
                '</div>'
            ).openPopup();
        }

        window.bookFromMapTap = function() {
            const btn = document.getElementById('bookBtn');
            if (btn) {

                btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
                if (typeof window.bookNow === 'function') window.bookNow();
                else btn.click();
            }
        };

        function refreshFareUI(km, mins, toName) {
            const seats = window.selectedAutoSeats || 1;
            const bikeF = window.calculatePeepipFare('bike', km, 1);
            const autoF = window.calculatePeepipFare('auto', km, seats);
            const carF = window.calculatePeepipFare('car', km, 1);

            document.querySelectorAll('.v-card').forEach(card => {
                const t = card.innerHTML;
                if (t.includes('Bike')) card.innerHTML = '🏍️ <b>Bike (1 सीट)</b><span>' + km + ' km • <b>₹' + bikeF + '</b></span>';
                else if (t.includes('Auto')) card.innerHTML = '🛺 <b>Auto (' + seats + ' सीट)</b><span>' + km + ' km • <b>₹' + autoF + '</b></span>';
                else if (t.includes('Cars')) card.innerHTML = '🚗 <b>Cars (4 सीट)</b><span>' + km + ' km • <b>₹' + carF + '</b></span>';
                else if (t.includes('Transport')) card.innerHTML = '🚚 <b>Transport / Parcel</b><span>' + km + ' km • <b>₹' + carF + '</b></span>';
            });

            document.querySelectorAll('.seat-btn').forEach(b => {
                const s = Number(b.getAttribute('data-seats'));
                b.innerText = s + ' सीट (₹' + window.calculatePeepipFare('auto', km, s) + ')';
            });

            const kmBanner = document.getElementById('peepipKmBanner');
            if (kmBanner) {
                kmBanner.style.display = 'block';
                kmBanner.innerHTML = '<div style="font-size:12px;color:#94a3b8;">📍 मंजिल: <b>' + toName + '</b></div>' +
                    '<div style="font-size:18px;font-weight:900;color:#facc15;">🛣️ ' + km + ' km <span style="font-size:12px;color:#e2e8f0;font-weight:normal;">(~' + mins + ' मिनट)</span></div>' +
                    '<div style="font-size:12px;color:#bbf7d0;margin-top:4px;border-top:1px solid #334155;padding-top:4px;">🏍️ Bike: <b>₹' + bikeF + '</b> | 🛺 Auto: <b>₹' + autoF + '</b> | 🚗 Car: <b>₹' + carF + '</b></div>';
            }
        }

        if (!isControl) {
            map.on('click', async function(e) {
                const dLat = e.latlng.lat, dLng = e.latlng.lng;
                let placeName = dLat.toFixed(4) + ', ' + dLng.toFixed(4);
                try {
                    const g = await fetch('https://openstreetmap.org' + dLat + '&lon=' + dLng + '&accept-language=hi,en').then(r => r.json());
                    if (g && g.display_name) placeName = g.display_name.split(',').slice(0, 3).join(', ');
                } catch (err) {}
                calculateRouteTo(dLat, dLng, placeName);
            });

            const dInput = document.getElementById('drop');
            if (dInput && !document.getElementById('peepipQuickPlaces')) {
                const chips = document.createElement('div');
                chips.id = 'peepipQuickPlaces';
                chips.style.cssText = 'display:flex;gap:6px;overflow-x:auto;padding:6px 2px;margin-top:4px;';
                ['Pakhanjur', 'Premnagar', 'Kapsi', 'Bhanupratappur', 'Kanker'].forEach(p => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.innerText = '📍 ' + p;
                    b.style.cssText = 'background:#eff6ff;color:#1d4ed8;border:1px solid #93c5fd;border-radius:20px;padding:5px 11px;font-size:12px;font-weight:bold;cursor:pointer;flex-shrink:0;';
                    b.onclick = async function() {
                        dInput.value = p;
                        const res = await fetch('https://openstreetmap.org' + encodeURIComponent(p + ', Chhattisgarh, India')).then(r => r.json());
                        if (res && res[0]) calculateRouteTo(parseFloat(res[0].lat), parseFloat(res[0].lon), p);
                    };
                    chips.appendChild(b);
                });
                dInput.parentNode.insertBefore(chips, dInput.nextSibling);

                const kmBanner = document.createElement('div');
                kmBanner.id = 'peepipKmBanner';
                kmBanner.style.cssText = 'display:none;background:#0f172a;color:#fff;padding:10px 14px;border-radius:12px;margin:8px 0;border-left:5px solid #facc15;';
                chips.parentNode.insertBefore(kmBanner, chips.nextSibling);

                let tmr = null;
                dInput.addEventListener('input', () => {
                    clearTimeout(tmr);
                    tmr = setTimeout(async () => {
                        if (dInput.value.trim().length < 3) return;
                        const res = await fetch('https://openstreetmap.org' + encodeURIComponent(dInput.value.trim() + ', Chhattisgarh, India')).then(r => r.json());
                        if (res && res[0]) calculateRouteTo(parseFloat(res[0].lat), parseFloat(res[0].lon), dInput.value.trim());
                    }, 1000);
                });
            }

            const vGrid = document.querySelector('.v-grid') || (document.querySelector('.v-card') && document.querySelector('.v-card').parentElement);
            if (vGrid && !document.getElementById('autoSeatBox')) {
                const seatBox = document.createElement('div');
                seatBox.id = 'autoSeatBox';
                seatBox.style.cssText = 'display:none;background:#fefce8;border:2px solid #facc15;border-radius:10px;padding:10px;margin:10px 0;text-align:center;';
                seatBox.innerHTML = '<div style="font-weight:bold;font-size:13px;color:#854d0e;margin-bottom:6px;">🛺 ऑटो में कितनी सीट चाहिए? (1 सीट = ₹55)</div>' +
                    '<div style="display:flex;gap:8px;">' +
                    '<button type="button" class="seat-btn" data-seats="1" style="flex:1;padding:8px;border-radius:8px;border:2px solid #0f172a;background:#0f172a;color:#facc15;font-weight:bold;">1 सीट (₹55)</button>' +
                    '<button type="button" class="seat-btn" data-seats="2" style="flex:1;padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:bold;">2 सीट (₹110)</button>' +
                    '<button type="button" class="seat-btn" data-seats="3" style="flex:1;padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:bold;">3 सीट (₹165)</button>' +
                    '</div>';
                vGrid.parentNode.insertBefore(seatBox, vGrid.nextSibling);

                document.querySelectorAll('.v-card').forEach(card => {
                    card.addEventListener('click', () => {
                        seatBox.style.display = card.innerHTML.includes('Auto') ? 'block' : 'none';
                    });
                });

                seatBox.querySelectorAll('.seat-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        window.selectedAutoSeats = Number(btn.getAttribute('data-seats')) || 1;
                        seatBox.querySelectorAll('.seat-btn').forEach(b => { b.style.background = '#fff'; b.style.color = '#0f172a'; });
                        btn.style.background = '#0f172a'; btn.style.color = '#facc15';
                        refreshFareUI(window.lastCalculatedKm || 1, 5, document.getElementById('drop').value || 'Selected');
                    });
                });
            }
            refreshFareUI(1, 5, 'Kapsi');
        }

        const appBox = document.getElementById('appBox');
        if (appBox) {
            const obs = new MutationObserver(() => {
                if (appBox.style.display !== 'none') {
                    setTimeout(() => { map.invalidateSize(); if (userMarker) map.setView(userMarker.getLatLng(), 15); }, 150);
                }
            });
            obs.observe(appBox, { attributes: true, attributeFilter: ['style'] });
        }

        setInterval(() => map.invalidateSize(), 1500);
        window.detectIpAndGps(true);
        setInterval(() => window.detectIpAndGps(false), 3000);
    }

    window.cancelCustomerRide = function(rideId) {
        if (rideId) {
            const list = JSON.parse(localStorage.getItem('ppt_cancelled_ids') || '[]');
            if (!list.includes(rideId)) { list.push(rideId); localStorage.setItem('ppt_cancelled_ids', JSON.stringify(list)); }
            fetch('/api/rides/' + encodeURIComponent(rideId) + '/cancel', { method: 'POST' }).catch(() => {});
        }
        localStorage.removeItem('ppt_active_ride');
        const box = document.getElementById('rideStatus');
        if (box) box.innerHTML = '';
        const btn = document.getElementById('bookBtn');
        if (btn) { btn.style.display = 'block'; btn.disabled = false; }
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
    else initAll();
})();
