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

  let gedrueckt = 0, sperre = 0, letzteY = null, sturzStand = null, handNah = false;

  // Aufzugplatte am Stegende: stellst du dich eine Sekunde drauf, fährt sie senkrecht hoch bis aufs Dach der Turmkrone
  // (381 m, wo der Sendemast beginnt) und dann waagrecht ans Dach heran. Oben wieder drauf: ganz hinunter zum
  // Eingang des Central Parks. Am Park drauf: wieder hinauf aufs Dach.
  const UNTEN = new THREE.Vector3(10.5, 320, -265.6), OBEN = new THREE.Vector3(0, 381, -206.6), TEMPO = 15; // m/s (vorher 6)
  // Haltestellen: 0 = Parkeingang (Boden), 2 = Stegende (Grundstellung), 4 = Dach der Turmkrone
  const PARK = new THREE.Vector3(10.5, 0, -292);
  const weg = [PARK, new THREE.Vector3(UNTEN.x, 0, UNTEN.z), UNTEN, new THREE.Vector3(UNTEN.x, OBEN.y, UNTEN.z), OBEN];
  const HALT_PARK = 0, HALT_STEG = 2, HALT_DACH = 4;
  const platte = new THREE.Group(); w.scene.add(platte);
  const plattenBoden = new THREE.Mesh(new THREE.BoxGeometry(3, 0.2, 3).translate(0, -0.1, 0),
    new THREE.MeshStandardMaterial({ color: 0x7d8388, roughness: .3, metalness: .9 }));
  plattenBoden.castShadow = true; platte.add(plattenBoden); w.kollision(plattenBoden);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0xffa000, emissiveIntensity: 0.6, roughness: .4 });
  for (const [x, z, b, d] of [[0, 1.45, 3, 0.1], [0, -1.45, 3, 0.1], [1.45, 0, 0.1, 3], [-1.45, 0, 0.1, 3]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(b, 0.04, d), ringMat); r.position.set(x, 0.02, z); platte.add(r);
  }
  // Zustand: pos = Stelle auf dem Weg (0…4, ganze Zahlen = Wegpunkte), halt = wohin sie gerade fährt
  if (!z.platte || z.platte.pos === undefined) {
    const o = z.platte || { teil: 0, t: 0, ziel: 0 };             // alter Zustand (nur Steg ↔ Dach) umrechnen
    z.platte = { pos: 2 + o.teil + o.t, halt: o.ziel ? HALT_DACH : HALT_STEG };
  }
  const P = z.platte, alt = new THREE.Vector3();
  let draufZeit = 0, faehrt = false, absteigen = false; // nach einer Fahrt erst absteigen, dann wieder draufsteigen
  function plattenLage(ziel) {
    const i = Math.min(Math.floor(P.pos), weg.length - 2); ziel.lerpVectors(weg[i], weg[i + 1], P.pos - i); return ziel;
  }
  const amHalt = h => Math.abs(P.pos - h) < 1e-6;
  function heim() { P.pos = HALT_STEG; P.halt = HALT_STEG; faehrt = false; }
  plattenLage(platte.position);
  // Wurde der Baustein mitten in einer Fahrt ausgetauscht, steht die Platte irgendwo in der Luft: dann weiterfahren
  if (!amHalt(P.halt)) faehrt = true;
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
      if (letzteY !== null && w.spieler.y - letzteY > 100) {
        if (z.stegAus) { z.stegAus = false; stegStand = 0; stegAnwenden(); }
        heim();                                                    // Platte wieder ans Stegende
      }
      // Nach einem Sturz fährt die Platte von selbst zurück zum Steg
      const stuerze = w.geteilt.stuerze || 0;
      if (sturzStand === null) sturzStand = stuerze;
      if (stuerze !== sturzStand) {
        sturzStand = stuerze;
        if (!amHalt(HALT_STEG)) { P.halt = HALT_STEG; faehrt = true; absteigen = false; }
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
        // nur beim Heranführen auslösen: Hand muss erst wieder weg (> 30 cm), bevor es erneut geht
        let nah = false, weit = true;
        for (const gr of [...griffe, ...zeiger]) if (gr.visible) {
          const d = gr.getWorldPosition(g).distanceTo(oben); if (d < 0.2) nah = true; if (d < 0.3) weit = false;
        }
        if (nah && !handNah) { ausloesen(); handNah = true; }
        if (weit) handNah = false;
      }
      // Aufzugplatte: nur da, wenn der Steg ganz draußen ist oder sie gerade unterwegs bzw. oben ist
      const unten = amHalt(HALT_STEG);                            // Grundstellung am Stegende
      platte.visible = !unten || stegStand >= 1;
      plattenBoden.position.y = platte.visible ? 0 : -1000;      // unsichtbar = auch nicht begehbar
      const fuesse = w.spieler.y - w.AUGEN, rel = alt.copy(w.spieler).sub(platte.position);
      const drauf = platte.visible && Math.abs(rel.x) < 1.6 && Math.abs(rel.z) < 1.6 && Math.abs(fuesse - platte.position.y) < 0.4;
      if (!faehrt) {
        // Platte oben, aber niemand mehr auf Dachhöhe (z. B. runtergefallen oder Seite neu geladen): zurück ans Stegende holen
        if (amHalt(HALT_DACH) && !drauf && w.spieler.y < 370) { faehrt = true; P.halt = HALT_STEG; absteigen = false; }
        if (!drauf) absteigen = false;
        draufZeit = drauf && !absteigen ? draufZeit + dt : 0;
        if (draufZeit > 1) {
          // vom Steg und vom Park geht es aufs Dach, vom Dach ganz hinunter zum Parkeingang
          P.halt = amHalt(HALT_DACH) ? HALT_PARK : HALT_DACH; faehrt = true; draufZeit = 0;
          if (P.halt === HALT_DACH) w.geteilt.aufzugFahrten = (w.geteilt.aufzugFahrten || 0) + 1; // Mönchsgesang
        }
      } else {
        // fahren: ein Abschnitt nach dem anderen, gleichmäßiges Tempo
        alt.copy(platte.position);
        const rauf = P.halt > P.pos, i = rauf ? Math.floor(P.pos + 1e-9) : Math.ceil(P.pos - 1e-9) - 1;
        const laenge = weg[i].distanceTo(weg[i + 1]);
        P.pos += (rauf ? 1 : -1) * Math.min(TEMPO * dt / laenge, rauf ? i + 1 - P.pos : P.pos - i);
        if (amHalt(P.halt) || (rauf ? P.pos > P.halt : P.pos < P.halt)) { P.pos = P.halt; faehrt = false; }
        plattenLage(platte.position);
        // wer drauf steht, fährt mit (sonst rutscht man seitlich herunter); der Physik-Baustein wertet das nicht als Sturz
        if (drauf) { w.spieler.add(alt.subVectors(platte.position, alt)); if (alt.y < 0) w.spieler.y = platte.position.y + w.AUGEN; }
        w.geteilt.getragen = drauf;
        if (!faehrt) { w.geteilt.getragen = false; absteigen = drauf; }
      }
      ringMat.emissiveIntensity = faehrt ? 1.2 + 0.4 * Math.sin(performance.now() / 120) : 0.4 + Math.min(1, draufZeit) * 0.8;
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
      w.scene.remove(platte); platte.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      w.geteilt.getragen = false;
      w.scene.remove(steg); steg.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    },
  };
}
