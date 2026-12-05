const fs = require('fs');
let srv = fs.readFileSync('server.js', 'utf8');

if (!srv.includes('/api/map-tile')) {
  const tileProxyRoute = `
app.get('/api/map-tile/:z/:x/:y', async (req, res) => {
  try {
    const { z, x, y } = req.params;
    const url = 'https://arcgisonline.com' + z + '/' + y + '/' + x;
    const r = await fetch(url);
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  } catch (e) {
    res.status(204).end();
  }
});
`;
  srv = srv.replace("app.get('/api/rides'", tileProxyRoute + "\napp.get('/api/rides'");
  fs.writeFileSync('server.js', srv);
}
console.log('✅ Server Built-in Map Engine तैयार!');
