// Baustein Physik: reicht die Werte aus szene.json → physik an den Kern weiter (live, ohne Reload).
// schwerkraft in m/s² (Erde 9,81), endgeschwindigkeit in m/s (Mensch im freien Fall ca. 55 = 200 km/h),
// sprung = Absprunggeschwindigkeit in m/s (3,1 ergibt knapp 50 cm Sprunghöhe).
// neustartAb: wer tiefer als so viele Meter fällt, landet danach wieder am Startpunkt (szene.json → start).
export default function aufbauen(w) {
  const { THREE } = w;
  let ab = 10, letztes = null, hoch = null;
  return {
    werte(v) { w.geteilt.physik = { ...v }; if (v.neustartAb !== undefined) ab = v.neustartAb; },
    update() {
      const y = w.spieler.y;
      if (letztes === null) { letztes = hoch = y; return; }
      const d = y - letztes; letztes = y;
      if (w.geteilt.getragen) { hoch = y; return; }      // fährt auf einer Plattform mit: kein Sturz
      if (Math.abs(d) > 5) { hoch = y; return; }        // Sprung um Meter in einem Bild = Teleport (Portal, Tasten)
      if (d < -1e-4) return;                              // fällt gerade: höchsten Punkt merken, abwarten
      if (hoch - y > ab) {                                // gelandet nach tiefem Sturz → zurück zum Start
        const s = (window.spiel && window.spiel.werte.start) || { position: [7, 0, 33], blick: [0.35, 0.1] };
        w.geteilt.stuerze = (w.geteilt.stuerze || 0) + 1;   // andere Bausteine (Aufzug) reagieren darauf
        w.teleport(new THREE.Vector3(s.position[0], s.position[1] + w.AUGEN, s.position[2]), s.blick[0], s.blick[1]);
        letztes = hoch = w.spieler.y; return;
      }
      hoch = y;                                           // steht oder steigt: neuer Bezugspunkt
    },
    abbauen() { delete w.geteilt.physik; },
  };
}
