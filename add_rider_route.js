const fs = require('fs');
let ctrl = fs.readFileSync('public/control.html', 'utf8');

const myRouteCard = `
    <div id="riderRouteCard" class="card hidden" style="border:1px solid #38bdf8;">
      <h3 style="margin-top:0;color:#38bdf8;">🧭 My Route (घर वापसी की सवारी)</h3>
      <small style="color:#cbd5e1;">अपनी घर वापसी का शहर/इलाका डालें ताकि उस रूट की राइड्स सबसे ऊपर दिखें:</small>
      <div style="display:flex;gap:6px;margin-top:6px;">
        <input id="myHomeRoute" placeholder="जैसे: कापसी, कांकेर, रायपुर..." style="margin:0;">
        <button class="btn" style="width:auto;padding:0 14px;" onclick="saveHomeRoute()">सेट करें</button>
      </div>
    </div>`;

ctrl = ctrl.replace('<div id="riderWalletCard"', myRouteCard + '\n    <div id="riderWalletCard"');

ctrl = ctrl.replace(
  "if (myR === 'rider') document.getElementById('riderWalletCard').classList.remove('hidden');",
  "if (myR === 'rider') { document.getElementById('riderWalletCard').classList.remove('hidden'); document.getElementById('riderRouteCard').classList.remove('hidden'); document.getElementById('myHomeRoute').value = localStorage.getItem('rider_home_route') || ''; }"
);

ctrl = ctrl.replace(
  'async function loadAll() {',
  `function saveHomeRoute() {
    localStorage.setItem('rider_home_route', document.getElementById('myHomeRoute').value.trim());
    alert('✅ आपका घर वापसी रूट सेव हो गया है!');
    loadAll();
  }
  async function loadAll() {`
);

fs.writeFileSync('public/control.html', ctrl);
console.log('✅ Rider पैनल में My Route फीचर जुड़ गया!');
