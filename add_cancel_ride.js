const fs = require('fs');

// 1. Update server.js with Customer Cancel Route
let serverJs = fs.readFileSync('server.js', 'utf8');
if (!serverJs.includes('/api/rides/:id/cancel')) {
    const cancelApi = `
// --- CUSTOMER CANCEL RIDE API ---
app.post('/api/rides/:id/cancel', (req, res) => {
    const db = getDB();
    const ride = db.rides.find(r => r.id === req.params.id);
    if (!ride) return res.status(404).json({ success: false, error: 'राइड नहीं मिली' });
    if (ride.status === 'ON_TRIP' || ride.status === 'COMPLETED') {
        return res.status(400).json({ success: false, error: 'यात्रा शुरू होने के बाद कैंसिल नहीं हो सकती' });
    }
    ride.status = 'CANCELLED';
    ride.cancelledAt = new Date().toLocaleTimeString('hi-IN');
    if (typeof saveDB === 'function') saveDB(db);
    res.json({ success: true, message: 'राइड सफलतापूर्वक कैंसिल कर दी गई है', ride });
});
`;
    const targetStr = "app.post('/api/rides/:id/action'";
    if (serverJs.includes(targetStr)) {
        serverJs = serverJs.replace(targetStr, cancelApi + '\n' + targetStr);
        fs.writeFileSync('server.js', serverJs, 'utf8');
        console.log('✅ server.js mein /api/rides/:id/cancel API add ho gayi!');
    }
}

// 2. Update public/live_leaflet_map.js to show Cancel Button & handle cancellation
let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

// Add global cancelCustomerRide function if not present
if (!mapJs.includes('window.cancelCustomerRide')) {
    const cancelClientCode = `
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
`;
    mapJs += cancelClientCode;
}

// Inject Cancel Button inside renderActiveRideBox before closing div
const targetHtml = `<div><b>🚘 वाहन:</b>`;
const cancelBtnHtml = `\${(ride.status !== 'ON_TRIP' && ride.status !== 'COMPLETED' && ride.status !== 'CANCELLED') ? \`<button type="button" onclick="window.cancelCustomerRide('\${ride.id}')" style="width:100%;margin-top:10px;padding:10px;background:#dc2626;color:#fff;border:none;border-radius:8px;font-weight:bold;font-size:14px;cursor:pointer;">❌ राइड कैंसिल करें (Cancel Ride)</button>\` : ''}`;

if (mapJs.includes(targetHtml) && !mapJs.includes('cancelCustomerRide(\'')) {
    mapJs = mapJs.replace(
        `</div>\n            </div>\n        \\\`;`,
        `</div>\n                ${cancelBtnHtml}\n            </div>\n        \`;`
    );
}

// Also update sync endpoint list to check /api/state or /api/rides
mapJs = mapJs.replace("const endpoints = ['/api/bookings', '/api/rides', '/api/state'];", "const endpoints = ['/api/state', '/api/rides', '/api/bookings'];");

fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
console.log('✅ Customer Panel mein Cancel Ride button add ho gaya!');
