// Baustein Hochhaus in den Maßen des Empire State Buildings (stark vereinfacht), mit Glasbrüstung oben.
// Grundfläche 129 m × 57 m, Dach 381 m, mit Antenne 443 m. Mitte bei z = −200. Taste O: oben auf die Plattform.
export default function aufbauen(w) {
  const { THREE, gruppe, schild } = w;
  const grau = new THREE.MeshStandardMaterial({ color: 0xb8b4aa, roughness: .9 });
  let tuerAnimieren = () => {}, durchgang = null;
  const stufen = [ // [Breite x, Tiefe z, von Höhe, bis Höhe]
    [129, 57,   0,  25], [100, 45,  25,  85], [ 90, 42,  85, 100], [ 80, 40, 100, 120], [ 60, 38, 120, 265],
    [ 45, 32, 265, 300], [ 38, 28, 300, 320], [ 20, 20, 320, 350], [ 10, 10, 350, 381],
  ];
  for (const [b, d, von, bis] of stufen) {
    const h = bis - von, m = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), grau);
    m.position.set(0, von + h / 2, -200); m.castShadow = m.receiveShadow = true;
    gruppe.add(m); w.kollision(m);
  }
  // Fensterbänder: dunkle senkrechte Streifen, alle 4 m einer (ein InstancedMesh, damit es flüssig bleibt)
  const ABSTAND = 4, BREIT = 1.4, DICK = 0.3, streifen = [];
  for (const [b, d, von, bis] of stufen.slice(0, -1)) {
    const h = bis - von - 2, y = von + 1 + h / 2;
    for (const [laenge, quer, entlangX] of [[b, d, true], [d, b, false]]) {
      const n = Math.floor(laenge / ABSTAND);
      for (let i = 0; i < n; i++) {
        const t = (i - (n - 1) / 2) * ABSTAND;
        for (const seite of [-1, 1]) {
          const aussen = seite * (quer / 2 + DICK / 2 - 0.1);
          streifen.push(entlangX ? [t, y, aussen, BREIT, h, DICK] : [aussen, y, t, DICK, h, BREIT]);
        }
      }
    }
  }
  const fenster = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x34404f, roughness: .35, metalness: .3 }), streifen.length);
  const mx = new THREE.Matrix4();
  streifen.forEach(([x, y, z, sx, sy, sz], i) => { mx.compose(new THREE.Vector3(x, y, z - 200), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)); fenster.setMatrixAt(i, mx); });
  gruppe.add(fenster);
  // Brüstung an der Aussichtsplattform (320 m): Glas, 1 m hoch, Metall-Handlauf, unsichtbare Sperre bis 2,5 m
  {
    const Y = 320, B = 38, D = 28, Z = -200, GLAS = 1.0, SPERRE = 2.5, DK = 0.05;
    const glas = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: .05, metalness: .1, transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide });
    const metall = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: .35, metalness: .8 });
    // Hinterkante (z = −214) in drei Stücke: links, Durchgang (x 8,5 … 12,5, gegenüber dem Knopf), rechts.
    // Den Durchgang kann ein anderer Baustein öffnen: geteilt.durchgang(true/false)
    const ZH = Z - D / 2 + DK / 2, DL = 8.5, DR = 12.5;
    const seiten = [[0, Z + D / 2 - DK / 2, B, DK], [(-B / 2 + DL) / 2, ZH, DL + B / 2, DK], [(DR + B / 2) / 2, ZH, B / 2 - DR, DK],
      [B / 2 - DK / 2, Z, DK, D], [-B / 2 + DK / 2, Z, DK, D]];
    const teil = (x, z, b, d, ziel) => {
      const g = new THREE.Mesh(new THREE.BoxGeometry(b, GLAS, d), glas); g.position.set(x, Y + GLAS / 2, z); g.renderOrder = 1; ziel.add(g);
      const r = new THREE.Mesh(new THREE.BoxGeometry(Math.max(b, .06), .05, Math.max(d, .06)), metall); r.position.set(x, Y + GLAS, z); ziel.add(r);
      const k = new THREE.Mesh(new THREE.BoxGeometry(b, SPERRE, d)); k.visible = false; k.position.set(x, Y + SPERRE / 2, z); ziel.add(k); w.kollision(k);
      return k;
    };
    for (const [x, z, b, d] of seiten) teil(x, z, b, d, gruppe);
    const tuer = new THREE.Group(); gruppe.add(tuer);
    const tuerSperre = teil((DL + DR) / 2, ZH, DR - DL, DK, tuer);
    let tuerZiel = w.zustand.durchgangOffen ? 1 : 0, tuerStand = tuerZiel;
    durchgang = offen => { tuerZiel = offen ? 1 : 0; w.zustand.durchgangOffen = !!offen; };
    w.geteilt.durchgang = durchgang;
    tuerAnimieren = dt => { // Glas versinkt im Boden; Sperre ist weg, sobald es zu ist zu wenig steht
      tuerStand += Math.sign(tuerZiel - tuerStand) * Math.min(Math.abs(tuerZiel - tuerStand), dt / 1.2);
      tuer.position.y = -1.1 * tuerStand; tuer.visible = tuerStand < 0.99;
      tuerSperre.position.y = tuerStand > 0.5 ? -1000 : Y + SPERRE / 2;
    };
  }
  const antenne = new THREE.Mesh(new THREE.CylinderGeometry(.6, 1.5, 62, 8), grau);
  antenne.position.set(0, 381 + 31, -200); gruppe.add(antenne); w.kollision(antenne);
  const sE = schild("381 m / 443 m"); sE.scale.set(40, 10, 1); sE.position.set(0, 460, -200); gruppe.add(sE);
  const sE2 = schild("Empire State"); sE2.scale.set(24, 6, 1); sE2.position.set(0, 32, -200 + 57 / 2 + 1); gruppe.add(sE2);
  return {
    hilfe: "O: oben aufs Hochhaus",
    update(dt) { tuerAnimieren(dt); },
    abbauen() { if (w.geteilt.durchgang === durchgang) delete w.geteilt.durchgang; },
    tasten: { KeyO: () => w.teleport(gruppe.localToWorld(new THREE.Vector3(0, 320 + w.AUGEN, -187.5)), Math.PI, -0.3) },
  };
}
