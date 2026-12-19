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
  // kam also vor uns. Dann melden wir die Verbindung selbst nach, damit die Modelle trotzdem geladen werden.
  const sitzung = renderer.xr.getSession();
  if (sitzung) [...sitzung.inputSources].forEach((quelle, i) => {
    if (i > 1) return;
    angehaengt[i].griff.dispatchEvent({ type: "connected", data: quelle });
    angehaengt[i].zeiger.dispatchEvent({ type: "connected", data: quelle });
  });
  // Rechter Strahl: so lang, bis er auf das Hochhaus trifft (sonst 1 km); die Länge wird jedes Bild neu gemessen
  const finder = new THREE.Raycaster(), ursprung = new THREE.Vector3(), richtung = new THREE.Vector3(), q = new THREE.Quaternion();
  return {
    update() {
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
