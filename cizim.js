// Çizim hattı: sahne, küçük boyda parlama ve hepsini tek seferde ekrana yazan son geçiş.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Işığın ulaşmadığı piksel o ışığı hesaplamaz: sokak lambaları dar açılıdır, gündüz de sönüktür
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,', 'if ( directLight.visible ) RE_Direct( directLight,');

// Telefonda gölge kenarı 16 yerine 4 örnekle yumuşatılır
if (matchMedia('(pointer: coarse)').matches) THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/(uv -= f \* texelSize;\s*)shadow = \([\s\S]*?\) \* \( 1\.0 \/ 9\.0 \);/, '$1shadow = mix( mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ), f.x ), mix( texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ), f.x ), f.y );');

const VERT = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function pipeline(gl, scene, camera, samples) {
  const half = { type: THREE.HalfFloatType, depthBuffer: false }, main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, resolveDepthBuffer: false });
  // Üç boyda parlama: ekranın 1/4, 1/8 ve 1/16'sı. Her boyda yatay ve dikey bulanıklık
  const lv = [4, 8, 16].map((k) => ({ k, a: new THREE.WebGLRenderTarget(4, 4, half), b: new THREE.WebGLRenderTarget(4, 4, half) }));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(tri); quad.frustumCulled = false;
  const mat = (uniforms, fragmentShader, toneMapped = false) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped });
  const pick = mat({ s: { value: main.texture }, d: { value: new THREE.Vector2() } }, 'varying vec2 v;uniform sampler2D s;uniform vec2 d;vec3 f(vec2 o){vec3 c=min(texture2D(s,v+o*d).rgb,vec3(24.));float l=dot(c,vec3(.2126,.7152,.0722));return c*smoothstep(1.05,1.6,l);}void main(){gl_FragColor=vec4((f(vec2(-1,-1))+f(vec2(1,-1))+f(vec2(-1,1))+f(vec2(1,1)))*.25,1.);}');
  const blur = mat({ s: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 v;uniform sampler2D s;uniform vec2 d;void main(){vec3 c=texture2D(s,v).rgb*.1964;c+=(texture2D(s,v+d*1.411).rgb+texture2D(s,v-d*1.411).rgb)*.2969;c+=(texture2D(s,v+d*3.294).rgb+texture2D(s,v-d*3.294).rgb)*.0945;c+=(texture2D(s,v+d*5.176).rgb+texture2D(s,v-d*5.176).rgb)*.0104;gl_FragColor=vec4(c,1.);}');
  const last = mat({ s: { value: main.texture }, b0: { value: lv[0].b.texture }, b1: { value: lv[1].b.texture }, b2: { value: lv[2].b.texture }, t: { value: 0 }, d: pick.uniforms.d }, `varying vec2 v;uniform sampler2D s,b0,b1,b2;uniform float t;uniform vec2 d;
void main(){vec2 q=v-.5;float r=dot(q,q);vec3 c=texture2D(s,v).rgb,n1=texture2D(s,v+vec2(d.x,0.)).rgb,n2=texture2D(s,v-vec2(d.x,0.)).rgb,n3=texture2D(s,v+vec2(0.,d.y)).rgb,n4=texture2D(s,v-vec2(0.,d.y)).rgb;c=clamp(c+(c-(n1+n2+n3+n4)*.25)*.28,min(c,min(min(n1,n2),min(n3,n4))),max(c,max(max(n1,n2),max(n3,n4))));c+=(texture2D(b0,v).rgb*.55+texture2D(b1,v).rgb*.7+texture2D(b2,v).rgb*.95)*.34;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
c=gl_FragColor.rgb*(1.-r*.3);float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,.9);c=mix(c,c*c*(3.-2.*c),.35);c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.98,78.23)))*43758.5)-.5)*.006;gl_FragColor=vec4(c,1.);}`, true);
  const pass = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(quad, cam); };
  const mini = new THREE.WebGLRenderTarget(64, 96, { type: THREE.HalfFloatType }), plain = mat({ s: { value: mini.texture } }, 'varying vec2 v;uniform sampler2D s;void main(){gl_FragColor=vec4(texture2D(s,v).rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', true);
  return {
    // Programlar sahnenin gerçekten çizildiği hedefe göre derlenir; ekrana göre derlenen program burada işe yaramaz
    compile() { gl.setRenderTarget(main); const p = gl.compileAsync(scene, camera); gl.setRenderTarget(null); return p; },
    // Ekran kartı bir parçayı ilk çizişinde hazırlar, bu da kareyi takar. Parça gizli bile olsa birkaç piksellik alana önceden bir kez çizilir.
    // 1. katman yalnız bu iş içindir; ışıklar da o katmandadır ki programlar oyundakiyle aynı olsun
    tour(o, lights) {
      const undo = [], lone = !o.parent; if (lone) scene.add(o);
      o.traverse((q) => { if (q.isLight) return; const { visible, frustumCulled, count } = q, { mask } = q.layers; undo.push(() => { q.visible = visible; q.frustumCulled = frustumCulled; q.layers.mask = mask; if (q.isInstancedMesh) q.count = count; }); q.visible = true; q.frustumCulled = false; q.layers.enable(1); if (q.isInstancedMesh && !count) q.count = 1; });
      const { mask } = camera.layers; camera.layers.set(1); main.viewport.set(0, 0, 4, 4); for (const l of lights) l.shadow.needsUpdate = l.intensity > 0;
      try { gl.setRenderTarget(main); gl.render(scene, camera); } finally { main.viewport.set(0, 0, main.width, main.height); gl.setRenderTarget(null); camera.layers.mask = mask; for (const f of undo) f(); if (lone) scene.remove(o); for (const l of lights) l.shadow.needsUpdate = l.intensity > 0; }
    },
    // Menülerdeki küçük resimler. Oyunla aynı türde hedefe çizilir ki aynı programlar kullanılsın; ayrı program derlemek ekranı dondururdu
    still(view, w, h) { mini.setSize(w * 2, h * 2); gl.setRenderTarget(mini); gl.render(scene, view); pass(plain, null); },
    size(w, h) { main.setSize(w, h); pick.uniforms.d.value.set(1 / w, 1 / h); for (const l of lv) for (const t of [l.a, l.b]) t.setSize(Math.max(2, Math.round(w / l.k)), Math.max(2, Math.round(h / l.k))); },
    render(t) {
      gl.setRenderTarget(main); gl.render(scene, camera); pass(pick, lv[0].b); let from = lv[0].b;
      for (const l of lv) { const u = blur.uniforms; u.s.value = from.texture; u.d.value.set(1 / l.a.width, 0); pass(blur, l.a); u.s.value = l.a.texture; u.d.value.set(0, 1 / l.a.height); pass(blur, l.b); from = l.b; }
      last.uniforms.t.value = t; pass(last, null);
    },
  };
}

// Kıpırdamayan parçaları malzemesine göre tek nesnede toplar; ekran kartına giden çağrı azalır. keep: ayrı kalacak nesneler
// Yalnız rengi ayrı olan malzemeler tek malzemede birleşir, renk köşelere yazılır. Işıyan, saydam ve özel malzemeler olduğu gibi kalır
const alike = new Map();
function kin(m) {
  if (m.type !== 'MeshStandardMaterial' || m.emissive.getHex() || m.emissiveMap || m.transparent || m.vertexColors || m.alphaTest || Object.hasOwn(m, 'onBeforeCompile')) return m.uuid;
  return ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'].map((k) => m[k]?.uuid || '').concat(m.side, m.normalScale.x, m.normalScale.y, m.bumpScale, m.aoMapIntensity, m.envMapIntensity, m.flatShading, m.polygonOffset, Math.round(m.roughness * 5), Math.round(m.metalness * 3)).join();
}
export function bake(g, keep = [], deep = true) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), sets = new Map(), old = [];
  const walk = (o) => { if (keep.includes(o) || !o.visible) return; if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.children.length && !o.geometry.attributes.color) { const k = [kin(o.material), o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(o.geometry.attributes).sort()].join(); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); } if (deep) for (const c of o.children) walk(c); }; for (const c of g.children) walk(c);
  for (const l of sets.values()) {
    if (l.length < 2) continue; const mix = l.some((o) => o.material !== l[0].material);
    const parts = l.map((o) => {
      const q = o.geometry.clone(), m = inv.clone().multiply(o.matrixWorld); q.applyMatrix4(m); if (!q.index) q.setIndex([...Array(q.attributes.position.count).keys()]); if (m.determinant() < 0) { const a = q.index.array; for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; } q.morphAttributes = {};
      if (mix) { const n = q.attributes.position.count, c = new Float32Array(n * 3), k = o.material.color; for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); } return q;
    }), one = mergeGeometries(parts); if (!one) continue; const f = l[0]; let mat = f.material;
    if (mix) { const k = kin(mat); if (!alike.has(k)) { const w = mat.clone(); w.color.set(1, 1, 1); w.vertexColors = true; alike.set(k, w); } mat = alike.get(k); }
    const n = new THREE.Mesh(one, mat); n.castShadow = f.castShadow; n.receiveShadow = f.receiveShadow; n.renderOrder = f.renderOrder; g.add(n); old.push(...l);
  }
  for (const o of old) o.removeFromParent(); return g;
}
// Saydam ve çift yüzlü parça tek geçişte çizilir; iki geçiş her karede malzemeyi yeniden hazırlatır
export const single = (g) => g.traverse((o) => { for (const m of [o.material].flat()) if (m?.transparent) m.forceSinglePass = true; });

// Gölgeyi atan bütün parçalar tek vekilde birleşir. Vekil yalnız gölge haritasına çizilir, ekranda boş geçer
const shadeM = new THREE.MeshBasicMaterial();
export function shade(g, list) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), l = []; (list || g.children).forEach((c) => c.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.castShadow && !o.material.transparent && !o.material.alphaTest && o.material.side === THREE.FrontSide) l.push(o); })); if (l.length < 2) return null;
  const one = mergeGeometries(l.map((o) => { const q = new THREE.BufferGeometry(), s = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, m = inv.clone().multiply(o.matrixWorld); q.setAttribute('position', s.attributes.position.clone()); q.applyMatrix4(m); if (m.determinant() < 0) { const p = q.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...a); } } return q; }));
  for (const o of l) o.castShadow = false; const n = new THREE.Mesh(one, shadeM); n.castShadow = true; one.setDrawRange(0, 0); n.onBeforeShadow = () => one.setDrawRange(0, Infinity); n.onAfterShadow = () => one.setDrawRange(0, 0); g.add(n); return n;
}
