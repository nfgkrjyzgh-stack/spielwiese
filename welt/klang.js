// Baustein Klang: unten mystische Klänge (Akkord, Glocken, fremde Töne, Grollen, Höhlenhall), oben Wind –
// alles im Browser erzeugt, mit der Höhe übergeblendet. Werte (szene.json → klang): wind, mystik (Lautstärken)
export default function aufbauen(w) {
  const { THREE } = w;
  let k = null, laut = { wind: 0.5, mystik: 0.9, choral: 0.8 };
  const laufend = [];
  const starte = n => { n.start(); laufend.push(n); return n; };
  w.wennAudio(ctx => {
    const ziel = w.ausgang();
    const rauschen = (kanaele, sek) => {
      const n = ctx.sampleRate * sek, buf = ctx.createBuffer(kanaele, n, ctx.sampleRate);
      for (let c = 0; c < kanaele; c++) { const d = buf.getChannelData(c); let last = 0;
        for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } }
      return buf;
    };
    // Wind: braunes Rauschen durch einen Bandpass
    const quelle = ctx.createBufferSource(); quelle.buffer = rauschen(2, 4); quelle.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = 400; filter.Q.value = 0.7;
    const windLaut = ctx.createGain(); windLaut.gain.value = 0;
    quelle.connect(filter).connect(windLaut).connect(ziel); starte(quelle);
    // Mystik
    const mystik = ctx.createGain(); mystik.gain.value = 0; mystik.connect(ziel);
    const hall = ctx.createDelay(2); hall.delayTime.value = 0.45;
    const rueck = ctx.createGain(); rueck.gain.value = 0.55;
    const hallFilter = ctx.createBiquadFilter(); hallFilter.type = "lowpass"; hallFilter.frequency.value = 1800;
    hall.connect(hallFilter).connect(rueck).connect(hall); hallFilter.connect(mystik);
    const hoehle = ctx.createConvolver();
    { const n = ctx.sampleRate * 6, ib = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ib.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      hoehle.buffer = ib; }
    const hoehleFilter = ctx.createBiquadFilter(); hoehleFilter.type = "lowpass"; hoehleFilter.frequency.value = 1200;
    const hoehleLaut = ctx.createGain(); hoehleLaut.gain.value = 1.4;
    hoehle.connect(hoehleFilter).connect(hoehleLaut).connect(mystik);
    const hoehleHalb = ctx.createGain(); hoehleHalb.gain.value = 0.5; hoehleHalb.connect(hoehle);
    const weich = ctx.createBiquadFilter(); weich.type = "lowpass"; weich.frequency.value = 900; weich.connect(mystik); weich.connect(hall); weich.connect(hoehleHalb);
    // Fremder Ton (Gis) schwillt alle 30–60 s an und ab
    const fremdO = ctx.createOscillator(); fremdO.type = "triangle"; fremdO.frequency.value = 207.65;
    const fremdG = ctx.createGain(); fremdG.gain.value = 0; fremdO.connect(fremdG).connect(weich); starte(fremdO);
    (function fremd() {
      if (ctx.state === "running") { const t = ctx.currentTime;
        fremdG.gain.cancelScheduledValues(t); fremdG.gain.setValueAtTime(0, t);
        fremdG.gain.linearRampToValueAtTime(0.03, t + 5); fremdG.gain.linearRampToValueAtTime(0, t + 11); }
      w.timeout(fremd, 30000 + Math.random() * 30000);
    })();
    // Tiefes Grollen
    { const r = ctx.createBufferSource(); r.buffer = rauschen(1, 4); r.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 70;
      const g = ctx.createGain(); g.gain.value = 0.5;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 0.35; lfo.connect(lg).connect(g.gain);
      r.connect(lp).connect(g).connect(mystik); starte(r); starte(lfo);
      const sub = ctx.createOscillator(); sub.frequency.value = 36.71; const sg = ctx.createGain(); sg.gain.value = 0.12;
      sub.connect(sg).connect(mystik); starte(sub); }
    // Schwebender Akkord D2, A2, D3, F3, E4
    [73.42, 110.0, 146.83, 174.61, 164.81 * 2].forEach((f, i) => {
      for (const verstimmt of [-0.4, 0.4]) {
        const o = ctx.createOscillator(); o.type = i < 2 ? "sine" : "triangle"; o.frequency.value = f + verstimmt;
        const g = ctx.createGain(); g.gain.value = 0.025;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.04 + i * 0.023;
        const lfoG = ctx.createGain(); lfoG.gain.value = 0.02; lfo.connect(lfoG).connect(g.gain);
        o.connect(g).connect(weich); starte(o); starte(lfo);
      }
    });
    // Glocken, gut ein Drittel davon fremd
    const toene = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46], fremdToene = [311.13, 415.30, 622.25];
    (function glocke() {
      if (ctx.state !== "running") { w.timeout(glocke, 1000); return; }
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      const satz = Math.random() < 0.35 ? fremdToene : toene;
      o.type = "sine"; o.frequency.value = satz[Math.floor(Math.random() * satz.length)];
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
      o.connect(g); g.connect(mystik); g.connect(hall); g.connect(hoehle); o.start(t); o.stop(t + 4.1);
      w.timeout(glocke, 2500 + Math.random() * 6000);
    })();
    // Mönchsgesang: startet, sobald der Aufzug am Stegende losfährt (geteilt.aufzugFahrten zählt hoch),
    // blendet sanft ein, läuft einmal durch und blendet am Ende aus
    let choralPuffer = null;
    fetch("assets/choral_oben.m4a").then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(p => { choralPuffer = p; })
      .catch(e => console.warn("Choral nicht geladen", e));
    let choralJetzt = null;
    const choralStarten = () => {
      if (!choralPuffer) return;
      const t0 = ctx.currentTime, dauer = choralPuffer.duration;
      if (choralJetzt) { const alt = choralJetzt; alt.g.gain.cancelScheduledValues(t0); alt.g.gain.setTargetAtTime(0, t0, 0.5); alt.q.stop(t0 + 3); }
      const g = ctx.createGain(); g.connect(ziel);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(laut.choral, t0 + 4);
      g.gain.setValueAtTime(laut.choral, t0 + dauer - 6); g.gain.linearRampToValueAtTime(0, t0 + dauer);
      const q = ctx.createBufferSource(); q.buffer = choralPuffer; q.connect(g); q.start(t0); laufend.push(q);
      q.onended = () => { const i = laufend.indexOf(q); if (i >= 0) laufend.splice(i, 1); g.disconnect(); };
      choralJetzt = { q, g };
    };
    const choralStoppen = () => {   // beim Absturz: in gut 1 s ausblenden
      if (!choralJetzt) return;
      const t0 = ctx.currentTime, alt = choralJetzt; choralJetzt = null;
      alt.g.gain.cancelScheduledValues(t0); alt.g.gain.setTargetAtTime(0, t0, 0.4); alt.q.stop(t0 + 3);
    };
    k = { ctx, filter, windLaut, mystik, choralStarten, choralStoppen };
  });
  let fahrtenStand = null, vorherY = null;
  return {
    hilfe: "Musik oben: „Gregorian Chant“ von Kevin MacLeod, CC BY 3.0",
    werte(v) { laut = { wind: v.wind ?? 0.5, mystik: v.mystik ?? 0.9, choral: v.choral ?? 0.8 }; },
    update(dt, t) {
      if (!k) return;
      const oben = THREE.MathUtils.smoothstep(w.spieler.y - w.AUGEN, 30, 300); // am Boden still, oben voll
      const boe = 0.55 + 0.25 * Math.sin(t * 0.37) + 0.2 * Math.sin(t * 1.13 + 1.7) * Math.sin(t * 0.21);
      k.windLaut.gain.setTargetAtTime(laut.wind * oben * boe, k.ctx.currentTime, 0.3);
      k.mystik.gain.setTargetAtTime(laut.mystik * (1 - oben), k.ctx.currentTime, 0.5);
      const fahrten = w.geteilt.aufzugFahrten || 0;
      if (fahrtenStand === null) fahrtenStand = fahrten;
      if (fahrten !== fahrtenStand) { fahrtenStand = fahrten; k.choralStarten(); }
      // Absturz: schneller als 12 m/s nach unten (ohne Aufzug, ohne Teleport) → Choral hört auf
      const y = w.spieler.y, dy = vorherY === null ? 0 : y - vorherY; vorherY = y;
      if (dt > 0 && Math.abs(dy) < 5 && dy / dt < -12 && !w.geteilt.getragen) k.choralStoppen();
      k.filter.frequency.setTargetAtTime(250 + 500 * boe * (0.4 + oben), k.ctx.currentTime, 0.3);
    },
    abbauen() { for (const n of laufend) try { n.stop(k ? k.ctx.currentTime + 1 : 0); } catch (e) {} },
  };
}
