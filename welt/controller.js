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
      new THREE.LineBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.6 }));
    zeiger.add(strahl); if (zeiger.parent !== halter) halter.add(zeiger);
    angehaengt.push({ griff, modell, zeiger, strahl });
  }
  // Wird der Baustein mitten in einer VR-Sitzung geladen, sind die Controller schon „verbunden“ – das Signal dafür
  // kam also vor uns. Dann melden wir die Verbindung selbst nach, damit die Modelle trotzdem geladen werden.
  const sitzung = renderer.xr.getSession();
  if (sitzung) [...sitzung.inputSources].forEach((quelle, i) => {
    if (i > 1) return;
    angehaengt[i].griff.dispatchEvent({ type: "connected", data: quelle });
    angehaengt[i].zeiger.dispatchEvent({ type: "connected", data: quelle });
  });
  return {
    abbauen() {
      for (const { griff, modell, zeiger, strahl } of angehaengt) {
        // Griff und Zeiger gibt es nur einmal (auch ein neuer Baustein nutzt sie) → nur die eigenen Teile abnehmen
        griff.remove(modell); zeiger.remove(strahl);
        modell.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        strahl.geometry.dispose(); strahl.material.dispose();
      }
    },
  };
}
