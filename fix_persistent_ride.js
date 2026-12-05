const fs = require('fs');

// 1. Update public/app.js to use localStorage instead of sessionStorage so user data never vanishes
let appJs = fs.readFileSync('public/app.js', 'utf8');
appJs = appJs.replace(/sessionStorage/g, 'localStorage');
fs.writeFileSync('public/app.js', appJs, 'utf8');
console.log('✅ public/app.js mein permanent localStorage set ho gaya!');

// 2. Append Persistent Active Ride Tracker to public/live_leaflet_map.js
const persistRideCode = `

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

        box.innerHTML = \`
            <div style="background:\${bgCol};border:2px solid \${borderCol};padding:14px;border-radius:12px;margin-top:12px;box-shadow:0 4px 10px rgba(0,0,0,0.08);">
                <div style="font-weight:900;font-size:15px;color:#0f172a;margin-bottom:6px;">\${statusBadge}</div>
                <div style="font-size:13px;line-height:1.6;color:#1e293b;">
                    <div><b>🆔 बुकिंग ID:</b> \${ride.id || 'N/A'} | <b>🔐 PIN:</b> <span style="background:#0f172a;color:#facc15;padding:2px 6px;border-radius:4px;font-weight:bold;">\${ride.pin || '----'}</span></div>
                    <div><b>👤 कस्टमर:</b> \${ride.customerName || ride.name || 'Customer'} (\${ride.customerPhone || ride.phone || ''})</div>
                    <div><b>📍 पिकअप:</b> \${ride.pickup || 'Current Location'}</div>
                    <div><b>🏁 ड्रॉप:</b> \${ride.drop || 'Selected Destination'}</div>
                    <div><b>🚘 वाहन:</b> \${(ride.vehicle || 'Ride').toUpperCase()} \${ride.fare ? ' | <b>💰 किराया:</b> ₹' + ride.fare : ''}</div>
                </div>
            </div>
        \`;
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
        const endpoints = ['/api/bookings', '/api/rides', '/api/state'];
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
`;

fs.appendFileSync('public/live_leaflet_map.js', persistRideCode, 'utf8');
console.log('✅ Persistent Active Ride Tracker add ho gaya!');
