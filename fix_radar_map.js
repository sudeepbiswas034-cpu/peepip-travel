const fs = require('fs');
let appJs = fs.readFileSync('public/app.js', 'utf8');

const radarCode = `
function updateStreetImage(lt, lg) {
  lat = lt;
  lng = lg;
  const img = document.getElementById('streetBuildingMap');
  if (img && img.parentNode) {
    let box = document.getElementById('liveRadarBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'liveRadarBox';
      box.style.cssText = 'width:100%;height:100%;background:radial-gradient(circle at center, #1e293b 0%, #0f172a 100%);position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;overflow:hidden;';
      img.style.display = 'none';
      img.parentNode.insertBefore(box, img);
    }
    const cityTitle = (document.getElementById('pickup') && document.getElementById('pickup').value) || 'कापसी, कांकेर, छत्तीसगढ़';
    box.innerHTML =
      '<div style="position:absolute;width:220px;height:220px;border:1.5px solid rgba(250,204,21,0.25);border-radius:50%;"></div>' +
      '<div style="position:absolute;width:140px;height:140px;border:1.5px solid rgba(56,189,248,0.35);border-radius:50%;"></div>' +
      '<div style="position:absolute;width:70px;height:70px;background:rgba(34,197,94,0.18);border:1.5px solid #22c55e;border-radius:50%;"></div>' +
      '<div style="font-size:34px;z-index:2;filter:drop-shadow(0 0 8px #facc15);">📍</div>' +
      '<div style="z-index:2;background:#facc15;color:#0f172a;padding:4px 12px;border-radius:14px;font-weight:900;font-size:13px;margin-top:4px;box-shadow:0 2px 8px rgba(0,0,0,0.4);">' + cityTitle + '</div>' +
      '<div style="z-index:2;color:#94a3b8;font-size:11px;margin-top:5px;">🛰️ Live GPS Active: ' + lt.toFixed(4) + '° N, ' + lg.toFixed(4) + '° E</div>';
  }
  const lnk = document.getElementById('openGMapLink');
  if (lnk) lnk.href = 'https://google.com' + lt + ',' + lg;
}
`;

appJs = appJs.replace(/function updateStreetImage\(lt, lg\) \{[\s\S]*?\n\}/, radarCode);
fs.writeFileSync('public/app.js', appJs);
console.log('✅ 100% Built-in Live GPS Radar View Activated!');
