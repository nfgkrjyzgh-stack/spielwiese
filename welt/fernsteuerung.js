// Baustein Fernsteuerung: Claude kann dich per szene.json an einen Ort versetzen, während du spielst.
// szene.json → fernsteuerung: { "befehl": "<eindeutige Kennung>", "zeit": <Unix-Zeit in ms>, "ziel": "x,y,z", "blick": "yaw,pitch" }
// Als Text, damit beim Gleiten der Werte nichts zwischen alten und neuen Zahlen gemischt wird.
// Ausgeführt wird ein Befehl nur einmal und nur, wenn er höchstens 3 Minuten alt ist – ein späterer Seitenaufruf ignoriert ihn.
export default function aufbauen(w) {
  const { THREE, zustand: z } = w;
  return {
    werte(v) {
      if (!v.befehl || v.befehl === z.erledigt) return;
      z.erledigt = v.befehl;
      if (!(Date.now() - Number(v.zeit) < 3 * 60 * 1000)) return;
      const [x, y, zz] = String(v.ziel).split(",").map(Number);
      const [yaw, pitch] = String(v.blick || "0,0").split(",").map(Number);
      w.teleport(new THREE.Vector3(x, y + w.AUGEN, zz), yaw, pitch);
    },
  };
}
