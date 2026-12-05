const fs = require('fs');

// 1. server.js में GPS को असली पता (गाँव/शहर का नाम) में बदलने वाला API जोड़ना
let srv = fs.readFileSync('server.js', 'utf8');
if (!srv.includes('/api/geocode')) {
  const geoApi = `
app.get('/api/geocode', async (req, res) => {
  try {
    const { lat, lng } = req.query;
    const r = await fetch(\`https://openstreetmap.org{lat}&lon=\${lng}\`, {
      headers: { 'User-Agent': 'PeepipTravelApp/1.0' }
    });
    const d = await r.json();
    const addr = d.display_name ? d.display_name.split(',').slice(0, 3).join(', ') : \`\${lat}, \${lng} (छत्तीसगढ़)\`;
    res.json({ address: addr });
  } catch (e) {
    res.json({ address: \`\${req.query.lat}, \${req.query.lng} (छत्तीसगढ़)\` });
  }
});
`;
  srv = srv.replace("app.get('/api/rides'", geoApi + "\napp.get('/api/rides'");
  fs.writeFileSync('server.js', srv);
}

// 2. customer.html में Google Earth Satellite Tiles (https://google.com) और असली पता लगाना
let html = fs.readFileSync('public/customer.html', 'utf8');
html = html.replace(
  /https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\/' \+ zoom \+ '\/' \+ \(y \+ dy\) \+ '\/' \+ \(x \+ dx\)/,
  "https://google.com' + (x + dx) + '&y=' + (y + dy) + '&z=' + zoom"
);
html = html.replace(
  /https:\/\/nominatim\.openstreetmap\.org\/reverse\?format=json&lat=' \+ lat \+ '&lon=' \+ lng/,
  "/api/geocode?lat=' + lat + '&lng=' + lng"
);
html = html.replace("const addr = d.display_name ? d.display_name.split(',').slice(0, 3).join(', ') : (lat.toFixed(4) + ', ' + lng.toFixed(4) + ' (CG)');", "const addr = d.address;");

fs.writeFileSync('public/customer.html', html);
console.log('✅ Google Earth Satellite Tiles और असली पता सेट हो गया!');
