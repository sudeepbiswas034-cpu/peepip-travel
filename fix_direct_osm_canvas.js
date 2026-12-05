const fs = require('fs');
let cust = fs.readFileSync('public/customer.html', 'utf8');

const idxStart = cust.indexOf('function drawCanvasRoadMap(lt, lg)');
const idxEnd = cust.indexOf('function changeZoom(d)');

if (idxStart !== -1 && idxEnd !== -1) {
  const directOsmCanvas = `function drawCanvasRoadMap(lt, lg) {
    const cvs = document.getElementById('roadCanvas');
    if (!cvs) return;
    const W = cvs.width = cvs.offsetWidth || 400;
    const H = cvs.height = cvs.offsetHeight || 270;
    const ctx = cvs.getContext('2d');

    // तुरंत बैकग्राउंड और सड़क ग्रिड बनाना ताकि एक पल के लिए भी खाली न दिखे
    ctx.fillStyle = '#f2efe9';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.45); ctx.lineTo(W, H * 0.55);
    ctx.moveTo(W * 0.48, 0); ctx.lineTo(W * 0.52, H);
    ctx.stroke();

    const n = Math.pow(2, cZoom);
    const exactX = (lg + 180) / 360 * n;
    const rad = lt * Math.PI / 180;
    const exactY = (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n;

    const tileX = Math.floor(exactX);
    const tileY = Math.floor(exactY);
    const offX = (exactX - tileX) * 256;
    const offY = (exactY - tileY) * 256;
    const centerX = W / 2;
    const centerY = H / 2;

    const servers = ['a', 'b', 'c'];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const tx = tileX + dx;
        const ty = tileY + dy;
        const px = centerX - offX + dx * 256;
        const py = centerY - offY + dy * 256;
        const sub = servers[Math.abs(tx + ty) % 3];

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          ctx.drawImage(img, px, py, 256, 256);
          drawCenterPin(ctx, centerX, centerY);
        };
        img.onerror = () => {
          const fallbackImg = new Image();
          fallbackImg.onload = () => {
            ctx.drawImage(fallbackImg, px, py, 256, 256);
            drawCenterPin(ctx, centerX, centerY);
          };
          fallbackImg.src = 'https://cartocdn.com' + cZoom + '/' + tx + '/' + ty + '.png';
        };
        img.src = 'https://' + sub + '.tile.openstreetmap.org/' + cZoom + '/' + tx + '/' + ty + '.png';
      }
    }
    drawCenterPin(ctx, centerX, centerY);
  }

  `;
  cust = cust.slice(0, idxStart) + directOsmCanvas + cust.slice(idxEnd);
  fs.writeFileSync('public/customer.html', cust);
  console.log('✅ Direct OSM + CartoDB Voyager Road Map सेट हो गया!');
}
