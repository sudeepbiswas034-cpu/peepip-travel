const fs = require('fs');

// 1. कस्टम वेक्टर लोगो (SVG) बनाना
const logoSVG = `<svg xmlns="http://w3.org" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="110" fill="#facc15"/>
  <circle cx="256" cy="256" r="190" fill="#0f172a"/>
  <text x="256" y="295" font-size="180" text-anchor="middle" fill="#facc15" font-family="Arial, sans-serif" font-weight="bold">P</text>
  <text x="256" y="385" font-size="48" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-weight="bold">PEEPIPTRAVEL</text>
</svg>`;
fs.writeFileSync('public/logo.svg', logoSVG);

// 2. PWA Manifest (मोबाइल में असली ऐप की तरह इंस्टॉल होने के लिए)
const manifest = {
  name: "Peepip Travel - पीपिप ट्रैवल छत्तीसगढ़",
  short_name: "Peepip Travel",
  description: "Chhattisgarh Safe Bike, Auto, Car, Cab & Transport App",
  start_url: "/customer.html",
  display: "standalone",
  background_color: "#0f172a",
  theme_color: "#facc15",
  icons: [{ src: "/logo.svg", sizes: "512x512", type: "image/svg+xml" }]
};
fs.writeFileSync('public/manifest.json', JSON.stringify(manifest, null, 2));

// 3. Service Worker (तेज़ लोडिंग और ऐप जैसा अनुभव)
const sw = `self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('fetch', e => e.respondWith(fetch(e.request).catch(() => caches.match(e.request))));`;
fs.writeFileSync('public/sw.js', sw);

// 4. server.js में अतिरिक्त साइबर सिक्योरिटी (Anti-XSS + Security Headers) जोड़ना
let srv = fs.readFileSync('server.js', 'utf8');
if (!srv.includes('X-Content-Type-Options')) {
  const secShield = `
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.body && typeof req.body === 'object') {
    for (let k in req.body) {
      if (typeof req.body[k] === 'string') req.body[k] = req.body[k].replace(/[<>]/g, '');
    }
  }
  next();
});`;
  srv = srv.replace("app.use(express.json({ limit: '20kb' }));", "app.use(express.json({ limit: '20kb' }));\n" + secShield);
  fs.writeFileSync('server.js', srv);
}
console.log('✅ Logo, PWA Manifest, Service Worker और Anti-Hack Security जुड़ गई!');
