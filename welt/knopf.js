// Baustein Knopf: eine Säule mit großem rotem Knopf. Auslösen: mit einem Controller daraufdrücken,
// mit dem Zeigestrahl daraufzielen und den Abzug drücken, oder am Bildschirm in der Nähe die Taste E.
// Was er auslöst, steht in ausloesen(). Lage: szene.json → knopf.position (Fußpunkt der Säule).
export default function aufbauen(w) {
  const { THREE, renderer, gruppe, schild } = w;
  const H = 1.0; // Säulenhöhe
  const saeule = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, H, 24), new THREE.MeshStandardMaterial({ color: 0x8a7f72, roughness: 0.9 }));
  saeule.position.y = H / 2; saeule.castShadow = true; gruppe.add(saeule);
  const fassung = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 32), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.7, roughness: 0.3 }));
  fassung.position.y = H + 0.015; gruppe.add(fassung);
  const kappeMat = new THREE.MeshStandardMaterial({ color: 0xd62828, emissive: 0xff2020, emissiveIntensity: 0.25, roughness: 0.35 });
  const kappe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), kappeMat);
  kappe.scale.y = 0.6; kappe.position.y = H + 0.03; gruppe.add(kappe);
  const licht = new THREE.PointLight(0xff4040, 0, 4); licht.position.y = H + 0.3; gruppe.add(licht);
  const s = schild("Drück mich"); s.scale.set(0.8, 0.2, 1); s.position.y = H + 0.45; gruppe.add(s);

  let gedrueckt = 0, sperre = 0;
  function ausloesen() {
    if (sperre > 0) return;
    sperre = 0.6; gedrueckt = 0.25;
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
    const z = e.target; z.getWorldPosition(o); z.getWorldQuaternion(q); r.set(0, 0, -1).applyQuaternion(q);
    finder.set(o, r); finder.far = 50;
    if (finder.intersectObjects([kappe, fassung, saeule], false).length) ausloesen();
  };
  for (const z of zeiger) z.addEventListener("selectstart", beiAuswahl);
  const griffe = [0, 1].map(i => renderer.xr.getControllerGrip(i));
  const oben = new THREE.Vector3(), g = new THREE.Vector3();

  return {
    hilfe: "E: Knopf drücken (in der Nähe)",
    tasten: { KeyE: () => { kappe.getWorldPosition(oben); if (oben.distanceTo(w.spieler) < 2.5) ausloesen(); } },
    update(dt) {
      sperre = Math.max(0, sperre - dt);
      // Draufdrücken mit dem Controller
      if (renderer.xr.isPresenting) {
        kappe.getWorldPosition(oben);
        for (const gr of griffe) if (gr.visible && gr.getWorldPosition(g).distanceTo(oben) < 0.12) ausloesen();
      }
      gedrueckt = Math.max(0, gedrueckt - dt);
      kappe.position.y = H + 0.03 - (gedrueckt > 0 ? 0.025 : 0);
      kappeMat.emissiveIntensity = gedrueckt > 0 ? 1.5 : 0.25 + 0.1 * Math.sin(performance.now() / 300);
      licht.intensity *= Math.pow(0.02, dt);
    },
    abbauen() { for (const z of zeiger) z.removeEventListener("selectstart", beiAuswahl); },
  };
}
