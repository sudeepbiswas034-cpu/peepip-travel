(function() {
    function initPeepipMap() {
        const isControl = window.location.pathname.includes('control');
        let mapTarget = null;

        // 1. Customer Page ke liye osmLiveFrame replace karein
        const frame = document.getElementById('osmLiveFrame');
        if (frame) {
            const mapDiv = document.createElement('div');
            mapDiv.id = 'peepipLeafletMap';
            mapDiv.style.cssText = 'width: 100%; height: 100%; position: absolute; top: 0; left: 0; z-index: 1;';
            frame.parentNode.replaceChild(mapDiv, frame);
            mapTarget = 'peepipLeafletMap';
        } 
        // 2. Control (Rider/Admin) Page ke liye booking list ke upar Live Map box banayein
        else if (isControl) {
            const wrap = document.createElement('div');
            wrap.id = 'controlMapWrap';
            wrap.style.cssText = 'max-width: 440px; margin: 12px auto; padding: 0 16px;';
            wrap.innerHTML = `
                <div style="background:#0f172a; color:#fff; padding:8px 12px; border-radius:10px 10px 0 0; font-size:13px; font-weight:bold; display:flex; justify-content:space-between; align-items:center;">
                    <span id="ctrlGpsTxt">🛰️ Live Rider & Customer Map</span>
                    <button type="button" onclick="window.detectIpAndGps(true)" style="background:#facc15; color:#000; border:none; padding:4px 10px; border-radius:6px; font-weight:bold; cursor:pointer;">🎯 My GPS</button>
                </div>
                <div id="peepipLeafletMap" style="width:100%; height:260px; border-radius:0 0 10px 10px; border:2px solid #0f172a; z-index:1;"></div>
            `;
            const targetBox = document.querySelector('.card, .box, #staffLoginBox') || document.body.firstElementChild;
            if (targetBox && targetBox.parentNode) {
                targetBox.parentNode.insertBefore(wrap, targetBox.nextSibling);
            } else {
                document.body.prepend(wrap);
            }
            mapTarget = 'peepipLeafletMap';
        }

        if (!mapTarget) return;

        // 3. Leaflet Map Initialize Karein (Default: Kapsi, Kanker, Chhattisgarh)
        const defaultLat = 19.9145;
        const defaultLng = 80.7511;
        const map = L.map(mapTarget, { zoomControl: true }).setView([defaultLat, defaultLng], 15);

        const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' });
        const satelliteLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', { attribution: '© Esri' });

        streetLayer.addTo(map);
        L.control.layers({ "Street": streetLayer, "Satellite": satelliteLayer }, null, { position: 'topleft' }).addTo(map);

        let userMarker = null;
        let otherMarkers = {};
        let firstLoad = true;
        const myId = localStorage.getItem('userId') || localStorage.getItem('staffPhone') || (isControl ? 'rider_' : 'cust_') + Math.floor(Math.random()*9000 + 1000);

        function setLocation(lat, lng, label) {
            if (!userMarker) {
                userMarker = L.marker([lat, lng], { draggable: true }).addTo(map).bindPopup(`<b>${label}</b>`).openPopup();
                userMarker.on('dragend', function(e) {
                    const pos = e.target.getLatLng();
                    setLocation(pos.lat, pos.lng, `Pin Set: ${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}`);
                });
            } else {
                userMarker.setLatLng([lat, lng]);
            }

            if (firstLoad) {
                map.setView([lat, lng], 16);
                firstLoad = false;
            }

            const gpsTxt = document.getElementById('gpsTxt') || document.getElementById('ctrlGpsTxt');
            if (gpsTxt) {
                gpsTxt.innerText = `📍 ${label} (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
            }

            // Server par 3-sec location sync karein aur doosre active users ki pins layein
            fetch('/api/update-location', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: myId,
                    role: isControl ? 'rider' : 'customer',
                    latitude: lat,
                    longitude: lng
                })
            })
            .then(() => fetch('/api/live-locations'))
            .then(r => r.json())
            .then(all => {
                Object.keys(all).forEach(id => {
                    if (id === myId) return;
                    const u = all[id];
                    // Sirf pichhle 2 minute ke active users dikhayein
                    if (Date.now() - u.updatedAt > 120000) return;
                    const title = u.role === 'rider' ? `🏍️ Rider (${id})` : `🙋 Customer (${id})`;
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
                setLocation(defaultLat, defaultLng, "Kapsi, Kanker");
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (recenter) firstLoad = true;
                    setLocation(pos.coords.latitude, pos.coords.longitude, isControl ? "Rider Live GPS" : "Live GPS Active");
                },
                () => {
                    if (!userMarker) setLocation(defaultLat, defaultLng, "Kapsi, Kanker (Tap map)");
                },
                { enableHighAccuracy: false, timeout: 8000, maximumAge: 5000 }
            );
        };

        map.on('click', (e) => setLocation(e.latlng.lat, e.latlng.lng, "Selected Spot"));

        const appBox = document.getElementById('appBox');
        if (appBox) {
            const observer = new MutationObserver(() => {
                if (appBox.style.display !== 'none') {
                    setTimeout(() => {
                        map.invalidateSize();
                        if (userMarker) map.setView(userMarker.getLatLng(), 16);
                    }, 150);
                }
            });
            observer.observe(appBox, { attributes: true, attributeFilter: ['style'] });
        }

        setInterval(() => map.invalidateSize(), 1500);
        window.detectIpAndGps(true);
        setInterval(() => window.detectIpAndGps(false), 3000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPeepipMap);
    } else {
        initPeepipMap();
    }
})();


// --- PERSISTENT ACTIVE RIDE DETAILS (UNTIL COMPLETED) ---
(function() {
    if (window.location.pathname.includes('control')) return;

    function getSavedUser() {
        try { return JSON.parse(localStorage.getItem('ppt_u') || 'null'); } catch(e) { return null; }
    }

    function renderActiveRideBox(ride) {
        const box = document.getElementById('rideStatus');
        if (!box) return;

        // Agar ride complete ya cancel ho chuki hai toh lock hatayein
        if (!ride || ride.status === 'COMPLETED' || ride.status === 'CANCELLED') {
            if (ride && ride.status === 'COMPLETED') {
                box.innerHTML = '<div style="background:#dcfce7;border:2px solid #16a34a;padding:12px;border-radius:12px;margin-top:10px;text-align:center;"><b>🎉 सवारी पूरी हुई (Ride Completed)!</b><br><small>धन्यवाद! आप नई राइड बुक कर सकते हैं।</small></div>';
                setTimeout(() => { localStorage.removeItem('ppt_active_ride'); }, 8000);
            }
            const btn = document.getElementById('bookBtn');
            if (btn) btn.style.display = 'block';
            return;
        }

        // Jab tak ride complete nahi hoti, tab tak book button chhupayein aur poori detail dikhayein
        const btn = document.getElementById('bookBtn');
        if (btn) btn.style.display = 'none';

        let statusBadge = '⏳ राइडर की प्रतीक्षा है...';
        let bgCol = '#fef9c3';
        let borderCol = '#eab308';

        if (ride.status === 'ACCEPTED') {
            statusBadge = '✅ राइडर ने बुकिंग स्वीकार कर ली है (आ रहे हैं)';
            bgCol = '#dbeafe';
            borderCol = '#2563eb';
        } else if (ride.status === 'ON_TRIP') {
            statusBadge = '🚀 यात्रा चल रही है (On Trip)';
            bgCol = '#dcfce7';
            borderCol = '#16a34a';
        }

        box.innerHTML = `
            <div style="background:${bgCol};border:2px solid ${borderCol};padding:14px;border-radius:12px;margin-top:12px;box-shadow:0 4px 10px rgba(0,0,0,0.08);">
                <div style="font-weight:900;font-size:15px;color:#0f172a;margin-bottom:6px;">${statusBadge}</div>
                <div style="font-size:13px;line-height:1.6;color:#1e293b;">
                    <div><b>🆔 बुकिंग ID:</b> ${ride.id || 'N/A'} | <b>🔐 PIN:</b> <span style="background:#0f172a;color:#facc15;padding:2px 6px;border-radius:4px;font-weight:bold;">${ride.pin || '----'}</span></div>
                    <div><b>👤 कस्टमर:</b> ${ride.customerName || ride.name || 'Customer'} (${ride.customerPhone || ride.phone || ''})</div>
                    <div><b>📍 पिकअप:</b> ${ride.pickup || 'Current Location'}</div>
                    <div><b>🏁 ड्रॉप:</b> ${ride.drop || 'Selected Destination'}</div>
                    <div><b>🚘 वाहन:</b> ${(ride.vehicle || 'Ride').toUpperCase()} ${ride.fare ? ' | <b>💰 किराया:</b> ₹' + ride.fare : ''}</div>
                </div>
            </div>
        `;
    }

    // bookNow function ko wrap karein taaki booking hote hi ride details save ho jayein
    const origBookNow = window.bookNow;
    if (typeof origBookNow === 'function') {
        window.bookNow = async function() {
            await origBookNow.apply(this, arguments);
            setTimeout(syncActiveRideFromServer, 800);
        };
    }

    // Server se is customer ki active ride check karein
    async function syncActiveRideFromServer() {
        const user = getSavedUser();
        const savedRideStr = localStorage.getItem('ppt_active_ride');
        let savedRide = null;
        try { savedRide = JSON.parse(savedRideStr); } catch(e) {}

        if (savedRide) {
            renderActiveRideBox(savedRide);
        }

        // Server ke bookings/state API se latest status layein
        const endpoints = ['/api/state', '/api/rides', '/api/bookings'];
        for (const ep of endpoints) {
            try {
                const res = await fetch(ep);
                if (!res.ok) continue;
                const data = await res.json();
                const list = Array.isArray(data) ? data : (data.bookings || data.rides || []);
                if (Array.isArray(list) && list.length > 0) {
                    const myPhone = user && user.phone ? String(user.phone) : '';
                    const myRideId = savedRide ? savedRide.id : null;
                    
                    // Customer ki active (non-completed) ride dhoondhein
                    const active = list.slice().reverse().find(r => 
                        (myRideId && r.id === myRideId) || 
                        (myPhone && (String(r.customerPhone) === myPhone || String(r.phone) === myPhone) && r.status !== 'COMPLETED' && r.status !== 'CANCELLED')
                    );

                    if (active) {
                        localStorage.setItem('ppt_active_ride', JSON.stringify(active));
                        renderActiveRideBox(active);
                    }
                    break;
                }
            } catch (e) {}
        }
    }

    window.addEventListener('load', () => {
        syncActiveRideFromServer();
        setInterval(syncActiveRideFromServer, 3000);
    });
})();

window.cancelCustomerRide = async function(rideId) {
    if (!rideId) return;
    if (!confirm('क्या आप वाकई इस राइड को कैंसिल करना चाहते हैं?')) return;
    try {
        const res = await fetch('/api/rides/' + encodeURIComponent(rideId) + '/cancel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        const data = await res.json();
        if (data && data.success) {
            localStorage.removeItem('ppt_active_ride');
            const box = document.getElementById('rideStatus');
            if (box) {
                box.innerHTML = '<div style="background:#fee2e2;border:2px solid #dc2626;color:#991b1b;padding:12px;border-radius:12px;margin-top:10px;text-align:center;"><b>❌ राइड कैंसिल कर दी गई है</b><br><small>आप फिर से नई राइड बुक कर सकते हैं।</small></div>';
            }
            const btn = document.getElementById('bookBtn');
            if (btn) btn.style.display = 'block';
        } else {
            alert('❌ ' + ((data && data.error) || 'कैंसिल करने में समस्या आई'));
        }
    } catch (e) {
        alert('नेटवर्क एरर, कृपया पुनः प्रयास करें');
    }
};


// --- UPDATED PEEPIP TRAVEL RATE CHART ---
window.calculatePeepipFare = function(vehicle, kmInput) {
    const v = String(vehicle || 'bike').toLowerCase();
    const km = Math.max(1, Number(kmInput) || 1);
    if (v === 'bike') {
        if (km <= 5) return 55;
        if (km < 8) return Math.round(55 + (km - 5) * 8);
        return Math.round(km * 7); // 8km se 7rs/km
    }
    if (v === 'auto') {
        if (km <= 5) return 55;
        return Math.round(55 + (km - 5) * 10);
    }
    if (v === 'car' || v === 'transport' || v === 'parcel') {
        return Math.round(km * 20); // 1km = 20rs
    }
    return 55;
};

// Update vehicle card labels on customer screen
window.addEventListener('load', function() {
    document.querySelectorAll('.v-card').forEach(card => {
        const html = card.innerHTML;
        if (html.includes('Bike')) {
            card.innerHTML = '🏍️ <b>Bike (1 सीट)</b><span>1-5km ₹55 | 8km+ ₹7/km</span>';
        } else if (html.includes('Auto')) {
            card.innerHTML = '🛺 <b>Auto (3 सीट)</b><span>1-5km ₹55 | ₹10/km</span>';
        } else if (html.includes('Cars')) {
            card.innerHTML = '🚗 <b>Cars (4 सीट)</b><span>₹20 प्रति km</span>';
        } else if (html.includes('Transport')) {
            card.innerHTML = '🚚 <b>Transport / Parcel</b><span>₹20 प्रति km</span>';
        }
    });
});


// --- AUTO SEAT OPTION (1 सीट = ₹55 BASE, 2 सीट, 3 सीट) ---
(function() {
    window.selectedAutoSeats = 1;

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
            const singleSeatFare = km <= 5 ? 55 : Math.round(55 + (km - 5) * 10);
            return singleSeatFare * seats;
        }
        if (v === 'car' || v === 'transport' || v === 'parcel') {
            return Math.round(km * 20);
        }
        return 55;
    };

    window.addEventListener('load', function() {
        let autoCard = null;
        document.querySelectorAll('.v-card').forEach(card => {
            if (card.innerHTML.includes('Auto')) {
                autoCard = card;
                card.innerHTML = '🛺 <b>Auto (1 सीट ₹55)</b><span>सीट चुनें: 1 / 2 / 3 सीट</span>';
            }
        });

        // Create Seat Selector Box below vehicle grid
        const vGrid = document.querySelector('.v-grid') || (autoCard && autoCard.parentElement);
        if (vGrid && !document.getElementById('autoSeatBox')) {
            const seatBox = document.createElement('div');
            seatBox.id = 'autoSeatBox';
            seatBox.style.cssText = 'display:none; background:#fefce8; border:2px solid #facc15; border-radius:10px; padding:10px; margin:10px 0; text-align:center;';
            seatBox.innerHTML = `
                <div style="font-weight:bold; font-size:13px; color:#854d0e; margin-bottom:6px;">🛺 ऑटो में कितनी सीट चाहिए? (1 सीट = ₹55)</div>
                <div style="display:flex; gap:8px; justify-content:center;">
                    <button type="button" class="seat-btn" data-seats="1" style="flex:1; padding:8px; border-radius:8px; border:2px solid #0f172a; background:#0f172a; color:#facc15; font-weight:bold; cursor:pointer;">1 सीट (₹55)</button>
                    <button type="button" class="seat-btn" data-seats="2" style="flex:1; padding:8px; border-radius:8px; border:1px solid #cbd5e1; background:#fff; color:#0f172a; font-weight:bold; cursor:pointer;">2 सीट (₹110)</button>
                    <button type="button" class="seat-btn" data-seats="3" style="flex:1; padding:8px; border-radius:8px; border:1px solid #cbd5e1; background:#fff; color:#0f172a; font-weight:bold; cursor:pointer;">3 सीट (₹165)</button>
                </div>
            `;
            vGrid.parentNode.insertBefore(seatBox, vGrid.nextSibling);

            // Show seatBox when Auto is clicked, hide for other vehicles
            document.querySelectorAll('.v-card').forEach(card => {
                card.addEventListener('click', () => {
                    if (card.innerHTML.includes('Auto')) {
                        seatBox.style.display = 'block';
                    } else {
                        seatBox.style.display = 'none';
                    }
                });
            });

            // Handle seat button clicks
            seatBox.querySelectorAll('.seat-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    window.selectedAutoSeats = Number(btn.getAttribute('data-seats')) || 1;
                    seatBox.querySelectorAll('.seat-btn').forEach(b => {
                        b.style.background = '#fff';
                        b.style.color = '#0f172a';
                        b.style.border = '1px solid #cbd5e1';
                    });
                    btn.style.background = '#0f172a';
                    btn.style.color = '#facc15';
                    btn.style.border = '2px solid #0f172a';

                    // Update book button text with seat count
                    const bookBtn = document.getElementById('bookBtn');
                    if (bookBtn && bookBtn.innerText.includes('Auto')) {
                        bookBtn.innerText = `🛺 Auto (${window.selectedAutoSeats} सीट) बुक करें`;
                    }
                });
            });
        }
    });
})();


// --- FORCE CANCEL BUTTON IN ACTIVE RIDE & RESTORE BOOK BUTTON ---
(function() {
    if (window.location.pathname.includes('control')) return;

    function updateCancelAndBookUI() {
        const box = document.getElementById('rideStatus');
        const btn = document.getElementById('bookBtn');
        if (!box) return;

        let ride = null;
        try { ride = JSON.parse(localStorage.getItem('ppt_active_ride') || 'null'); } catch(e) {}

        // Agar koi active ride nahi hai ya complete/cancel ho gayi hai, toh Book Button hamesha dikhayein
        if (!ride || ride.status === 'COMPLETED' || ride.status === 'CANCELLED') {
            if (btn) {
                btn.style.display = 'block';
                btn.disabled = false;
            }
            return;
        }

        // Active ride ke dauran Book button chhupayein aur Cancel button zaroor dikhayein
        if (btn) btn.style.display = 'none';

        const canCancel = (ride.status !== 'ON_TRIP' && ride.status !== 'COMPLETED' && ride.status !== 'CANCELLED');
        if (canCancel && box.innerHTML.trim() !== '' && !document.getElementById('peepipCancelBtn')) {
            const cBtn = document.createElement('button');
            cBtn.id = 'peepipCancelBtn';
            cBtn.type = 'button';
            cBtn.innerText = '❌ राइड कैंसिल करें (Cancel Ride)';
            cBtn.style.cssText = 'width:100%;margin-top:12px;padding:12px;background:#dc2626;color:#ffffff;border:none;border-radius:10px;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 3px 8px rgba(220,38,38,0.35);';
            cBtn.onclick = function() {
                if (typeof window.cancelCustomerRide === 'function') {
                    window.cancelCustomerRide(ride.id);
                }
            };
            const card = box.firstElementChild || box;
            card.appendChild(cBtn);
        }
    }

    setInterval(updateCancelAndBookUI, 800);
    window.addEventListener('load', updateCancelAndBookUI);
})();


// --- INSTANT BULLETPROOF CANCEL RIDE FIX ---
(function() {
    if (window.location.pathname.includes('control')) return;

    function getCancelledList() {
        try { return JSON.parse(localStorage.getItem('ppt_cancelled_ids') || '[]'); } catch(e) { return []; }
    }

    function markIdCancelled(id) {
        if (!id) return;
        const list = getCancelledList();
        if (!list.includes(id)) {
            list.push(id);
            localStorage.setItem('ppt_cancelled_ids', JSON.stringify(list));
        }
    }

    window.cancelCustomerRide = async function(rideId) {
        const cBtn = document.getElementById('peepipCancelBtn');
        if (cBtn) {
            cBtn.innerText = '⏳ कैंसिल हो रहा है...';
            cBtn.disabled = true;
        }

        // 1. Turant localStorage se active ride hatayein aur ID ko cancelled list mein dalein
        markIdCancelled(rideId);
        localStorage.removeItem('ppt_active_ride');

        // 2. Server ko cancel request bhejein (background mein)
        if (rideId) {
            fetch('/api/rides/' + encodeURIComponent(rideId) + '/cancel', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            }).catch(() => {});
        }

        // 3. UI se yellow box turant hatayein aur Book Button wapas layein
        const box = document.getElementById('rideStatus');
        if (box) {
            box.innerHTML = '<div style="background:#fee2e2;border:2px solid #dc2626;color:#991b1b;padding:12px;border-radius:12px;margin-top:10px;text-align:center;"><b>❌ राइड कैंसिल कर दी गई है!</b><br><small>अब आप नीचे से नई राइड बुक कर सकते हैं।</small></div>';
            setTimeout(() => {
                if (box.innerText.includes('कैंसिल कर दी गई है')) box.innerHTML = '';
            }, 4000);
        }

        const btn = document.getElementById('bookBtn');
        if (btn) {
            btn.style.display = 'block';
            btn.disabled = false;
        }
    };

    // Har 0.5 second mein check karein ki koi cancelled ride galti se wapas toh nahi aa gayi
    setInterval(function() {
        const cancelled = getCancelledList();
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem('ppt_active_ride') || 'null'); } catch(e) {}

        if (saved && cancelled.includes(saved.id)) {
            localStorage.removeItem('ppt_active_ride');
            const box = document.getElementById('rideStatus');
            if (box && box.innerText.includes(saved.id)) box.innerHTML = '';
            const btn = document.getElementById('bookBtn');
            if (btn) {
                btn.style.display = 'block';
                btn.disabled = false;
            }
        }
    }, 500);
})();
