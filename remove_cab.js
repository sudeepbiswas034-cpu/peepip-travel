const fs = require('fs');
let h = fs.readFileSync('public/customer.html', 'utf8');
h = h.replace(/<div class="v-card" onclick="pickV\('cab'[\s\S]*?<\/div><\/div>/, '');
fs.writeFileSync('public/customer.html', h);
console.log('Cab हटा दिया गया है');
