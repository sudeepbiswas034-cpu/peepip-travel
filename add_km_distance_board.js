const fs = require('fs');

let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const kmBoardCode = `

// --- LIVE KM DISTANCE BOARD (PAKHANJUR, PREMNAGAR, KAPSI & ANY PLACE) ---
(function() {
    if (window.location.pathname.includes('control')) return;

    window.selectQuickDrop = function(placeName) {
        const dInput = document.getElementById('drop');
        if (!dInput) return;
        dInput.value = placeName;
        dInput.dispatchEvent(new Event('input', { bubbles: true }));
        dInput.dispatchEvent(new Event('change', { bubbles: true }));
    };

    window.addEventListener('load', function() {
        const dInput = document.getElementById('drop');
        if (!dInput || document.getElementById('peepipQuickPlaces')) return;

        // 1. Add Quick Place Chips (Pakhanjur, Premnagar, Kapsi, Bhanupratappur, Kanker)
        const chipsBar = document.createElement('div');
        chipsBar.id = 'peepipQuickPlaces';
        chipsBar.style.cssText = 'display:flex; gap:6px; overflow-x:auto; padding:6px 2px; margin-top:4px; white-space:nowrap;';
        const places = ['Pakhanjur', 'Premnagar', 'Kapsi', 'Bhanupratappur', 'Kanker'];
        chipsBar.innerHTML = places.map(p => 
            \`<button type="button" onclick="window.selectQuickDrop('\${p}')" style="background:#eff6ff; color:#1d4ed8; border:1px solid #93c5fd; border-radius:20px; padding:5px 11px; font-size:12px; font-weight:bold; cursor:pointer; flex-shrink:0;">📍 \${p}</button>\`
        ).join('');

        dInput.parentNode.insertBefore(chipsBar, dInput.nextSibling);

        // 2. Add Live KM Distance Banner Box
        const kmBanner = document.createElement('div');
        kmBanner.id = 'peepipKmBanner';
        kmBanner.style.cssText = 'display:none; background:linear-gradient(135deg,#0f172a,#1e293b); color:#ffffff; padding:11px 14px; border-radius:12px; margin:8px 0; border-left:5px solid #facc15; box-shadow:0 3px 10px rgba(0,0,0,0.12);';
        chipsBar.parentNode.insertBefore(kmBanner, chipsBar.nextSibling);

        // 3. Watch route summary updates and display clear "Aapki Location se [Place] ki doori: X km"
        setInterval(function() {
            const summary = document.getElementById('peepipRouteSummary');
            const pInput = document.getElementById('pickup');
            if (summary && summary.innerText.includes('km') && dInput.value.trim()) {
                summary.style.display = 'none'; // Hide old small strip
                const kmVal = window.lastCalculatedKm || 1;
                const fromTxt = (pInput && pInput.value.trim()) ? pInput.value.trim().split(',')[0] : 'आपकी लोकेशन';
                const toTxt = dInput.value.trim();
                const bikeF = window.calculatePeepipFare ? window.calculatePeepipFare('bike', kmVal, 1) : 55;
                const autoF = window.calculatePeepipFare ? window.calculatePeepipFare('auto', kmVal, window.selectedAutoSeats || 1) : 55;
                const carF = window.calculatePeepipFare ? window.calculatePeepipFare('car', kmVal, 1) : 20;

                kmBanner.style.display = 'block';
                kmBanner.innerHTML = \`
                    <div style="font-size:12px; color:#94a3b8;">📍 \${fromTxt} से <b>\${toTxt}</b> की सड़क दूरी:</div>
                    <div style="font-size:18px; font-weight:900; color:#facc15; margin:2px 0;">🛣️ \${kmVal} km <span style="font-size:12px; color:#e2e8f0; font-weight:normal;">(अनुमानित समय: ~\${Math.max(2, Math.round(kmVal * 1.8))} मिनट)</span></div>
                    <div style="font-size:12px; color:#bbf7d0; margin-top:4px; border-top:1px solid #334155; padding-top:4px;">
                        🏍️ Bike: <b>₹\${bikeF}</b> &nbsp;|&nbsp; 🛺 Auto: <b>₹\${autoF}</b> &nbsp;|&nbsp; 🚗 Car: <b>₹\${carF}</b>
                    </div>
                \`;
            }
        }, 600);
    });
})();
`;

if (!mapJs.includes('LIVE KM DISTANCE BOARD')) {
    mapJs += kmBoardCode;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Live KM Distance Board (Pakhanjur, Premnagar, Kapsi + All Places) add ho gaya!');
}
