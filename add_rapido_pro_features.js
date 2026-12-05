const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. Saved Places (Home & Work) और Multi-Stop बॉक्स जोड़ना
const savedPlacesHTML = `
  <!-- Saved Places (Home & Work) + Multi-Stop -->
  <div style="display:flex;gap:6px;margin-bottom:8px;overflow-x:auto;">
    <button type="button" onclick="useSavedPlace('home')" style="background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;padding:6px 11px;border-radius:14px;font-size:12px;font-weight:bold;white-space:nowrap;cursor:pointer;">🏠 Home</button>
    <button type="button" onclick="useSavedPlace('work')" style="background:#f3e8ff;color:#6b21a8;border:1px solid #e9d5ff;padding:6px 11px;border-radius:14px;font-size:12px;font-weight:bold;white-space:nowrap;cursor:pointer;">🏢 Work</button>
    <button type="button" onclick="toggleStopBox()" style="background:#fef3c7;color:#92400e;border:1px solid #fde68a;padding:6px 11px;border-radius:14px;font-size:12px;font-weight:bold;white-space:nowrap;cursor:pointer;">➕ रास्ता स्टॉप (Stop)</button>
    <button type="button" onclick="openMenuTab('powerpass')" style="background:#dcfce7;color:#166534;border:1px solid #bbf7d0;padding:6px 11px;border-radius:14px;font-size:12px;font-weight:bold;white-space:nowrap;cursor:pointer;">⚡ Power Pass</button>
  </div>
  <div id="extraStopRow" style="display:none;margin-bottom:8px;background:#fffbeb;padding:8px 12px;border-radius:10px;border:1px dashed #f59e0b;">
    🟡 <input id="midStop" placeholder="बीच में कहाँ रुकना है? (Optional Stop)" style="border:none;background:transparent;width:88%;outline:none;font-size:13px;font-weight:600;">
  </div>`;

cust = cust.replace('<div class="chips">', savedPlacesHTML + '\n  <div class="chips">');

// 2. Transportation में Parcel डिलीवरी का स्पष्ट उल्लेख जोड़ना
cust = cust.replace(
  '<small style="color:#64748b">सामान व लोडिंग ट्रांसपोर्ट</small>',
  '<small style="color:#64748b">📦 Parcel डिलीवरी व लोडिंग ट्रांसपोर्ट</small>'
);

// 3. साइड मेनू (☰) में Power Pass और Refer & Earn विकल्प जोड़ना
cust = cust.replace(
  '<div onclick="openMenuTab(\'reward\')" style="padding:12px 10px;border-radius:10px;margin-bottom:6px;background:#1e293b;cursor:pointer;font-weight:bold;">🎁 My Reward</div>',
  `<div onclick="openMenuTab('powerpass')" style="padding:12px 10px;border-radius:10px;margin-bottom:6px;background:#1e293b;cursor:pointer;font-weight:bold;color:#facc15;">⚡ Peepip Power Pass</div>
   <div onclick="openMenuTab('reward')" style="padding:12px 10px;border-radius:10px;margin-bottom:6px;background:#1e293b;cursor:pointer;font-weight:bold;">🎁 My Reward & Refer</div>`
);

// 4. Saved Places, Power Pass, Stop और Refer & Earn का जावास्क्रिप्ट जोड़ना
const rapidoProJS = `
  function toggleStopBox() {
    const el = document.getElementById('extraStopRow');
    el.style.display = el.style.display === 'none' ? 'block' : 'none';
  }

  function useSavedPlace(type) {
    const key = 'peepip_saved_' + type;
    let saved = localStorage.getItem(key);
    if (!saved) {
      const label = type === 'home' ? 'घर (Home)' : 'ऑफिस/दुकान (Work)';
      saved = prompt('अपना ' + label + ' का पता लिखें (यह सेव हो जाएगा):');
      if (saved && saved.trim()) localStorage.setItem(key, saved.trim());
    }
    if (saved) document.getElementById('drop').value = saved;
  }

  function activatePowerPass(planName) {
    localStorage.setItem('peepip_power_pass', planName);
    alert('🎉 बधाई हो! आपका ' + planName + ' सक्रिय हो गया है। अगली राइड पर Owner/Admin द्वारा विशेष छूट दी जाएगी!');
    document.getElementById('menuModal').style.display = 'none';
  }
`;

cust = cust.replace('function openDrawer()', rapidoProJS + '\n  function openDrawer()');

// बुकिंग में Stop और Power Pass की जानकारी भी भेजना ताकि Owner/Rider को दिखे
cust = cust.replace(
  "drop: document.getElementById('drop').value,",
  "drop: document.getElementById('drop').value + (document.getElementById('midStop').value ? ' [Stop: ' + document.getElementById('midStop').value + ']' : '') + (localStorage.getItem('peepip_power_pass') ? ' [' + localStorage.getItem('peepip_power_pass') + ']' : ''),"
);

// openMenuTab में Power Pass और Refer & Earn का कंटेंट जोड़ना
const passAndReferModal = `else if (tab === 'powerpass') {
      const activePass = localStorage.getItem('peepip_power_pass');
      title.innerText = '⚡ Peepip Power Pass';
      body.innerHTML = (activePass ? '<div style="background:#dcfce7;color:#166534;padding:10px;border-radius:10px;margin-bottom:10px;font-weight:bold;">✅ सक्रिय पास: ' + activePass + '</div>' : '') +
        '<div style="border:1.5px solid #facc15;background:#fefce8;padding:12px;border-radius:12px;margin-bottom:10px;"><b>🌟 साप्ताहिक पास (Weekly Pass - ₹49)</b><p style="font-size:12px;margin:4px 0;">7 दिनों तक सभी Bike और Auto राइड्स पर 15% तक बचत।</p><button onclick="activatePowerPass(\\'Weekly Power Pass\\')" style="background:#0f172a;color:#facc15;border:none;padding:8px 14px;border-radius:8px;font-weight:bold;cursor:pointer;">पास चुनें</button></div>' +
        '<div style="border:1.5px solid #0284c7;background:#f0f9ff;padding:12px;border-radius:12px;"><b>👑 मासिक पास (Monthly Pass - ₹149)</b><p style="font-size:12px;margin:4px 0;">30 दिनों तक सभी राइड्स पर 25% तक बचत और प्रायोरिटी पिकअप।</p><button onclick="activatePowerPass(\\'Monthly Power Pass\\')" style="background:#0284c7;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-weight:bold;cursor:pointer;">पास चुनें</button></div>';
    } else if (tab === 'reward') {`;

cust = cust.replace("else if (tab === 'reward') {", passAndReferModal);

// Reward बॉक्स में Refer & Earn WhatsApp शेयर बटन जोड़ना
cust = cust.replace(
  "<small>छत्तीसगढ़ में अपनी अगली Peepip Ride पर लागू करें!</small></div>';",
  `<small>छत्तीसगढ़ में अपनी अगली Peepip Ride पर लागू करें!</small></div>
   <div style="margin-top:12px;background:#f0fdf4;border:1px solid #bbf7d0;padding:12px;border-radius:12px;text-align:center;">
     <b style="color:#166534;">🤝 Refer & Earn (दोस्तों को जोड़ें)</b>
     <p style="font-size:12px;color:#334155;">अपने दोस्तों को PPIP TRAVEL शेयर करें और हर रेफर पर ₹25 का रिवॉर्ड पाएं!</p>
     <a href="https://wa.me{encodeURIComponent('🚀 छत्तीसगढ़ की सबसे सुरक्षित और तेज़ राइड ऐप PPIP TRAVEL (Bike, Auto, Car, Parcel) आज ही आज़माएं! मेरा रेफरल कोड PEEPIPCG20 इस्तेमाल करें: https://onrender.com')}" target="_blank" style="display:inline-block;background:#25D366;color:#fff;padding:9px 14px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:13px;">📲 WhatsApp पर दोस्तों को शेयर करें</a>
   </div>';`
);

fs.writeFileSync('public/customer.html', cust);
console.log('✅ Customer App में Saved Places, Power Pass, Stop, और Refer & Earn जुड़ गए!');
