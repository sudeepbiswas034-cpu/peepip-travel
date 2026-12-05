const fs = require('fs');

let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const instantCancelOverride = `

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
`;

if (!mapJs.includes('INSTANT BULLETPROOF CANCEL RIDE FIX')) {
    mapJs += instantCancelOverride;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Instant Bulletproof Cancel Ride fix lag gaya hai!');
}
