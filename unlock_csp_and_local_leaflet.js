const fs = require('fs');

// 1. Update server.js to allow all map tiles, scripts, and routing APIs
let serverJs = fs.readFileSync('server.js', 'utf8');
const openHeaders = `
app.use((req, res, next) => {
    res.removeHeader('Content-Security-Policy');
    res.setHeader('Access-Control-Allow-Origin', '*');
    next();
});
`;
if (!serverJs.includes("removeHeader('Content-Security-Policy')")) {
    serverJs = serverJs.replace(/(const app\s*=\s*express\(\);)/, '$1\n' + openHeaders);
    fs.writeFileSync('server.js', serverJs, 'utf8');
    console.log('✅ server.js se Content-Security-Policy block hata diya gaya!');
}

// 2. Point customer.html and control.html to local /leaflet.css and /leaflet.js
['public/customer.html', 'public/control.html'].forEach(file => {
    if (fs.existsSync(file)) {
        let html = fs.readFileSync(file, 'utf8');
        html = html.replace(/https:\/\/unpkg\.com\/leaflet@1\.9\.4\/dist\/leaflet\.css/g, '/leaflet.css');
        html = html.replace(/https:\/\/unpkg\.com\/leaflet@1\.9\.4\/dist\/leaflet\.js/g, '/leaflet.js');
        fs.writeFileSync(file, html, 'utf8');
        console.log('✅ ' + file + ' ab local /leaflet.js aur /leaflet.css use karega!');
    }
});
