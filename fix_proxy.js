const fs = require('fs');

// 1. server.js में Google Earth सैटेलाइट टाइल प्रॉक्सी जोड़ना (ताकि Chrome कभी ब्लॉक न करे)
let srv = fs.readFileSync('server.js', 'utf8');
if (!srv.includes('/api/map-tile')) {
  const tileProxy = `
app.get('/api/map-tile', async (req, res) => {
  try {
    const { x, y, z } = req.query;
    const url = \`https://google.com{x}&y=\${y}&z=\${z}\`;
    const r = await fetch(url);
    const buf = Buffer.from(await r.arrayBuffer());
    res.set('Content-Type', 'image/jpeg');
    res.send(buf);
  } catch (e) {
    res.status(500).end();
  }
});
`;
  srv = srv.replace("app.get('/api/rides'", tileProxy + "\napp.get('/api/rides'");
  fs.writeFileSync('server.js', srv);
}

// 2. customer.html को सीधे अपने सर्वर (/api/map-tile) से सैटेलाइट मैप लोड करने के लिए अपडेट करना
let html = fs.readFileSync('public/customer.html', 'utf8');
html = html.replace(
  /https:\/\/mt1\.google\.com\/vt\/lyrs=y&x=' \+ \(x \+ dx\) \+ '&y=' \+ \(y \+ dy\) \+ '&z=' \+ zoom/,
  "/api/map-tile?x=' + (x + dx) + '&y=' + (y + dy) + '&z=' + zoom"
);
html = html.replace(
  /https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\/' \+ zoom \+ '\/' \+ \(y \+ dy\) \+ '\/' \+ \(x \+ dx\)/,
  "/api/map-tile?x=' + (x + dx) + '&y=' + (y + dy) + '&z=' + zoom"
);
fs.writeFileSync('public/customer.html', html);
console.log('✅ Local Map Proxy तैयार! अब Chrome में 100% सैटेलाइट मैप दिखेगा।');
