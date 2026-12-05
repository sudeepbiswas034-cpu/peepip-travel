const fs = require('fs');

// 1. Add Customer Payment Confirmation API to server.js
let serverJs = fs.readFileSync('server.js', 'utf8');
if (!serverJs.includes('/api/rides/:id/pay')) {
    const payApiCode = `
// --- CUSTOMER PAYMENT STATUS API ---
app.post('/api/rides/:id/pay', (req, res) => {
    const db = getDB();
    const ride = db.rides.find(r => r.id === req.params.id);
    if (!ride) return res.status(404).json({ success: false, error: 'राइड नहीं मिली' });
    ride.paymentMode = req.body.paymentMode || 'UPI';
    ride.paymentStatus = 'PAID';
    ride.paidAt = new Date().toLocaleTimeString('hi-IN');
    if (typeof saveDB === 'function') saveDB(db);
    res.json({ success: true, message: 'पेमेंट कन्फर्म हो गया है!', ride });
});
`;
    const targetStr = "app.post('/api/rides/:id/action'";
    if (serverJs.includes(targetStr)) {
        serverJs = serverJs.replace(targetStr, payApiCode + '\n' + targetStr);
        fs.writeFileSync('server.js', serverJs, 'utf8');
        console.log('✅ server.js mein /api/rides/:id/pay API add ho gayi!');
    }
}

// 2. Add Pay Mode Selector + Pay Now (UPI App & QR Modal) to public/live_leaflet_map.js
let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const payClientCode = `

// --- CUSTOMER PAY OPTION (CASH + UPI APP + LIVE QR CODE ON 7587464644@ybl) ---
(function() {
    if (window.location.pathname.includes('control')) return;

    const OWNER_UPI = '7587464644@ybl';
    window.selectedPayMode = 'CASH';

    window.setPeepipPayMode = function(mode) {
        window.selectedPayMode = mode;
        const cBtn = document.getElementById('payModeCash');
        const uBtn = document.getElementById('payModeUpi');
        if (cBtn && uBtn) {
            cBtn.style.background = mode === 'CASH' ? '#0f172a' : '#fff';
            cBtn.style.color = mode === 'CASH' ? '#facc15' : '#0f172a';
            uBtn.style.background = mode === 'UPI' ? '#16a34a' : '#fff';
            uBtn.style.color = mode === 'UPI' ? '#fff' : '#0f172a';
        }
    };

    window.openPeepipPayModal = function(amount, rideId) {
        const amt = Math.max(1, Number(amount) || 55);
        const upiUrl = 'upi://pay?pa=' + encodeURIComponent(OWNER_UPI) +
            '&pn=' + encodeURIComponent('Peepip Travel') +
            '&am=' + amt + '&cu=INR&tn=' + encodeURIComponent('Ride ' + (rideId || 'Peepip'));
        const qrImgUrl = 'https://qrserver.com' + encodeURIComponent(upiUrl);

        let modal = document.getElementById('peepipUpiModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'peepipUpiModal';
            modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,23,42,0.78);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';
            document.body.appendChild(modal);
        }

        modal.style.display = 'flex';
        modal.innerHTML = \`
            <div style="background:#fff;width:100%;max-width:360px;border-radius:16px;padding:18px;text-align:center;box-shadow:0 10px 25px rgba(0,0,0,0.3);">
                <div style="font-weight:900;font-size:17px;color:#0f172a;">💳 Peepip Travel UPI पेमेंट</div>
                <div style="font-size:24px;font-weight:900;color:#16a34a;margin:4px 0;">₹\${amt}</div>
                <div style="font-size:12px;color:#475569;margin-bottom:10px;">UPI ID: <b>\${OWNER_UPI}</b></div>
                <img src="\${qrImgUrl}" alt="UPI QR" style="width:180px;height:180px;border:2px solid #e2e8f0;border-radius:12px;padding:6px;margin:0 auto 10px auto;display:block;" />
                <a href="\${upiUrl}" style="display:block;width:100%;padding:12px;background:#16a34a;color:#fff;text-decoration:none;border-radius:10px;font-weight:900;font-size:15px;margin-bottom:8px;box-sizing:border-box;">📲 PhonePe / GPay / Paytm खोलें</a>
                <button type="button" onclick="window.confirmPeepipPaid('\${rideId || ''}')" style="width:100%;padding:10px;background:#0f172a;color:#facc15;border:none;border-radius:10px;font-weight:bold;font-size:14px;cursor:pointer;margin-bottom:6px;">✅ मैंने पेमेंट कर दिया है (Confirm)</button>
                <button type="button" onclick="document.getElementById('peepipUpiModal').style.display='none'" style="width:100%;padding:8px;background:#f1f5f9;color:#475569;border:none;border-radius:8px;font-weight:bold;cursor:pointer;">बंद करें (Close)</button>
            </div>
        \`;
    };

    window.confirmPeepipPaid = async function(rideId) {
        if (rideId) {
            await fetch('/api/rides/' + encodeURIComponent(rideId) + '/pay', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentMode: 'UPI' })
            }).catch(() => {});
            localStorage.setItem('ppt_paid_' + rideId, '1');
        }
        const modal = document.getElementById('peepipUpiModal');
        if (modal) modal.style.display = 'none';
        alert('✅ धन्यवाद! आपका UPI पेमेंट कन्फर्म हो गया है।');
    };

    window.addEventListener('load', function() {
        const bookBtn = document.getElementById('bookBtn');
        if (bookBtn && !document.getElementById('peepipPayBar')) {
            const payBar = document.createElement('div');
            payBar.id = 'peepipPayBar';
            payBar.style.cssText = 'background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:10px;margin:10px 0;';
            payBar.innerHTML = \`
                <div style="font-size:12px;font-weight:bold;color:#334155;margin-bottom:6px;">💳 पेमेंट का तरीका चुनें (Payment Option):</div>
                <div style="display:flex;gap:8px;">
                    <button type="button" id="payModeCash" onclick="window.setPeepipPayMode('CASH')" style="flex:1;padding:9px;border-radius:8px;border:1px solid #0f172a;background:#0f172a;color:#facc15;font-weight:bold;font-size:13px;cursor:pointer;">💵 Cash (नकद)</button>
                    <button type="button" id="payModeUpi" onclick="window.setPeepipPayMode('UPI')" style="flex:1;padding:9px;border-radius:8px;border:1px solid #16a34a;background:#fff;color:#0f172a;font-weight:bold;font-size:13px;cursor:pointer;">📱 Online UPI Pay</button>
                </div>
                <button type="button" onclick="window.openPeepipPayModal(window.calculatePeepipFare ? window.calculatePeepipFare('bike', window.lastCalculatedKm || 1, 1) : 55, '')" style="width:100%;margin-top:8px;padding:9px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-weight:bold;font-size:13px;cursor:pointer;">📲 अभी UPI से पेमेंट करें (7587464644@ybl)</button>
            \`;
            bookBtn.parentNode.insertBefore(payBar, bookBtn);
        }
    });

    // Also inject Pay Now button inside Active Ride box
    setInterval(function() {
        const box = document.getElementById('rideStatus');
        if (!box || box.innerHTML.trim() === '' || document.getElementById('activeRidePayBtn')) return;
        let ride = null;
        try { ride = JSON.parse(localStorage.getItem('ppt_active_ride') || 'null'); } catch(e) {}
        if (!ride || ride.status === 'CANCELLED') return;

        const isPaid = localStorage.getItem('ppt_paid_' + ride.id) || ride.paymentStatus === 'PAID';
        const pBtn = document.createElement('button');
        pBtn.id = 'activeRidePayBtn';
        pBtn.type = 'button';
        if (isPaid) {
            pBtn.innerText = '✅ UPI पेमेंट हो चुका है (PAID)';
            pBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;background:#15803d;color:#fff;border:none;border-radius:8px;font-weight:bold;';
        } else {
            const amt = ride.fare || 55;
            pBtn.innerText = '💳 ₹' + amt + ' Pay Now (PhonePe / GPay / QR)';
            pBtn.style.cssText = 'width:100%;margin-top:8px;padding:10px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-weight:900;font-size:14px;cursor:pointer;';
            pBtn.onclick = function() { window.openPeepipPayModal(amt, ride.id); };
        }
        const card = box.firstElementChild || box;
        card.appendChild(pBtn);
    }, 900);
})();
`;

if (!mapJs.includes('CUSTOMER PAY OPTION')) {
    mapJs += payClientCode;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Customer Pay Option (Cash + UPI App + QR on 7587464644@ybl) add ho gaya!');
}
