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
        /* OpenStreetMap attribution remains visible */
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

        const gStreet = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' });
        const gHybrid = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles &copy; Esri' });
        gStreet.addTo(map);
        L.control.layers({ "🗺️ OpenStreetMap": gStreet, "🛰️ Satellite": gHybrid }, null, { position: 'topleft' }).addTo(map);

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
            if (!isControl) {
                const pickupInput = document.getElementById('pickup');
                if (pickupInput) {
                    pickupInput.value = 'लोकेशन का पता मिल रहा है...';
                    pickupInput.dataset.lat = lat;
                    pickupInput.dataset.lng = lng;
                    fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lng + '&accept-language=hi,en')
                        .then(r => r.json())
                        .then(g => {
                            if (pickupInput.dataset.lat == lat && pickupInput.dataset.lng == lng) {
                                pickupInput.value = g && g.display_name
                                    ? g.display_name.split(',').slice(0, 4).join(', ')
                                    : lat.toFixed(5) + ', ' + lng.toFixed(5);
                            }
                        })
                        .catch(() => {
                            pickupInput.value = lat.toFixed(5) + ', ' + lng.toFixed(5);
                        });
                }
            }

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
                const gpsTxt = document.getElementById('gpsTxt') || document.getElementById('ctrlGpsTxt');
                if (gpsTxt) gpsTxt.innerText = 'GPS उपलब्ध नहीं है';
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (recenter) firstLoad = true;
                    setUserLocation(pos.coords.latitude, pos.coords.longitude, isControl ? 'Rider Live GPS' : 'Live GPS Active');
                },
                () => {
                    const gpsTxt = document.getElementById('gpsTxt') || document.getElementById('ctrlGpsTxt');
                    if (gpsTxt) gpsTxt.innerText = 'GPS लोकेशन नहीं मिल सकी। GPS चालू करके दोबारा कोशिश करें।';
                },
                { enableHighAccuracy: false, timeout: 8000, maximumAge: 5000 }
            );
        };

        // Route & Fare Update Function
        async function calculateRouteTo(dLat, dLng, placeName) {
            const dInput = document.getElementById('drop');
            const dropBox = document.getElementById('dropScrollBox');

            if (dInput && !document.getElementById('peepipKmBanner')) {
                const kmBanner = document.createElement('div');
                kmBanner.id = 'peepipKmBanner';
                kmBanner.style.cssText = 'display:none;background:#0f172a;color:#fff;padding:10px 14px;border-radius:12px;margin:8px 0;border-left:5px solid #facc15;';
                chips.parentNode.insertBefore(kmBanner, chips.nextSibling);
            }

            function placeLabel(properties) {
                const parts = [
                    properties.name,
                    properties.street,
                    properties.suburb,
                    properties.village,
                    properties.town,
                    properties.city,
                    properties.district,
                    properties.state,
                    properties.country
                ].filter(Boolean);
                return [...new Set(parts)].slice(0, 5).join(', ');
            }

            function showLivePlaces(input, box, features, mode) {
                box.innerHTML = '';
                box.style.display = 'block';

                if (!features || !features.length) {
                    box.textContent = 'इस नाम से कोई जगह नहीं मिली। दूसरा नाम लिखें।';
                    return;
                }

                features.forEach(feature => {
                    const props = feature.properties || {};
                    const coords = feature.geometry && feature.geometry.coordinates;
                    if (!coords || coords.length < 2) return;

                    const name = placeLabel(props);
                    if (!name) return;

                    const item = document.createElement('button');
                    item.type = 'button';
                    item.style.cssText = 'display:block;width:100%;padding:11px 14px;text-align:left;background:#fff;border:0;border-bottom:1px solid #f1f3f4;color:#202124;font-size:14px;font-weight:600;';

                    const title = document.createElement('div');
                    title.textContent = props.name || name.split(',')[0];
                    const detail = document.createElement('div');
                    detail.textContent = name;
                    detail.style.cssText = 'font-size:12px;font-weight:400;color:#70757a;margin-top:3px;';
                    item.append(title, detail);

                    item.addEventListener('click', () => {
                        const lon = Number(coords[0]);
                        const lat = Number(coords[1]);
                        input.value = name;
                        box.style.display = 'none';

                        if (mode === 'pickup') {
                            setUserLocation(lat, lon, 'Pickup Search');
                        } else {
                            calculateRouteTo(lat, lon, name);
                        }
                    });

                    box.appendChild(item);
                });

                if (!box.children.length) {
                    box.textContent = 'इस नाम से कोई जगह नहीं मिली। दूसरा नाम लिखें।';
                }
            }

            async function searchLivePlaces(query, input, box, mode) {
                const params = new URLSearchParams({
                    q: query,
                    limit: '8',
                    lang: 'default'
                });

                if (Number.isFinite(currentLat) && Number.isFinite(currentLng)) {
                    params.set('lat', String(currentLat));
                    params.set('lon', String(currentLng));
                }

                const response = await fetch('https://photon.komoot.io/api/?' + params.toString());
                if (!response.ok) throw new Error('Place search failed');

                const data = await response.json();
                if (input.value.trim() === query) {
                    showLivePlaces(input, box, data.features || [], mode);
                }
            }

            if (dInput && dropBox) {
                let dropTimer = null;
                dInput.addEventListener('input', () => {
                    clearTimeout(dropTimer);
                    const query = dInput.value.trim();

                    if (query.length < 2) {
                        dropBox.style.display = 'none';
                        return;
                    }

                    dropTimer = setTimeout(() => {
                        searchLivePlaces(query, dInput, dropBox, 'drop')
                            .catch(() => {
                                if (dInput.value.trim() === query) {
                                    dropBox.innerHTML = 'जगह खोजने में समस्या हुई। फिर कोशिश करें।';
                                    dropBox.style.display = 'block';
                                }
                            });
                    }, 450);
                });
            }

            const pInput = document.getElementById('pickup');
            if (pInput) {
                let pickupTimer = null;
                let pickupBox = document.getElementById('peepipPickupSuggestions');

                if (!pickupBox) {
                    pickupBox = document.createElement('div');
                    pickupBox.id = 'peepipPickupSuggestions';
                    pickupBox.style.cssText = 'display:none;position:relative;z-index:1100;max-height:230px;overflow-y:auto;border:1px solid #dadce0;border-radius:10px;background:#fff;margin:-3px 0 10px;box-shadow:0 4px 12px rgba(60,64,67,.18);';
                    pInput.parentNode.insertBefore(pickupBox, pInput.nextSibling);
                }

                pInput.addEventListener('input', () => {
                    clearTimeout(pickupTimer);
                    const query = pInput.value.trim();

                    if (query.length < 2) {
                        pickupBox.style.display = 'none';
                        return;
                    }

                    pickupTimer = setTimeout(() => {
                        searchLivePlaces(query, pInput, pickupBox, 'pickup')
                            .catch(() => {
                                if (pInput.value.trim() === query) {
                                    pickupBox.textContent = 'जगह खोजने में समस्या हुई। फिर कोशिश करें।';
                                    pickupBox.style.display = 'block';
                                }
                            });
                    }, 450);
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
                        if (window.lastCalculatedKm > 0) refreshFareUI(window.lastCalculatedKm, 5, document.getElementById('drop').value || 'Selected');
                    });
                });
            }
            window.lastCalculatedKm = 0;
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


// --- CUSTOMER PAY OPTION (CASH + UPI APP + LIVE QR CODE ON 7587464644@ybl) ---
(function() {
    if (window.location.pathname.includes('control')) return;

    const OWNER_UPI = '7587464644@ybl';
    window.selectedPayMode = 'CASH';

    window.setPeepipPayMode = function(mode) {
        window.selectedPayMode = mode;
        const cBtn = document.getElementById('payModeCash');
        const uBtn = document.getElementById('payModeUpi');
        if (cBtn && uBtn) {
            cBtn.style.background = mode === 'CASH' ? '#0f172a' : '#fff';
            cBtn.style.color = mode === 'CASH' ? '#facc15' : '#0f172a';
            uBtn.style.background = mode === 'UPI' ? '#16a34a' : '#fff';
            uBtn.style.color = mode === 'UPI' ? '#fff' : '#0f172a';
        }
    };

    window.openPeepipPayModal = function(amount, rideId) {
        const amt = Math.max(1, Number(amount) || 55);
        const upiUrl = 'upi://pay?pa=' + encodeURIComponent(OWNER_UPI) +
            '&pn=' + encodeURIComponent('Peepip Travel') +
            '&am=' + amt + '&cu=INR&tn=' + encodeURIComponent('Ride ' + (rideId || 'Peepip'));
        const qrImgUrl = 'https://qrserver.com' + encodeURIComponent(upiUrl);

        let modal = document.getElementById('peepipUpiModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'peepipUpiModal';
            modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.78);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';
            document.body.appendChild(modal);
        }

        modal.style.display = 'flex';
        modal.innerHTML = `
            <div style="background:#fff;width:100%;max-width:360px;border-radius:16px;padding:18px;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,0.3);">
                <div style="font-weight:900;font-size:17px;color:#0f172a;">💳 Peepip Travel UPI पेमेंट</div>
                <div style="font-size:24px;font-weight:900;color:#16a34a;margin:4px 0;">₹${amt}</div>
                <div style="font-size:12px;color:#475569;margin-bottom:10px;">UPI ID: <b>${OWNER_UPI}</b></div>
                <img src="${qrImgUrl}" alt="UPI QR" style="width:180px;height:180px;border:2px solid #e2e8f0;border-radius:12px;padding:6px;margin:0 auto 10px auto;display:block;" />
                <a href="${upiUrl}" style="display:block;width:100%;padding:12px;background:#16a34a;color:#fff;text-decoration:none;border-radius:10px;font-weight:900;font-size:15px;margin-bottom:8px;box-sizing:border-box;">📲 PhonePe / GPay / Paytm खोलें</a>
                <button type="button" onclick="window.confirmPeepipPaid('${rideId || ''}')" style="width:100%;padding:10px;background:#0f172a;color:#facc15;border:none;border-radius:10px;font-weight:bold;font-size:14px;cursor:pointer;margin-bottom:6px;">✅ मैंने पेमेंट कर दिया है (Confirm)</button>
                <button type="button" onclick="document.getElementById('peepipUpiModal').style.display='none'" style="width:100%;padding:8px;background:#f1f5f9;color:#475569;border:none;border-radius:8px;font-weight:bold;cursor:pointer;">बंद करें (Close)</button>
            </div>
        `;
    };

    window.confirmPeepipPaid = async function(rideId) {
        if (rideId) {
            await fetch('/api/rides/' + encodeURIComponent(rideId) + '/pay', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentMode: 'UPI' })
            }).catch(() => {});
            localStorage.setItem('ppt_paid_' + rideId, '1');
        }
        const modal = document.getElementById('peepipUpiModal');
        if (modal) modal.style.display = 'none';
        alert('✅ धन्यवाद! आपका UPI पेमेंट कन्फर्म हो गया है।');
    };

    window.addEventListener('load', function() {
        const bookBtn = document.getElementById('bookBtn');
        if (bookBtn && !document.getElementById('peepipPayBar')) {
            const payBar = document.createElement('div');
            payBar.id = 'peepipPayBar';
            payBar.style.cssText = 'background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:10px;margin:10px 0;';
            payBar.innerHTML = `
                <div style="font-size:12px;font-weight:bold;color:#334155;margin-bottom:6px;">💳 पेमेंट का तरीका चुनें (Payment Option):</div>
                <div style="display:flex;gap:8px;">
                    <button type="button" id="payModeCash" onclick="window.setPeepipPayMode('CASH')" style="flex:1;padding:9px;border-radius:8px;border:1px solid #0f172a;background:#0f172a;color:#facc15;font-weight:bold;font-size:13px;cursor:pointer;">💵 Cash (नकद)</button>
                    <button type="button" id="payModeUpi" onclick="window.setPeepipPayMode('UPI')" style="flex:1;padding:9px;border-radius:8px;border:1px solid #16a34a;background:#fff;color:#0f172a;font-weight:bold;font-size:13px;cursor:pointer;">📱 Online UPI Pay</button>
                </div>
                <button type="button" onclick="window.openPeepipPayModal(window.calculatePeepipFare ? window.calculatePeepipFare('bike', window.lastCalculatedKm || 1, 1) : 55, '')" style="width:100%;margin-top:8px;padding:9px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-weight:bold;font-size:13px;cursor:pointer;">📲 अभी UPI से पेमेंट करें (7587464644@ybl)</button>
            `;
            bookBtn.parentNode.insertBefore(payBar, bookBtn);
        }
    });

    // Also inject Pay Now button inside Active Ride box
    setInterval(function() {
        const box = document.getElementById('rideStatus');
        if (!box || box.innerHTML.trim() === '' || document.getElementById('activeRidePayBtn')) return;
        let ride = null;
        try { ride = JSON.parse(localStorage.getItem('ppt_active_ride') || 'null'); } catch(e) {}
        if (!ride || ride.status === 'CANCELLED') return;

        const isPaid = localStorage.getItem('ppt_paid_' + ride.id) || ride.paymentStatus === 'PAID';
        const pBtn = document.createElement('button');
        pBtn.id = 'activeRidePayBtn';
        pBtn.type = 'button';
        if (isPaid) {
            pBtn.innerText = '✅ UPI पेमेंट हो चुका है (PAID)';
            pBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;background:#15803d;color:#fff;border:none;border-radius:8px;font-weight:bold;';
        } else {
            const amt = ride.fare || 55;
            pBtn.innerText = '💳 ₹' + amt + ' Pay Now (PhonePe / GPay / QR)';
            pBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-weight:900;font-size:14px;cursor:pointer;';
            pBtn.onclick = function() { window.openPeepipPayModal(amt, ride.id); };
        }
        const card = box.firstElementChild || box;
        card.appendChild(pBtn);
    }, 900);
})();
