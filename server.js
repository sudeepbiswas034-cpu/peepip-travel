
function calculatePeepipFare(vehicle, kmInput, seatsInput, rates = {}) {
    const v = String(vehicle || 'bike').toLowerCase();
    const km = Math.max(1, Number(kmInput) || 1);
    const seats = Math.max(1, Math.min(3, Number(seatsInput) || 1));
    if (v === 'bike') {
        const config = rates && rates.bikeFare ? rates.bikeFare : {};
        const baseKm = Number(config.baseKm) > 0 ? Number(config.baseKm) : 7;
        const baseFare = Number(config.baseFare) > 0 ? Number(config.baseFare) : 55;
        const extraPerKm = Number(config.extraPerKm) > 0 ? Number(config.extraPerKm) : 5;
        return Math.round(km <= baseKm ? baseFare : baseFare + (km - baseKm) * extraPerKm);
    }
    if (v === 'auto') {
        const singleSeatFare = km <= 5 ? 55 : Math.round(55 + (km - 5) * 10);
        return singleSeatFare * seats;
    }
    if (v === 'car' || v === 'transport' || v === 'parcel') {
        return Math.round(km * 20);
    }
    return 55;
}

const nodemailer = require('nodemailer');
require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { GoogleGenAI } = require('@google/genai');

const app = express();

app.use((req, res, next) => {
    res.removeHeader('Content-Security-Policy');
    res.setHeader('Access-Control-Allow-Origin', '*');
    next();
});

const PORT = process.env.PORT || 3000;
app.set('trust proxy', true);
app.use(express.json({ limit: '25kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const SALT = 'PEEPIPTRAVEL_CG_ULTRA_SECURE_2026';
const hashPass = (pw) => crypto.createHmac('sha256', SALT).update(String(pw)).digest('hex');
const cleanStr = (s) => String(s || '').replace(/[<>]/g, '').trim();

async function calculateRoadDistanceKm(pickupLat, pickupLng, dropLat, dropLng) {
  const coords = [pickupLat, pickupLng, dropLat, dropLng].map(Number);
  if (!coords.every(Number.isFinite)) throw new Error('GPS coordinates अमान्य हैं।');

  const [pLat, pLng, dLat, dLng] = coords;
  if (Math.abs(pLat) > 90 || Math.abs(dLat) > 90 ||
      Math.abs(pLng) > 180 || Math.abs(dLng) > 180) {
    throw new Error('GPS coordinates सीमा से बाहर हैं।');
  }

  const url = 'https://router.project-osrm.org/route/v1/driving/' +
    pLng + ',' + pLat + ';' + dLng + ',' + dLat +
    '?overview=false&alternatives=false';

  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Road route service उपलब्ध नहीं है।');

  const data = await response.json();
  if (data.code !== 'Ok' || !data.routes || !data.routes.length) {
    throw new Error('Pickup से Drop तक सड़क का रास्ता नहीं मिला।');
  }

  const km = Number(data.routes[0].distance) / 1000;
  if (!Number.isFinite(km) || km <= 0) throw new Error('सड़क की दूरी अमान्य है।');
  return Number(km.toFixed(1));
}


const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'secure_db.json');

if (!fs.existsSync(DB_PATH)) {
  fs.writeFileSync(DB_PATH, JSON.stringify({
    owner: { name: 'Sudeep Biswas', gmail: 'sudeepbiswas034@gmail.com', passwordHash: hashPass('owner@2026') },
    admins: [], riders: [], customers: [],
    rates: { bike: 6, auto: 10, car: 14, cab: 18, transport: 25 },
    commissions: { ownerPct: 30, riderPct: 70, payoutMode: 'INSTANT (तुरंत)' },
    upiConfig: { ownerUpi: '7587464644@okbizaxis' },
    wallets: { riders: {} }, rides: [], sosAlerts: [], securityLogs: []
  }, null, 2));
}
const getDB = () => JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
const saveDB = (d) => fs.writeFileSync(DB_PATH, JSON.stringify(d, null, 2));

// 35 मिनट में राइडर द्वारा स्वीकार न की गई बुकिंग अपने-आप रद्द करें।
const RIDE_ACCEPT_TIMEOUT_MS = 35 * 60 * 1000;
function expireUnacceptedRides(db) {
  const now = Date.now();
  let changed = false;
  for (const ride of (db.rides || [])) {
    if (!['WAITING_OWNER_APPROVAL', 'FARE_CONFIRMED'].includes(ride.status)) continue;
    if (ride.riderId || ride.riderGmail) continue;
    const createdAt = Date.parse(ride.createdAt || '');
    if (!Number.isFinite(createdAt) || now - createdAt < RIDE_ACCEPT_TIMEOUT_MS) continue;
    ride.status = 'CANCELLED';
    ride.cancelledBy = 'SYSTEM';
    ride.cancelledAt = new Date(now).toISOString();
    ride.cancellationReason = '35 मिनट तक किसी राइडर ने राइड स्वीकार नहीं की, इसलिए बुकिंग अपने-आप रद्द हो गई।';
    changed = true;
  }
  if (changed) saveDB(db);
  return changed;
}

const rideExpiryTimer = setInterval(() => {
  try { expireUnacceptedRides(getDB()); }
  catch (error) { console.error('Ride expiry check error:', error.message); }
}, 30000);
if (typeof rideExpiryTimer.unref === 'function') rideExpiryTimer.unref();


function recordSuccessfulLogin(db, role) {
  db.loginStats = db.loginStats || { total: 0, byRole: {} };
  db.loginStats.total = (Number(db.loginStats.total) || 0) + 1;
  db.loginStats.byRole = db.loginStats.byRole || {};
  db.loginStats.byRole[role] = (Number(db.loginStats.byRole[role]) || 0) + 1;
}

// सुरक्षित डेटाबेस माइग्रेशन: मौजूदा रिकॉर्ड सुरक्षित रखें
{
  const db = getDB();
  let changed = false;
  for (const key of ['admins', 'riders', 'customers', 'rides', 'sosAlerts', 'securityLogs']) {
    if (!Array.isArray(db[key])) { db[key] = []; changed = true; }
  }
  // पुराने ग्राहक रिकॉर्ड सुरक्षित रखते हुए गायब स्थायी IDs बनाएँ।
  for (const customer of db.customers) {
    if (!customer.id) {
      customer.id = 'CUST-' + crypto.randomUUID();
      changed = true;
    }
  }
  if (!db.wallets || typeof db.wallets !== 'object') {
    db.wallets = { riders: {} }; changed = true;
  }
  if (!db.wallets.riders || typeof db.wallets.riders !== 'object') {
    db.wallets.riders = {}; changed = true;
  }
  if (!db.commissions || typeof db.commissions !== 'object') {
    db.commissions = { ownerPct: 30, riderPct: 70, payoutMode: 'MANUAL_OWNER' };
    changed = true;
  } else if (db.commissions.ownerPct !== 30 || db.commissions.riderPct !== 70) {
    db.commissions.ownerPct = 30;
    db.commissions.riderPct = 70;
    changed = true;
  }
  if (!db.upiConfig || typeof db.upiConfig !== 'object') {
    db.upiConfig = { ownerUpi: '7587464644@okbizaxis' };
    changed = true;
  } else if (!db.upiConfig.ownerUpi) {
    db.upiConfig.ownerUpi = '7587464644@okbizaxis';
    changed = true;
  }
  if (changed) saveDB(db);
}


const loginAttempts = {};
function checkRateLimit(ip) {
  const now = Date.now();
  const rec = loginAttempts[ip] || { count: 0, lockUntil: 0 };
  if (now < rec.lockUntil) return false;
  return true;
}
function recordFail(ip) {
  const rec = loginAttempts[ip] || { count: 0, lockUntil: 0 };
  rec.count += 1;
  if (rec.count >= 6) { rec.lockUntil = Date.now() + 300000; rec.count = 0; }
  loginAttempts[ip] = rec;
}

const activeTokens = {};
const STAFF_SESSION_ROLES = ['owner', 'admin', 'rider'];

function staffTokenHash(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function safeStaffSessionUser(role, userObj) {
  const u = userObj || {};
  if (role === 'owner') return { name: u.name || 'Owner', gmail: u.gmail || '' };
  if (role === 'admin') return { id: u.id || '', name: u.name || '', username: u.username || '' };
  if (role === 'rider') return {
    id: u.id || '', name: u.name || '', gmail: u.gmail || '',
    phone: u.phone || '', vehicleNo: u.vehicleNo || '',
    vehicleType: u.vehicleType || ''
  };
  return {};
}

function makeToken(role, userObj) {
  const t = crypto.randomBytes(32).toString('hex');

  if (STAFF_SESSION_ROLES.includes(role)) {
    const db = getDB();
    if (!Array.isArray(db.staffSessions)) db.staffSessions = [];
    db.staffSessions.push({
      tokenHash: staffTokenHash(t),
      role,
      user: safeStaffSessionUser(role, userObj),
      createdAt: new Date().toISOString()
    });
    saveDB(db);
  } else {
    activeTokens[t] = { role, user: userObj, exp: Date.now() + 86400000 };
  }

  return t;
}

function requireAuth(roles) {
  return (req, res, next) => {
    const token = req.headers['x-auth-token'] || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    let sess = activeTokens[token];

    if (!sess && token) {
      const db = getDB();
      const saved = (db.staffSessions || []).find(x => x.tokenHash === staffTokenHash(token));
      if (saved) sess = { role: saved.role, user: saved.user };
    }

    if (!sess || (sess.exp && Date.now() > sess.exp) || !roles.includes(sess.role)) {
      return res.status(403).json({ error: 'अनधिकृत एक्सेस' });
    }

    req.auth = sess;
    next();
  };
}

app.get('/api/session', requireAuth(STAFF_SESSION_ROLES), (req, res) => {
  res.json({ success: true, role: req.auth.role, user: req.auth.user });
});

app.post('/api/logout', requireAuth(STAFF_SESSION_ROLES), (req, res) => {
  const token = req.headers['x-auth-token'] || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const db = getDB();
  db.staffSessions = (db.staffSessions || []).filter(x => x.tokenHash !== staffTokenHash(token));
  saveDB(db);
  res.json({ success: true });
});

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
app.get('/', (req, res) => res.redirect('/customer.html'));
app.get('/api/my-ip', (req, res) => res.json({ ip: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1' }));
app.post('/api/customer/register', (req, res) => {
  const name = cleanStr(req.body.name), phone = cleanStr(req.body.phone), gmail = cleanStr(req.body.gmail).toLowerCase(), password = String(req.body.password || '');
  if (req.body.acceptedTerms !== true) return res.status(400).json({ success:false, error:'ग्राहक के नियम एवं शर्तें स्वीकार करना अनिवार्य है।' });
  if (name.length < 2 || !/^\d{10}$/.test(phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail) || password.length < 4) return res.status(400).json({ error: 'सभी जानकारी सही भरें' });
  const db = getDB(); if (!db.customers) db.customers = [];
  const ex = db.customers.find(c => c.phone === phone || c.gmail === gmail);
  if (ex) return res.status(409).json({ success: false, error: 'यह मोबाइल या Gmail पहले से रजिस्टर है। Login करें।' });
  const customer = { id: 'CUST-' + crypto.randomUUID(), name, phone, gmail, passwordHash: hashPass(password), termsAccepted: true, termsVersion: '2026-12-18', termsAcceptedAt: new Date().toISOString(), ip: req.ip, active: true, createdAt: new Date().toISOString() };
  db.customers.push(customer);
  saveDB(db);
  res.json({ success: true, customer: { id: customer.id, name, phone, gmail } });
});

app.post('/api/customer/login-pass', (req, res) => {
  if (!checkRateLimit(req.ip)) return res.status(429).json({ error: 'सुरक्षा लॉक: 5 मिनट बाद प्रयास करें' });
  const id = cleanStr(req.body.id).toLowerCase(), password = String(req.body.password || '');
  const db = getDB(), found = (db.customers || []).find(c => c.active !== false && (c.phone === id || String(c.gmail || '').toLowerCase() === id || String(c.id || '').toLowerCase() === id) && c.passwordHash === hashPass(password));
  if (!found) { recordFail(req.ip); return res.status(401).json({ error: 'गलत Login ID या Password' }); }
  recordSuccessfulLogin(db, 'customer');
  saveDB(db);
  res.json({ success: true, token: makeToken('customer', { id: found.id, name: found.name, phone: found.phone, gmail: found.gmail }), customer: { id: found.id, name: found.name, phone: found.phone, gmail: found.gmail } });
});


app.get('/api/customer/me', requireAuth(['customer']), (req, res) => {
  const db = getDB();
  const found = (db.customers || []).find(c =>
    c.id === req.auth.user.id && c.active !== false
  );
  if (!found) return res.status(404).json({ error: 'ग्राहक खाता नहीं मिला' });
  res.json({
    success: true,
    customer: {
      id: found.id,
      name: found.name,
      phone: found.phone,
      gmail: found.gmail
    }
  });
});

app.get('/api/customer/rides', requireAuth(['customer']), (req, res) => {
  const db = getDB();
  const phone = req.auth.user.phone;
  const rides = (db.rides || []).filter(r => r.phone === phone);
  res.json({ success: true, rides });
});

// सुरक्षित पासवर्ड रीसेट OTP
app.post('/api/auth/send-reset-otp', async (req, res) => {
  try {
    const role = cleanStr(req.body.role || 'customer').toLowerCase();
    const loginId = cleanStr(req.body.loginId || req.body.gmail).toLowerCase();

    if (!loginId) {
      return res.status(400).json({success:false,error:'Login ID डालें'});
    }

    const db = getDB();
    let account = null;
    let destination = '';

    if (role === 'customer') {
      account = (db.customers || []).find(
        x => String(x.gmail || '').toLowerCase() === loginId
      );
      destination = account?.gmail || '';
    } else if (role === 'owner') {
      const ownerGmail = String(
        db.owner?.gmail || 'sudeepbiswas034@gmail.com'
      ).toLowerCase();

      if (loginId === ownerGmail) account = db.owner;
      destination = account ? ownerGmail : '';
    } else if (role === 'admin') {
      account = (db.admins || []).find(
        x => String(x.username || '').toLowerCase() === loginId
      );
      destination = account?.recoveryGmail || '';

      if (account && !destination) {
        return res.status(400).json({
          success:false,
          error:'Admin की Recovery Gmail Owner से दर्ज करवाएँ।'
        });
      }
    } else if (role === 'rider') {
      account = (db.riders || []).find(
        x => String(x.gmail || '').toLowerCase() === loginId
      );
      destination = account?.gmail || '';
    } else {
      return res.status(400).json({
        success:false,error:'गलत खाता प्रकार'
      });
    }

    if (!account || account.active === false) {
      return res.status(404).json({
        success:false,error:'सक्रिय खाता नहीं मिला। Owner से संपर्क करें।'
      });
    }

    if (!destination || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)) {
      return res.status(400).json({
        success:false,error:'Recovery Gmail सही नहीं है।'
      });
    }

    const apiKey = process.env.BREVO_API_KEY;
    const sender = process.env.BREVO_SENDER_EMAIL;

    if (!apiKey || !sender) {
      return res.status(503).json({
        success:false,
        error:'ईमेल OTP सेवा सेट नहीं है। Owner से संपर्क करें।'
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));

    const mail = await fetch('https://api.brevo.com/v3/smtp/email', {
      method:'POST',
      headers:{
        'api-key':apiKey,
        'Content-Type':'application/json',
        'accept':'application/json'
      },
      body:JSON.stringify({
        sender:{
          name:'PPIP TRAVEL सुरक्षा',
          email:sender
        },
        to:[{email:destination}],
        subject:'PPIP TRAVEL - पासवर्ड रीसेट OTP',
        htmlContent:
          '<h2>PPIP TRAVEL</h2>' +
          '<p>आपका पासवर्ड रीसेट OTP:</p>' +
          '<h1>' + otp + '</h1>' +
          '<p>यह OTP 10 मिनट में समाप्त हो जाएगा। इसे किसी से साझा न करें।</p>'
      })
    });

    let brevoError = '';
    if (!mail.ok) {
      try {
        const details = await mail.json();
        brevoError = JSON.stringify({
          code: details.code || '',
          message: details.message || ''
        });
      } catch {
        brevoError = 'Brevo error response could not be read';
      }
    }

    console.log('[OTP][BREVO] HTTP:', mail.status,
      'Accepted:', mail.ok,
      !mail.ok ? 'Details: ' + brevoError : '');

    if (!mail.ok) {
      return res.status(503).json({
        success:false,
        error:'Gmail पर OTP नहीं भेजा जा सका।'
      });
    }

    if (!db.resetOtps) db.resetOtps = {};

    const accountId = role === 'owner'
      ? 'OWNER'
      : String(account.id || '');

    if (!accountId) {
      return res.status(400).json({
        success:false,error:'खाते की पहचान उपलब्ध नहीं है।'
      });
    }

    db.resetOtps[role + ':' + accountId] = {
      role:role,
      accountId:accountId,
      otpHash:hashPass(otp),
      expiresAt:Date.now() + 10 * 60 * 1000,
      attempts:0
    };

    saveDB(db);

    const masked = destination.replace(
      /^(.{2}).*(@.*)$/,
      '$1***$2'
    );

    return res.json({
      success:true,
      message:'6 अंकों का OTP ' + masked + ' पर भेज दिया गया है।'
    });

  } catch (err) {
    console.error('Password reset error:', err.message);
    return res.status(503).json({
      success:false,
      error:'OTP सेवा में समस्या है। बाद में प्रयास करें।'
    });
  }
});

app.post('/api/auth/verify-reset-otp', (req, res) => {
  const role = cleanStr(req.body.role || 'customer').toLowerCase();
  const loginId = cleanStr(req.body.loginId || req.body.gmail).toLowerCase();
  const otp = cleanStr(req.body.otp);
  const newPass = String(req.body.newPassword || '');

  if (!/^\d{6}$/.test(otp)) {
    return res.status(400).json({
      success:false,error:'6 अंकों का OTP डालें।'
    });
  }

  if (newPass.length < 4) {
    return res.status(400).json({
      success:false,error:'नया पासवर्ड कम से कम 4 अक्षर का रखें।'
    });
  }

  const db = getDB();
  let account = null;

  if (role === 'customer') {
    account = (db.customers || []).find(
      x => String(x.gmail || '').toLowerCase() === loginId
    );
  } else if (role === 'owner') {
    const ownerGmail = String(
      db.owner?.gmail || 'sudeepbiswas034@gmail.com'
    ).toLowerCase();

    if (loginId === ownerGmail) account = db.owner;
  } else if (role === 'admin') {
    account = (db.admins || []).find(
      x => String(x.username || '').toLowerCase() === loginId
    );
  } else if (role === 'rider') {
    account = (db.riders || []).find(
      x => String(x.gmail || '').toLowerCase() === loginId
    );
  }

  if (!account || account.active === false) {
    return res.status(404).json({
      success:false,error:'सक्रिय खाता नहीं मिला।'
    });
  }

  const accountId = role === 'owner'
    ? 'OWNER'
    : String(account.id || '');

  const key = role + ':' + accountId;
  const rec = db.resetOtps?.[key];

  if (!rec || rec.accountId !== accountId ||
      Date.now() > rec.expiresAt) {
    if (rec) {
      delete db.resetOtps[key];
      saveDB(db);
    }

    return res.status(400).json({
      success:false,
      error:'OTP गलत है या समाप्त हो गया है। नया OTP मँगाएँ।'
    });
  }

  if (rec.attempts >= 5) {
    delete db.resetOtps[key];
    saveDB(db);

    return res.status(429).json({
      success:false,
      error:'5 गलत प्रयास हो चुके हैं। नया OTP मँगाएँ।'
    });
  }

  if (rec.otpHash !== hashPass(otp)) {
    rec.attempts += 1;
    saveDB(db);

    return res.status(400).json({
      success:false,
      error:'गलत OTP। शेष प्रयास: ' + (5 - rec.attempts)
    });
  }

  account.passwordHash = hashPass(newPass);
  delete db.resetOtps[key];
  saveDB(db);

  return res.json({
    success:true,
    message:'पासवर्ड सफलतापूर्वक बदल गया है।'
  });
});


app.post('/api/login', (req, res) => {
  if (!checkRateLimit(req.ip)) return res.status(429).json({ error: 'सुरक्षा लॉक: 5 मिनट बाद प्रयास करें' });
  const { role, id, password } = req.body;
  const db = getDB(), h = hashPass(password);
  const ownerGmail = (db.owner && db.owner.gmail) ? db.owner.gmail : 'sudeepbiswas034@gmail.com';
  if (role === 'owner' && cleanStr(id).toLowerCase() === ownerGmail.toLowerCase() && db.owner.passwordHash === h) {
    recordSuccessfulLogin(db, 'owner');
    saveDB(db);
    return res.json({ success: true, token: makeToken('owner', { name: db.owner.name || 'Sudeep Biswas', gmail: ownerGmail }), role: 'owner' });
  }
  if (role === 'admin') {
    const adm = db.admins.find(a => a.active !== false && a.username.toLowerCase() === cleanStr(id).toLowerCase() && a.passwordHash === h);
    if (adm) { recordSuccessfulLogin(db, 'admin'); saveDB(db); return res.json({ success: true, token: makeToken('admin', adm), role: 'admin' }); }
  }
  if (role === 'rider') {
    const selectedType = cleanStr(req.body.vehicleType);
    const allowedTypes = ['bike', 'car', 'cab', 'auto', 'transport'];
    const rdr = db.riders.find(r =>
      r.active !== false &&
      r.gmail.toLowerCase() === cleanStr(id).toLowerCase() &&
      r.passwordHash === h &&
      allowedTypes.includes(selectedType) &&
      (!r.vehicleType || r.vehicleType === selectedType)
    );
    if (rdr) { recordSuccessfulLogin(db, 'rider'); saveDB(db); return res.json({ success: true, token: makeToken('rider', rdr), role: 'rider' }); }
  }
  recordFail(req.ip); res.status(401).json({ error: 'गलत Gmail/ID या पासवर्ड' });
});
app.post('/api/owner/create-admin', requireAuth(['owner']), (req, res) => {
  const { name, username, password, upiId } = req.body;
  if (!name || !username || !password) return res.status(400).json({ error: 'सभी जानकारी भरें' });
  const db = getDB();
  const normalizedUsername = cleanStr(username).toLowerCase();
  if (db.admins.some(a => String(a.username || '').toLowerCase() === normalizedUsername)) {
    return res.status(409).json({ error: 'यह Admin ID पहले से मौजूद है। पुरानी ID से Login करें।' });
  }
  db.admins.push({ id: 'ADM-' + crypto.randomUUID(), name: cleanStr(name), username: cleanStr(username), upiId: cleanStr(upiId), passwordHash: hashPass(password), active: true, createdAt: new Date().toISOString() });
  saveDB(db); res.json({ success: true });
});
app.post('/api/owner/create-rider', requireAuth(['owner']), (req, res) => {
  const { name, gmail, password, vehicleNo, phone, vehicleType } = req.body;
  const driverPhone = cleanStr(phone).replace(/\D/g, '');
  const allowedTypes = ['bike', 'car', 'cab', 'auto', 'transport'];
  if (req.body.acceptedTerms !== true) return res.status(400).json({success:false,error:'Rider के नियम एवं शर्तें स्वीकार करना अनिवार्य है।'});
  if (!name || !gmail || !password || !vehicleNo || !allowedTypes.includes(cleanStr(vehicleType)) || !/^\d{10}$/.test(driverPhone)) return res.status(400).json({ error: 'सभी जानकारी भरें, वाहन श्रेणी चुनें और सही 10 अंकों का मोबाइल नंबर डालें' });
  const db = getDB();
  if (db.riders.some(r => String(r.gmail || '').toLowerCase() === cleanStr(gmail).toLowerCase() || String(r.phone || '') === driverPhone)) return res.status(409).json({ error: 'इस Gmail या मोबाइल नंबर से Rider खाता पहले से मौजूद है। पुरानी ID इस्तेमाल करें।' });
  db.riders.push({ id: 'RDR-' + crypto.randomUUID(), name: cleanStr(name), gmail: cleanStr(gmail), phone: driverPhone, vehicleNo: cleanStr(vehicleNo), vehicleType: cleanStr(vehicleType), passwordHash: hashPass(password), termsAccepted: true, termsVersion: '2026-12-18', termsAcceptedAt: new Date().toISOString(), active: true, createdAt: new Date().toISOString() });
  saveDB(db); res.json({ success: true });
});
app.post('/api/owner/delete-user', requireAuth(['owner']), (req, res) => {
  const db = getDB();
  let account = null;
  if (req.body.type === 'admin') account = (db.admins || []).find(a => a.id === req.body.id);
  if (req.body.type === 'rider') account = (db.riders || []).find(r => r.id === req.body.id);
  if (!account) return res.status(404).json({ success: false, error: 'खाता नहीं मिला।' });
  account.active = false;
  account.deactivatedAt = new Date().toISOString();
  account.deactivatedBy = 'OWNER';
  saveDB(db);
  res.json({ success: true, message: 'खाता निष्क्रिय हुआ। ID और पुराने रिकॉर्ड सुरक्षित हैं।' });
});
app.post('/api/owner/change-password', requireAuth(['owner']), (req, res) => {
  if (!req.body.newPassword || req.body.newPassword.length < 6) return res.status(400).json({ error: 'कम से कम 6 अक्षर रखें' });
  const db = getDB(); db.owner.passwordHash = hashPass(req.body.newPassword); saveDB(db); res.json({ success: true });
});
app.post('/api/owner/wallet-settings', requireAuth(['owner']), (req, res) => {
  const s = Number(req.body.ownerPct ?? 30);
  const r = Number(req.body.riderPct ?? 70);
  if (s !== 30 || r !== 70) {
    return res.status(400).json({ error: 'कमीशन केवल Owner 30% और Driver 70% रहेगा।' });
  }
  const db = getDB();
  db.commissions = {
    ownerPct: 30,
    riderPct: 70,
    payoutMode: 'MANUAL_OWNER'
  };
  if (req.body.ownerUpi) {
    db.upiConfig = { ownerUpi: cleanStr(req.body.ownerUpi) };
  }
  saveDB(db);
  res.json({ success: true, commissions: db.commissions });
});
app.get('/api/owner/staff', requireAuth(['owner']), (req, res) => {
  const db = getDB();
  res.json({ admins: db.admins.map(a => ({ id: a.id, name: a.name, username: a.username })), riders: db.riders.map(r => ({ id: r.id, name: r.name, gmail: r.gmail, vehicleNo: r.vehicleNo, vehicleType: r.vehicleType || '' })) });
});

// ===== RIDER UPI, WITHDRAWAL REQUESTS AND PAYMENT HISTORY =====
function riderOutstanding(db, riderId) {
  return (db.settlements || [])
    .filter(x => x.riderId === riderId)
    .reduce((sum, x) => {
      const total = Number(x.driverAmount) || 0;
      const paid = Number(x.paidAmount) || 0;
      const remaining = x.remainingAmount === undefined
        ? Math.max(0, total - paid)
        : Math.max(0, Number(x.remainingAmount) || 0);
      return sum + remaining;
    }, 0);
}

app.post('/api/rider/payment-profile', requireAuth(['rider']), (req, res) => {
  const upiId = cleanStr(req.body.upiId).toLowerCase();
  if (!/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/i.test(upiId)) {
    return res.status(400).json({ success: false, error: 'सही UPI ID डालें।' });
  }

  const db = getDB();
  const user = req.auth.user;
  const rider = (db.riders || []).find(r => r.id === user.id);
  if (!rider) return res.status(404).json({ success: false, error: 'Rider खाता नहीं मिला।' });

  rider.upiId = upiId;
  rider.upiUpdatedAt = new Date().toISOString();
  saveDB(db);
  res.json({ success: true, message: 'आपकी UPI ID सुरक्षित हो गई।', upiId });
});

app.get('/api/rider/payment-data', requireAuth(['rider']), (req, res) => {
  const db = getDB();
  const user = req.auth.user;
  const rider = (db.riders || []).find(r => r.id === user.id);
  if (!rider) return res.status(404).json({ success: false, error: 'Rider खाता नहीं मिला।' });

  const settlements = (db.settlements || []).filter(x => x.riderId === rider.id);
  const requests = (db.withdrawalRequests || []).filter(x => x.riderId === rider.id);
  const pendingRequests = requests
    .filter(x => x.status === 'PENDING')
    .reduce((sum, x) => sum + (Number(x.amount) || 0), 0);

  res.json({
    success: true,
    upiId: rider.upiId || '',
    outstandingAmount: Math.max(0, riderOutstanding(db, rider.id) - pendingRequests),
    settlements,
    withdrawalRequests: requests
  });
});

app.post('/api/rider/withdrawal-requests', requireAuth(['rider']), (req, res) => {
  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
    return res.status(400).json({ success: false, error: 'निकासी की सही राशि डालें।' });
  }

  const db = getDB();
  const user = req.auth.user;
  const rider = (db.riders || []).find(r => r.id === user.id);
  if (!rider) return res.status(404).json({ success: false, error: 'Rider खाता नहीं मिला।' });
  if (!rider.upiId) return res.status(400).json({ success: false, error: 'पहले अपनी UPI ID सेव करें।' });

  if (!Array.isArray(db.withdrawalRequests)) db.withdrawalRequests = [];
  const pendingRequests = db.withdrawalRequests
    .filter(x => x.riderId === rider.id && x.status === 'PENDING')
    .reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
  const available = Math.max(0, riderOutstanding(db, rider.id) - pendingRequests);

  if (amount > available) {
    return res.status(400).json({
      success: false,
      error: 'निकासी राशि उपलब्ध बकाया राशि से अधिक है।',
      availableAmount: available
    });
  }

  const request = {
    id: 'WD-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
    riderId: rider.id,
    riderName: rider.name,
    riderGmail: rider.gmail,
    upiId: rider.upiId,
    amount: Math.round(amount * 100) / 100,
    status: 'PENDING',
    createdAt: new Date().toISOString()
  };

  db.withdrawalRequests.unshift(request);
  saveDB(db);
  res.json({ success: true, message: 'निकासी अनुरोध Owner को भेज दिया गया।', request });
});

app.get('/api/owner/payment-data', requireAuth(['owner']), (req, res) => {
  const db = getDB();
  if (!Array.isArray(db.withdrawalRequests)) db.withdrawalRequests = [];

  const riders = (db.riders || []).map(r => ({
    id: r.id,
    name: r.name,
    gmail: r.gmail,
    phone: r.phone,
    vehicleNo: r.vehicleNo,
    upiId: r.upiId || '',
    outstandingAmount: riderOutstanding(db, r.id)
  }));

  res.json({
    success: true,
    riders,
    withdrawalRequests: db.withdrawalRequests,
    settlements: db.settlements || [],
    ownerUpi: db.upiConfig?.ownerUpi || ''
  });
});

app.post('/api/owner/withdrawal-requests/:id/mark-paid', requireAuth(['owner']), (req, res) => {
  const reference = cleanStr(req.body.reference);
  if (!reference) {
    return res.status(400).json({ success: false, error: 'वास्तविक UPI/बैंक Transaction Reference डालें।' });
  }

  const db = getDB();
  const request = (db.withdrawalRequests || []).find(x => x.id === req.params.id);
  if (!request) return res.status(404).json({ success: false, error: 'निकासी अनुरोध नहीं मिला।' });
  if (request.status !== 'PENDING') {
    return res.status(409).json({ success: false, error: 'यह अनुरोध पहले ही निपटाया जा चुका है।' });
  }

  let remaining = Number(request.amount) || 0;
  if (remaining <= 0) {
    return res.status(400).json({ success: false, error: 'निकासी राशि सही नहीं है।' });
  }

  const linked = (db.settlements || [])
    .filter(x => x.riderId === request.riderId)
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  // पहले केवल योजना बनाएँ; पर्याप्त बकाया मिलने से पहले DB न बदलें।
  const allocations = [];
  for (const item of linked) {
    if (remaining <= 0.009) break;

    const total = Number(item.driverAmount) || 0;
    const paid = Number(item.paidAmount) || 0;
    const due = item.remainingAmount === undefined
      ? Math.max(0, total - paid)
      : Math.max(0, Number(item.remainingAmount) || 0);

    if (due <= 0) continue;

    const pay = Math.min(due, remaining);
    allocations.push({
      item,
      settlementId: item.id,
      amount: Math.round(pay * 100) / 100,
      newPaid: Math.round((paid + pay) * 100) / 100,
      newRemaining: Math.round(Math.max(0, due - pay) * 100) / 100
    });
    remaining = Math.round((remaining - pay) * 100) / 100;
  }

  if (remaining > 0.009) {
    return res.status(409).json({
      success: false,
      error: 'इस Rider की उपलब्ध Settlement राशि अनुरोध से कम है। भुगतान दर्ज नहीं किया गया।'
    });
  }

  // अब पूरी रकम उपलब्ध है, तभी बदलाव करें।
  const paidAt = new Date().toISOString();
  const publicAllocations = allocations.map(a => ({
    settlementId: a.settlementId,
    amount: a.amount
  }));

  for (const a of allocations) {
    a.item.paidAmount = a.newPaid;
    a.item.remainingAmount = a.newRemaining;
    a.item.status = a.newRemaining <= 0.009 ? 'PAID' : 'PARTIAL';
    a.item.payoutReference = reference;
    a.item.paidAt = paidAt;
  }

  request.status = 'PAID';
  request.transactionReference = reference;
  request.paidAt = paidAt;
  request.paidBy = req.auth.user.name || 'Owner';
  request.allocations = publicAllocations;

  saveDB(db);
  res.json({ success: true, message: 'Rider का भुगतान दर्ज हो गया।', request });
});
// ===== END RIDER PAYMENT APIs =====

app.post('/api/rides', requireAuth(['customer']), async (req, res) => {
  try {
    const { pickup, drop, cabType, pickupLat, pickupLng, dropLat, dropLng, seats } = req.body;
    const customerName = req.auth.user.name;
    const phone = req.auth.user.phone;

    if (!pickup || !drop || !phone) {
      return res.status(400).json({ success: false, error: 'सभी जानकारी भरें।' });
    }

    const rawCoords = [pickupLat, pickupLng, dropLat, dropLng];
    if (rawCoords.some(v => v === null || v === undefined || v === '')) {
      return res.status(400).json({ success: false, error: 'Pickup और Drop दोनों GPS लोकेशन चुनें।' });
    }

    const vehicle = String(cabType || 'bike').toLowerCase();
    if (!['bike', 'auto', 'car', 'transport', 'parcel'].includes(vehicle)) {
      return res.status(400).json({ success: false, error: 'वाहन का प्रकार सही चुनें।' });
    }

    const distance = await calculateRoadDistanceKm(pickupLat, pickupLng, dropLat, dropLng);
    const seatCount = vehicle === 'auto'
      ? Math.max(1, Math.min(3, Math.floor(Number(seats) || 1)))
      : 1;
    const db = getDB();
    const fare = calculatePeepipFare(vehicle, distance, seatCount, db.rates);

    if (!Number.isFinite(fare) || fare <= 0) {
      return res.status(400).json({ success: false, error: 'किराया निर्धारित नहीं हो सका।' });
    }

    const ride = {
      id: 'RIDE-' + Math.floor(1000 + Math.random() * 9000),
      customerName: cleanStr(customerName) || 'यात्री',
      phone: cleanStr(phone),
      pickup: cleanStr(pickup),
      drop: cleanStr(drop),
      cabType: vehicle.toUpperCase(),
      distance,
      fare,
      seats: seatCount,
      fareSetByAdmin: false,
      pin: Math.floor(1000 + Math.random() * 9000).toString(),
      status: 'WAITING_OWNER_APPROVAL',
      driverName: null,
      vehicleNo: null,
      lat: Number(pickupLat),
      lng: Number(pickupLng),
      pickupLat: Number(pickupLat),
      pickupLng: Number(pickupLng),
      dropLat: Number(dropLat),
      dropLng: Number(dropLng),
      clientIp: req.ip,
      createdAt: new Date().toISOString(),
      time: new Date().toLocaleTimeString('hi-IN')
    };

    db.rides.unshift(ride);
    saveDB(db);
    const { pin, ...customerRide } = ride;
    res.json({ success: true, ride: customerRide });
  } catch (error) {
    console.error('Ride booking route error:', error.message);
    res.status(503).json({
      success: false,
      error: error.message || 'दूरी की गणना नहीं हो सकी। कृपया दोबारा कोशिश करें।'
    });
  }
});;
app.get('/api/control/dashboard', requireAuth(['owner', 'admin', 'rider']), (req, res) => {
  const db = getDB();
  expireUnacceptedRides(db);
  const role = req.auth.role;
  const user = req.auth.user;

  let rides = db.rides || [];

  if (role === 'rider') {
    rides = rides.filter(ride => {
      const assigned = ride.riderId
        ? ride.riderId === user.id
        : !!(ride.riderGmail && user.gmail &&
            ride.riderGmail.toLowerCase() === user.gmail.toLowerCase());

      const available = !ride.riderId && !ride.riderGmail &&
        ['WAITING_OWNER_APPROVAL', 'FARE_CONFIRMED'].includes(ride.status);

      return assigned || available;
    });
  }

  const safeRides = rides.map(({ pin, clientIp, ...ride }) => ride);
  const dashboardRides = role === 'admin'
    ? safeRides.map(r => ({
        id: r.id,
        cabType: r.cabType,
        status: r.status,
        distance: r.distance,
        fare: r.fare,
        pickup: r.pickup,
        drop: r.drop,
        customerName: r.customerName,
        phone: r.phone,
        driverName: r.driverName,
        vehicleNo: r.vehicleNo,
        acceptedAt: r.acceptedAt,
        time: r.time,
        createdAt: r.createdAt,
        lat: r.lat,
        lng: r.lng
      }))
    : safeRides;
  const wallets = role === 'owner'
    ? (db.wallets || { riders: {} })
    : role === 'rider'
      ? { riders: { [user.id]: (db.wallets?.riders?.[user.id] || 0) } }
      : {};

  const myActiveRide = role === 'rider'
    ? safeRides.find(ride =>
        ride.riderId === user.id &&
        ['ACCEPTED', 'ON_TRIP'].includes(ride.status)
      ) || safeRides.find(ride =>
        !ride.riderId && ride.riderGmail && user.gmail &&
        ride.riderGmail.toLowerCase() === user.gmail.toLowerCase() &&
        ['ACCEPTED', 'ON_TRIP'].includes(ride.status)
      )
    : null;

  const settlements = role === 'owner'
    ? (db.settlements || [])
    : role === 'rider'
      ? (db.settlements || []).filter(x => x.riderId === user.id)
      : [];

  const indiaDateKey = value => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date(value));
    const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  };
  const todayKey = indiaDateKey(new Date());
  const isToday = value => {
    if (!value) return false;
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && indiaDateKey(date) === todayKey;
  };

  const allRides = db.rides || [];
  const liveStatuses = ['WAITING_OWNER_APPROVAL', 'FARE_CONFIRMED', 'ACCEPTED', 'ON_TRIP'];
  const ownerLiveBookings = role === 'owner'
    ? allRides
        .filter(r => liveStatuses.includes(r.status))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .map(({ pin, clientIp, ...ride }) => ride)
    : null;
  const ownerRecentRides = role === 'owner'
    ? allRides
        .filter(r => ['COMPLETED', 'CANCELLED'].includes(r.status))
        .sort((a, b) => String(b.completedAt || b.createdAt || '').localeCompare(String(a.completedAt || a.createdAt || '')))
        .slice(0, 8)
        .map(({ pin, clientIp, ...ride }) => ride)
    : null;
  const ownerPayoutRequests = role === 'owner'
    ? (db.withdrawalRequests || [])
        .filter(r => r.status === 'PENDING')
        .map(r => ({
          id: r.id,
          riderName: r.riderName || '',
          upiId: r.upiId || '',
          amount: Number(r.amount) || 0,
          createdAt: r.createdAt || ''
        }))
    : null;
  const ownerStats = role === 'owner' ? {
    totalLogins: Number(db.loginStats?.total) || 0,
    customers: (db.customers || []).length,
    totalRiders: (db.riders || []).length,
    completedRides: allRides.filter(r => r.status === 'COMPLETED').length,
    todayCompletedRides: allRides.filter(r => r.status === 'COMPLETED' && isToday(r.completedAt)).length,
    totalPayments: allRides
      .filter(r => r.paymentStatus === 'PAID')
      .reduce((sum, r) => sum + Math.max(0, Number(r.fare) || 0), 0),
    todayEarnings: allRides
      .filter(r => r.paymentStatus === 'PAID' && isToday(r.paymentVerifiedAt))
      .reduce((sum, r) => sum + Math.max(0, Number(r.fare) || 0), 0),
    activeBookings: allRides.filter(r =>
      ['WAITING_OWNER_APPROVAL', 'FARE_CONFIRMED', 'ACCEPTED', 'ON_TRIP'].includes(r.status)
    ).length,
    pendingWithdrawals: (db.withdrawalRequests || []).filter(x => x.status === 'PENDING').length
  } : null;

  res.json({
    ownerStats,
    ownerLiveBookings,
    ownerRecentRides,
    ownerPayoutRequests,
    rides: dashboardRides,
    settlements,
    commissions: role === 'owner' ? (db.commissions || { ownerPct: 30, riderPct: 70, payoutMode: 'MANUAL_OWNER' }) : null,
    wallets,
    rates: db.rates || {},
    sosAlerts: role === 'owner'
      ? (db.sosAlerts || [])
      : role === 'admin'
        ? (db.sosAlerts || []).map(x => ({
            id: x.id, phone: x.phone, mapLink: x.mapLink, time: x.time
          }))
        : [],
    myActiveRideId: myActiveRide ? myActiveRide.id : null
  });
});

// Owner records a driver settlement after making the real bank/UPI transfer.
app.post('/api/owner/settlements/:id/mark-paid', requireAuth(['owner']), (req, res) => {
  const reference = cleanStr(req.body.reference);
  if (!reference) return res.status(400).json({ error: 'भुगतान Transaction Reference जरूरी है।' });
  const db = getDB();
  const item = (db.settlements || []).find(x => x.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Settlement नहीं मिला।' });
  if (item.status === 'PAID' || Number(item.remainingAmount) === 0 && Number(item.paidAmount) > 0) {
    return res.status(409).json({ error: 'यह भुगतान पहले दर्ज हो चुका है।' });
  }
  if (item.status !== 'PENDING') return res.status(400).json({ error: 'Settlement की स्थिति सही नहीं है।' });

  const pendingRequest = (db.withdrawalRequests || []).some(
    x => x.riderId === item.riderId && x.status === 'PENDING'
  );
  if (pendingRequest) {
    return res.status(409).json({ error: 'इस Rider का निकासी अनुरोध लंबित है। पहले उसे निपटाएँ।' });
  }

  const total = Number(item.driverAmount) || 0;
  const alreadyPaid = Number(item.paidAmount) || 0;
  const due = item.remainingAmount === undefined
    ? Math.max(0, total - alreadyPaid)
    : Math.max(0, Number(item.remainingAmount) || 0);
  if (due <= 0) return res.status(409).json({ error: 'कोई बकाया भुगतान शेष नहीं है।' });

  item.paidAmount = alreadyPaid + due;
  item.remainingAmount = 0;
  item.status = 'PAID';
  item.transactionReference = reference;
  item.paidAt = new Date().toISOString();
  item.paidBy = req.auth.user.name || 'Owner';
  saveDB(db);
  res.json({ success: true, message: 'Driver भुगतान दर्ज हो गया।' });
});

// सार्वजनिक GET /api/rides हटाया: पूरा database expose हो रहा था।
app.post('/api/rides/:id/live-gps', requireAuth(['rider']), (req, res) => {
  const db = getDB();
  const ride = db.rides.find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'राइड नहीं मिली' });

  const user = req.auth.user;
  const assigned = ride.riderId
    ? ride.riderId === user.id
    : !!(ride.riderGmail && user.gmail &&
        ride.riderGmail.toLowerCase() === user.gmail.toLowerCase());

  if (!assigned) return res.status(403).json({ error: 'यह राइड आपको असाइन नहीं है।' });
  if (!['ACCEPTED', 'ON_TRIP'].includes(ride.status)) {
    return res.status(400).json({ error: 'इस राइड के लिए GPS अपडेट उपलब्ध नहीं है।' });
  }

  const lat = Number(req.body.lat), lng = Number(req.body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
      lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'GPS coordinates सही नहीं हैं।' });
  }

  ride.riderLat = lat;
  ride.riderLng = lng;
  ride.riderUpdated = new Date().toLocaleTimeString('hi-IN');
  saveDB(db);
  res.json({ success: true });
});
app.post('/api/admin/rates', requireAuth(['owner', 'admin']), (req, res) => {
  const db = getDB();
  const current = db.rates || {};
  const positive = (value, fallback) => {
    if (value === undefined || value === null || value === '') return fallback;
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : NaN;
  };

  const bikeFare = {
    baseKm: positive(req.body.baseKm, Number(current.bikeFare?.baseKm) || 7),
    baseFare: positive(req.body.baseFare, Number(current.bikeFare?.baseFare) || 55),
    extraPerKm: positive(req.body.extraPerKm, Number(current.bikeFare?.extraPerKm) || 5)
  };

  if (!Number.isFinite(bikeFare.baseKm) || bikeFare.baseKm < 0.1 || bikeFare.baseKm > 500 ||
      !Number.isFinite(bikeFare.baseFare) || bikeFare.baseFare < 1 || bikeFare.baseFare > 100000 ||
      !Number.isFinite(bikeFare.extraPerKm) || bikeFare.extraPerKm < 0.01 || bikeFare.extraPerKm > 100000) {
    return res.status(400).json({ success: false, error: 'बाइक की दूरी और किराये की वैध दरें भरें।' });
  }

  const otherRates = {};
  for (const [key, fallback] of Object.entries({bike:6, auto:10, car:14, cab:18, transport:25})) {
    const value = positive(req.body[key], Number(current[key]) || fallback);
    if (!Number.isFinite(value)) {
      return res.status(400).json({ success: false, error: 'वाहन दरें शून्य से अधिक होनी चाहिए।' });
    }
    otherRates[key] = value;
  }

  db.rates = { ...current, ...otherRates, bikeFare };
  saveDB(db);
  res.json({ success: true, rates: db.rates });
});
app.post('/api/rides/:id/set-fare', requireAuth(['owner', 'admin']), (req, res) => {
  const db = getDB(), ride = db.rides.find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'राइड नहीं मिली' });
  const perKm = db.rates[ride.cabType.toLowerCase()] || 10, dist = Number(req.body.km) || 0;
  const customFare = Number(req.body.customFare);
  const vehicle = String(ride.cabType || '').toLowerCase();
  ride.distance = dist;
  ride.fare = customFare > 0 ? customFare :
    (vehicle === 'bike' ? calculatePeepipFare('bike', dist, 1, db.rates) : Math.round(dist * perKm));
  ride.fareSetByAdmin = true; if (ride.status === 'WAITING_OWNER_APPROVAL') ride.status = 'FARE_CONFIRMED';
  saveDB(db); res.json({ success: true, ride });
});

// --- CUSTOMER CANCEL RIDE API ---
app.get('/api/rides/:id/status', requireAuth(['customer']), (req, res) => {
  const db = getDB();
  expireUnacceptedRides(db);
  const ride = (db.rides || []).find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ success: false, error: 'राइड नहीं मिली' });
  if (ride.phone !== req.auth.user.phone) {
    return res.status(403).json({ success: false, error: 'यह आपकी राइड नहीं है।' });
  }
  const { clientIp, ...safeRide } = ride;
  if (ride.status !== 'ACCEPTED') delete safeRide.pin;
  res.json({ success: true, ride: safeRide });
});

app.post('/api/rides/:id/cancel', requireAuth(['customer']), (req, res) => {
    const db = getDB();
    const ride = db.rides.find(r => r.id === req.params.id);
    if (!ride) return res.status(404).json({ success: false, error: 'राइड नहीं मिली' });
    if (ride.phone !== req.auth.user.phone) {
        return res.status(403).json({ success: false, error: 'आप केवल अपनी राइड कैंसिल कर सकते हैं।' });
    }
    if (!['WAITING_OWNER_APPROVAL', 'FARE_CONFIRMED'].includes(ride.status)) {
        return res.status(400).json({ success: false, error: 'Driver द्वारा राइड स्वीकार होने के बाद Customer कैंसिल नहीं कर सकता।' });
    }
    ride.status = 'CANCELLED';
    ride.cancelledAt = new Date().toLocaleTimeString('hi-IN');
    if (typeof saveDB === 'function') saveDB(db);
    res.json({ success: true, message: 'राइड सफलतापूर्वक कैंसिल कर दी गई है', ride });
});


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


app.get('/api/admin/customers', requireAuth(['owner', 'admin']), (req, res) => {
    const db = getDB();
    res.json({
      success: true,
      customers: (db.customers || []).map(c => ({
        id: c.id, name: c.name, phone: c.phone, gmail: c.gmail
      }))
    });
});

app.get('/api/admin/riders', requireAuth(['owner', 'admin']), (req, res) => {
    const db = getDB();
    res.json({
      success: true,
      riders: (db.riders || []).map(r => ({
        id: r.id, name: r.name, gmail: r.gmail, phone: r.phone,
        vehicleNo: r.vehicleNo, vehicleType: r.vehicleType || ''
      }))
    });
});

app.get('/api/ratings', requireAuth(['owner', 'admin']), (req, res) => {
    const db = getDB();
    const ratedRides = (db.rides || []).filter(r => r.rating || r.feedback || r.status === 'COMPLETED').reverse();
    const rides = req.auth.role === 'owner'
      ? ratedRides
      : ratedRides.map(r => ({
          id: r.id,
          customerName: r.customerName,
          cabType: r.cabType,
          status: r.status,
          rating: r.rating,
          feedback: r.feedback,
          ratedAt: r.ratedAt,
          completedAt: r.completedAt
        }));
    res.json({ success: true, rides });
});



function ensureRideSettlement(db, ride) {
  if (ride.paymentStatus !== 'PAID' || ride.status !== 'COMPLETED' || !(Number(ride.fare) > 0)) return null;
  if (!Array.isArray(db.settlements)) db.settlements = [];
  const old = db.settlements.find(x => x.rideId === ride.id);
  if (old) return old;
  const rider = (db.riders || []).find(r =>
    (ride.riderId && r.id === ride.riderId) ||
    (r.gmail && ride.riderGmail && r.gmail.toLowerCase() === ride.riderGmail.toLowerCase())
  );
  if (!rider) return null;
  const ownerAmount = Math.round(Number(ride.fare) * 30 / 100);
  const driverAmount = Number(ride.fare) - ownerAmount;
  const item = {
    id: 'SET-' + ride.id, rideId: ride.id,
    riderId: rider.id, riderName: rider.name,
    riderGmail: rider.gmail, ownerAmount, driverAmount,
    status: 'PENDING', createdAt: new Date().toISOString()
  };
  db.settlements.push(item);
  ride.settlementId = item.id;
  ride.split = { owner: ownerAmount, rider: driverAmount };
  return item;
}

// Owner manually verifies the customer's UPI payment.
app.post('/api/owner/rides/:id/verify-payment', requireAuth(['owner']), (req, res) => {
  const reference = cleanStr(req.body.reference);
  if (!reference) return res.status(400).json({ error: 'UPI Transaction Reference ID जरूरी है।' });
  const db = getDB();
  const ride = (db.rides || []).find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: 'राइड नहीं मिली।' });
  if (ride.status !== 'COMPLETED') return res.status(400).json({ error: 'राइड पूरी होने के बाद ही भुगतान सत्यापित होगा।' });
  if (ride.paymentStatus === 'PAID') return res.status(409).json({ error: 'भुगतान पहले ही सत्यापित है।' });
  if (ride.paymentStatus !== 'PAYMENT_PENDING') return res.status(400).json({ error: 'पहले Customer भुगतान अनुरोध करे।' });
  if (reference !== cleanStr(ride.customerPaymentReference)) {
    return res.status(400).json({ error: 'Reference ID ग्राहक की जमा की गई ID से मेल नहीं खाती।' });
  }
  ride.paymentStatus = 'PAID';
  ride.paymentReference = reference;
  ride.paymentVerifiedAt = new Date().toISOString();
  ride.paymentVerifiedBy = req.auth.user.name || 'Owner';
  ensureRideSettlement(db, ride);
  saveDB(db);
  res.json({ success: true, message: 'Owner द्वारा भुगतान सत्यापित।' });
});

// --- CUSTOMER PAYMENT STATUS API ---
app.post('/api/rides/:id/pay', requireAuth(['customer']), (req, res) => {
    const db = getDB();
    const ride = (db.rides || []).find(r => r.id === req.params.id);
    if (!ride) return res.status(404).json({ success: false, error: 'राइड नहीं मिली' });
    if (ride.phone !== req.auth.user.phone) {
        return res.status(403).json({ success: false, error: 'आप इस राइड का भुगतान नहीं कर सकते।' });
    }
    if (ride.status !== 'COMPLETED') {
        return res.status(400).json({ success: false, error: 'भुगतान केवल राइड पूरी होने के बाद कर सकते हैं।' });
    }
    if (!(Number(ride.fare) > 0)) {
        return res.status(400).json({ success: false, error: 'अंतिम किराया उपलब्ध नहीं है।' });
    }
    if (ride.paymentStatus === 'PAID') {
        return res.status(409).json({ success: false, error: 'भुगतान पहले ही सत्यापित है।' });
    }
    if (ride.paymentStatus === 'PAYMENT_PENDING') {
        return res.status(409).json({ success: false, error: 'भुगतान संदर्भ Owner की जाँच के लिए पहले ही जमा है।' });
    }
    if (String(req.body.paymentMode || 'UPI').toUpperCase() !== 'UPI') {
        return res.status(400).json({ success: false, error: 'केवल UPI भुगतान उपलब्ध है।' });
    }
    const reference = cleanStr(req.body.reference);
    if (!reference || reference.length > 100) {
        return res.status(400).json({ success: false, error: 'UPI Transaction Reference ID दर्ज करें।' });
    }
    ride.paymentMode = 'UPI';
    ride.customerPaymentReference = reference;
    ride.paymentStatus = 'PAYMENT_PENDING';
    ride.paymentInitiatedAt = new Date().toISOString();
    saveDB(db);
    res.json({ success: true, message: 'Transaction ID जमा हुई। Owner की जाँच बाकी है।' });
});

app.post('/api/rides/:id/action', requireAuth(['owner', 'admin', 'rider']), (req, res) => {
  const db = getDB();
  expireUnacceptedRides(db);
  const ride = (db.rides || []).find(r => r.id === req.params.id);
  if (!ride) return res.status(404).json({ success: false, error: 'राइड नहीं मिली' });

  const role = req.auth.role;
  const u = req.auth.user;
  const action = String(req.body.action || '').toUpperCase();

  const assigned = role === 'rider' && (
    ride.riderId
      ? ride.riderId === u.id
      : !!(ride.riderGmail && u.gmail &&
          ride.riderGmail.toLowerCase() === u.gmail.toLowerCase())
  );

  if (action === 'CANCEL') {
    if (ride.status === 'CANCELLED' || ride.status === 'COMPLETED') {
      return res.status(400).json({ success: false, error: 'यह राइड अब कैंसिल नहीं की जा सकती।' });
    }
    if (role === 'owner') {
      ride.status = 'CANCELLED';
      ride.cancelledBy = 'OWNER';
    } else if (role === 'rider') {
      if (!assigned) return res.status(403).json({ success: false, error: 'यह राइड आपको असाइन नहीं है।' });
      if (ride.status !== 'ACCEPTED') {
        return res.status(400).json({ success: false, error: 'Driver केवल OTP शुरू होने से पहले Accepted राइड कैंसिल कर सकता है।' });
      }
      ride.status = 'CANCELLED';
      ride.cancelledBy = 'DRIVER';
    } else {
      return res.status(403).json({ success: false, error: 'Admin को राइड कैंसिल करने की अनुमति नहीं है।' });
    }
    ride.cancelledAt = new Date().toLocaleTimeString('hi-IN');
    saveDB(db);
    return res.json({ success: true, message: 'राइड कैंसिल कर दी गई है।', ride });
  }

  if (role !== 'rider') {
    return res.status(403).json({ success: false, error: 'यह Action केवल Driver कर सकता है।' });
  }

  if (action === 'ACCEPT') {
    if (!['WAITING_OWNER_APPROVAL', 'FARE_CONFIRMED'].includes(ride.status)) {
      return res.status(400).json({ success: false, error: 'यह राइड अब स्वीकार नहीं की जा सकती।' });
    }
    if (ride.riderId || ride.riderGmail) {
      return res.status(409).json({ success: false, error: 'यह राइड पहले ही स्वीकार की जा चुकी है।' });
    }
    ride.status = 'ACCEPTED';
    ride.riderId = u.id;
    ride.driverName = u.name + ' (Verified ✅)';
    ride.riderGmail = u.gmail || '';
    ride.acceptedAt = new Date().toLocaleTimeString('hi-IN');
    ride.vehicleNo = u.vehicleNo || 'CG 04 Peepip';
    ride.driverPhone = u.phone || '';
  } else if (action === 'START') {
    if (!assigned) return res.status(403).json({ success: false, error: 'यह राइड किसी दूसरे राइडर को दी गई है।' });
    if (ride.status !== 'ACCEPTED') return res.status(400).json({ success: false, error: 'राइड शुरू करने की स्थिति सही नहीं है।' });
    if (String(ride.pin) !== String(req.body.pin || '')) {
      return res.status(400).json({ success: false, error: 'गलत OTP' });
    }
    ride.status = 'ON_TRIP';
    ride.startedAt = new Date().toLocaleTimeString('hi-IN');
  } else if (action === 'COMPLETE') {
    if (!assigned) return res.status(403).json({ success: false, error: 'यह राइड किसी दूसरे राइडर को दी गई है।' });
    if (ride.status !== 'ON_TRIP') return res.status(400).json({ success: false, error: 'पहले राइड शुरू करें।' });
    ride.status = 'COMPLETED';
    ride.completedAt = new Date().toISOString();
    ride.completedTime = new Date().toLocaleTimeString('hi-IN');
    ensureRideSettlement(db, ride);
  } else {
    return res.status(400).json({ success: false, error: 'अमान्य Action' });
  }

  saveDB(db);
  res.json({ success: true, ride });
});
app.post('/api/wallet/withdraw', requireAuth(['rider']), (req, res) => {
  return res.status(403).json({
    success: false,
    error: 'Driver भुगतान Owner द्वारा किया जाएगा। कृपया Owner से संपर्क करें।'
  });
});
app.post('/api/sos', (req, res) => {
  const mapLink = 'https://google.com' + req.body.lat + ',' + req.body.lng;
  const db = getDB(); db.sosAlerts.unshift({ id: Date.now(), phone: cleanStr(req.body.phone) || 'Unknown', ip: req.ip, mapLink, time: new Date().toLocaleTimeString('hi-IN') });
  saveDB(db); res.json({ success: true, mapLink });
});

// --- LIVE GPS LOCATION SYNC API ---
let liveLocations = {};
app.post('/api/update-location', (req, res) => {
    const { userId, role, latitude, longitude } = req.body;
    if (userId && latitude && longitude) {
        liveLocations[userId] = { role: role || 'user', latitude, longitude, updatedAt: Date.now() };
        return res.json({ success: true });
    }
    res.status(400).json({ success: false });
});
app.get('/api/live-locations', (req, res) => {
    res.json(liveLocations);
});


// ===== PEEPIP OWNER-CONTROLLED MOBILE BACKUP =====

app.get('/api/backup/health', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, version: 1 });
});

app.post('/api/owner/backup/create-key', requireAuth(['owner']), (req, res) => {
  const db = getDB();

  if (db.mobileBackupKeyHash) {
    return res.status(409).json({
      success: false,
      error: 'Backup key पहले से मौजूद है।'
    });
  }

  const backupKey = crypto.randomBytes(32).toString('hex');

  db.mobileBackupKeyHash = crypto
    .createHash('sha256')
    .update(backupKey)
    .digest('hex');

  db.mobileBackupKeyCreatedAt = new Date().toISOString();
  saveDB(db);

  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  return res.json({ success: true, backupKey });
});

app.post('/api/owner/backup/revoke-key', requireAuth(['owner']), (req, res) => {
  const db = getDB();

  delete db.mobileBackupKeyHash;
  delete db.mobileBackupKeyCreatedAt;

  saveDB(db);

  return res.json({
    success: true,
    message: 'मोबाइल बैकअप अनुमति रद्द कर दी गई।'
  });
});

const backupExportRequests = new Map();

app.post('/api/backup/export', (req, res) => {
  if (!req.secure) {
    return res.status(426).json({
      success: false,
      error: 'बैकअप के लिए HTTPS जरूरी है।'
    });
  }

  const suppliedKey = String(req.get('x-peepip-backup-key') || '');

  if (!/^[a-f0-9]{64}$/i.test(suppliedKey)) {
    return res.status(403).json({ success: false, error: 'बैकअप अनुमति अमान्य है।' });
  }

  const db = getDB();
  const storedHash = String(db.mobileBackupKeyHash || '');

  if (!/^[a-f0-9]{64}$/i.test(storedHash)) {
    return res.status(403).json({ success: false, error: 'बैकअप अनुमति उपलब्ध नहीं है।' });
  }

  const suppliedHash = crypto
    .createHash('sha256')
    .update(suppliedKey)
    .digest('hex');

  const a = Buffer.from(storedHash, 'hex');
  const b = Buffer.from(suppliedHash, 'hex');

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({ success: false, error: 'बैकअप अनुमति अमान्य या रद्द है।' });
  }

  const now = Date.now();
  const ip = String(req.ip || 'unknown');
  const previous = backupExportRequests.get(ip) || 0;

  if (now - previous < 60000) {
    return res.status(429).json({ success: false, error: 'अगला बैकअप एक मिनट बाद करें।' });
  }

  backupExportRequests.set(ip, now);

  // अस्थायी OTP और बैकअप की आंतरिक अनुमति निर्यात नहीं होगी।
  const exported = JSON.parse(JSON.stringify(db));
  delete exported.resetOtps;
  delete exported.mobileBackupKeyHash;
  delete exported.mobileBackupKeyCreatedAt;

  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });

  return res.json({
    success: true,
    exportedAt: new Date().toISOString(),
    database: exported
  });
});

// ===== END PEEPIP MOBILE BACKUP =====


app.listen(PORT, '0.0.0.0', () => console.log('🛡️ Peepip Ultra-Secure Server चालू है: ' + PORT));
