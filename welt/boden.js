// Baustein Boden: Holzdielen (im Code erzeugt) – eine Kachel = 2,4 m × 2,4 m, Dielen 20 cm breit, 0,8–2,4 m lang
export default function aufbauen(w) {
  const { THREE, renderer, gruppe } = w;
  const N = 1024, KACHEL = 2.4, reihen = 12, h = N / reihen;
  const farbe = document.createElement("canvas"), relief = document.createElement("canvas");
  farbe.width = farbe.height = relief.width = relief.height = N;
  const g = farbe.getContext("2d"), r = relief.getContext("2d");
  r.fillStyle = "#fff"; r.fillRect(0, 0, N, N);
  const zufallAus = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const haupt = zufallAus(42);
  let id = 1;
  function diele(x, y, len, seed) {
    const z = zufallAus(seed);
    g.save(); g.beginPath(); g.rect(x, y, len, h); g.clip();
    g.fillStyle = `hsl(${24 + z() * 10}, ${40 + z() * 18}%, ${34 + z() * 16}%)`;
    g.fillRect(x, y, len, h);
    for (let k = 0; k < 38; k++) { // Maserung
      const y0 = y + z() * h, amp = 1 + z() * 4, freq = 0.004 + z() * 0.01, ph = z() * 6.3;
      g.strokeStyle = z() < .5 ? `rgba(50,25,8,${.06 + z() * .16})` : `rgba(255,220,170,${.04 + z() * .08})`;
      g.lineWidth = .6 + z() * 1.6; g.beginPath();
      for (let t = 0; t <= len; t += 8) { const yy = y0 + Math.sin(t * freq + ph) * amp; t ? g.lineTo(x + t, yy) : g.moveTo(x, yy); }
      g.stroke();
    }
    if (z() < .35) { // Astloch
      const ax = x + 20 + z() * Math.max(1, len - 40), ay = y + h * (.3 + z() * .4), ar = 4 + z() * 7;
      const v = g.createRadialGradient(ax, ay, 0, ax, ay, ar * 2.2);
      v.addColorStop(0, "rgba(40,18,5,.85)"); v.addColorStop(.45, "rgba(70,35,12,.45)"); v.addColorStop(1, "rgba(70,35,12,0)");
      g.fillStyle = v; g.beginPath(); g.ellipse(ax, ay, ar * 2.6, ar * 1.1, 0, 0, 7); g.fill();
    }
    g.strokeStyle = "rgba(25,12,4,.75)"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, len - 2, h - 2);
    g.restore();
    r.strokeStyle = "#000"; r.lineWidth = 3; r.strokeRect(x + 1.5, y + 1.5, len - 3, h - 3);
  }
  for (let reihe = 0; reihe < reihen; reihe++) {
    const y = reihe * h, start = -haupt() * N;
    let x = start;
    while (x < start + N) {
      const len = Math.min((0.8 + haupt() * 1.6) / KACHEL * N, start + N - x), s = id++ * 7919;
      for (const off of [0, N]) diele(x + off, y, len, s);
      x += len;
    }
  }
  const tex = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.repeat.set(3000 / KACHEL, 3000 / KACHEL); return t; };
  const map = tex(farbe); map.colorSpace = THREE.SRGBColorSpace;
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000),
    new THREE.MeshStandardMaterial({ map, bumpMap: tex(relief), bumpScale: 1.5, roughness: .55 }));
  boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; gruppe.add(boden);
  return {};
}
