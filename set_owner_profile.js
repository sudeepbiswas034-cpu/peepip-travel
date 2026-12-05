const fs = require('fs');

// 1. डेटाबेस में Owner का नाम (Sudeep Biswas) और Gmail (sudeepbiswas034@gmail.com) सेव करना
const dbPath = 'data/secure_db.json';
if (fs.existsSync(dbPath)) {
  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  db.owner.name = 'Sudeep Biswas';
  db.owner.gmail = 'sudeepbiswas034@gmail.com';
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

// 2. server.js में Owner लॉगिन को Gmail + Password (डबल सुरक्षा) से वेरिफाई करना
let srv = fs.readFileSync('server.js', 'utf8');
srv = srv.replace(
  "owner: { username: 'owner', passwordHash: hashPass('owner@2026') },",
  "owner: { name: 'Sudeep Biswas', gmail: 'sudeepbiswas034@gmail.com', passwordHash: hashPass('owner@2026') },"
);
srv = srv.replace(
  "if (role === 'owner' && db.owner.passwordHash === h) {",
  "if (role === 'owner' && String(id).toLowerCase() === (db.owner.gmail || 'sudeepbiswas034@gmail.com').toLowerCase() && db.owner.passwordHash === h) {"
);
srv = srv.replace(
  "makeToken('owner', { name: 'Master Owner' })",
  "makeToken('owner', { name: db.owner.name || 'Sudeep Biswas', gmail: db.owner.gmail || 'sudeepbiswas034@gmail.com' })"
);
fs.writeFileSync('server.js', srv);

// 3. control.html में Owner लॉगिन पर Gmail बॉक्स दिखाना और डैशबोर्ड पर Sudeep Biswas दिखाना
let ctrl = fs.readFileSync('public/control.html', 'utf8');
ctrl = ctrl.replace(
  "if (r === 'owner') { document.getElementById('lTitle').innerText = '👑 Master Owner लॉगिन'; idB.classList.add('hidden'); }",
  "if (r === 'owner') { document.getElementById('lTitle').innerText = '👑 Master Owner (Sudeep Biswas)'; idB.classList.remove('hidden'); idB.placeholder = 'Owner Gmail ID डालें'; }"
);
ctrl = ctrl.replace(
  "document.getElementById('wTag').innerText = 'लॉगिन: ' + myR.toUpperCase() + ' ✅';",
  "document.getElementById('wTag').innerText = myR === 'owner' ? '👑 Sudeep Biswas (sudeepbiswas034@gmail.com) ✅' : 'लॉगिन: ' + myR.toUpperCase() + ' ✅';"
);
fs.writeFileSync('public/control.html', ctrl);

console.log('Owner Sudeep Biswas (sudeepbiswas034@gmail.com) सेट हो गया!');
