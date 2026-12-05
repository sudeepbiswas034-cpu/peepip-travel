window.addEventListener("load", function() {
    // 1. Upar bane kisi bhi extra/galat map div ko hatayein jo header ke upar ho
    const header = document.querySelector('header, .header, .top-bar, .navbar') || document.body.firstElementChild;
    
    // Sabhi purane map containers ko check karein
    document.querySelectorAll('[id*="map"], [class*="map"]').forEach(el => {
        // Agar koi element yellow header se pehle (upar) aa raha hai, toh use hide kar dein
        if (header && (el.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING)) {
            el.style.display = 'none';
        }
    });

    // 2. Yellow header ke theek neeche aur booking panel ke upar wala asli map area dhoondhein
    let targetContainer = null;
    const myGpsBtn = Array.from(document.querySelectorAll('button, div, span')).find(el => el.innerText && el.innerText.trim() === 'My GPS');
    
    if (myGpsBtn && myGpsBtn.parentElement) {
        targetContainer = myGpsBtn.parentElement;
    } else if (header && header.nextElementSibling) {
        targetContainer = header.nextElementSibling;
    }

    // Agar targetContainer mil gaya, toh usi ke andar clean Leaflet div banayein
    let leafletBox = document.getElementById('peepip-real-leaflet');
    if (!leafletBox) {
        leafletBox = document.createElement('div');
        leafletBox.id = 'peepip-real-leaflet';
    }

    if (targetContainer) {
        // Purane canvas/iframe/broken images ko safai se hatayein (My GPS button ko chhod kar)
        Array.from(targetContainer.children).forEach(child => {
            if (child !== myGpsBtn && !child.contains(myGpsBtn) && child.id !== 'peepip-real-leaflet') {
                child.style.display = 'none';
            }
        });
        targetContainer.style.position = 'relative';
        targetContainer.style.height = '340px';
        targetContainer.style.width = '100%';
        targetContainer.style.overflow = 'hidden';
        targetContainer.prepend(leafletBox);
    } else {
        document.body.prepend(leafletBox);
    }

    leafletBox.style.cssText = 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 1;';
    if (myGpsBtn) {
        myGpsBtn.style.position = 'absolute';
        myGpsBtn.style.top = '12px';
        myGpsBtn.style.right = '12px';
        myGpsBtn.style.zIndex = '1000';
    }

    // 3. Leaflet Map Initialize Karein (Default: Kapsi, Kanker, Chhattisgarh)
    const defaultLat = 19.9145;
    const defaultLng = 80.7511;
    const map = L.map('peepip-real-leaflet', { zoomControl: true }).setView([defaultLat, defaultLng], 15);

    const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    });
    const satelliteLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', {
        attribution: '© Esri Satellite'
    });

    streetLayer.addTo(map);
    L.control.layers({ "Street Map": streetLayer, "Satellite": satelliteLayer }, null, { position: 'bottomleft' }).addTo(map);

    let userMarker = null;
    let firstLoad = true;

    function updatePin(lat, lng, label) {
        if (!userMarker) {
            userMarker = L.marker([lat, lng], { draggable: true }).addTo(map).bindPopup(label).openPopup();
            userMarker.on('dragend', function(e) {
                const p = e.target.getLatLng();
                updatePin(p.lat, p.lng, `Manual Pin: ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`);
            });
        } else {
            userMarker.setLatLng([lat, lng]);
        }

        if (firstLoad) {
            map.setView([lat, lng], 16);
            firstLoad = false;
        }

        // Neeche wali black strip update karein
        document.querySelectorAll('div, span').forEach(el => {
            if (el.children.length === 0 && (el.innerText.includes('Exact GPS') || el.innerText.includes('IP:'))) {
                el.innerText = `📍 ${label} | ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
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

    function runGPS(recenter = false) {
        if (!navigator.geolocation) {
            updatePin(defaultLat, defaultLng, "Kapsi, Kanker");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (recenter) firstLoad = true;
                updatePin(pos.coords.latitude, pos.coords.longitude, "Live GPS Active");
            },
            () => {
                if (!userMarker) updatePin(defaultLat, defaultLng, "Kapsi, Kanker (Tap map to pin)");
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 5000 }
        );
    }

    map.on('click', (e) => updatePin(e.latlng.lat, e.latlng.lng, "Selected Spot"));

    if (myGpsBtn) {
        myGpsBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            runGPS(true);
        };
    }

    setTimeout(() => map.invalidateSize(), 300);
    setTimeout(() => map.invalidateSize(), 1000);

    runGPS();
    setInterval(() => runGPS(false), 3000);
});
