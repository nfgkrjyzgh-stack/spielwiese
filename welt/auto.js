// Baustein Auto: ein offenes Cabrio beim Startplatz. Einsteigen/Aussteigen: Taste E (in der Nähe) oder X am linken Controller.
// Fahren: W/S bzw. linker Stick vor/zurück = Gas/Bremse, A/D bzw. linker Stick seitlich = lenken. Bis 100 km/h.
// Werte (szene.json → auto): hoechst (m/s), beschleunigung (m/s²)
export default function aufbauen(w) {
  const { THREE, gruppe, schild, renderer } = w;
  const z = w.zustand;
  z.auto ??= { x: 12, z: 26, richtung: 0, tempo: 0, drin: false };
  const A = z.auto;
  let HOECHST = 28, BESCHL = 7;

  // ---- Modell (Vorne = −z im eigenen Koordinatensystem) ----
  const auto = new THREE.Group(); gruppe.add(auto);
  const lack = new THREE.MeshStandardMaterial({ color: 0xb3121d, roughness: 0.35, metalness: 0.5 });
  const dunkel = new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.8 });
  const chrom = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.2, metalness: 1 });
  const teil = (geo, mat, x, y, zz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); m.castShadow = true; auto.add(m); return m; };
  teil(new THREE.BoxGeometry(1.9, 0.55, 4.3), lack, 0, 0.6, 0);               // Wanne
  teil(new THREE.BoxGeometry(1.86, 0.18, 1.5), lack, 0, 0.95, -1.35);          // Motorhaube
  teil(new THREE.BoxGeometry(1.86, 0.18, 0.9), lack, 0, 0.95, 1.65);           // Heck
  teil(new THREE.BoxGeometry(1.7, 0.12, 1.9), dunkel, 0, 0.9, 0.15);           // Innenraum
  for (const x of [-0.45, 0.45]) {                                              // Sitze
    teil(new THREE.BoxGeometry(0.6, 0.15, 0.6), dunkel, x, 1.0, 0.4);
    teil(new THREE.BoxGeometry(0.6, 0.7, 0.15), dunkel, x, 1.35, 0.75);
  }
  const scheibe = teil(new THREE.BoxGeometry(1.8, 0.5, 0.04), new THREE.MeshStandardMaterial({ color: 0x9fc6e0, transparent: true, opacity: 0.25, roughness: 0.05 }), 0, 1.3, -0.6);
  scheibe.rotation.x = -0.35; scheibe.castShadow = false;
  const lenkrad = teil(new THREE.TorusGeometry(0.18, 0.025, 8, 24), dunkel, -0.45, 1.15, -0.25); lenkrad.rotation.x = -0.9;
  for (const x of [-0.65, 0.65]) teil(new THREE.CircleGeometry(0.13, 16), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 1.5 }), x, 0.75, -2.16).rotation.y = Math.PI;
  teil(new THREE.BoxGeometry(1.7, 0.12, 0.08), chrom, 0, 0.45, -2.17);          // Stoßstange
  const raeder = [];
  for (const [x, zz] of [[-0.95, -1.35], [0.95, -1.35], [-0.95, 1.35], [0.95, 1.35]]) {
    const r = new THREE.Group(); r.position.set(x, 0.38, zz); auto.add(r);
    const reifen = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 20).rotateZ(Math.PI / 2), dunkel); reifen.castShadow = true; r.add(reifen);
    const felge = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8).rotateZ(Math.PI / 2), chrom); r.add(felge);
    raeder.push(r);
  }
  const sAuto = schild("Auto: E / X einsteigen"); sAuto.scale.set(2.4, 0.6, 1); sAuto.position.set(0, 2.4, 0); auto.add(sAuto);

  // ---- Eingaben ----
  const keys = {};
  const runter = e => { keys[e.code] = true; }, hoch = e => { keys[e.code] = false; };
  addEventListener("keydown", runter); addEventListener("keyup", hoch);
  let xVorher = false;
  function vrEingabe() {
    const s = renderer.xr.getSession(); let gas = 0, lenk = 0, x = false;
    if (s) for (const q of s.inputSources) {
      const gp = q.gamepad; if (!gp || q.handedness !== "left") continue;
      if (gp.axes.length >= 4) { gas = -gp.axes[3]; lenk = gp.axes[2]; }
      x = !!(gp.buttons[4] && gp.buttons[4].pressed);
    }
    return { gas: Math.abs(gas) > 0.1 ? gas : 0, lenk: Math.abs(lenk) > 0.1 ? lenk : 0, x };
  }

  const sitz = new THREE.Vector3(), tmp = new THREE.Vector3();
  function lage() { auto.position.set(A.x, auto.position.y, A.z); auto.rotation.y = A.richtung; }
  lage(); auto.position.y = 0;
  function nah() { return Math.hypot(w.spieler.x - A.x, w.spieler.z - A.z) < 4 && Math.abs(w.spieler.y - w.AUGEN - auto.position.y) < 2; }
  function umschalten() {
    if (A.drin) {               // aussteigen: links neben das Auto
      A.drin = false; A.tempo = 0;
      tmp.set(-2.2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), A.richtung);
      w.teleport(new THREE.Vector3(A.x + tmp.x, w.spieler.y, A.z + tmp.z));
    } else if (nah()) {
      A.drin = true;
      w.drehen(A.richtung - w.yaw);   // Blick nach vorn
    }
  }
  // Hochhaus-Grundfläche: dort kommt das Auto nicht hinein
  const imHochhaus = (x, zz) => Math.abs(x) < 65.5 && zz > -229.5 && zz < -170.5;

  return {
    hilfe: "E: ins Auto / aussteigen (W/S Gas, A/D lenken)",
    tasten: { KeyE: () => umschalten() },
    werte(v) { if (v.hoechst) HOECHST = v.hoechst; if (v.beschleunigung) BESCHL = v.beschleunigung; },
    update(dt) {
      const vr = renderer.xr.isPresenting, e = vrEingabe();
      if (e.x && !xVorher) umschalten();
      xVorher = e.x;
      // Bodenhöhe des Autos folgt dem Spieler (drin) bzw. bleibt am Boden
      if (!A.drin) { lage(); return; }
      let gas = vr ? e.gas : (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      let lenk = vr ? e.lenk : (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      // Tempo: Gas geben, bremsen, rückwärts (langsam), sonst ausrollen
      if (gas > 0) A.tempo += (A.tempo < 0 ? 14 : BESCHL) * gas * dt;
      else if (gas < 0) A.tempo += (A.tempo > 0 ? 14 : 4) * gas * dt;
      else A.tempo -= Math.sign(A.tempo) * Math.min(Math.abs(A.tempo), 2.5 * dt);
      A.tempo = Math.max(-6, Math.min(HOECHST, A.tempo));
      // Lenken: je schneller, desto mehr Drehung (bis zu einer Grenze)
      const dreh = -lenk * Math.min(1, Math.abs(A.tempo) / 6) * 0.9 * dt * Math.sign(A.tempo || 1);
      A.richtung += dreh; w.drehen(dreh);
      const nx = A.x - Math.sin(A.richtung) * A.tempo * dt, nz = A.z - Math.cos(A.richtung) * A.tempo * dt;
      if (imHochhaus(nx, nz)) A.tempo = 0; else { A.x = nx; A.z = nz; }
      auto.position.y = Math.max(0, w.spieler.y - w.AUGEN);
      lage();
      for (const r of raeder) r.children.forEach(c => c.rotation.x -= A.tempo * dt / 0.38);
      lenkrad.rotation.z = lenk * 0.8;
      // Spieler sitzt auf dem Fahrersitz; Kamera gleich nachziehen, sonst hinkt das Bild einen Schritt hinterher
      sitz.set(-0.45, 0, 0.3).applyAxisAngle(tmp.set(0, 1, 0), A.richtung);
      w.spieler.x = A.x + sitz.x; w.spieler.z = A.z + sitz.z;
      const rig = w.camera.parent;
      if (vr) { rig.position.set(w.spieler.x, w.spieler.y - w.AUGEN, w.spieler.z); rig.rotation.set(0, w.yaw, 0); rig.updateMatrixWorld(true); }
      else { w.camera.position.copy(w.spieler); w.camera.rotation.y = w.yaw; w.camera.updateMatrixWorld(true); }
      w.camera.getWorldPosition(w.kamWelt);
    },
    abbauen() { removeEventListener("keydown", runter); removeEventListener("keyup", hoch); },
  };
}
