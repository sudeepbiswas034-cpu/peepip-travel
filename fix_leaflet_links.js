const fs = require('fs');

['public/customer.html', 'public/control.html'].forEach(file => {
    if (fs.existsSync(file)) {
        let html = fs.readFileSync(file, 'utf8');
        html = html.replace(/<link[^>]*unpkg\.com[^>]*>/gi, '');
        html = html.replace(/<script[^>]*unpkg\.com[^>]*><\/script>/gi, '');
        html = html.replace('</head>', '<link rel="stylesheet" href="/leaflet.css" />\n<script src="/leaflet.js"></script>\n</head>');
        fs.writeFileSync(file, html, 'utf8');
        console.log('✅ ' + file + ' updated!');
    }
});
