// Baustein Park: ein vereinfachter Central Park hinter dem Empire State Building (in −z-Richtung).
// Wiese 440 m × 800 m, Steinmauer rundum, zwei Seen (Reservoir und „The Lake“), Wege und rund 900 Bäume.
// Werte (szene.json → park): position [x,y,z], drehung, skala wie jeder Baustein; baeume (Anzahl, ab nächstem Laden)
export default function aufbauen(w) {
  const { THREE, gruppe, schild } = w;
  const B = 440, L = 800, MZ = -700;          // Breite (x), Länge (z), Mitte in z
  const zufall = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  const mat = (farbe, extra = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: 1, ...extra });

  // Wiese
  const wiese = new THREE.Mesh(new THREE.PlaneGeometry(B, L).rotateX(-Math.PI / 2), mat(0x4f7a32));
  wiese.position.set(0, 0.03, MZ); wiese.receiveShadow = true; gruppe.add(wiese);

  // Seen (flache Ellipsen, leicht glänzend)
  const wasser = mat(0x2f5f7a, { roughness: 0.15, metalness: 0.2 });
  const seen = [ { x: 20, z: MZ - 130, rx: 150, rz: 110 }, { x: -90, z: MZ + 170, rx: 70, rz: 45 } ];
  for (const s of seen) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), wasser);
    m.scale.set(s.rx, 1, s.rz); m.position.set(s.x, 0.06, s.z); gruppe.add(m);
    const ufer = new THREE.Mesh(new THREE.RingGeometry(1, 1.04, 48).rotateX(-Math.PI / 2), mat(0x8a8170));
    ufer.scale.set(s.rx, 1, s.rz); ufer.position.set(s.x, 0.07, s.z); gruppe.add(ufer);
  }
  const imSee = (x, z, rand = 6) => seen.some(s => ((x - s.x) / (s.rx + rand)) ** 2 + ((z - s.z) / (s.rz + rand)) ** 2 < 1);

  // Wege: Rundweg und ein paar Querwege
  const weg = mat(0xc9b48a);
  const wege = [
    [0, MZ - L / 2 + 15, B - 30, 6], [0, MZ + L / 2 - 15, B - 30, 6],           // quer, vorne/hinten
    [-B / 2 + 15, MZ, 6, L - 30], [B / 2 - 15, MZ, 6, L - 30],                  // längs, links/rechts
    [0, MZ + 60, B - 30, 5], [0, MZ - 300, B - 30, 5], [-140, MZ - 20, 5, 300], // Querwege
  ];
  for (const [x, z, b, l] of wege) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b, l).rotateX(-Math.PI / 2), weg);
    m.position.set(x, 0.05, z); m.receiveShadow = true; gruppe.add(m);
  }
  const aufWeg = (x, z) => wege.some(([wx, wz, b, l]) => Math.abs(x - wx) < b / 2 + 3 && Math.abs(z - wz) < l / 2 + 3);

  // niedrige Steinmauer rundum, mit Lücke zum Hochhaus hin
  const stein = mat(0x8c8476);
  for (const [x, z, b, d] of [[-B / 4 - 20, MZ + L / 2, B / 2 - 40, 1], [B / 4 + 20, MZ + L / 2, B / 2 - 40, 1],
                              [0, MZ - L / 2, B, 1], [-B / 2, MZ, 1, L], [B / 2, MZ, 1, L]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b, 0.9, d), stein); m.position.set(x, 0.45, z); gruppe.add(m);
  }

  // Bäume: Stamm + Krone als InstancedMesh (schnell, auch auf der Quest)
  const N = Math.max(50, Math.min(3000, (w.werte().baeume) || 900));
  const stamm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.4, 1, 6).translate(0, 0.5, 0), mat(0x4a3424), N);
  const krone = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat(0xffffff), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let n = 0;
  for (let versuch = 0; n < N && versuch < N * 20; versuch++) {
    const x = (zufall() - 0.5) * (B - 12), z = MZ + (zufall() - 0.5) * (L - 12);
    // dichter am Rand und in Hainen, freie Wiesen in der Mitte
    const rand = Math.min(B / 2 - Math.abs(x), L / 2 - Math.abs(z - MZ));
    const hain = Math.sin(x * 0.03) * Math.cos((z - MZ) * 0.025) > 0.2;
    if (!(rand < 40 || hain) && zufall() < 0.85) continue;
    if (imSee(x, z) || aufWeg(x, z)) continue;
    const h = 6 + zufall() * 9, kr = 2.5 + zufall() * 3;
    m4.compose(p.set(x, 0, z), q.identity(), s.set(1, h * 0.55, 1)); stamm.setMatrixAt(n, m4);
    m4.compose(p.set(x, h * 0.55 + kr * 0.7, z), q.setFromAxisAngle(s.set(0, 1, 0), zufall() * 6), s.set(kr, kr * (0.8 + zufall() * 0.4), kr)); krone.setMatrixAt(n, m4);
    krone.setColorAt(n, c.setHSL(0.25 + zufall() * 0.08, 0.45 + zufall() * 0.2, 0.2 + zufall() * 0.12));
    n++;
  }
  stamm.count = krone.count = n;
  gruppe.add(stamm, krone);

  const sP = schild("Central Park"); sP.scale.set(16, 4, 1); sP.position.set(0, 8, MZ + L / 2 + 2); gruppe.add(sP);

  return {
    hilfe: "",
    tasten: {},
  };
}
