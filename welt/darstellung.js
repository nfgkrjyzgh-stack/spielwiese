// Baustein Darstellung: Lichtstrahlen-Effekt (God Rays), Bildschärfe, Schatten an/aus, Sichtfeld und Sichtweite.
// Werte (szene.json → darstellung): aufloesung (Anteil der Bildschirm-Auflösung, max. 2), schatten (true/false),
// blickwinkel (Grad), sichtweite (m), strahlenProben (Anzahl Schritte, mehr = feiner, aber langsamer)
// Die Stärke der Strahlen und die Sonnenrichtung kommen vom Licht-Baustein (geteilt.sonne).
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
export default function aufbauen(w) {
  const { THREE, renderer, camera, composer, scene } = w;
  const shader = proben => ({
    uniforms: { tDiffuse: { value: null }, tTiefe: { value: null }, sonnePos: { value: new THREE.Vector2() }, sicht: { value: 0 }, staerke: { value: 0.4 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      #define PROBEN ${proben}
      uniform sampler2D tDiffuse, tTiefe; uniform vec2 sonnePos; uniform float sicht, staerke; varying vec2 vUv;
      float himmelHell(vec2 uv) {              // nur unverdeckter Himmel leuchtet, je näher an der Sonne desto stärker
        if (texture2D(tTiefe, uv).x < 0.99999) return 0.0;
        float d = distance(uv * vec2(1.6, 1.0), sonnePos * vec2(1.6, 1.0));
        return exp(-d * 6.0);
      }
      void main() {
        vec3 farbe = texture2D(tDiffuse, vUv).rgb;
        if (sicht <= 0.0) { gl_FragColor = vec4(farbe, 1.0); return; }
        vec2 schrittV = (vUv - sonnePos) / float(PROBEN);
        float zufall = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec2 uv = vUv - schrittV * zufall; float licht = 0.0, gewicht = 1.0;
        for (int i = 0; i < PROBEN; i++) { uv -= schrittV; licht += himmelHell(uv) * gewicht; gewicht *= 0.91; }
        licht /= float(PROBEN);
        gl_FragColor = vec4(farbe + vec3(1.0, 0.62, 0.30) * licht * staerke * sicht * 4.0, 1.0);
      }`,
  });
  let proben = 24, strahlen = w.nachbearbeitung(new ShaderPass(shader(proben)));
  const sp = new THREE.Vector3(), blick = new THREE.Vector3(), richtung = new THREE.Vector3();
  let schatten = renderer.shadowMap.enabled;
  // Aufwendige Regler (Bildschärfe, Probenzahl) greifen erst, wenn ihr Wert 0,3 s stillsteht – nicht bei jedem Gleit-Bild
  const wunsch = { aufloesung: 1.5, proben: 24 }; let ruhig = 0;
  return {
    werte(v) {
      const neuA = v.aufloesung ?? 1.5, neuP = Math.round(v.strahlenProben ?? 24);
      if (neuA !== wunsch.aufloesung || neuP !== wunsch.proben) { wunsch.aufloesung = neuA; wunsch.proben = neuP; ruhig = 0; }
      w.geteilt.blickwinkel = v.blickwinkel ?? 75;
      const weit = v.sichtweite ?? 4000; if (camera.far !== weit) { camera.far = weit; camera.updateProjectionMatrix(); }
      const an = v.schatten ?? true;
      if (an !== schatten) { // Schatten umschalten: alle Materialien neu übersetzen lassen
        schatten = renderer.shadowMap.enabled = an;
        scene.traverse(o => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; });
      }
    },
    update(dt) {
      if (ruhig < 0.3 && (ruhig += dt) >= 0.3) {
        w.aufloesungSetzen(wunsch.aufloesung);
        if (wunsch.proben !== proben && wunsch.proben > 0) { // neue Probenzahl: Effekt neu bauen
          composer.removePass(strahlen); strahlen.dispose();
          proben = wunsch.proben; strahlen = new ShaderPass(shader(proben)); composer.insertPass(strahlen, composer.passes.length - 1);
        }
      }
      const s = w.geteilt.sonne;
      const u = strahlen.uniforms;
      if (!s || renderer.xr.isPresenting) { u.sicht.value = 0; return; }
      richtung.copy(s.richtung).normalize();
      u.staerke.value = s.strahlen;
      u.tTiefe.value = composer.readBuffer.depthTexture; // dort zeichnet der RenderPass hinein
      sp.copy(camera.position).addScaledVector(richtung, 3000).project(camera);
      u.sonnePos.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
      camera.getWorldDirection(blick);
      const vorn = THREE.MathUtils.smoothstep(blick.dot(richtung), 0.0, 0.35);
      const rand = Math.max(Math.abs(sp.x), Math.abs(sp.y));
      u.sicht.value = vorn * (1 - THREE.MathUtils.smoothstep(rand, 1.0, 1.8));
    },
    abbauen() { // der Kern entfernt den ersten Effekt; ein später neu gebauter wird hier entfernt
      if (!composer.passes.includes(strahlen)) return;
      composer.removePass(strahlen); strahlen.dispose();
    },
  };
}
