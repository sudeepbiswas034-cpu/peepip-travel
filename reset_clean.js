const fs = require('fs');

// 1. साफ-सुथरा server.js (Google Earth Tile Proxy + Geocoding + Owner Control के साथ)
const serverCode = `require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DB_PATH = path.join(__dirname, 'data', 'store.json');
if (!fs.existsSync(DB_PATH)) {
  fs.writeFileSync(DB_PATH, JSON.stringify({
    rates: { bike: 6, auto: 10, car: 14, cab: 18, transport: 25 },
    rides: [],
    sosAlerts: []
  }, null, 2));
}
const getDB = () => JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
const saveDB = (data) => fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.get('/', (req, res) => res.redirect('/customer.html'));
app.get(['/driver', '/admin', '/control'], (req, res) => res.redirect('/control.html'));

// Google Earth Satellite Tile Proxy (100% Chrome Compatible)
app.get('/api/map-tile', async (req, res) => {
  try {
    const { x, y, z } = req.query;
    const url = 'https://google.com' + x + '&y=' + y + '&z=' + z;
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!r.ok) throw new Error('Tile failed');
    const buf = Buffer.from(await r.arrayBuffer());
    res.set('Content-Type', 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  } catch (e) {
    res.status(404).end();
  }
});

// GPS को असली शहर/गाँव के नाम में बदलना
app.get('/api/geocode', async (req, res) => {
  try {
    const { lat, lng } = req.query;
    const r = await fetch('https://openstreetmap.org' + lat + '&lon=' + lng, {
      headers: { 'User-Agent': 'PeepipTravel/3.0' }
    });
    const d = await r.json();
    const addr = d.display_name ? d.display_name.split(',').slice(0, 3).join(', ') : (lat + ', ' + lng + ' (छत्तीसगढ़)');
    res.json({ address: addr });
  } catch (e) {
    res.json({ address: req.query.lat + ', ' + req.query.lng + ' (छत्तीसगढ़)' });
  }
});

app.post('/api/rides', (req, res) => {
  const { customerName, phone, pickup, drop, cabType, lat, lng } = req.body;
  if (!pickup || !drop || !phone) return res.status(400).json({ error: 'सभी जानकारी भरें।' });

  const ride = {
    id: 'RIDE-' + Math.floor(1000 + Math.random() * 9000),
    customerName: customerName || 'यात्री',
    phone,
    pickup,
    drop,
    cabType: (cabType || 'bike').toUpperCase(),
    distance: 0,
    fare: 0,
    fareSetByAdmin: false,
    pin: Math.floor(1000 + Math.random() * 9000).toString(),
    status: 'WAITING_OWNER_APPROVAL',
    driverName: null,
    vehicleNo: null,
    lat, lng,
    time: new Date().toLocaleTimeString('hi-IN')
  };

  const db = getDB();
  db.rides.unshift(ride);
  saveDB(db);
  res.json({ success: true, ride });
});

app.get('/api/rides', (req, res) => res.json(getDB()));

app.post('/api/admin/rates', (req, res) => {
  const db = getDB();
  db.rates = {
    bike: Number(req.body.bike) || 6,
    auto: Number(req.body.auto) || 10,
    car: Number(req.body.car) || 14,
    cab: Number(req.body.cab) || 18,
    transport: Number(req.body.transport) || 25
  };
  saveDB(db);
  res.json({ success: true, rates: db.rates });
});

app.post('/api/rides/:id/set-fare', (req, res) => {
  const { km, customFare } = req.body;
  const db = getDB();
  const ride = db.rides.find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'राइड नहीं मिली।' });

  const perKm = db.rates[ride.cabType.toLowerCase()] || 10;
  const dist = Number(km) || 0;
  const finalFare = Number(customFare) > 0 ? Number(customFare) : Math.round(dist * perKm);

  ride.distance = dist;
  ride.fare = finalFare;
  ride.fareSetByAdmin = true;
  if (ride.status === 'WAITING_OWNER_APPROVAL') ride.status = 'FARE_CONFIRMED';

  saveDB(db);
  res.json({ success: true, ride });
});

app.post('/api/rides/:id/action', (req, res) => {
  const { action, driverName, vehicleNo, pin } = req.body;
  const db = getDB();
  const ride = db.rides.find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'राइड नहीं मिली।' });

  if (action === 'ACCEPT') {
    ride.status = 'ACCEPTED';
    ride.driverName = driverName || 'राजेश शर्मा (Verified)';
    ride.vehicleNo = vehicleNo || 'CG 04 AB 4590';
  } else if (action === 'START') {
    if (ride.pin !== pin) return res.status(400).json({ error: 'गलत सेफ्टी PIN!' });
    ride.status = 'ON_TRIP';
  } else if (action === 'COMPLETE') {
    ride.status = 'COMPLETED';
  }
  saveDB(db);
  res.json({ success: true, ride });
});

app.post('/api/sos', (req, res) => {
  const { phone, lat, lng } = req.body;
  const mapLink = 'https://google.com' + lat + ',' + lng;
  const db = getDB();
  db.sosAlerts.unshift({ id: Date.now(), phone: phone || 'Unknown', mapLink, time: new Date().toLocaleTimeString('hi-IN') });
  saveDB(db);
  res.json({ success: true, mapLink });
});

app.listen(PORT, '0.0.0.0', () => console.log('🚀 Peepip Travel Clean Server चालू है: http://localhost:' + PORT));
`;

fs.writeFileSync('server.js', serverCode);

// 2. customer.html को /api/map-tile से जोड़ना
let html = fs.readFileSync('public/customer.html', 'utf8');
html = html.replace(/imgs \+= '<img src="[^"]+">/g, "imgs += '<img src=\"/api/map-tile?x=' + (x + dx) + '&y=' + (y + dy) + '&z=' + zoom + '\">'");
html = html.replace(/fetch\('https:\/\/nominatim[^']+'\s*\+\s*lat\s*\+\s*'[^']+'\s*\+\s*lng\)/, "fetch('/api/geocode?lat=' + lat + '&lng=' + lng)");
html = html.replace(/const addr = d\.display_name[\s\S]*?\(CG\)'\);/, "const addr = d.address;");
fs.writeFileSync('public/customer.html', html);
console.log('✅ Clean Server और Local Google Earth Proxy तैयार!');
