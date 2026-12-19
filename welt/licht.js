// Baustein Licht: Himmelslicht, tiefe Abendsonne, Himmelskuppel mit Sonnenscheibe, Nebel.
// Werte (szene.json → licht): nebel, sonne [x,y,z], sonnenStaerke, himmelslicht, strahlen,
// schattenAufloesung (Pixel, z. B. 4096), schattenBereich (halbe Kantenlänge in m)
export default function aufbauen(w) {
  const { THREE, scene, gruppe } = w;
  scene.background = new THREE.Color(0xf0bb85);
  scene.fog = new THREE.FogExp2(0xf0bb85, 0.0011);
  const hemi = new THREE.HemisphereLight(0x8fa3c8, 0x3a2a1e, 0.55); gruppe.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb066, 2.6);
  sun.position.set(-193, 98, -673);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, far: 1500 });
  gruppe.add(sun);
  const himmel = new THREE.Mesh(new THREE.SphereGeometry(3500, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sonne: { value: sun.position.clone().normalize() } },
    vertexShader: `varying vec3 r; void main() { r = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 sonne; varying vec3 r;
      void main() {
        vec3 d = normalize(r);
        float h = max(d.y, 0.0);
        vec3 oben = vec3(0.30, 0.45, 0.72), mitte = vec3(0.72, 0.66, 0.66), horizont = vec3(0.98, 0.74, 0.48);
        vec3 c = mix(horizont, mitte, smoothstep(0.0, 0.12, h));
        c = mix(c, oben, smoothstep(0.10, 0.6, h));
        float w = max(dot(d, sonne), 0.0);
        c += vec3(1.0, 0.55, 0.2) * pow(w, 8.0) * 0.35;
        c += vec3(1.0, 0.75, 0.4) * pow(w, 120.0) * 0.3;
        c = mix(c, vec3(1.0, 1.0, 0.96), smoothstep(0.9993, 0.9996, w));
        if (d.y < 0.0) c = mix(horizont, vec3(0.55, 0.40, 0.30), smoothstep(0.0, -0.2, d.y));
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
      }`,
  }));
  himmel.renderOrder = -1; himmel.frustumCulled = false; gruppe.add(himmel);
  w.geteilt.sonne = { richtung: sun.position, strahlen: 0.4 };
  let schattenWunsch = 4096, schattenRuhig = 1;
  return {
    werte(v) {
      if (v.nebel !== undefined) scene.fog.density = v.nebel;
      if (v.sonne) { sun.position.fromArray(v.sonne); himmel.material.uniforms.sonne.value.copy(sun.position).normalize(); }
      if (v.sonnenStaerke !== undefined) sun.intensity = v.sonnenStaerke;
      if (v.himmelslicht !== undefined) hemi.intensity = v.himmelslicht;
      if (v.strahlen !== undefined) w.geteilt.sonne.strahlen = v.strahlen;
      if (v.schattenAufloesung && v.schattenAufloesung !== schattenWunsch) { schattenWunsch = v.schattenAufloesung; schattenRuhig = 0; }
      if (v.schattenBereich && v.schattenBereich !== sun.shadow.camera.right) { // halbe Kantenlänge des Schattenfelds in m
        const r = v.schattenBereich; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
        sun.shadow.camera.updateProjectionMatrix();
      }
    },
    update(dt) {
      himmel.position.copy(w.kamWelt).sub(gruppe.position);
      // Schattenkarte erst neu anlegen, wenn der Wert 0,3 s stillsteht (nicht bei jedem Gleit-Bild)
      if (schattenRuhig < 0.3 && (schattenRuhig += dt) >= 0.3) {
        const n = Math.round(schattenWunsch);
        if (n > 0 && n !== sun.shadow.mapSize.x) {
          sun.shadow.mapSize.set(n, n);
          if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        }
      }
    },
    abbauen() { if (w.geteilt.sonne && w.geteilt.sonne.richtung === sun.position) delete w.geteilt.sonne; },
  };
}
