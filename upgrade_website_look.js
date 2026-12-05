const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. PWA Manifest और Service Worker रजिस्ट्रेशन जोड़ना
if (!cust.includes('manifest.json')) {
  cust = cust.replace('<title>पीपिप ट्रैवल | Peepip Travel</title>', '<title>पीपिप ट्रैवल | Peepip Travel - Official App</title>\n  <link rel="manifest" href="/manifest.json">\n  <link rel="icon" href="/logo.svg">');
}

// 2. हेडर में कस्टम Peepip लोगो लगाना
cust = cust.replace(
  '<div class="brand">☰ 🛵 पीपिप ट्रैवल <span class="pill">Peepip</span></div>',
  '<div class="brand" style="display:flex;align-items:center;gap:8px;"><img src="/logo.svg" style="width:30px;height:30px;border-radius:8px;"> पीपिप ट्रैवल <span class="pill">Peepip</span></div>'
);

// 3. नीचे सुंदर वेबसाइट ट्रस्ट और सिक्योरिटी फुटर + ऐप इंस्टॉल कार्ड जोड़ना
const footerCard = `
  <div id="installBanner" style="display:none;background:#0f172a;color:#fff;padding:12px;border-radius:14px;margin-top:14px;text-align:center;border:1px solid #facc15;">
    <b style="color:#facc15;font-size:14px;">📲 पीपिप ट्रैवल मोबाइल ऐप इंस्टॉल करें</b><br>
    <small style="color:#cbd5e1;">बिना ब्राउज़र के सीधे होम स्क्रीन से तेज़ बुकिंग करें</small><br>
    <button onclick="installPWA()" style="background:#facc15;color:#0f172a;border:none;padding:8px 16px;border-radius:10px;font-weight:800;margin-top:8px;cursor:pointer;">⬇️ अभी इंस्टॉल करें</button>
  </div>

  <div style="margin-top:18px;padding:14px;background:#f8fafc;border-radius:14px;border:1px solid #e2e8f0;text-align:center;font-size:12px;color:#475569;">
    <b style="color:#0f172a;font-size:13px;">🛡️ पीपिप ट्रैवल (Peepip Travel) • छत्तीसगढ़</b><br>
    <span>256-Bit Encrypted • Verified Riders • 24/7 Live GPS & SOS Safety</span><br>
    <small style="color:#64748b;">Founder & Master Owner: <b>Sudeep Biswas</b></small>
  </div>
</div>`;

cust = cust.replace('<div id="myRideBox"></div>\n</div>', '<div id="myRideBox"></div>' + footerCard);

// 4. PWA Install स्क्रिप्ट जोड़ना
const pwaScript = `
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
  let deferredPrompt;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferredPrompt = e;
    document.getElementById('installBanner').style.display = 'block';
  });
  function installPWA() {
    if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; }
  }
</script>`;

cust = cust.replace('</script>', pwaScript);
fs.writeFileSync('public/customer.html', cust);
console.log('✅ Peepip Travel Official Website & PWA App तैयार!');
