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
