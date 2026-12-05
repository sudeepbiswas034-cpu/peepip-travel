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


// --- RIDER-ONLY ACCEPT, CUSTOMER RATING & FEEDBACK, OWNER/ADMIN DASHBOARD ---
(function() {
    const isControl = window.location.pathname.includes('control');

    if (!isControl) {
        window.selectedStarRating = 5;

        window.setPeepipStar = function(star) {
            window.selectedStarRating = star;
            for (let i = 1; i <= 5; i++) {
                const el = document.getElementById('pStar_' + i);
                if (el) el.style.color = i <= star ? '#f59e0b' : '#cbd5e1';
            }
        };

        window.submitRideFeedback = async function(rideId) {
            const fbInput = document.getElementById('peepipFeedbackTxt');
            const feedback = fbInput ? fbInput.value.trim() : '';
            const rating = window.selectedStarRating || 5;
            try {
                const res = await fetch('/api/rides/' + encodeURIComponent(rideId) + '/rate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ rating, feedback })
                });
                const data = await res.json();
                if (data && data.success) {
                    localStorage.removeItem('ppt_active_ride');
                    localStorage.setItem('ppt_rated_' + rideId, '1');
                    const box = document.getElementById('rideStatus');
                    if (box) {
                        box.innerHTML = '<div style="background:#dcfce7;border:2px solid #16a34a;padding:14px;border-radius:12px;margin-top:10px;text-align:center;color:#14532d;"><b>🙏 धन्यवाद! आपकी ⭐ ' + rating + ' स्टार रेटिंग और फीडबैक सबमिट हो गया है।</b></div>';
                        setTimeout(() => { box.innerHTML = ''; }, 4000);
                    }
                    const btn = document.getElementById('bookBtn');
                    if (btn) { btn.style.display = 'block'; btn.disabled = false; }
                }
            } catch (e) {
                alert('रेटिंग भेजने में त्रुटि हुई');
            }
        };

        setInterval(function() {
            let ride = null;
            try { ride = JSON.parse(localStorage.getItem('ppt_active_ride') || 'null'); } catch(e) {}
            if (!ride || ride.status !== 'COMPLETED') return;
            if (localStorage.getItem('ppt_rated_' + ride.id)) return;

            const box = document.getElementById('rideStatus');
            if (!box || document.getElementById('peepipRatingForm')) return;

            box.innerHTML = '<div id="peepipRatingForm" style="background:#fff;border:2px solid #facc15;padding:15px;border-radius:14px;margin-top:12px;text-align:center;">' +
                '<div style="font-weight:900;font-size:16px;color:#0f172a;">🎉 सवारी पूरी हुई! राइडर को रेटिंग दें</div>' +
                '<div style="font-size:12px;color:#475569;">राइडर: <b>' + (ride.driverName || 'Peepip Rider') + '</b> | ID: ' + ride.id + '</div>' +
                '<div style="font-size:32px;margin:10px 0;cursor:pointer;">' +
                '<span id="pStar_1" onclick="window.setPeepipStar(1)" style="color:#f59e0b;">★</span>' +
                '<span id="pStar_2" onclick="window.setPeepipStar(2)" style="color:#f59e0b;">★</span>' +
                '<span id="pStar_3" onclick="window.setPeepipStar(3)" style="color:#f59e0b;">★</span>' +
                '<span id="pStar_4" onclick="window.setPeepipStar(4)" style="color:#f59e0b;">★</span>' +
                '<span id="pStar_5" onclick="window.setPeepipStar(5)" style="color:#f59e0b;">★</span>' +
                '</div>' +
                '<textarea id="peepipFeedbackTxt" rows="2" placeholder="राइडर के बारे में फीडबैक लिखें..." style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;box-sizing:border-box;"></textarea>' +
                '<button type="button" onclick="window.submitRideFeedback(\'' + ride.id + '\')" style="width:100%;margin-top:10px;padding:11px;background:#0f172a;color:#facc15;border:none;border-radius:10px;font-weight:900;font-size:14px;cursor:pointer;">⭐ रेटिंग और फीडबैक सबमिट करें</button>' +
                '</div>';
        }, 1000);
    }

    if (isControl) {
        function getStaffInfo() {
            let role = '', token = '';
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                const val = localStorage.getItem(k) || '';
                if (val.includes('"role"')) {
                    try { const o = JSON.parse(val); if (o.role) role = String(o.role).toLowerCase(); if (o.token) token = o.token; } catch(e) {}
                }
                if (!token && (k.includes('token') || val.startsWith('eyJ'))) token = val;
            }
            return { role, token };
        }

        setInterval(function() {
            const { role } = getStaffInfo();
            if (role === 'owner' || role === 'admin') {
                document.querySelectorAll('button').forEach(btn => {
                    const txt = btn.innerText || '';
                    if (txt.includes('ACCEPT') || txt.includes('स्वीकार')) btn.style.display = 'none';
                });
            }
        }, 700);

        async function loadFeedbackDash() {
            const { role, token } = getStaffInfo();
            if (role !== 'owner' && role !== 'admin') return;

            let dash = document.getElementById('ownerAdminRatingDash');
            if (!dash) {
                dash = document.createElement('div');
                dash.id = 'ownerAdminRatingDash';
                dash.style.cssText = 'max-width:440px;margin:14px auto;padding:0 16px;';
                const mapWrap = document.getElementById('controlMapWrap');
                if (mapWrap && mapWrap.parentNode) mapWrap.parentNode.insertBefore(dash, mapWrap.nextSibling);
                else document.body.appendChild(dash);
            }

            try {
                const res = await fetch('/api/ratings', { headers: token ? { 'Authorization': 'Bearer ' + token } : {} });
                if (!res.ok) return;
                const data = await res.json();
                const rides = data.rides || [];
                const rated = rides.filter(r => r.rating);
                const avg = rated.length ? (rated.reduce((s, r) => s + Number(r.rating), 0) / rated.length).toFixed(1) : '5.0';

                const rows = rides.length === 0
                    ? '<div style="font-size:12px;color:#64748b;text-align:center;padding:8px;">अभी तक कोई रेटिंग नहीं है।</div>'
                    : rides.slice(0, 15).map(r => '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px;margin-top:6px;font-size:12px;">' +
                        '<div style="display:flex;justify-content:space-between;font-weight:bold;"><span>🏍️ ' + (r.driverName || 'Rider') + '</span><span style="color:#d97706;">' + (r.rating ? '⭐ ' + r.rating + '/5' : '⏳ Pending') + '</span></div>' +
                        '<div>👤 ' + (r.customerName || r.name || 'Customer') + ' (' + r.id + ')</div>' +
                        '<div style="background:#fefce8;padding:4px 6px;border-radius:5px;margin-top:4px;">💬 "' + (r.feedback || 'कोई फीडबैक नहीं') + '"</div></div>').join('');

                dash.innerHTML = '<div style="background:#fff;border:2px solid #0f172a;border-radius:12px;padding:12px;">' +
                    '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">' +
                    '<b style="font-size:14px;">📊 राइडर रेटिंग और फीडबैक (' + role.toUpperCase() + ')</b>' +
                    '<span style="background:#fef08a;padding:2px 8px;border-radius:6px;font-weight:bold;font-size:12px;">⭐ Avg: ' + avg + '</span></div>' +
                    '<div style="max-height:240px;overflow-y:auto;">' + rows + '</div></div>';
            } catch (e) {}
        }

        setInterval(loadFeedbackDash, 4000);
        window.addEventListener('load', loadFeedbackDash);
    }
})();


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


// --- GOOGLE MAPS STYLE FULL-SCREEN UI, HINDI+ENGLISH LABELS & BLUE GPS DOT ---
(function() {
    if (window.location.pathname.includes('control')) return;

    // 1. Inject Google Maps Style CSS (Blue pulsing dot, full-screen map, clean bottom sheet)
    const style = document.createElement('style');
    style.innerHTML = `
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
    `;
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


// --- LIVE KM DISTANCE BOARD (PAKHANJUR, PREMNAGAR, KAPSI & ANY PLACE) ---
(function() {
    if (window.location.pathname.includes('control')) return;

    window.selectQuickDrop = function(placeName) {
        const dInput = document.getElementById('drop');
        if (!dInput) return;
        dInput.value = placeName;
        dInput.dispatchEvent(new Event('input', { bubbles: true }));
        dInput.dispatchEvent(new Event('change', { bubbles: true }));
    };

    window.addEventListener('load', function() {
        const dInput = document.getElementById('drop');
        if (!dInput || document.getElementById('peepipQuickPlaces')) return;

        // 1. Add Quick Place Chips (Pakhanjur, Premnagar, Kapsi, Bhanupratappur, Kanker)
        const chipsBar = document.createElement('div');
        chipsBar.id = 'peepipQuickPlaces';
        chipsBar.style.cssText = 'display:flex; gap:6px; overflow-x:auto; padding:6px 2px; margin-top:4px; white-space:nowrap;';
        const places = ['Pakhanjur', 'Premnagar', 'Kapsi', 'Bhanupratappur', 'Kanker'];
        chipsBar.innerHTML = places.map(p => 
            `<button type="button" onclick="window.selectQuickDrop('${p}')" style="background:#eff6ff; color:#1d4ed8; border:1px solid #93c5fd; border-radius:20px; padding:5px 11px; font-size:12px; font-weight:bold; cursor:pointer; flex-shrink:0;">📍 ${p}</button>`
        ).join('');

        dInput.parentNode.insertBefore(chipsBar, dInput.nextSibling);

        // 2. Add Live KM Distance Banner Box
        const kmBanner = document.createElement('div');
        kmBanner.id = 'peepipKmBanner';
        kmBanner.style.cssText = 'display:none; background:linear-gradient(135deg,#0f172a,#1e293b); color:#ffffff; padding:11px 14px; border-radius:12px; margin:8px 0; border-left:5px solid #facc15; box-shadow:0 3px 10px rgba(0,0,0,0.12);';
        chipsBar.parentNode.insertBefore(kmBanner, chipsBar.nextSibling);

        // 3. Watch route summary updates and display clear "Aapki Location se [Place] ki doori: X km"
        setInterval(function() {
            const summary = document.getElementById('peepipRouteSummary');
            const pInput = document.getElementById('pickup');
            if (summary && summary.innerText.includes('km') && dInput.value.trim()) {
                summary.style.display = 'none'; // Hide old small strip
                const kmVal = window.lastCalculatedKm || 1;
                const fromTxt = (pInput && pInput.value.trim()) ? pInput.value.trim().split(',')[0] : 'आपकी लोकेशन';
                const toTxt = dInput.value.trim();
                const bikeF = window.calculatePeepipFare ? window.calculatePeepipFare('bike', kmVal, 1) : 55;
                const autoF = window.calculatePeepipFare ? window.calculatePeepipFare('auto', kmVal, window.selectedAutoSeats || 1) : 55;
                const carF = window.calculatePeepipFare ? window.calculatePeepipFare('car', kmVal, 1) : 20;

                kmBanner.style.display = 'block';
                kmBanner.innerHTML = `
                    <div style="font-size:12px; color:#94a3b8;">📍 ${fromTxt} से <b>${toTxt}</b> की सड़क दूरी:</div>
                    <div style="font-size:18px; font-weight:900; color:#facc15; margin:2px 0;">🛣️ ${kmVal} km <span style="font-size:12px; color:#e2e8f0; font-weight:normal;">(अनुमानित समय: ~${Math.max(2, Math.round(kmVal * 1.8))} मिनट)</span></div>
                    <div style="font-size:12px; color:#bbf7d0; margin-top:4px; border-top:1px solid #334155; padding-top:4px;">
                        🏍️ Bike: <b>₹${bikeF}</b> &nbsp;|&nbsp; 🛺 Auto: <b>₹${autoF}</b> &nbsp;|&nbsp; 🚗 Car: <b>₹${carF}</b>
                    </div>
                `;
            }
        }, 600);
    });
})();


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
                    kmBanner.innerHTML = `
                        <div style="font-size:12px; color:#94a3b8;">📍 चुनी गई मंजिल: <b>${placeName}</b></div>
                        <div style="font-size:18px; font-weight:900; color:#facc15; margin:2px 0;">🛣️ ${km} km <span style="font-size:12px; color:#e2e8f0; font-weight:normal;">(~${mins} मिनट)</span></div>
                        <div style="font-size:12px; color:#bbf7d0; margin-top:4px; border-top:1px solid #334155; padding-top:4px;">
                            🏍️ Bike: <b>₹${bikeF}</b> &nbsp;|&nbsp; 🛺 Auto: <b>₹${autoF}</b> &nbsp;|&nbsp; 🚗 Car: <b>₹${carF}</b>
                        </div>
                    `;
                }

                // 4. Show Interactive "Book Ride Here" Popup directly on the tapped map spot!
                const popupHtml = `
                    <div style="min-width:190px; font-family:sans-serif; text-align:center;">
                        <div style="font-weight:900; font-size:13px; color:#0f172a; margin-bottom:3px;">🏁 ${placeName}</div>
                        <div style="font-size:12px; color:#1d4ed8; font-weight:bold; margin-bottom:6px;">🛣️ ${km} km (~ ${mins} min) • Bike ₹${bikeF}</div>
                        <button type="button" onclick="window.bookFromMapTap()" style="width:100%; padding:8px 10px; background:#0f172a; color:#facc15; border:none; border-radius:8px; font-weight:900; font-size:13px; cursor:pointer;">🚀 यहाँ की राइड बुक करें</button>
                    </div>
                `;
                tapDropMarker.setPopupContent(popupHtml).openPopup();
            });
        }, 1500);
    });
})();
