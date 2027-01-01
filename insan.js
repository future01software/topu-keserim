// İnsan modelleri ve hareket klipleri. Modeller +z'ye bakar, kemiklerin dinlenme dönüşü birimdir.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptSimplifier } from 'sade';
import * as D from './doku.js';

const LOOK = {
  a: ['player-a', 'skin-light1', 'hair-short04', 'brow-006'], b: ['player-b', 'skin-dark', null, 'brow-001'],
  c: ['player-c', 'skin-light2', 'hair-short02', 'brow-006'], k: ['keeper', 'skin-light1', 'hair-short01', 'brow-001'],
};
const models = {}, tex = {}; let ao, clips, data, bones, folds;

// Telefonda büyük resimler yarı boya iner; ekranda zaten küçük görünürler, bellek ise dört kat azalır
function half(t, max) { const m = t.image; if (!touch || m.width <= max) return t; const c = document.createElement('canvas'); c.width = max; c.height = Math.round(m.height * max / m.width); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, c.width, c.height); t.image = c; return t; }
// Takılan ya da kopan indirme yeniden denenir; yoksa açılış sonsuza dek bekler. Yeni deneme başka adresle
// istenir, çünkü tarayıcı aynı adresi asılı kalan ilk isteğin arkasında bekletir
async function inat(f, n = 3) { for (let i = 1; ; i++) { let z; try { return await Promise.race([f(i > 1 ? '?d=' + i : ''), new Promise((_, r) => { z = setTimeout(() => r(Error('indirme gecikti')), i * 7000); })]); } catch (e) { if (i >= n) throw e; } finally { clearTimeout(z); } } }
export async function load(tick) {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(), jobs = [];
  const get = (f, tur) => inat(async (d) => { const r = await fetch('assets/' + f + d); if (!r.ok) throw Error(f + ' ' + r.status); return r[tur](); });
  for (const n of ['player-a', 'player-b', 'player-c', 'keeper']) jobs.push(inat((d) => gl.loadAsync(`assets/${n}.glb${d}`)).then((g) => { models[n] = g.scene; }));
  for (const n of ['skin-light1', 'skin-light2', 'skin-dark', 'eye', 'brow-001', 'brow-006', 'hair-short01', 'hair-short02', 'hair-short04'])
    jobs.push(inat((d) => tl.loadAsync(`assets/${n}.webp${d}`)).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex[n] = half(t, n.startsWith('skin') ? 1024 : 512); }));
  jobs.push(get('kit-ao.webp', 'blob').then(createImageBitmap).then((b) => { ao = b; }));
  jobs.push(get('clips.bin', 'arrayBuffer').then((b) => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    clips = h.clips; clips.hip = h.hip; bones = h.bones; data = new Int16Array(b, 4 + n);
  }));
  let k = 0; await Promise.all(jobs.map((j) => j.then(() => tick(++k / jobs.length))));
  folds = D.weave(); folds.repeat.set(9, 9); tex['skin-kiz'] = boya(tex['skin-light1'].image); await lighten();
}
// Kadın teni: açık tenin üstüne dudak, kirpik ve hafif allık. Yerler dokudaki yüzün oranlarıdır
function boya(src) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.drawImage(src, 0, 0, N, N);
  const leke = (x, y, a, b, renk) => { g.save(); g.translate(x * N, y * N); g.scale(a * N, b * N); const f = g.createRadialGradient(0, 0, .2, 0, 0, 1); f.addColorStop(0, renk); f.addColorStop(.6, renk); f.addColorStop(1, renk.replace(/[\d.]+\)$/, '0)')); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  g.globalCompositeOperation = 'multiply'; leke(.9085, .5175, .0135, .021, 'rgba(215,90,105,.7)'); for (const y of [.458, .577]) leke(.868, y, .028, .03, 'rgba(245,165,155,.13)');
  g.lineCap = 'round'; for (const [s, y] of [[-1, .4835], [1, .5515]]) { leke(.832, y + s * .004, .011, .024, 'rgba(150,105,100,.28)'); g.strokeStyle = 'rgba(40,22,20,.7)'; g.lineWidth = .0042 * N; g.beginPath(); g.moveTo(.8375 * N, (y - s * .013) * N); g.quadraticCurveTo(.829 * N, y * N, .836 * N, (y + s * .021) * N); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Ten ve formanın iki sade hali: uzaktan bakınca ve gölge ile yansımada bunlar çizilir. Köşeler ortak, yalnız üçgen listesi değişir.
async function lighten() {
  try { await Promise.race([MeshoptSimplifier.ready, new Promise((f, r) => setTimeout(() => r(Error('sade gecikti')), 2500))]); } catch { return; }
  for (const m of Object.values(models)) m.traverse((o) => {
    const g = o.geometry; if (!g?.index || !['skin', 'kit'].includes(o.name) || g.userData.lod) return; const p = g.attributes.position, at = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
    const full = Uint32Array.from(g.index.array), all = [full]; for (const [k, e] of [[.32, .003], [.1, .012]]) all.push(MeshoptSimplifier.simplify(full, at, 3, Math.floor(full.length * k / 3) * 3, e)[0]);
    const ix = new (p.count < 65536 ? Uint16Array : Uint32Array)(all.reduce((s, l) => s + l.length, 0)); let from = 0; g.userData.lod = all.map((l) => { ix.set(l, from); from += l.length; return [from - l.length, l.length]; }); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(...g.userData.lod[0]);
  });
}
// Seçmeli saçlar oyun açıldıktan sonra iner. Değerler: doku ve dokunun ortalama parlaklığını dengeleyen çarpan
const SAC = { kisa: ['short02', 3.2], yana: ['short03', 1.7], daginik: ['short04', 3.2], gur: ['short01', 3.2], afro: ['afro01', 2.2], kut: ['bob02', 1.9], kuyruk: ['ponytail01', 1.7] }, manes = {};
let grown = null;
export const hairs = () => grown ||= Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/hair.glb').then((g) => { g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isSkinnedMesh) manes[o.name] = o; }); }), ...['afro01', 'bob02', 'ponytail01', 'short03'].map((n) => new THREE.TextureLoader().loadAsync(`assets/hair-${n}.webp`).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex['hair-' + n] = half(t, 512); }))]);
const touch = matchMedia('(pointer: coarse)').matches;

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), W = 3 + 22 * 4;
const kP = new THREE.Vector3(), kD = new THREE.Vector3(), kE = new THREE.Vector3(), kF = new THREE.Vector3(), kQ = new THREE.Quaternion(), qI = new THREE.Quaternion(), kEu = new THREE.Euler();
// Kemik matrisleri çizimden önce bir kez hesaplanıp yüklenir; çizimin ortasında yükleme telefonlarda geçişi böler
const PEOPLE = [], turnUp = THREE.Skeleton.prototype.update; let ahead = false;
export function ready(gl, scene) { scene.updateMatrixWorld(); for (const p of PEOPLE) { let o = p.g; while (o && o.visible && o !== scene) o = o.parent; if (o !== scene) continue; for (const k of p.bonesets) { turnUp.call(k); if (!k.boneTexture) k.computeBoneTexture(); gl.initTexture(k.boneTexture); } } ahead = true; scene.matrixWorldAutoUpdate = false; }
export function rest(scene) { ahead = false; scene.matrixWorldAutoUpdate = true; }
// Parçalar aynı kemiklerle oynar, yalnız sıkıştırma payları ayrıdır; pay bağlama matrisine geçince tek iskelet yeter
function unite(list) {
  const sets = []; for (const m of list) { const a = m.skeleton; let done = false; for (const k of sets) { if (k === a) { done = true; break; } if (k.bones.length !== a.bones.length || k.bones.some((b, i) => b !== a.bones[i])) continue; const gap = a.boneInverses.map((x, i) => k.boneInverses[i].clone().invert().multiply(x)); if (gap.some((g) => g.elements.some((v, i) => Math.abs(v - gap[0].elements[i]) > 1e-4))) continue; m.bind(k, gap[0].multiply(m.bindMatrix)); done = true; break; } if (!done) sets.push(a); }
  for (const k of sets) k.update = function () { if (!ahead) turnUp.call(this); }; return sets;
}
// Kadın gövdesi: erkek modelin köşeleri dinlenme duruşunda yeniden biçimlenir. İskelet, hareketler ve kıyafet dokusu ortaktır.
// Her modelin her parçası için bir kez hesaplanır
const KADIN = new WeakMap(), ara = (x, l) => { let i = 0; while (i < l.length - 2 && x > l[i + 1][0]) i++; const [a, p] = l[i], [b, q] = l[i + 1], t = Math.max(0, Math.min(1, (x - a) / (b - a))); return p + (q - p) * t * t * (3 - 2 * t); };
// Yüksekliğe göre gövdenin en ve derinlik çarpanı: kalça, bel, göğüs altı, omuz
const EN = [[.78, 1.02], [.93, 1.07], [1.1, .83], [1.27, .9], [1.42, .86], [1.5, .84]], DERIN = [[.8, 1.03], [.95, 1.08], [1.1, .86], [1.25, .92], [1.45, .86]];
function kadinla() {
  for (const m of Object.values(models)) {
    m.updateMatrixWorld(true); const yer = {}; m.traverse((o) => { if (o.isBone) yer[o.name] = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); });
    // Göz merkezleri: göz parçasının sol ve sağ yarısının ortası
    const goz = []; m.traverse((o) => { if (o.name !== 'eyes' || !o.isSkinnedMesh) return; const C = o.skeleton.bones[0].matrixWorld.clone().multiply(o.skeleton.boneInverses[0]).multiply(o.bindMatrix), v = new THREE.Vector3(), a = o.geometry.attributes.position; for (const s of [-1, 1]) { const t = new THREE.Vector3(); let n = 0; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(C); if (v.x * s > 0) { t.add(v); n++; } } goz.push(t.divideScalar(n || 1)); } });
    m.traverse((o) => {
      if (!o.isSkinnedMesh || o.name === 'hair' || KADIN.has(o.geometry)) return; const g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ad = o.skeleton.bones.map((b) => b.name), n = pa.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3);
      const C = o.skeleton.bones[0].matrixWorld.clone().multiply(o.skeleton.boneInverses[0]).multiply(o.bindMatrix), Ci = C.clone().invert(), nm = new THREE.Matrix3().setFromMatrix4(C).invert().transpose(), ni = nm.clone().invert(), p = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), f0 = new THREE.Vector3(), A = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], J = new THREE.Matrix3();
      const ince = (v, a, b, k, w) => { e.copy(b).sub(a); const t = Math.max(0, Math.min(1, d.copy(v).sub(a).dot(e) / e.lengthSq())); d.copy(a).addScaledVector(e, t); v.lerp(d, (1 - k) * w); };
      for (let i = 0; i < n; i++) {
        let kol = 0, kafa = 0, boyun = 0, bacak = 0, yan = 'L'; for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j), q = ad[si.getComponent(i, j)] || ''; if (!w) continue; if (/Arm|hand/.test(q)) { kol += w; yan = q.slice(-1); } else if (q === 'head') kafa += w; else if (q === 'neck') boyun += w; else if (/Leg|foot|toe/.test(q)) { bacak += w; yan = q.slice(-1); } }
        const govde = Math.max(0, 1 - kol - kafa - boyun - bacak), hy = yer.head.y, kumas = o.name === 'kit';
        const bicim = (v) => {
          const y = v.y, z0 = yer.chest.z, w = govde + bacak * ara(y, [[.7, 0], [.9, 1]]);
          if (w > 0) { v.x *= 1 + (ara(y, EN) - 1) * w; v.z = z0 + (v.z - z0) * (1 + (ara(y, DERIN) - 1) * w); }
          if (govde > 0) { const on = ara(v.z - z0, [[0, 0], [.07, 1]]); for (const s of [-1, 1]) v.z += govde * on * (kumas ? .042 : .034) * Math.exp(-(((v.x - s * .078) / .062) ** 2) - ((y - yer.upperChest.y + .03) / .062) ** 2); }
          if (kol > 0) { const u = yer['upperArm' + yan], f = yer['foreArm' + yan], h = yer['hand' + yan]; ince(v, u, f, kumas ? .86 : .8, kol * .5); ince(v, f, h, .84, kol * .5); }
          if (bacak > 0) { const l = yer['lowerLeg' + yan], f = yer['foot' + yan]; if (y < l.y + .1) ince(v, l, f, .88, bacak * ara(y, [[.1, 0], [.2, 1]])); }
          if (boyun > 0) { v.x *= 1 - .15 * boyun; v.z = yer.neck.z + (v.z - yer.neck.z) * (1 - .12 * boyun); }
          // Yüz: çene daralır ve kısalır, elmacık kemiği kalır
          if (kafa > 0) { const a = ara(y - hy, [[-.03, 1], [.085, 0]]) * kafa; v.x *= 1 - .17 * a; const b = ara(y - hy, [[.0, 1], [.06, 0]]) * kafa, on = ara(v.z - yer.head.z, [[.02, 0], [.09, 1]]); v.y += .010 * b * on; v.z -= .009 * b * on;
            // Göz çevresi büyür, burun incelir ve biraz geri gelir
            if (goz.length) { const gy = goz[0].y, gz = goz[0].z; for (const q of goz) { const k = .24 * kafa * on * Math.exp(-(((v.x - q.x) / .024) ** 2) - ((v.y - q.y) / .019) ** 2); v.x += (v.x - q.x) * k * .7; v.y += (v.y - q.y) * k; } const bu = kafa * on * Math.exp(-((v.x / .02) ** 2) - ((v.y - gy + .035) / .022) ** 2); v.x *= 1 - .24 * bu; v.z -= .005 * bu * ara(v.z - gz, [[0, 0], [.02, 1]]); } }
          return v;
        };
        p.fromBufferAttribute(pa, i).applyMatrix4(C); bicim(f0.copy(p)); const h = 5e-4; for (let j = 0; j < 3; j++) { A[j].copy(p); A[j].setComponent(j, p.getComponent(j) + h); bicim(A[j]).sub(f0).divideScalar(h); } J.set(A[0].x, A[1].x, A[2].x, A[0].y, A[1].y, A[2].y, A[0].z, A[1].z, A[2].z).invert().transpose();
        d.fromBufferAttribute(na, i).applyMatrix3(nm).applyMatrix3(J).applyMatrix3(ni).normalize(); N.set([d.x, d.y, d.z], i * 3); f0.applyMatrix4(Ci); P.set([f0.x, f0.y, f0.z], i * 3);
      }
      const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); q.setIndex(g.index); q.userData = g.userData; q.setDrawRange(g.drawRange.start, g.drawRange.count); KADIN.set(g, q);
    });
  }
}
// Tutuşlar. TUT: bardak gibi dik duran eşya, TABAK: avuç yukarı, HALKA: simidin kenarı
export const TUT = { L: { f: [-.5, .1, .86], n: [-.86, 0, -.5] }, R: { f: [.5, .1, .86], n: [.86, 0, -.5] } }, TABAK = { L: { f: [-.45, .05, .9], n: [0, 1, -.05] } }, HALKA = { R: { f: [.86, .5, .05], n: [.05, .02, -1] } };
// Dinlenmede a0 yönüne bakan ve ekseni b0 olan kemiği a yönüne, b eksenine çeviren dönüş
const hA = new THREE.Vector3(), hB = new THREE.Vector3(), hC = new THREE.Vector3(), hD = new THREE.Vector3(), hE = new THREE.Vector3(), hF = new THREE.Vector3(), hX = new THREE.Vector3(), hY = new THREE.Vector3(), hZ = new THREE.Vector3(), hM = new THREE.Matrix4(), hQ = new THREE.Quaternion(), qH = new THREE.Quaternion();
const axes = (q, a, b) => { hX.copy(a).normalize(); hZ.crossVectors(hX, b).normalize(); hY.crossVectors(hZ, hX); return q.setFromRotationMatrix(hM.makeBasis(hX, hY, hZ)); };
const turned = (q, a, b, a0, b0) => { axes(hQ, a0, b0).invert(); return axes(q, a, b).multiply(hQ); };
const PALM = [.085, .034], palmAt = (o, s) => o.set(s * (.1 * PALM[0] - .56 * PALM[1]), -.68 * PALM[0] - .62 * PALM[1], .73 * PALM[0] - .54 * PALM[1]);

export class Person {
  constructor(look, kit) {
    const [m, skin, hair, brow] = LOOK[look];
    this.g = new THREE.Group(); this.body = clone(models[m]); this.tilt = new THREE.Group(); this.tilt.add(this.body); this.g.add(this.tilt);
    const M = {
      skin: touch ? new THREE.MeshStandardMaterial({ map: tex[skin], roughness: .52 }) : new THREE.MeshPhysicalMaterial({ map: tex[skin], roughness: .52, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#ff9a78') }),
      kit: new THREE.MeshStandardMaterial({ map: D.kit({ ...kit, ufak: touch, skin: { 'skin-kiz': '#dfa883', 'skin-light1': '#dfa883', 'skin-light2': '#c99c78', 'skin-dark': '#5a3524' }[skin] }, ao), normalMap: folds, normalScale: new THREE.Vector2(.5, .5), roughness: .84, side: THREE.DoubleSide }),
      eyes: new THREE.MeshStandardMaterial({ map: tex.eye, roughness: .12 }),
      brows: new THREE.MeshStandardMaterial({ map: tex[brow], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      hair: hair && new THREE.MeshStandardMaterial({ map: tex[hair], alphaTest: .45, side: THREE.DoubleSide, roughness: .6 }),
    };
    // Ten değişimi; koyu: tenin rengini koyultan çarpan. Boş çağrılınca modelin kendi teni döner
    let kara = 1; this.ten = (n, koyu = 1) => { M.skin.map = tex[n || skin]; M.skin.color.setScalar(kara = koyu); this.tenN = n || skin; }; this.tenN = skin;
    this.dress = (k) => { M.kit.map.dispose(); M.kit.map = D.kit({ ...k, skin: '#' + new THREE.Color({ 'skin-kiz': '#dfa883', 'skin-light1': '#dfa883', 'skin-light2': '#c99c78', 'skin-dark': '#5a3524' }[this.tenN]).multiplyScalar(kara).getHexString() }, ao); this.pants(k.legs); };
    this.b = {};
    this.body.traverse((o) => {
      if (o.isBone) this.b[o.name] = o;
      if (o.isMesh) { o.material = M[o.name] || M.skin; o.frustumCulled = false; o.castShadow = o.name !== 'eyes' && o.name !== 'brows'; o.receiveShadow = o.castShadow; const r = o.geometry.userData.lod; if (r) { const back = () => o.geometry.setDrawRange(...r[0]); o.onBeforeRender = (a, b, c) => { const e = this.g.matrixWorld.elements, d = Math.hypot(e[12] - c.position.x, e[13] + .9 - c.position.y, e[14] - c.position.z); o.geometry.setDrawRange(...r[c.userData.sade ? 2 : d > 5.5 ? 1 : 0]); }; o.onBeforeShadow = () => o.geometry.setDrawRange(...r[2]); o.onAfterRender = o.onAfterShadow = back; } }
    });
    { const l = []; this.body.updateMatrixWorld(true); this.body.traverse((o) => { if (o.isSkinnedMesh) l.push(o); }); this.bonesets = unite(l); PEOPLE.push(this); }
    this.list = bones.map((n) => this.b[n]); this.scale = this.b.hips.position.y / clips.hip; this.pants(kit.legs);
  }
  // Kadın ya da erkek gövdesi; omuz eklemleri de daralır, el ve ayak ufalır
  kadin(v) {
    v = !!v; if (v === !!this.disi) return this; this.disi = v; if (!this.erkek) { kadinla(); this.erkek = []; this.body.traverse((o) => { if (o.isSkinnedMesh && KADIN.has(o.geometry)) this.erkek.push([o, o.geometry]); }); this.omuz = this.b.upperArmL.position.x; }
    for (const [o, g] of this.erkek) o.geometry = v ? KADIN.get(g) : g; this.b.upperArmL.position.x = this.omuz * (v ? .84 : 1); this.b.upperArmR.position.x = -this.b.upperArmL.position.x; for (const S of ['L', 'R']) { this.b['hand' + S].scale.setScalar(v ? .88 : 1); this.b['foot' + S].scale.setScalar(v ? .92 : 1); } return this;
  }
  // Kel: bütün saçlar gizlenir. kendi: modelin ilk saçına döner
  kel(kendi) { this.body.traverse((o) => { if (o.name === 'hair') o.visible = !!kendi; }); if (this.maneO) this.maneO.visible = false; this.maneN = ''; }
  // Saçı değiştirir; saçlar inmediyse eldeki kalır
  mane(style, color) {
    const [n, gain] = SAC[style] || SAC.kisa, src = manes[n]; if (!src) return false;
    if (!this.maneM) { const m = this.maneM = new THREE.MeshStandardMaterial({ alphaTest: .45, side: THREE.DoubleSide, roughness: .62 }), u = m.userData.gain = { value: 1 }; m.onBeforeCompile = (s) => { s.uniforms.gain = u; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float gain;').replace('#include <map_fragment>', 'vec4 hc=texture2D(map,vMapUv);diffuseColor.rgb*=min(1.7,.12+dot(hc.rgb,vec3(.3,.6,.1))*gain);diffuseColor.a*=hc.a;'); }; m.customProgramCacheKey = () => 'sac'; }
    this.maneM.map = tex['hair-' + n]; this.maneM.userData.gain.value = gain; this.maneM.color.set(color); if (this.maneN === n) return true; this.maneN = n;
    this.body.traverse((o) => { if (o.name === 'hair') o.visible = false; }); this.maneO?.removeFromParent();
    let skin; this.body.traverse((o) => { if (o.isSkinnedMesh && o.name === 'skin') skin = o; }); const o = this.maneO = new THREE.SkinnedMesh(src.geometry, this.maneM); o.position.copy(src.position); o.quaternion.copy(src.quaternion); o.scale.copy(src.scale); o.frustumCulled = false; o.castShadow = o.receiveShadow = true;
    o.bind(new THREE.Skeleton(src.skeleton.bones.map((b) => this.b[b.name]), src.skeleton.boneInverses), src.bindMatrix); skin.parent.add(o); this.bonesets = [...new Set([...this.bonesets, ...unite([skin, o])])]; return true;
  }
  // Uzun pantolon: şortun altında kalan dizi ve baldırı örten paça. Rengi yoksa gizlenir
  pants(color) {
    if (!color) { this.leg?.forEach((o) => { o.visible = false; }); return; }
    if (!this.leg) { const m = new THREE.MeshStandardMaterial({ roughness: .9 }); this.leg = []; const dn = new THREE.Vector3(0, -1, 0);
      const tube = (bone, to, a, b, r0, r1, back) => { const d = to.clone(), l = d.length(), o = new THREE.Mesh(new THREE.LatheGeometry([[r1, -.5], [(r0 + r1) / 2 + .006, -.05], [r0 + .008, .25], [r0, .5]].map(([x, y]) => new THREE.Vector2(x, y * l * (b - a))), 20), m); o.position.copy(d).multiplyScalar((a + b) / 2); o.position.z -= back; o.quaternion.setFromUnitVectors(dn, d.normalize()); bone.add(o); this.leg.push(o); };
      for (const S of ['L', 'R']) { const U = this.b['upperLeg' + S], Lo = this.b['lowerLeg' + S], F = this.b['foot' + S]; tube(U, Lo.position, .52, 1.0, .098, .083, .006); tube(Lo, F.position, 0, .94, .082, .070, .014); const k = new THREE.Mesh(new THREE.SphereGeometry(.081, 18, 12), m); k.position.z = -.008; Lo.add(k); this.leg.push(k); } for (const o of this.leg) { o.castShadow = o.receiveShadow = true; } m.side = THREE.DoubleSide; this.legM = m; }
    this.legM.color.set(color); for (const o of this.leg) o.visible = true;
  }
  // Klibin verilen karesini duruşa yazar. w: önceki duruşla karışım. still: kök yerinde kalır
  pose(name, frame, { w = 1, still = false } = {}) {
    const c = clips[name], f = Math.max(0, Math.min(c.frames - 1.001, frame)), a = (c.offset + Math.floor(f)) * W, b = a + (f + 1 < c.frames ? W : 0), t = f % 1, s = this.scale / 1000;
    v1.fromArray(data, a).lerp(v2.fromArray(data, b), t).multiplyScalar(s); if (still) v1.x = v1.z = 0;
    this.b.hips.position.lerp(v1, w);
    for (let i = 0; i < 22; i++) { q1.fromArray(data, a + 3 + i * 4).normalize(); q2.fromArray(data, b + 3 + i * 4).normalize(); q1.slerp(q2, t); this.list[i].quaternion.slerp(q1, w); }
    return this;
  }
  // Duruşu sağ sol aynalar: sağ ayakla vuran klip sol ayakla vurur. Kemiklerin dinlenme dönüşü sıfır olduğu için
  // yerel dönüşü aynalamak yeter; gövde aynalanmadığından sırttaki yazı düz kalır
  mirror() {
    const flip = (q) => q.set(q.x, -q.y, -q.z, q.w); this.b.hips.position.x *= -1;
    for (const o of this.list) { const n = o.name, e = n.slice(-1), t = e === 'L' && this.b[n.slice(0, -1) + 'R']; if (t) { q1.copy(o.quaternion); flip(o.quaternion.copy(t.quaternion)); flip(t.quaternion.copy(q1)); } else if (e !== 'R') flip(o.quaternion); }
    return this;
  }
  loop(name, time, o) { return this.pose(name, (time * 60) % (clips[name].frames - 1), o); }
  // Kemiği modele göre verilen yöne çevirir (kol ve bacak uzatmak için)
  aim(bone, child, x, y, z, w = 1) {
    const o = this.b[bone]; q1.identity(); for (let p = o.parent; p && p.isBone; p = p.parent) q1.premultiply(p.quaternion);
    v1.set(x, y, z).normalize().applyQuaternion(q1.invert()); q2.setFromUnitVectors(v2.copy(this.b[child].position).normalize(), v1); o.quaternion.slerp(q2, w); return this;
  }
  // Başı modele göre verilen yöne çevirir. yaw: yan, nod: aşağı
  face(yaw = 0, nod = 0, w = 1) { for (const [n, k] of [['neck', .5], ['head', 1]]) { const o = this.b[n]; q1.identity(); for (let p = o.parent; p && p.isBone; p = p.parent) q1.premultiply(p.quaternion); q2.setFromEuler(new THREE.Euler(nod * k, yaw * k, 0, 'YXZ')); o.quaternion.slerp(q1.invert().multiply(q2), w * (n === 'neck' ? .6 : 1)); } return this; }
  arms(ux, uy, uz, fx, fy, fz, w = 1) { for (const [S, s] of [['L', 1], ['R', -1]]) this.aim('upperArm' + S, 'foreArm' + S, ux * s, uy, uz, w).aim('foreArm' + S, 'hand' + S, fx * s, fy, fz, w); return this; }
  // Gövdeyi kalçadan tutar: kalça grubun içinde verilen noktaya gelir, gövde q kadar döner
  hold(x, y, z, q) { this.body.position.copy(this.b.hips.position).negate(); this.tilt.position.set(x, y, z); this.tilt.quaternion.copy(q); return this; }
  // Kemiğin grup içindeki yeri (kP) ve üstünün dönüşü (kQ)
  joint(bone) { const c = []; for (let p = this.b[bone]; p && p.isBone; p = p.parent) c.unshift(p); kQ.copy(this.tilt.quaternion); kP.copy(this.body.position).applyQuaternion(kQ).add(this.tilt.position); for (const p of c) { kP.add(v1.copy(p.position).applyQuaternion(kQ)); if (p !== this.b[bone]) kQ.multiply(p.quaternion); } }
  get jp() { return kP; }
  // İki kemikli uzuv: ucu (x,y,z) noktasına götürür, dirsek ya da diz (px,py,pz) yönüne kırılır. Eklem menteşe gibi bükülür:
  // iki kemik de aynı düzlemde kalır, kendi ekseninde burulmaz
  reach(up, lo, end, x, y, z, px, py, pz) {
    const U = this.b[up], Lo = this.b[lo], E = this.b[end], l1 = Lo.position.length(), l2 = E.position.length(); this.joint(up);
    kD.set(x, y, z).sub(kP); const d = Math.max(Math.abs(l1 - l2) + .02, Math.min(l1 + l2 - .004, kD.length())); kD.normalize(); const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    kE.set(px, py, pz).addScaledVector(kD, -kD.x * px - kD.y * py - kD.z * pz).normalize(); hA.crossVectors(kE, kD).normalize(); kE.multiplyScalar(h).addScaledVector(kD, a); kF.copy(kD).multiplyScalar(d).sub(kE);
    if (up[5] === 'A') hB.crossVectors(Lo.position, E.position).normalize(); else hB.set(1, 0, 0);
    turned(q2, kE, hA, Lo.position, hB); U.quaternion.copy(q1.copy(kQ).invert()).multiply(q2);
    // Omuz sınırlı burulur, artanı dirsek alır; yoksa omuzdaki ten tişörtten taşar
    if (up[5] === 'A') { hD.copy(Lo.position).normalize(); hQ.setFromUnitVectors(hD, hX.copy(kE).normalize().applyQuaternion(q1)); q2.copy(hQ).invert().multiply(U.quaternion); let a = 2 * Math.atan2(q2.x * hD.x + q2.y * hD.y + q2.z * hD.z, q2.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; U.quaternion.copy(hQ).multiply(q1.setFromAxisAngle(hD, Math.max(-.6, Math.min(.6, a * .6)))); }
    kQ.multiply(U.quaternion);
    turned(q2, kF, hA, E.position, hB); Lo.quaternion.copy(q1.copy(kQ).invert()).multiply(q2); kQ.copy(q2); return this;
  }
  // Ayak: bilek noktaya gider, taban w kadar yere paralel kalır
  foot(S, x, y, z, w = 1, pitch = 0, out = 0) { this.reach('upperLeg' + S, 'lowerLeg' + S, 'foot' + S, x, y, z, S === 'L' ? .15 : -.15, .1, 1); q2.setFromEuler(kEu.set(pitch, out, 0, 'YXZ')); this.b['foot' + S].quaternion.identity().slerp(q1.copy(kQ).invert().multiply(q2), w); return this; }
// El: bilek noktaya gider, omuz kolla birlikte kalkar. grip verilirse nokta bileğin değil avucun yeridir:
  // f parmakların, n avuç içinin baktığı yöndür. Dönüşün yarısını ön kol üstlenir, bilek en çok 55 derece kırılır
  hand(S, x, y, z, px, py, pz, grip) {
    const s = S === 'L' ? 1 : -1, H = this.b['hand' + S], Sh = this.b['shoulder' + S];
    if (grip) { turned(qH, hC.fromArray(grip.f), hD.fromArray(grip.n), hE.set(s * .1, -.68, .73), hF.set(-s * .56, -.62, -.54)); palmAt(hC, s).applyQuaternion(qH); x -= hC.x; y -= hC.y; z -= hC.z; }
    Sh.quaternion.identity(); this.joint('upperArm' + S); hC.set(x, y, z).sub(kP).normalize(); this.joint(Sh.name); hC.applyQuaternion(q1.copy(kQ).invert());
    Sh.quaternion.setFromEuler(kEu.set(0, -s * .22 * Math.max(-.3, hC.z), s * (.04 + .34 * Math.max(-.1, hC.y)), 'YXZ'));
    this.reach('upperArm' + S, 'foreArm' + S, 'hand' + S, x, y, z, px, py, pz); H.quaternion.identity(); if (!grip) return this;
    const F = this.b['foreArm' + S]; q2.copy(kQ).invert().multiply(qH); hD.copy(H.position).normalize(); let a = 2 * Math.atan2(q2.x * hD.x + q2.y * hD.y + q2.z * hD.z, q2.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI;
    a = Math.max(-1.9, Math.min(1.9, a)) * .5; q1.setFromAxisAngle(hD, a); F.quaternion.multiply(q1); kQ.multiply(q1); q2.copy(kQ).invert().multiply(qH); const w = 2 * Math.acos(Math.min(1, Math.abs(q2.w))); H.quaternion.identity().slerp(q2, w > 1.15 ? 1.15 / w : 1); return this;
  }
  // Avucun içi: elde duran eşyanın yeri (jp), elin dönüşü (jq)
  palm(S) { const H = this.b['hand' + S]; this.joint('hand' + S); kQ.multiply(H.quaternion); kP.add(palmAt(v1, S === 'L' ? 1 : -1).applyQuaternion(kQ)); return kP; }
  get jq() { return kQ; }
  // s: yürünen yol (m), w: 0 durur 1 yürür. Basan ayak yerde kaymaz.
  walk(s, w) { const H = this.b.hips.position.y - .035 * w; this.hold(0, H + Math.cos(s / 1.3 * 12.566) * .016 * w, 0, qI.setFromEuler(kEu.set(.07 * w, 0, 0, 'YXZ'))); for (const [S, o, k] of [['L', 0, 1], ['R', .5, -1]]) { const f = (((s / 1.3 + o) % 1) + 1) % 1, a = f < .6 ? 0 : (f - .6) / .4, z = f < .6 ? .39 - f * 1.3 : -.39 + (a * a * (3 - 2 * a)) * .78; this.foot(S, k * .11, .088 + Math.sin(a * Math.PI) * .12 * w, z * w, 1, (f > .48 && f < .6 ? (f - .48) * 4 : a ? (.48 - a * .95) : 0) * w); } return this; }
  // Koşu: ayak basınca yerde kalır, havada diz öne çekilir
  run(s, lean = .2, bank = 0) { const c = s / 2.3, H = this.b.hips.position.y - .06; this.hold(0, H + Math.abs(Math.sin(c * 6.2832)) * .06, 0, qI.setFromEuler(kEu.set(lean, 0, bank, 'YXZ')));
    for (const [S, o, k] of [['L', 0, 1], ['R', .5, -1]]) { const f = (((c + o) % 1) + 1) % 1, st = f < .36, a = st ? 0 : (f - .36) / .64, z = st ? .41 - f * 2.3 : -.42 + a * a * (3 - 2 * a) * .84, y = .09 + (st ? 0 : Math.sin(a * Math.PI) * .30 + Math.max(0, .5 - a) * .22); this.foot(S, k * .09, y, z, 1, st ? 0 : (1 - a) * .9); const g = Math.cos((c + o) * 6.2832); this.hand(S, k * .27, 1.02 - g * .08, .18 - g * .34, k * .6, -.3, -1); } return this; }
  // Gövdeyle birlikte dönen nokta (kalçaya göre)
  rel(x, y, z) { return new THREE.Vector3(x, y, z).applyQuaternion(this.tilt.quaternion).add(this.tilt.position); }
  at(x, y, z, yaw) { this.g.position.set(x, y, z); this.g.rotation.y = yaw; return this; }
}
