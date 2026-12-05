const fs = require('fs');

// 1. Update server.js fare calculation to support Auto seats (1, 2, 3 seats)
let serverJs = fs.readFileSync('server.js', 'utf8');
const oldServerFn = /function calculatePeepipFare\(vehicle, kmInput\) \{[\s\S]*?\n\}/;
const newServerFn = `function calculatePeepipFare(vehicle, kmInput, seatsInput) {
    const v = String(vehicle || 'bike').toLowerCase();
    const km = Math.max(1, Number(kmInput) || 1);
    const seats = Math.max(1, Math.min(3, Number(seatsInput) || 1));
    if (v === 'bike') {
        if (km <= 5) return 55;
        if (km < 8) return Math.round(55 + (km - 5) * 8);
        return Math.round(km * 7);
    }
    if (v === 'auto') {
        const singleSeatFare = km <= 5 ? 55 : Math.round(55 + (km - 5) * 10);
        return singleSeatFare * seats;
    }
    if (v === 'car' || v === 'transport' || v === 'parcel') {
        return Math.round(km * 20);
    }
    return 55;
}`;

if (oldServerFn.test(serverJs)) {
    serverJs = serverJs.replace(oldServerFn, newServerFn);
    fs.writeFileSync('server.js', serverJs, 'utf8');
    console.log('✅ server.js mein Auto Seat (1, 2, 3 सीट) fare calculation update ho gaya!');
}

// 2. Add Auto Seat Selector UI & Logic to public/live_leaflet_map.js
let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');

const autoSeatClientCode = `

// --- AUTO SEAT OPTION (1 सीट = ₹55 BASE, 2 सीट, 3 सीट) ---
(function() {
    window.selectedAutoSeats = 1;

    window.calculatePeepipFare = function(vehicle, kmInput, seatsInput) {
        const v = String(vehicle || 'bike').toLowerCase();
        const km = Math.max(1, Number(kmInput) || 1);
        const seats = Math.max(1, Math.min(3, Number(seatsInput || window.selectedAutoSeats) || 1));
        if (v === 'bike') {
            if (km <= 5) return 55;
            if (km < 8) return Math.round(55 + (km - 5) * 8);
            return Math.round(km * 7);
        }
        if (v === 'auto') {
            const singleSeatFare = km <= 5 ? 55 : Math.round(55 + (km - 5) * 10);
            return singleSeatFare * seats;
        }
        if (v === 'car' || v === 'transport' || v === 'parcel') {
            return Math.round(km * 20);
        }
        return 55;
    };

    window.addEventListener('load', function() {
        let autoCard = null;
        document.querySelectorAll('.v-card').forEach(card => {
            if (card.innerHTML.includes('Auto')) {
                autoCard = card;
                card.innerHTML = '🛺 <b>Auto (1 सीट ₹55)</b><span>सीट चुनें: 1 / 2 / 3 सीट</span>';
            }
        });

        // Create Seat Selector Box below vehicle grid
        const vGrid = document.querySelector('.v-grid') || (autoCard && autoCard.parentElement);
        if (vGrid && !document.getElementById('autoSeatBox')) {
            const seatBox = document.createElement('div');
            seatBox.id = 'autoSeatBox';
            seatBox.style.cssText = 'display:none; background:#fefce8; border:2px solid #facc15; border-radius:10px; padding:10px; margin:10px 0; text-align:center;';
            seatBox.innerHTML = \`
                <div style="font-weight:bold; font-size:13px; color:#854d0e; margin-bottom:6px;">🛺 ऑटो में कितनी सीट चाहिए? (1 सीट = ₹55)</div>
                <div style="display:flex; gap:8px; justify-content:center;">
                    <button type="button" class="seat-btn" data-seats="1" style="flex:1; padding:8px; border-radius:8px; border:2px solid #0f172a; background:#0f172a; color:#facc15; font-weight:bold; cursor:pointer;">1 सीट (₹55)</button>
                    <button type="button" class="seat-btn" data-seats="2" style="flex:1; padding:8px; border-radius:8px; border:1px solid #cbd5e1; background:#fff; color:#0f172a; font-weight:bold; cursor:pointer;">2 सीट (₹110)</button>
                    <button type="button" class="seat-btn" data-seats="3" style="flex:1; padding:8px; border-radius:8px; border:1px solid #cbd5e1; background:#fff; color:#0f172a; font-weight:bold; cursor:pointer;">3 सीट (₹165)</button>
                </div>
            \`;
            vGrid.parentNode.insertBefore(seatBox, vGrid.nextSibling);

            // Show seatBox when Auto is clicked, hide for other vehicles
            document.querySelectorAll('.v-card').forEach(card => {
                card.addEventListener('click', () => {
                    if (card.innerHTML.includes('Auto')) {
                        seatBox.style.display = 'block';
                    } else {
                        seatBox.style.display = 'none';
                    }
                });
            });

            // Handle seat button clicks
            seatBox.querySelectorAll('.seat-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    window.selectedAutoSeats = Number(btn.getAttribute('data-seats')) || 1;
                    seatBox.querySelectorAll('.seat-btn').forEach(b => {
                        b.style.background = '#fff';
                        b.style.color = '#0f172a';
                        b.style.border = '1px solid #cbd5e1';
                    });
                    btn.style.background = '#0f172a';
                    btn.style.color = '#facc15';
                    btn.style.border = '2px solid #0f172a';

                    // Update book button text with seat count
                    const bookBtn = document.getElementById('bookBtn');
                    if (bookBtn && bookBtn.innerText.includes('Auto')) {
                        bookBtn.innerText = \`🛺 Auto (\${window.selectedAutoSeats} सीट) बुक करें\`;
                    }
                });
            });
        }
    });
})();
`;

if (!mapJs.includes('AUTO SEAT OPTION')) {
    mapJs += autoSeatClientCode;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Customer screen par Auto 1/2/3 Seat option add ho gaya!');
}
