const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');
if (!cust.includes('threeDotMenu')) {
  cust = cust.replace(
    '<button class="sos" onclick="triggerSOS()">🆘 SOS</button>',
    `<div style="display:flex;align-items:center;gap:8px;position:relative;">
      <button class="sos" onclick="triggerSOS()">🆘 SOS</button>
      <button onclick="toggleMenu()" style="background:#0f172a;color:#facc15;border:none;width:32px;height:32px;border-radius:50%;font-size:18px;font-weight:bold;cursor:pointer;">⋮</button>
      <div id="threeDotMenu" style="display:none;position:absolute;top:40px;right:0;background:#fff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,0.2);width:190px;z-index:9999;overflow:hidden;">
        <a href="/control.html?role=owner" style="display:block;padding:11px 14px;color:#0f172a;text-decoration:none;font-weight:bold;font-size:13px;border-bottom:1px solid #f1f5f9;">👑 Owner लॉगिन</a>
        <a href="/control.html?role=admin" style="display:block;padding:11px 14px;color:#0f172a;text-decoration:none;font-weight:bold;font-size:13px;border-bottom:1px solid #f1f5f9;">🛡️ Admin लॉगिन</a>
        <a href="/control.html?role=rider" style="display:block;padding:11px 14px;color:#0f172a;text-decoration:none;font-weight:bold;font-size:13px;">🏍️ Rider / Driver लॉगिन</a>
      </div>
    </div>`
  );
  cust = cust.replace('function pickV(', 'function toggleMenu(){const m=document.getElementById("threeDotMenu");m.style.display=m.style.display==="block"?"none":"block";}\n  function pickV(');
  fs.writeFileSync('public/customer.html', cust);
}
console.log('✅ Three-Dot Menu लग गया!');
