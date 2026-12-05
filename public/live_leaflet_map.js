(function() {
    function initPeepipMap() {
        const frame = document.getElementById('osmLiveFrame');
        if (!frame) return;

        // 1. Blocked OpenStreetMap iframe ko hatakar uski jagah asli Leaflet div lagayein
        const mapDiv = document.createElement('div');
        mapDiv.id = 'peepipLeafletMap';
        mapDiv.style.cssText = 'width: 100%; height: 100%; position: absolute; top: 0; left: 0; z-index: 1;';
        frame.parentNode.replaceChild(mapDiv, frame);

        // 2. Leaflet Map Initialize Karein (Default: Kapsi, Kanker, Chhattisgarh)
        const defaultLat = 19.9145;
        const defaultLng = 80.7511;
        const map = L.map('peepipLeafletMap', { zoomControl: true }).setView([defaultLat, defaultLng], 15);

        const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap'
        });
        const satelliteLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', {
            attribution: '© Esri'
        });

        streetLayer.addTo(map);
        L.control.layers({ "Street": streetLayer, "Satellite": satelliteLayer }, null, { position: 'topleft' }).addTo(map);

        let userMarker = null;
        let firstLoad = true;

        function setLocation(lat, lng, label) {
            if (!userMarker) {
                userMarker = L.marker([lat, lng], { draggable: true }).addTo(map)
                    .bindPopup(`<b>${label}</b>`).openPopup();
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

            // Neeche wali black strip (gpsTxt) update karein
            const gpsTxt = document.getElementById('gpsTxt');
            if (gpsTxt) {
                gpsTxt.innerText = `📍 ${label} | ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
            }

            // Server par har 3 second mein live location sync karein
            fetch('/api/update-location', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: localStorage.getItem('userId') || 'customer_user',
                    role: 'customer',
                    latitude: lat,
                    longitude: lng
                })
            }).catch(() => {});
        }

        // Global function taaki "My GPS" button (detectIpAndGps) seedha ise chalaye
        window.detectIpAndGps = function(recenter) {
            if (!navigator.geolocation) {
                setLocation(defaultLat, defaultLng, "Kapsi, Kanker (Tap map to pin)");
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (recenter) firstLoad = true;
                    setLocation(pos.coords.latitude, pos.coords.longitude, "Live GPS Active");
                },
                () => {
                    if (!userMarker) {
                        setLocation(defaultLat, defaultLng, "Kapsi, Kanker (Tap map to pin)");
                    }
                },
                { enableHighAccuracy: false, timeout: 8000, maximumAge: 5000 }
            );
        };

        // Map par click karne se pin set ho
        map.on('click', (e) => setLocation(e.latlng.lat, e.latlng.lng, "Selected Location"));

        // 3. Jab appBox (display:none se block) khule, tab map ka size turant fix karein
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

        // Har 1 second mein shuruat mein size check aur 3 second mein GPS update
        setInterval(() => {
            if (appBox && appBox.style.display !== 'none') {
                map.invalidateSize();
            }
        }, 1500);

        window.detectIpAndGps(true);
        setInterval(() => window.detectIpAndGps(false), 3000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPeepipMap);
    } else {
        initPeepipMap();
    }
})();
