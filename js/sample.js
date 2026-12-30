// SwapShop - a sample "photo" with text to try the tool on
'use strict';

const Sample = {};

Sample.load = async function () {
  App.status('Making a sample photo...', true);
  const fonts = [
    ['Oswald', 600],
    ['Montserrat', 500],
    ['Bebas Neue', 400],
    ['Poppins', 700],
    ['Caveat', 700],
  ];
  await Promise.all(
    fonts.map(([f, w]) => Fonts.ensure(f, w, false, 'FRESH COFFEE OPEN DAILY SALE 50% OFF $24.99 Latte 4.50')),
  );
  const W = 1400,
    H = 933;
  const c = U.makeCanvas(W, H),
    x = U.ctx(c);
  // wall
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#d8c3a8');
  g.addColorStop(1, '#a38a70');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(70,50,30,0.18)';
  x.lineWidth = 2;
  for (let y = 40; y < H; y += 64) {
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(W, y + 6);
    x.stroke();
  }
  // sign board
  const rr = (X, Y, w, h, r) => {
    x.beginPath();
    x.roundRect(X, Y, w, h, r);
  };
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.45)';
  x.shadowBlur = 30;
  x.shadowOffsetY = 14;
  rr(230, 90, 940, 250, 18);
  x.fillStyle = '#1f4a3a';
  x.fill();
  x.restore();
  const sg = x.createLinearGradient(0, 90, 0, 340);
  sg.addColorStop(0, 'rgba(255,255,255,0.08)');
  sg.addColorStop(1, 'rgba(0,0,0,0.18)');
  rr(230, 90, 940, 250, 18);
  x.fillStyle = sg;
  x.fill();
  rr(250, 110, 900, 210, 10);
  x.strokeStyle = 'rgba(241,228,200,0.55)';
  x.lineWidth = 3;
  x.stroke();
  x.fillStyle = '#f1e4c8';
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.font = '600 128px "Oswald"';
  if (Text.hasLS) x.letterSpacing = '6px';
  x.fillText('FRESH COFFEE', 700, 248);
  if (Text.hasLS) x.letterSpacing = '3px';
  x.font = '500 30px "Montserrat"';
  x.fillText('OPEN DAILY  7AM - 9PM', 700, 295);
  if (Text.hasLS) x.letterSpacing = '0px';
  // flyer (rotated)
  x.save();
  x.translate(1035, 640);
  x.rotate((-4 * Math.PI) / 180);
  x.shadowColor = 'rgba(0,0,0,0.35)';
  x.shadowBlur = 18;
  x.shadowOffsetY = 8;
  x.fillStyle = '#f3efe6';
  x.fillRect(-190, -210, 380, 420);
  x.shadowColor = 'transparent';
  x.fillStyle = '#d62828';
  x.textAlign = 'center';
  x.font = '400 150px "Bebas Neue"';
  x.fillText('SALE', 0, -60);
  x.font = '400 84px "Bebas Neue"';
  x.fillText('50% OFF', 0, 30);
  x.fillStyle = '#222';
  x.font = '700 60px "Poppins"';
  x.fillText('$24.99', 0, 140);
  x.restore();
  // chalkboard
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.4)';
  x.shadowBlur = 16;
  x.shadowOffsetY = 6;
  x.fillStyle = '#6b4a2b';
  x.fillRect(130, 470, 560, 360);
  x.restore();
  x.fillStyle = '#2a2d2a';
  x.fillRect(150, 490, 520, 320);
  x.fillStyle = 'rgba(255,255,255,0.05)';
  for (let k = 0; k < 40; k++) x.fillRect(150 + Math.random() * 500, 490 + Math.random() * 300, 60, 3);
  x.fillStyle = 'rgba(245,245,240,0.92)';
  x.textAlign = 'left';
  x.font = '700 70px "Caveat"';
  x.fillText('Latte  $4.50', 200, 600);
  x.font = '700 58px "Caveat"';
  x.fillText('Mocha  $5.25', 200, 700);
  // lighting
  const lg = x.createRadialGradient(350, 120, 50, 350, 120, 1300);
  lg.addColorStop(0, 'rgba(255,240,210,0.22)');
  lg.addColorStop(1, 'rgba(0,0,0,0.28)');
  x.fillStyle = lg;
  x.fillRect(0, 0, W, H);
  // grain
  const id = x.getImageData(0, 0, W, H),
    d = id.data,
    rnd = U.rng(7);
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() + rnd() + rnd() - 1.5) * 14;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  x.putImageData(id, 0, 0);
  // camera softness + jpeg
  const soft = U.makeCanvas(W, H),
    sx = soft.getContext('2d');
  sx.filter = 'blur(0.6px)';
  sx.drawImage(c, 0, 0);
  sx.filter = 'none';
  const img = await U.loadImage(soft.toDataURL('image/jpeg', 0.84));
  App.openImage(img, 'sample-photo');
  App.status('');
  App.setTool('replace');
  App.toast('Sample loaded. Click "FRESH COFFEE" (or draw a circle around it) to change it.');
};
