// Baustein Controller: In VR siehst du deine echten Quest-Controller als 3D-Modelle, die sich mit deinen Händen bewegen,
// dazu ein kurzer Zeigestrahl. Die Modelle lädt three.js passend zum Gerät aus der WebXR-Profil-Bibliothek.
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
  // Rechter Strahl: so lang, bis er auf das Hochhaus trifft (sonst 1 km); die Länge wird jedes Bild neu gemessen
  const finder = new THREE.Raycaster(), ursprung = new THREE.Vector3(), richtung = new THREE.Vector3(), q = new THREE.Quaternion();
  return {
    update(dt) {
      if (nachmelden) nachmeldenVersuchen();
      const links = angehaengt.find(e => e.hand === "left");
      if (links && anzeigeAn !== links) { if (anzeigeAn) anzeigeAn.griff.remove(anzeige); links.griff.add(anzeige); anzeigeAn = links; }
      if ((anzeigeZeit += dt) > 0.3) {
        anzeigeZeit = 0;
        const s = w.spieler, t = `${s.x.toFixed(0)} / ${s.z.toFixed(0)} · ${(s.y - w.AUGEN).toFixed(0)} m`;
        if (t !== anzeigeText) { anzeigeText = t; anzeigeMalen(t); }
      }
      const hochhaus = w.scene.getObjectByName("hochhaus");
      for (const e of angehaengt) {
        if (e.hand !== "right") { e.strahl.scale.z = 1; continue; }
        let laenge = 1000;
        if (hochhaus && e.zeiger.visible) {
          e.zeiger.getWorldPosition(ursprung); e.zeiger.getWorldQuaternion(q);
          richtung.set(0, 0, -1).applyQuaternion(q);
          finder.set(ursprung, richtung); finder.far = 1000;
          const treffer = finder.intersectObject(hochhaus, true).find(t => t.object.isMesh && t.object.visible);
          if (treffer) laenge = treffer.distance;
        }
        e.strahl.scale.z = laenge / 0.6; // Grundlänge der Linie ist 60 cm
      }
    },
    abbauen() {
      if (anzeigeAn) anzeigeAn.griff.remove(anzeige);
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
