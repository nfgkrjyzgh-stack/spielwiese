// Baustein Köpfe: drei Varianten deines Kopfs (Foto, Gaussian Splat, 3D-Modell) auf der rechten Plattformseite,
// dazu dein „Hey“ kurz vor der Ecke. Tasten: K vor die Köpfe, M Foto/Splat/Schilder ein/aus, R Splat-Renderer.
// Die Reihe hat ihre alten Bodenkoordinaten (z = 6, x −7,5 … −3,5); die innere Gruppe trägt sie auf die Plattform.
export default function aufbauen(w) {
  const { THREE, gruppe, schild, zustand: z } = w;
  z.nurModell ??= true; z.sparkAn ??= true; z.vonHinten ??= false; z.heyGespielt ??= false;
  let aus = false;
  const reihe = new THREE.Group(); gruppe.add(reihe);
  function ausrichten(vonHinten) {
    z.vonHinten = vonHinten;
    reihe.rotation.y = vonHinten ? Math.PI : 0;
    if (vonHinten) reihe.position.set(14.5 - 5.5, 320, -203 + 6); else reihe.position.set(14.5 + 5.5, 320, -203 - 6);
  }
  ausrichten(false); // feste Blickrichtung: Gesicht nach vorn (+z), Rücken zum Steg – egal, von wo man kommt

  // Splat: Datei in COLMAP-Koordinaten → aufrecht drehen, Gesicht nach +z, auf Lebensgröße skalieren
  const KOPF = {
    datei: "assets/kopf_fest.ply",
    mitte: new THREE.Vector3(0.0, 0.0, 0.16), oben: new THREE.Vector3(-0.176, -0.984, 0.026),
    vorne: new THREE.Vector3(1.32, -0.21, -2.72), ziel: new THREE.Vector3(-5.5, 1.58, 6), skala: 0.24,
  };
  const kq = new THREE.Quaternion().setFromUnitVectors(KOPF.oben.clone().normalize(), new THREE.Vector3(0, 1, 0));
  { const v = KOPF.vorne.clone().applyQuaternion(kq); v.y = 0; v.normalize();
    kq.premultiply(new THREE.Quaternion().setFromUnitVectors(v, new THREE.Vector3(0, 0, 1))); }
  const kpos = KOPF.ziel.clone().sub(KOPF.mitte.clone().multiplyScalar(KOPF.skala).applyQuaternion(kq));
  let sparkKopf = null, sparkRenderer = null, altKopf = null;
  import("@sparkjsdev/spark").then(SP => {
    if (aus) return;
    sparkRenderer = new SP.SparkRenderer({ renderer: w.renderer }); gruppe.add(sparkRenderer);
    sparkKopf = new SP.SplatMesh({ url: KOPF.datei });
    sparkKopf.position.copy(kpos); sparkKopf.quaternion.copy(kq); sparkKopf.scale.setScalar(KOPF.skala);
    reihe.add(sparkKopf); sichtbarkeit();
  }).catch(e => console.error("Spark konnte nicht geladen werden:", e));
  function altLaden() {
    import("@mkkellogg/gaussian-splats-3d").then(GS => {
      if (aus) return;
      altKopf = new GS.DropInViewer({ sharedMemoryForWorkers: false, gpuAcceleratedSort: false, sphericalHarmonicsDegree: 0 });
      altKopf.addSplatScene(KOPF.datei, { position: kpos.toArray(), rotation: kq.toArray(), scale: [KOPF.skala, KOPF.skala, KOPF.skala],
        splatAlphaRemovalThreshold: 5, showLoadingUI: false }).catch(e => console.error(e));
      reihe.add(altKopf); sichtbarkeit();
    }).catch(e => console.error("Splat-Bibliothek konnte nicht geladen werden:", e));
  }

  // Pappaufsteller: freigestelltes Frontfoto, dreht sich zu dir
  const PG = 1.2;
  const pappe = new THREE.Mesh(new THREE.PlaneGeometry(0.48 * PG, 0.54 * PG),
    new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load("assets/kopf_foto_warm.png", t => { t.colorSpace = THREE.SRGBColorSpace; }),
      transparent: true, alphaTest: 0.1, side: THREE.DoubleSide }));
  pappe.position.set(-7.5, 1.73 - 0.09 * PG, 6); reihe.add(pappe);
  const sPappe = schild("Foto"); sPappe.scale.set(1.2, 0.3, 1); sPappe.position.set(-7.5, 2.3, 6); reihe.add(sPappe);
  const sSplat = schild(z.sparkAn ? "Splat (Spark)" : "Splat (alt)"); sSplat.scale.set(1.2, 0.3, 1); sSplat.position.set(-5.5, 2.3, 6); reihe.add(sSplat);
  const sMesh = schild("3D-Modell"); sMesh.scale.set(1.6, 0.4, 1); sMesh.position.set(-3.5, 2.3, 6); reihe.add(sMesh);

  // 3D-Modell (Photogrammetrie, Apple Object Capture), unbeleuchtet mit angeglichener Fototextur.
  // Modell: 0,76 m breit, 0,90 m hoch, Unterkante bei y = 0. Größe und Lage kommen aus szene.json
  // (koepfe → modellSkala, modellPosition [x,y,z] in Reihen-Koordinaten); ohne Werte: lebensgroß auf Augenhöhe.
  let modell = null, modellWerte = { skala: 0.57 * 1.2, position: [-3.5, 1.79 - 0.62 * 0.57 * 1.2, 6] };
  function modellAnwenden() {
    if (!modell) return;
    modell.scale.setScalar(modellWerte.skala); modell.position.fromArray(modellWerte.position);
  }
  import("three/addons/loaders/OBJLoader.js").then(({ OBJLoader }) => {
    const farbe = new THREE.TextureLoader().load("assets/mesh/Texture_warm.png"); farbe.colorSpace = THREE.SRGBColorSpace;
    new OBJLoader().load("assets/mesh/kopf.obj", obj => {
      if (aus) return;
      obj.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ map: farbe }); o.castShadow = true; } });
      obj.rotation.y = THREE.MathUtils.degToRad(-20);
      obj.userData.modell = true; reihe.add(obj); modell = obj; modellAnwenden();
      w.kollision(obj); // man läuft nicht durch die Büste hindurch
    }, undefined, e => console.error("3D-Modell konnte nicht geladen werden:", e));
  });

  function sichtbarkeit() {
    for (const c of reihe.children) {
      if (c.userData.modell) continue;
      if (c === sparkKopf) c.visible = !z.nurModell && z.sparkAn;
      else if (c === altKopf) c.visible = !z.nurModell && !z.sparkAn;
      else c.visible = !z.nurModell;
    }
  }
  sichtbarkeit();
  if (!z.sparkAn && !z.nurModell) altLaden();

  // „Hey“: einmal pro Besuch oben, kurz bevor man um die Ecke zur rechten Seite biegt; die Köpfe schauen dir entgegen
  let hey = null;
  w.wennAudio(async ctx => {
    for (const datei of ["hey_chor.m4a", "hey.m4a"]) {   // Chor-Fassung (5 Stimmen, halb so schnell, 3 Halbtöne tiefer), sonst Original
      try { const r = await fetch("assets/" + datei); if (!r.ok) continue; hey = await ctx.decodeAudioData(await r.arrayBuffer()); return; } catch (e) {}
    }
  });
  function heyPruefen() {
    const s = w.spieler;
    if (s.y <= 300) { z.heyGespielt = false; return; }
    if (z.heyGespielt) return;
    const vorn = s.z > -192, hinten = s.z < -208;
    if (s.x < 6 || !(vorn || hinten)) return;
    z.heyGespielt = true;
    // (früher: Büste drehte sich zum Ankommenden; jetzt bleibt sie fest ausgerichtet)
    const ctx = w.audio();
    if (!hey || !ctx || ctx.state !== "running") return;
    const q = ctx.createBufferSource(); q.buffer = hey;
    const g = ctx.createGain(); g.gain.value = 1.2;
    q.connect(g).connect(w.ausgang()); q.start();
  }

  const kl = new THREE.Vector3();
  return {
    werte(v) {
      if (v.modellSkala !== undefined) modellWerte.skala = v.modellSkala;
      if (v.modellPosition) modellWerte.position = v.modellPosition;
      modellAnwenden();
    },
    hilfe: "K: vor die Köpfe · M: Foto/Splat/Schilder ein/aus · R: Splat-Renderer wechseln",
    tasten: {
      KeyK: () => { ausrichten(false); z.heyGespielt = true; w.teleport(gruppe.localToWorld(new THREE.Vector3(14.5, 320 + w.AUGEN, -190)), 0, 0.15); },
      KeyM: () => { z.nurModell = !z.nurModell; if (!z.nurModell && !z.sparkAn && !altKopf) altLaden(); sichtbarkeit(); },
      KeyR: () => {
        if (z.nurModell) return;
        z.sparkAn = !z.sparkAn;
        if (!z.sparkAn && !altKopf) altLaden();
        const neu = schild(z.sparkAn ? "Splat (Spark)" : "Splat (alt)"); sSplat.material.map.dispose(); sSplat.material.map = neu.material.map; neu.material.dispose();
        sichtbarkeit();
      },
    },
    update() {
      heyPruefen();
      kl.copy(w.kamWelt); reihe.worldToLocal(kl);
      pappe.rotation.y = Math.atan2(kl.x - pappe.position.x, kl.z - pappe.position.z);
    },
    abbauen() {
      aus = true;
      try { sparkKopf && sparkKopf.dispose && sparkKopf.dispose(); } catch (e) {}
      try { sparkRenderer && sparkRenderer.dispose && sparkRenderer.dispose(); } catch (e) {}
      try { altKopf && altKopf.dispose && altKopf.dispose(); } catch (e) {}
    },
  };
}
