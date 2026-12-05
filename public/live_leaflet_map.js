window.addEventListener("load", function() {
    // 1. Pehle kisi bhi purane ya broken map element / canvas ko saaf karein
    document.querySelectorAll('iframe, canvas').forEach(el => {
        if (!el.closest('.leaflet-container')) el.remove();
    });

    // 2. Original UI mein map container dhoondhein ya header ke theek neeche lagayein
    const header = document.querySelector('header, .header, .navbar') || document.body.firstElementChild;
    let mapEl = document.getElementById('map') || document.getElementById('map-container') || document.querySelector('[id*="map"]');

    if (!mapEl) {
        mapEl = document.createElement('div');
        mapEl.id = 'peepip-live-map';
        if (header && header.nextSibling) {
            header.parentNode.insertBefore(mapEl, header.nextSibling);
        } else {
            document.body.prepend(mapEl);
        }
    }

    // Map ko full-screen clean look dein (Yellow header ke neeche)
    mapEl.innerHTML = '';
    mapEl.style.cssText = 'position: relative; width: 100%; height: calc(100vh - 140px); min-height: 450px; z-index: 1; background: #e5e3df;';

    // 3. Leaflet Map Initialize Karein (Default: Kapsi, Kanker, Chhattisgarh)
    const defaultLat = 19.9145;
    const defaultLng = 80.7511;
    const map = L.map(mapEl.id, { zoomControl: false }).setView([defaultLat, defaultLng], 15);

    const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    });
    const satelliteLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', {
        attribution: '© Esri Satellite'
    });

    // Default mein Street Map (ya Satellite) chalu rakhein
    streetLayer.addTo(map);
    L.control.layers({ "Street Map": streetLayer, "Satellite View": satelliteLayer }, null, { position: 'topleft' }).addTo(map);

    let userMarker = null;
    let firstLoad = true;

    // Location Text aur Pin Update Karne ka Function
    function updateUIAndPin(lat, lng, statusText) {
        if (!userMarker) {
            userMarker = L.marker([lat, lng], { draggable: true }).addTo(map)
                .bindPopup("<b>Aapki Location</b>").openPopup();
            userMarker.on('dragend', function(e) {
                const pos = e.target.getLatLng();
                updateUIAndPin(pos.lat, pos.lng, `Manual Pin: ${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}`);
            });
        } else {
            userMarker.setLatLng([lat, lng]);
        }

        if (firstLoad) {
            map.setView([lat, lng], 16);
            firstLoad = false;
        }

        // Neeche wale black bar mein live status update karein
        const allDivs = document.querySelectorAll('div, span, p');
        allDivs.forEach(el => {
            if (el.children.length === 0 && (el.innerText.includes('Exact GPS') || el.innerText.includes('IP:'))) {
                el.innerText = `📍 ${statusText} (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
            }
        });

        // Server ko 3-sec sync bhejein
        fetch('/api/update-location', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: localStorage.getItem('userId') || 'guest_user',
                role: window.location.pathname.includes('control') ? 'rider' : 'customer',
                latitude: lat,
                longitude: lng
            })
        }).catch(() => {});
    }

    // Live GPS Tracking Function
    function trackGPS(forceCenter = false) {
        if (!navigator.geolocation) {
            updateUIAndPin(defaultLat, defaultLng, "GPS Unavailable - Map par click karein");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (forceCenter) firstLoad = true;
                updateUIAndPin(pos.coords.latitude, pos.coords.longitude, "Live GPS Active");
            },
            (err) => {
                if (!userMarker) {
                    updateUIAndPin(defaultLat, defaultLng, "Kapsi, Kanker (Map par click karke pin set karein)");
                }
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 5000 }
        );
    }

    // Map par click karne se pin set ho
    map.on('click', function(e) {
        updateUIAndPin(e.latlng.lat, e.latlng.lng, "Selected Location");
    });

    // Purane "My GPS" button ko naye Leaflet map se jodein
    document.querySelectorAll('button, div').forEach(btn => {
        if (btn.innerText && btn.innerText.trim().includes('My GPS')) {
            btn.style.zIndex = '999';
            btn.onclick = function(e) {
                e.preventDefault();
                trackGPS(true);
            };
        }
    });

    // Grey screen rokne ke liye size refresh
    setTimeout(() => map.invalidateSize(), 300);
    setTimeout(() => map.invalidateSize(), 1000);

    trackGPS();
    setInterval(() => trackGPS(false), 3000);
});
