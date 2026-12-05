const fs = require('fs');

let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const cleanOverride = `

// --- FORCE CANCEL BUTTON IN ACTIVE RIDE & RESTORE BOOK BUTTON ---
(function() {
    if (window.location.pathname.includes('control')) return;

    function updateCancelAndBookUI() {
        const box = document.getElementById('rideStatus');
        const btn = document.getElementById('bookBtn');
        if (!box) return;

        let ride = null;
        try { ride = JSON.parse(localStorage.getItem('ppt_active_ride') || 'null'); } catch(e) {}

        // Agar koi active ride nahi hai ya complete/cancel ho gayi hai, toh Book Button hamesha dikhayein
        if (!ride || ride.status === 'COMPLETED' || ride.status === 'CANCELLED') {
            if (btn) {
                btn.style.display = 'block';
                btn.disabled = false;
            }
            return;
        }

        // Active ride ke dauran Book button chhupayein aur Cancel button zaroor dikhayein
        if (btn) btn.style.display = 'none';

        const canCancel = (ride.status !== 'ON_TRIP' && ride.status !== 'COMPLETED' && ride.status !== 'CANCELLED');
        if (canCancel && box.innerHTML.trim() !== '' && !document.getElementById('peepipCancelBtn')) {
            const cBtn = document.createElement('button');
            cBtn.id = 'peepipCancelBtn';
            cBtn.type = 'button';
            cBtn.innerText = '❌ राइड कैंसिल करें (Cancel Ride)';
            cBtn.style.cssText = 'width:100%;margin-top:12px;padding:12px;background:#dc2626;color:#ffffff;border:none;border-radius:10px;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 3px 8px rgba(220,38,38,0.35);';
            cBtn.onclick = function() {
                if (typeof window.cancelCustomerRide === 'function') {
                    window.cancelCustomerRide(ride.id);
                }
            };
            const card = box.firstElementChild || box;
            card.appendChild(cBtn);
        }
    }

    setInterval(updateCancelAndBookUI, 800);
    window.addEventListener('load', updateCancelAndBookUI);
})();
`;

if (!mapJs.includes('FORCE CANCEL BUTTON IN ACTIVE RIDE')) {
    mapJs += cleanOverride;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Cancel Ride aur Book Button ka exact fix add ho gaya!');
}
