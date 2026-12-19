// Baustein Knopf: eine Säule mit großem rotem Knopf. Auslösen: mit einem Controller daraufdrücken,
// mit dem Zeigestrahl daraufzielen und den Abzug drücken, oder am Bildschirm in der Nähe die Taste E.
// Er öffnet die Glasbrüstung gegenüber und fährt einen 50 m langen Glassteg in die Luft aus; nochmal drücken: zurück. Lage: szene.json → knopf.position (Fußpunkt der Säule).
export default function aufbauen(w) {
  const { THREE, renderer, gruppe, schild } = w;
  const basis = new THREE.Group(); gruppe.add(basis); // wandert jedes Bild hinter den Rücken der Büste
  const H = 1.0; // Säulenhöhe
  const saeule = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, H, 24), new THREE.MeshStandardMaterial({ color: 0x8a7f72, roughness: 0.9 }));
  saeule.position.y = H / 2; saeule.castShadow = true; basis.add(saeule);
  const fassung = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 32), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.7, roughness: 0.3 }));
  fassung.position.y = H + 0.015; basis.add(fassung);
  const kappeMat = new THREE.MeshStandardMaterial({ color: 0xd62828, emissive: 0xff2020, emissiveIntensity: 0.25, roughness: 0.35 });
  const kappe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), kappeMat);
  kappe.scale.y = 0.6; kappe.position.y = H + 0.03; basis.add(kappe);
  const licht = new THREE.PointLight(0xff4040, 0, 4); licht.position.y = H + 0.3; basis.add(licht);
  const s = schild("Drück mich"); s.scale.set(0.8, 0.2, 1); s.position.y = H + 0.45; basis.add(s);

  // Steg: Glasboden mit Metallkanten, 3 m breit, 50 m lang, wächst von der Plattform-Hinterkante (z = −214) in die Luft.
  // Er hängt nicht an der Knopf-Gruppe (die steht in der Ecke), sondern direkt in Weltkoordinaten.
  const STEG_L = 50, STEG_B = 3;
  const steg = new THREE.Group(); steg.position.set(10.5, 320, -214); w.scene.add(steg);
  const stegBoden = new THREE.Mesh(new THREE.BoxGeometry(STEG_B, 0.08, STEG_L).translate(0, -0.04, -STEG_L / 2),
    new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: .05, metalness: .1, transparent: true, opacity: .25, depthWrite: false }));
  stegBoden.renderOrder = 1; steg.add(stegBoden); w.kollision(stegBoden); // drauf stehen: der Kern sucht den Boden unter dir
  for (const sx of [-1, 1]) {
    const kante = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, STEG_L).translate(0, -0.1, -STEG_L / 2),
      new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: .35, metalness: .8 }));
    kante.position.x = sx * (STEG_B / 2 - 0.06); kante.castShadow = true; steg.add(kante);
  }
  const z = w.zustand; z.stegAus ??= false;
  let stegStand = z.stegAus ? 1 : 0;
  function stegAnwenden() { steg.scale.z = Math.max(0.0001, stegStand); steg.visible = stegStand > 0.001; }
  stegAnwenden();

  let gedrueckt = 0, sperre = 0, letzteY = null;
  let suchZeit = 1; const umriss = new THREE.Box3(), mitte = new THREE.Vector3(), groesse = new THREE.Vector3(), hinten = new THREE.Vector3();
  function ausloesen() {
    if (sperre > 0) return;
    sperre = 1.0; gedrueckt = 0.25;
    z.stegAus = !z.stegAus;                                   // Steg aus- bzw. einfahren, Brüstung öffnen bzw. schließen
    if (w.geteilt.durchgang) w.geteilt.durchgang(z.stegAus);
    // Wirkung (Platzhalter): heller Glockenton und Aufleuchten
    const ctx = w.audio();
    if (ctx && ctx.state === "running") {
      const t = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + i * 0.06); g.gain.linearRampToValueAtTime(0.18, t + i * 0.06 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.06 + 2.5);
        o.connect(g).connect(w.ausgang()); o.start(t + i * 0.06); o.stop(t + i * 0.06 + 2.6);
      });
    }
    licht.intensity = 6;
  }

  // Zielen + Abzug: die Controller-Gruppen melden „selectstart“ (der Kern nutzt den linken Abzug sonst zum Rennen)
  const finder = new THREE.Raycaster(), q = new THREE.Quaternion(), o = new THREE.Vector3(), r = new THREE.Vector3();
  const zeiger = [0, 1].map(i => renderer.xr.getController(i));
  const beiAuswahl = e => {
    const zg = e.target; zg.getWorldPosition(o); zg.getWorldQuaternion(q); r.set(0, 0, -1).applyQuaternion(q);
    finder.set(o, r); finder.far = 50;
    if (finder.intersectObjects([kappe, fassung, saeule], false).length) ausloesen();
  };
  for (const zz of zeiger) zz.addEventListener("selectstart", beiAuswahl);
  const griffe = [0, 1].map(i => renderer.xr.getControllerGrip(i));
  const oben = new THREE.Vector3(), g = new THREE.Vector3();

  return {
    hilfe: "E: Knopf drücken (in der Nähe)",
    tasten: { KeyE: () => { kappe.getWorldPosition(oben); if (oben.distanceTo(w.spieler) < 2.5) ausloesen(); } },
    update(dt) {
      // Sprung um mehr als 100 m nach oben in einem Bild = Ankunft oben (Portal, Taste O): Steg ist dann wieder eingefahren
      if (letzteY !== null && w.spieler.y - letzteY > 100 && z.stegAus) {
        z.stegAus = false; stegStand = 0; stegAnwenden();
      }
      letzteY = w.spieler.y;
      // Platz direkt hinter dem Rücken der Büste: Mitte ihres Umrisses, dann ein Stück nach hinten (die Büste schaut
      // entlang +z ihrer Reihe; dreht sich die Reihe um, geht der Knopf mit). Ohne Büste: alte Ecke an der Turmkrone.
      if ((suchZeit += dt) > 0.25) {
        suchZeit = 0;
        let buste = null; w.scene.traverse(o => { if (o.userData && o.userData.modell && o.visible) buste = o; });
        if (buste && buste.parent) {
          umriss.setFromObject(buste); umriss.getCenter(mitte); umriss.getSize(groesse);
          buste.parent.getWorldQuaternion(q); hinten.set(0, 0, -1).applyQuaternion(q); hinten.y = 0; hinten.normalize();
          const halb = Math.abs(hinten.x) * groesse.x / 2 + Math.abs(hinten.z) * groesse.z / 2;
          basis.position.set(mitte.x + hinten.x * (halb + 0.35), umriss.min.y, mitte.z + hinten.z * (halb + 0.35));
        } else basis.position.set(10.35, 320, -209.65);
      }
      sperre = Math.max(0, sperre - dt);
      // Draufdrücken mit dem Controller
      if (renderer.xr.isPresenting) {
        kappe.getWorldPosition(oben);
        // Griff-Mitte oder Zeiger-Spitze (vorne am Controller) nahe am Knopf → gedrückt (großzügig: 20 cm)
        for (const gr of [...griffe, ...zeiger]) if (gr.visible && gr.getWorldPosition(g).distanceTo(oben) < 0.2) ausloesen();
      }
      gedrueckt = Math.max(0, gedrueckt - dt);
      kappe.position.y = H + 0.03 - (gedrueckt > 0 ? 0.025 : 0);
      kappeMat.emissiveIntensity = gedrueckt > 0 ? 1.5 : 0.25 + 0.1 * Math.sin(performance.now() / 300);
      licht.intensity *= Math.pow(0.02, dt);
      // Steg wächst in ca. 4 s heraus (erst wenn die Brüstung versunken ist) und zieht sich in 3 s zurück
      if (w.geteilt.durchgang) w.geteilt.durchgang(z.stegAus); // laufend melden: klappt auch, wenn das Hochhaus später neu geladen wird
      const ziel = z.stegAus ? 1 : 0;
      if (stegStand !== ziel) {
        const schritt = z.stegAus ? dt / 4 : dt / 3;
        stegStand = ziel > stegStand ? Math.min(ziel, stegStand + schritt) : Math.max(ziel, stegStand - schritt);
        stegAnwenden();
      }
    },
    abbauen() {
      for (const zz of zeiger) zz.removeEventListener("selectstart", beiAuswahl);
      w.scene.remove(steg); steg.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    },
  };
}
