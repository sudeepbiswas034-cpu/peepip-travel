
document.addEventListener("DOMContentLoaded", function() {
    let mapEl = document.getElementById('map') || document.getElementById('map-container') || document.querySelector('.map-box');
    if (!mapEl) {
        mapEl = document.createElement('div');
        mapEl.id = 'map';
        mapEl.style.cssText = 'height: 400px; width: 100%; border-radius: 12px; margin: 12px 0; z-index: 1;';
        document.body.prepend(mapEl);
    } else {
        mapEl.innerHTML = '';
        mapEl.style.height = mapEl.style.height || '400px';
    }

    let statusEl = document.getElementById('gps-status');
    if (!statusEl) {
        statusEl = document.createElement('div');
        statusEl.id = 'gps-status';
        statusEl.style.cssText = 'padding: 8px 12px; background: #e8f5e9; color: #2e7d32; font-weight: bold; border-radius: 8px; margin-bottom: 10px; font-size: 14px;';
        statusEl.innerText = 'GPS Status: Connecting...';
        mapEl.parentNode.insertBefore(statusEl, mapEl);
    }

    const map = L.map(mapEl.id).setView([21.2514, 81.6296], 15);
    const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' });
    const satelliteLayer = L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', { attribution: '© Esri' });
    
    satelliteLayer.addTo(map);
    L.control.layers({ "Satellite View": satelliteLayer, "Street Map": streetLayer }).addTo(map);

    let userMarker = null;
    let firstLoad = true;
    let gpsInterval = null;

    function setMarker(lat, lng, text) {
        if (!userMarker) {
            userMarker = L.marker([lat, lng], { draggable: true }).addTo(map).bindPopup(text).openPopup();
            userMarker.on('dragend', function(e) {
                const pos = e.target.getLatLng();
                statusEl.innerText = 'Manual Pin Set: ' + pos.lat.toFixed(5) + ', ' + pos.lng.toFixed(5);
                syncLocation(pos.lat, pos.lng);
            });
        } else {
            userMarker.setLatLng([lat, lng]);
        }
        if (firstLoad) {
            map.setView([lat, lng], 16);
            firstLoad = false;
        }
        syncLocation(lat, lng);
    }

    function updateGPS() {
        if (!navigator.geolocation) {
            statusEl.innerText = 'GPS support nahi hai. Map par click karke location chunein.';
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const lat = pos.coords.latitude;
                const lng = pos.coords.longitude;
                statusEl.style.background = '#e8f5e9';
                statusEl.style.color = '#2e7d32';
                statusEl.innerText = 'Live GPS Active: ' + lat.toFixed(5) + ', ' + lng.toFixed(5);
                setMarker(lat, lng, '<b>Aapki Live Location</b>');
            },
            (err) => {
                statusEl.style.background = '#ffebee';
                statusEl.style.color = '#c62828';
                if (err.code === 1) {
                    statusEl.innerText = 'Error 1: Location Permission Allow karein ya Map par click karein.';
                    clearInterval(gpsInterval);
                } else {
                    statusEl.innerText = 'GPS Signal weak hai. Map par click karke apni location set karein.';
                }
                if (!userMarker) setMarker(21.2514, 81.6296, '<b>Pin ko khiskakar apni location par rakhein</b>');
            },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 5000 }
        );
    }

    map.on('click', function(e) {
        statusEl.style.background = '#e3f2fd';
        statusEl.style.color = '#1565c0';
        statusEl.innerText = 'Selected Location: ' + e.latlng.lat.toFixed(5) + ', ' + e.latlng.lng.toFixed(5);
        setMarker(e.latlng.lat, e.latlng.lng, '<b>Chuni hui Location</b>');
    });

    async function syncLocation(lat, lng) {
        try {
            await fetch('/api/update-location', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: localStorage.getItem('userId') || localStorage.getItem('phone') || 'user_' + Math.floor(Math.random()*1000),
                    role: window.location.pathname.includes('control') ? 'rider' : 'customer',
                    latitude: lat,
                    longitude: lng
                })
            });
        } catch (e) {}
    }

    setTimeout(() => map.invalidateSize(), 500);
    updateGPS();
    gpsInterval = setInterval(updateGPS, 3000);
});
