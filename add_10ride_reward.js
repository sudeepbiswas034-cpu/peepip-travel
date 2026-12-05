const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

// 1. बाएँ मेनू में नाम वापस '🎁 My Reward (10 Rides = ₹5)' करना
cust = cust.replace('📲 Share App', '🎁 My Reward');

// 2. My Reward टैब में 10 राइड पर ₹5 रिवॉर्ड का लाइव मीटर और अलर्ट दिखाना
const rewardTabCode = `else if (tab === 'reward') {
      title.innerText = '🎁 My Reward (10 Rides = ₹5)';
      body.innerHTML = '⏳ आपकी राइड्स की गिनती हो रही है...';
      const r = await fetch('/api/rides'); const d = await r.json();
      const myPhone = document.getElementById('cPhone').value.trim();
      const doneRides = myPhone ? d.rides.filter(x => x.phone === myPhone && x.status === 'COMPLETED').length : 0;
      const rewardEarned = Math.floor(doneRides / 10) * 5;
      const rem = 10 - (doneRides % 10);
      body.innerHTML = '<div style="background:#fefce8;border:1.5px solid #facc15;padding:14px;border-radius:12px;text-align:center;">' +
        '<b style="font-size:16px;color:#0f172a;">🏆 कुल पूरी की गई राइड्स: ' + doneRides + '</b><br>' +
        '<div style="font-size:22px;font-weight:900;color:#16a34a;margin:8px 0;">कुल रिवॉर्ड: ₹' + rewardEarned + '</div>' +
        '<p style="font-size:13px;color:#475569;margin:4px 0;">हर <b>10 राइड</b> पूरी होने पर <b>₹5 का रिवॉर्ड</b> मिलेगा।</p>' +
        '<small style="color:#854d0e;font-weight:bold;">अगले ₹5 रिवॉर्ड के लिए केवल ' + rem + ' राइड और बाकी हैं!</small>' +
      '</div>';
    } else if (tab === 'help')`;

cust = cust.replace(/else if \(tab === 'reward'\) \{[\s\S]*?else if \(tab === 'help'\)/, rewardTabCode);

// 3. राइड पूरी (COMPLETED) होते ही अगर 10वीं राइड हो, तो स्क्रीन पर तुरंत ₹5 रिवॉर्ड का अलर्ट दिखाना
const rewardAlertJS = `
    if (ride.status === 'COMPLETED' && !window.rewardAlertShown) {
      const myDone = d.rides.filter(x => x.phone === ride.phone && x.status === 'COMPLETED').length;
      if (myDone > 0 && myDone % 10 === 0) {
        window.rewardAlertShown = true;
        alert('🎉 बधाई हो! आपकी ' + myDone + ' राइड्स पूरी हो गई हैं। आपको ₹5 का रिवॉर्ड मिला है!');
      }
    }`;

cust = cust.replace('if (ride.fareSetByAdmin && ride.fare > 0) {', rewardAlertJS + '\n    if (ride.fareSetByAdmin && ride.fare > 0) {');

fs.writeFileSync('public/customer.html', cust);
console.log('✅ 10 Ride par Rs 5 Reward Alert set ho gaya hai!');
