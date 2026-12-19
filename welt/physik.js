// Baustein Physik: reicht die Werte aus szene.json → physik an den Kern weiter (live, ohne Reload).
// schwerkraft in m/s² (Erde 9,81), endgeschwindigkeit in m/s (Mensch im freien Fall ca. 55 = 200 km/h),
// sprung = Absprunggeschwindigkeit in m/s (3,1 ergibt knapp 50 cm Sprunghöhe).
export default function aufbauen(w) {
  return {
    werte(v) { w.geteilt.physik = { ...v }; },
    abbauen() { delete w.geteilt.physik; },
  };
}
