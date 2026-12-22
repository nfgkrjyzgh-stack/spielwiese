// Baustein Größenvergleich: 10-m-Turm, Figur mit 1,88 m, 1-m-Würfel. Taste U springt hierher.
export default function aufbauen(w) {
  const { THREE, gruppe, schild } = w;
  function messTextur(meter) {
    const px = 64, c = document.createElement("canvas"); c.width = 64; c.height = meter * px;
    const g = c.getContext("2d");
    for (let i = 0; i < meter; i++) {
      g.fillStyle = i % 2 ? "#c0392b" : "#f2f2f2"; g.fillRect(0, (meter - 1 - i) * px, 64, px);
      g.fillStyle = i % 2 ? "#fff" : "#c0392b"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(i + 1), 32, (meter - 1 - i) * px + px / 2);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const turm = new THREE.Mesh(new THREE.BoxGeometry(2, 10, 2), new THREE.MeshStandardMaterial({ map: messTextur(10), roughness: .8 }));
  turm.position.set(6, 5, 4); turm.castShadow = turm.receiveShadow = true; gruppe.add(turm); w.kollision(turm);
  const s10 = schild("10 m"); s10.position.set(6, 10.7, 4); gruppe.add(s10);
  // 20-m-Block direkt rechts neben dem 10-m-Turm
  const turm20 = new THREE.Mesh(new THREE.BoxGeometry(2, 20, 2), new THREE.MeshStandardMaterial({ map: messTextur(20), roughness: .8 }));
  turm20.position.set(9, 10, 4); turm20.castShadow = turm20.receiveShadow = true; gruppe.add(turm20); w.kollision(turm20);
  const s20 = schild("20 m"); s20.position.set(9, 20.7, 4); gruppe.add(s20);
  // 30-m-Block direkt rechts neben dem 20-m-Block
  const turm30 = new THREE.Mesh(new THREE.BoxGeometry(2, 30, 2), new THREE.MeshStandardMaterial({ map: messTextur(30), roughness: .8 }));
  turm30.position.set(12, 15, 4); turm30.castShadow = turm30.receiveShadow = true; gruppe.add(turm30); w.kollision(turm30);
  const s30 = schild("30 m"); s30.position.set(12, 30.7, 4); gruppe.add(s30);
  const figur = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.88 - 0.5, 8, 16), new THREE.MeshStandardMaterial({ color: 0x2c3e50 }));
  figur.position.set(3.2, 0.94, 4.5); figur.castShadow = true; gruppe.add(figur);
  const sF = schild("1,88 m"); sF.position.set(3.2, 2.35, 4.5); gruppe.add(sF);
  const w1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf1c40f }));
  w1.position.set(1.4, 0.5, 4.5); w1.castShadow = w1.receiveShadow = true; gruppe.add(w1); w.kollision(w1);
  const s1 = schild("1 m"); s1.position.set(1.4, 1.5, 4.5); gruppe.add(s1);
  return {
    hilfe: "U: zum Größenvergleich",
    tasten: { KeyU: () => w.teleport(gruppe.localToWorld(new THREE.Vector3(0, w.AUGEN, 15)), 0, 0) },
  };
}
