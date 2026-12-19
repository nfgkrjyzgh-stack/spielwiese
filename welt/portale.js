// Baustein Portale: zwei Steinbögen, wie eine Tür verbunden. Wer unten durchgeht, kommt oben an derselben Stelle
// des Bogens heraus, mit derselben Blick- und Laufrichtung – und umgekehrt. Dazu ein tiefer Glockenschlag.
// Werte (szene.json → portale): unten [x,y,z], oben [x,y,z], drehungUnten/drehungOben (Grad)
export default function aufbauen(w) {
  const { THREE, gruppe, schild } = w;
  const zeit = { value: 0 };
  function portal(text) {
    const g = new THREE.Group(); gruppe.add(g);
    const stein = new THREE.MeshStandardMaterial({ color: 0x8a7f72, roughness: 0.9 });
    const B = 1.3, H = 2.4;
    for (const sx of [-1, 1]) {
      const pfeiler = new THREE.Mesh(new THREE.BoxGeometry(0.45, H, 0.6), stein);
      pfeiler.position.set(sx * (B + 0.22), H / 2, 0); pfeiler.castShadow = true; g.add(pfeiler);
    }
    const bogen = new THREE.Mesh(new THREE.TorusGeometry(B + 0.22, 0.24, 12, 32, Math.PI), stein);
    bogen.position.set(0, H, 0); bogen.scale.z = 1.25; bogen.castShadow = true; g.add(bogen);
    const form = new THREE.Shape(); form.moveTo(-B, 0); form.lineTo(-B, H); form.absarc(0, H, B, Math.PI, 0, true); form.lineTo(B, 0); form.lineTo(-B, 0);
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(form, 24), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { zeit },
      vertexShader: `varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float zeit; varying vec2 p;
        void main() {
          float w = sin(p.y * 6.0 - zeit * 2.0 + sin(p.x * 4.0 + zeit) * 1.5) * 0.5 + 0.5;
          float rand = smoothstep(0.0, 0.5, 1.3 - abs(p.x));
          vec3 c = mix(vec3(0.15, 0.55, 0.9), vec3(0.6, 0.95, 1.0), w);
          gl_FragColor = vec4(c * (0.35 + 0.35 * w) * (0.5 + 0.5 * rand), 1.0);
        }`,
    })));
    const licht = new THREE.PointLight(0x66ccff, 3, 6); licht.position.set(0, 1.6, 0); g.add(licht);
    const s = schild(text); s.scale.set(1.6, 0.4, 1); s.position.set(0, H + 1.9, 0); g.add(s);
    return { g, partner: null, vorher: null };
  }
  const unten = portal("Zur Plattform"), oben = portal("Nach unten");
  unten.partner = oben; oben.partner = unten;
  const portale = [unten, oben];
  // Tiefer Glockenschlag (Ton D): unharmonische Teiltöne wie bei einer großen Kirchenglocke, Brummton ca. 14 s
  function klang() {
    const ctx = w.audio(); if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime, grund = 73.42;
    const summe = ctx.createGain(); summe.gain.value = 0.9;
    const weich = ctx.createBiquadFilter(); weich.type = "lowpass"; weich.frequency.value = 1400;
    summe.connect(weich).connect(w.ausgang());
    [[0.5, 0.30, 9], [1, 0.32, 7], [1.19, 0.16, 5], [1.5, 0.10, 4], [2, 0.14, 3.5], [2.5, 0.06, 2.5], [3, 0.05, 2], [4.2, 0.03, 1.2]]
      .forEach(([v, laut, dauer]) => {
        dauer *= 1.6;
        for (const schweben of [-0.15, 0.15]) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = "sine"; o.frequency.value = grund * v * 2 + schweben;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut / 2, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
          o.connect(g).connect(summe); o.start(t); o.stop(t + dauer + 0.1);
        }
      });
  }
  const pl = new THREE.Vector3();
  return {
    werte(v) {
      unten.g.position.fromArray(v.unten || [-13, 0, 6]); unten.g.rotation.y = THREE.MathUtils.degToRad(v.drehungUnten || 0);
      oben.g.position.fromArray(v.oben || [-14.5, 320, -209]); oben.g.rotation.y = THREE.MathUtils.degToRad(v.drehungOben || 0);
    },
    update(dt, t) {
      zeit.value = t;
      gruppe.updateMatrixWorld(true);
      for (const p of portale) {
        pl.copy(w.spieler); p.g.worldToLocal(pl);
        const seite = Math.sign(pl.z), imBogen = Math.abs(pl.x) < 1.3 && pl.y > -1 && pl.y < 4;
        if (p.vorher !== null && seite !== p.vorher && imBogen) {
          const q = p.partner, dreh = q.g.rotation.y - p.g.rotation.y;
          w.spieler.copy(q.g.localToWorld(pl.clone()));
          klang(); w.drehen(dreh);
          for (const r of portale) r.vorher = null;
          q.vorher = seite;
          return;
        }
        p.vorher = Math.abs(pl.z) < 3 && Math.abs(pl.x) < 4 && Math.abs(pl.y) < 5 ? seite : null;
      }
    },
  };
}
