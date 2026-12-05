const fs = require('fs');
let ctrl = fs.readFileSync('public/control.html', 'utf8');

const commCard = '<div class="card" style="border:1px solid #4ade80;"><h3 style="margin-top:0;color:#4ade80;">📊 कमीशन कंट्रोल % (सिर्फ Owner अधिकार)</h3><div class="grid2"><div><small>🏢 System कमीशन (%)</small><input id="cm_sys" type="number" value="10"></div><div><small>🛡️ Admin कमीशन (%)</small><input id="cm_adm" type="number" value="10"></div><div><small>🏍️ Rider कमीशन (%)</small><input id="cm_rdr" type="number" value="80"></div></div><button class="btn btn-g" onclick="svComm()">✅ कमीशन % सेव करें</button></div>';

ctrl = ctrl.replace('<div class="card"><h3 style="margin-top:0">🔑 Owner पासवर्ड बदलें</h3>', commCard + '<div class="card"><h3 style="margin-top:0">🔑 Owner पासवर्ड बदलें</h3>');

const svCommFn = 'async function svComm(){const body={systemPct:document.getElementById("cm_sys").value,adminPct:document.getElementById("cm_adm").value,riderPct:document.getElementById("cm_rdr").value};const r=await fetch("/api/owner/commissions",{method:"POST",headers:{"Content-Type":"application/json","x-auth-token":tok},body:JSON.stringify(body)});const d=await r.json();if(!d.success)return alert("❌ "+d.error);alert("✅ नया कमीशन बंटवारा सेव हो गया!");loadAll();}';

ctrl = ctrl.replace('async function svRates()', svCommFn + '\n  async function svRates()');

ctrl = ctrl.replace("if (rd.rates && (myR==='owner'||myR==='admin')) {", "if(rd.commissions&&myR==='owner'){['sys','adm','rdr'].forEach((k,i)=>{const key=['systemPct','adminPct','riderPct'][i];const el=document.getElementById('cm_'+k);if(el&&document.activeElement!==el)el.value=rd.commissions[key];});} if (rd.rates && (myR==='owner'||myR==='admin')) {");

ctrl = ctrl.replace('<small>${x.customerName} (${x.phone}) | ₹${x.fare} (${x.distance} KM)</small>', '<small>👤 कस्टमर: <b>${x.customerName}</b> (${x.phone}) • समय: ${x.time}</small><br><small>🏍️ राइडर स्टेटस: <b>${x.driverName ? x.driverName + " (ली गई: " + (x.acceptedAt||"") + ")" : "⏳ अभी किसी राइडर ने नहीं ली"}</b></small><br><small>💰 किराया: <b>₹${x.fare}</b> (${x.distance} KM) ${x.split ? "• [System: ₹"+x.split.system+" | Admin: ₹"+x.split.admin+" | Rider: ₹"+x.split.rider+"]" : ""}</small>');

fs.writeFileSync('public/control.html', ctrl);
console.log('Owner Commission UI और Audit Log तैयार!');
