const fs = require('fs');

// 1. Update server.js (Commission: Owner 20% + Admin 10% = 30%, Rider 70% + New Fare Formula)
let serverJs = fs.readFileSync('server.js', 'utf8');

// Replace commission defaults and force 20% Owner, 10% Admin, 70% Rider
serverJs = serverJs.replace(
    /const cm = db\.commissions \|\| \{ systemPct: 10, adminPct: 10, riderPct: 80 \};/g,
    'const cm = { systemPct: 20, adminPct: 10, riderPct: 70 }; db.commissions = cm;'
);
serverJs = serverJs.replace(/systemPct:\s*10/g, 'systemPct: 20');
serverJs = serverJs.replace(/riderPct:\s*80/g, 'riderPct: 70');

// Add helper function calculatePeepipFare in server.js
const fareHelperServer = `
function calculatePeepipFare(vehicle, kmInput) {
    const v = String(vehicle || 'bike').toLowerCase();
    const km = Math.max(1, Number(kmInput) || 1);
    if (v === 'bike') {
        if (km <= 5) return 55;
        if (km < 8) return Math.round(55 + (km - 5) * 8);
        return Math.round(km * 7); // 8km se 7rs/km
    }
    if (v === 'auto') {
        if (km <= 5) return 55;
        return Math.round(55 + (km - 5) * 10);
    }
    if (v === 'car' || v === 'transport' || v === 'parcel') {
        return Math.round(km * 20); // 1km = 20rs
    }
    return 55;
}
`;

if (!serverJs.includes('function calculatePeepipFare')) {
    serverJs = fareHelperServer + '\n' + serverJs;
}

fs.writeFileSync('server.js', serverJs, 'utf8');
console.log('✅ server.js mein Owner 20% + Admin 10% (30% cut) aur Naya Fare Chart set ho gaya!');

// 2. Update db.json if it exists so stored commissions also update to 20/10/70
if (fs.existsSync('db.json')) {
    try {
        const db = JSON.parse(fs.readFileSync('db.json', 'utf8'));
        db.commissions = { systemPct: 20, adminPct: 10, riderPct: 70 };
        fs.writeFileSync('db.json', JSON.stringify(db, null, 2), 'utf8');
        console.log('✅ db.json mein bhi commission 20% Owner / 10% Admin update ho gaya!');
    } catch (e) {}
}

// 3. Update public/app.js & public/live_leaflet_map.js for Frontend Fare Display
const clientFareCode = `

// --- UPDATED PEEPIP TRAVEL RATE CHART ---
window.calculatePeepipFare = function(vehicle, kmInput) {
    const v = String(vehicle || 'bike').toLowerCase();
    const km = Math.max(1, Number(kmInput) || 1);
    if (v === 'bike') {
        if (km <= 5) return 55;
        if (km < 8) return Math.round(55 + (km - 5) * 8);
        return Math.round(km * 7); // 8km se 7rs/km
    }
    if (v === 'auto') {
        if (km <= 5) return 55;
        return Math.round(55 + (km - 5) * 10);
    }
    if (v === 'car' || v === 'transport' || v === 'parcel') {
        return Math.round(km * 20); // 1km = 20rs
    }
    return 55;
};

// Update vehicle card labels on customer screen
window.addEventListener('load', function() {
    document.querySelectorAll('.v-card').forEach(card => {
        const html = card.innerHTML;
        if (html.includes('Bike')) {
            card.innerHTML = '🏍️ <b>Bike (1 सीट)</b><span>1-5km ₹55 | 8km+ ₹7/km</span>';
        } else if (html.includes('Auto')) {
            card.innerHTML = '🛺 <b>Auto (3 सीट)</b><span>1-5km ₹55 | ₹10/km</span>';
        } else if (html.includes('Cars')) {
            card.innerHTML = '🚗 <b>Cars (4 सीट)</b><span>₹20 प्रति km</span>';
        } else if (html.includes('Transport')) {
            card.innerHTML = '🚚 <b>Transport / Parcel</b><span>₹20 प्रति km</span>';
        }
    });
});
`;

let mapJs = fs.readFileSync('public/live_leaflet_map.js', 'utf8');
if (!mapJs.includes('UPDATED PEEPIP TRAVEL RATE CHART')) {
    mapJs += clientFareCode;
    fs.writeFileSync('public/live_leaflet_map.js', mapJs, 'utf8');
    console.log('✅ Customer UI cards par naye rates (₹55, ₹7/km, ₹20/km) dikhne lage!');
}
