const fs = require('fs');
let h = fs.readFileSync('public/customer.html', 'utf8');
h = h.replace(/\\D/g, '[^0-9]');
fs.writeFileSync('public/customer.html', h);
console.log('Regex fixed');
