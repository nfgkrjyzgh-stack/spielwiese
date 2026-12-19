// Baustein Controller: In VR siehst du deine echten Quest-Controller als 3D-Modelle, die sich mit deinen Händen bewegen,
// Taste B (rechter Controller) schaltet einen langen Messstrahl an/aus: Er trifft alles Sichtbare, ein Punkt markiert
// die Stelle, und die Anzeige am linken Controller zeigt dann deren Position statt deiner eigenen. Die Modelle lädt three.js passend zum Gerät aus der WebXR-Profil-Bibliothek.
// Sie hängen am „Halter“ der Kamera, damit sie mit dir mitlaufen und sich mitdrehen.
import { XRControllerModelFactory } from "three/addons/webxr/XRControllerModelFactory.js";
export default function aufbauen(w) {
  const { THREE, renderer } = w;
  const halter = w.camera.parent;               // der Halter (rig), den der Kern bewegt
  const fabrik = new XRControllerModelFactory();
  const angehaengt = [];
  for (let i = 0; i < 2; i++) {
    const griff = renderer.xr.getControllerGrip(i);       // Lage des Controllers in der Hand
    const modell = fabrik.createControllerModel(griff);
    griff.add(modell); if (griff.parent !== halter) halter.add(griff);
    const zeiger = renderer.xr.getController(i);          // Zeigerichtung
    const strahl = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -0.6)]),
      new THREE.LineBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.6, fog: false }));
    strahl.visible = false;
    zeiger.add(strahl); if (zeiger.parent !== halter) halter.add(zeiger);
    const eintrag = { griff, modell, zeiger, strahl, hand: null };
    // welche Hand: kommt mit der Verbindung; der rechte Strahl reicht bis zum Hochhaus
    const verbunden = e => { eintrag.hand = e.data && e.data.handedness; };
    zeiger.addEventListener("connected", verbunden); eintrag.verbunden = verbunden;
    angehaengt.push(eintrag);
  }
  // Wird der Baustein mitten in einer VR-Sitzung geladen, sind die Controller schon „verbunden“ – das Signal dafür
  // kam also vor uns. Dann melden wir die Verbindung selbst nach. Welcher Controller zu welcher Hand gehört, verrät
  // nur die Lage: Wir vergleichen die Position jedes Griffs mit der echten Position jedes Controllers.
  let nachmelden = !!renderer.xr.getSession();
  const lage = new THREE.Vector3(), echt = new THREE.Vector3();
  function nachmeldenVersuchen() {
    const sitzung = renderer.xr.getSession(), frame = renderer.xr.getFrame(), raum = renderer.xr.getReferenceSpace();
    if (!sitzung) { nachmelden = false; return; }
    if (!frame || !raum) return;
    const quellen = [...sitzung.inputSources].filter(q => q.gripSpace);
    if (!quellen.length) return;
    const vergeben = new Set();
    for (const e of angehaengt) {
      if (!e.griff.visible) continue;
      lage.setFromMatrixPosition(e.griff.matrix);
      let beste = null, abstand = Infinity;
      for (const q of quellen) {
        if (vergeben.has(q)) continue;
        const pose = frame.getPose(q.gripSpace, raum); if (!pose) continue;
        const d = echt.set(pose.transform.position.x, pose.transform.position.y, pose.transform.position.z).distanceTo(lage);
        if (d < abstand) { abstand = d; beste = q; }
      }
      if (!beste) continue;
      vergeben.add(beste);
      e.griff.dispatchEvent({ type: "connected", data: beste });
      e.zeiger.dispatchEvent({ type: "connected", data: beste });
    }
    if (vergeben.size) nachmelden = false;
  }
  // Positionsanzeige am linken Controller (wie eine Armbanduhr): x / z und Höhe, zum Vorlesen
  const anzeigeBild = document.createElement("canvas"); anzeigeBild.width = 512; anzeigeBild.height = 160;
  const anzeigeTextur = new THREE.CanvasTexture(anzeigeBild); anzeigeTextur.colorSpace = THREE.SRGBColorSpace;
  const anzeige = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05),
    new THREE.MeshBasicMaterial({ map: anzeigeTextur, transparent: true, fog: false, depthTest: false }));
  anzeige.renderOrder = 9000; anzeige.position.set(0, 0.06, 0.02); anzeige.rotation.x = -0.6;
  let anzeigeAn = null, anzeigeText = "", anzeigeZeit = 0;
  function anzeigeMalen(text) {
    const g = anzeigeBild.getContext("2d");
    g.clearRect(0, 0, 512, 160); g.fillStyle = "rgba(10,20,40,.8)"; g.fillRect(0, 0, 512, 160);
    g.fillStyle = "#fff"; g.font = "bold 56px -apple-system, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 256, 82); anzeigeTextur.needsUpdate = true;
  }
  // Messstrahl (rechts): trifft alles Sichtbare außer Himmel, dir selbst und unsichtbaren Sperren
  const finder = new THREE.Raycaster(), ursprung = new THREE.Vector3(), richtung = new THREE.Vector3(), q = new THREE.Quaternion();
  const punkt = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 8), new THREE.MeshBasicMaterial({ color: 0xff3355, fog: false, depthTest: false }));
  punkt.renderOrder = 9001; punkt.visible = false; w.scene.add(punkt);
  w.zustand.messen ??= false;
  let bVorher = false, ziele = [], zieleZeit = 1, trefferPunkt = null;
  function sichtbar(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
  function zieleSammeln() {
    ziele = [];
    w.scene.traverse(o => {
      if (!o.isMesh || o === punkt || o === anzeige) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && m.side === THREE.BackSide) return;                     // Himmelskuppel u. ä.
      for (let p = o; p; p = p.parent) if (p === halter) return;      // Controller, Blende
      if (sichtbar(o)) ziele.push(o);
    });
  }
  return {
    update(dt) {
      if (nachmelden) nachmeldenVersuchen();
      const links = angehaengt.find(e => e.hand === "left");
      if (links && anzeigeAn !== links) { if (anzeigeAn) anzeigeAn.griff.remove(anzeige); links.griff.add(anzeige); anzeigeAn = links; }
      if ((anzeigeZeit += dt) > 0.3) {
        anzeigeZeit = 0;
        const s = w.zustand.messen ? trefferPunkt : w.spieler;
        const t = !s ? "Ziel: —" : w.zustand.messen ? `Ziel ${s.x.toFixed(0)} / ${s.z.toFixed(0)} · ${s.y.toFixed(0)} m`
          : `${s.x.toFixed(0)} / ${s.z.toFixed(0)} · ${(s.y - w.AUGEN).toFixed(0)} m`;
        if (t !== anzeigeText) { anzeigeText = t; anzeigeMalen(t); }
      }
      // Taste B am rechten Controller (xr-standard: Knopf 5) schaltet den Messstrahl
      const sitzung = renderer.xr.getSession();
      if (sitzung) for (const qq of sitzung.inputSources) if (qq.handedness === "right" && qq.gamepad) {
        const b = !!(qq.gamepad.buttons[5] && qq.gamepad.buttons[5].pressed);
        if (b && !bVorher) { w.zustand.messen = !w.zustand.messen; anzeigeZeit = 1; }
        bVorher = b;
      }
      const rechts = angehaengt.find(e => e.hand === "right");
      trefferPunkt = null;
      for (const e of angehaengt) e.strahl.visible = false;
      if (w.zustand.messen && rechts && rechts.zeiger.visible) {
        if ((zieleZeit += dt) > 0.5) { zieleZeit = 0; zieleSammeln(); }
        rechts.zeiger.getWorldPosition(ursprung); rechts.zeiger.getWorldQuaternion(q);
        richtung.set(0, 0, -1).applyQuaternion(q);
        finder.set(ursprung, richtung); finder.far = 2000;
        const treffer = finder.intersectObjects(ziele, false)[0];
        rechts.strahl.visible = true;
        rechts.strahl.scale.z = (treffer ? treffer.distance : 2000) / 0.6; // Grundlänge der Linie ist 60 cm
        if (treffer) { trefferPunkt = treffer.point; punkt.position.copy(treffer.point); }
      }
      punkt.visible = !!trefferPunkt;
    },
    abbauen() {
      if (anzeigeAn) anzeigeAn.griff.remove(anzeige);
      w.scene.remove(punkt); punkt.geometry.dispose(); punkt.material.dispose();
      anzeige.geometry.dispose(); anzeige.material.dispose(); anzeigeTextur.dispose();
      for (const { griff, modell, zeiger, strahl, verbunden } of angehaengt) {
        zeiger.removeEventListener("connected", verbunden);
        // Griff und Zeiger gibt es nur einmal (auch ein neuer Baustein nutzt sie) → nur die eigenen Teile abnehmen
        griff.remove(modell); zeiger.remove(strahl);
        modell.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        strahl.geometry.dispose(); strahl.material.dispose();
      }
    },
  };
}
