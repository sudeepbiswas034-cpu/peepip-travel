const fs = require('fs');

// 1. Update server.js
let serverJs = fs.readFileSync('server.js', 'utf8');

const oldAcceptCheck = "if (req.body.action === 'ACCEPT') {";
const newAcceptCheck = "if (req.body.action === 'ACCEPT') {\n        if (u.role !== 'rider') return res.status(403).json({ error: 'राइड स्वीकार करने का अधिकार केवल राइडर (Rider) के पास है!' });";

if (serverJs.includes(oldAcceptCheck) && !serverJs.includes("u.role !== 'rider'")) {
    serverJs = serverJs.replace(oldAcceptCheck, newAcceptCheck);
    console.log('✅ server.js mein Ride Accept sirf Rider ke liye lock ho gaya!');
}

if (!serverJs.includes('/api/rides/:id/rate')) {
    const ratingApiCode = `
app.post('/api/rides/:id/rate', (req, res) => {
    const db = getDB();
    const ride = db.rides.find(r => r.id === req.params.id);
    if (!ride) return res.status(404).json({ success: false, error: 'राइड नहीं मिली' });
    ride.rating = Math.max(1, Math.min(5, Number(req.body.rating) || 5));
    ride.feedback = String(req.body.feedback || '').trim();
    ride.ratedAt = new Date().toLocaleString('hi-IN');
    if (typeof saveDB === 'function') saveDB(db);
    res.json({ success: true, ride });
});

app.get('/api/ratings', requireAuth(['owner', 'admin']), (req, res) => {
    const db = getDB();
    const ratedRides = (db.rides || []).filter(r => r.rating || r.feedback || r.status === 'COMPLETED').reverse();
    res.json({ success: true, rides: ratedRides });
});
`;
    const targetStr = "app.post('/api/rides/:id/action'";
    if (serverJs.includes(targetStr)) {
        serverJs = serverJs.replace(targetStr, ratingApiCode + '\n' + targetStr);
        console.log('✅ server.js mein Rating & Feedback API add ho gayi!');
    }
}
fs.writeFileSync('server.js', serverJs, 'utf8');

// 2. Update public/live_leaflet_map.js
let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const ratingAndControlCode = `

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
                '<button type="button" onclick="window.submitRideFeedback(\\'' + ride.id + '\\')" style="width:100%;margin-top:10px;padding:11px;background:#0f172a;color:#facc15;border:none;border-radius:10px;font-weight:900;font-size:14px;cursor:pointer;">⭐ रेटिंग और फीडबैक सबमिट करें</button>' +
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
`;


if (!mapJs.includes('RIDER-ONLY ACCEPT, CUSTOMER RATING')) {
    mapJs += ratingAndControlCode;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Customer Rating/Feedback + Rider-Only Accept + Owner/Admin Dashboard add ho gaya!');
}
