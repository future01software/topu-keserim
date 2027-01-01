// İnsan modelleri ve hareket klipleri. Modeller +z'ye bakar, kemiklerin dinlenme dönüşü birimdir.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptSimplifier } from 'sade';
import * as D from './doku.js';

// Gövdeler Quaternius'un iki çizgi film modelidir; kişiler saç, ten ve boyla ayrılır. sac: saç modeli, renk: saç rengi, ton: tenin çarpanı
const LOOK = {
  a: { g: 'oglan', renk: '#3a2418' }, b: { g: 'oglan', renk: '#17120f', ton: '#80584a' }, c: { g: 'oglan', renk: '#5a3a24' }, k: { g: 'oglan', renk: '#2a2526' },
  d: { g: 'kiz', renk: '#2a2022' }, e: { g: 'kiz', renk: '#17120f', ton: '#80584a' }, f: { g: 'kiz', renk: '#7a3b22' }, g: { g: 'oglan', renk: '#b9b4ac' },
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
  for (const n of ['kiz', 'oglan']) jobs.push(inat((d) => gl.loadAsync(`assets/${n}.glb${d}`)).then((g) => { models[n] = g.scene; }));
  for (const n of ['kiz-ten', 'oglan-ten', 'goz', 'kiz-kabart', 'oglan-kabart', 'kiz-sackabart', 'oglan-sackabart'])
    jobs.push(inat((d) => tl.loadAsync(`assets/${n}.webp${d}`)).then((t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!n.endsWith('kabart')) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex[n] = half(t, 512 * (n.endsWith('-ten') ? 2 : 1)); }));
  jobs.push(get('kit-ao.webp', 'blob').then(createImageBitmap).then((b) => { ao = b; }));
  jobs.push(get('clips.bin', 'arrayBuffer').then((b) => {
    const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    clips = h.clips; clips.hip = h.hip; bones = h.bones; data = new Int16Array(b, 4 + n);
  }));
  let k = 0; await Promise.all(jobs.map((j) => j.then(() => tick(++k / jobs.length))));
  folds = D.weave(); folds.repeat.set(9, 9); await lighten();
}
// Ten ve formanın iki sade hali: uzaktan bakınca ve gölge ile yansımada bunlar çizilir. Köşeler ortak, yalnız üçgen listesi değişir.
async function lighten() {
  try { await Promise.race([MeshoptSimplifier.ready, new Promise((f, r) => setTimeout(() => r(Error('sade gecikti')), 2500))]); } catch { return; }
  for (const m of Object.values(models)) m.traverse((o) => {
    const g = o.geometry; if (!g?.index || !['skin', 'kit', 'skink', 'kitk', 'hair', 'brows', 'eyes'].includes(o.name) || g.userData.lod) return; const p = g.attributes.position, at = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
    const full = Uint32Array.from(g.index.array), all = [full]; for (const [k, e] of [[.32, .003], [.1, .012]]) all.push(MeshoptSimplifier.simplify(full, at, 3, Math.floor(full.length * k / 3) * 3, e)[0]);
    const ix = new (p.count < 65536 ? Uint16Array : Uint32Array)(all.reduce((s, l) => s + l.length, 0)); let from = 0; g.userData.lod = all.map((l) => { ix.set(l, from); from += l.length; return [from - l.length, l.length]; }); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(...g.userData.lod[0]);
  });
}
// Seçmeli saçlar oyun açıldıktan sonra iner. Değerler: doku ve dokunun ortalama parlaklığını dengeleyen çarpan
const SAC = { kisa: ['short02', 3.2], yana: ['short03', 1.7], daginik: ['short04', 3.2], gur: ['short01', 3.2], afro: ['afro01', 2.2], kut: ['bob02', 1.9], kuyruk: ['ponytail01', 1.7] }, manes = {};
let grown = null;
export const hairs = () => grown ||= Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/hair.glb').then((g) => { g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isSkinnedMesh) manes[o.name] = o; }); }), ...['afro01', 'bob02', 'ponytail01', 'short01', 'short02', 'short03', 'short04'].map((n) => new THREE.TextureLoader().loadAsync(`assets/hair-${n}.webp`).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex['hair-' + n] = half(t, 512); }))]);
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
// Tutuşlar. TUT: bardak gibi dik duran eşya, TABAK: avuç yukarı, HALKA: simidin kenarı
export const TUT = { L: { f: [-.5, .1, .86], n: [-.86, 0, -.5] }, R: { f: [.5, .1, .86], n: [.86, 0, -.5] } }, TABAK = { L: { f: [-.45, .05, .9], n: [0, 1, -.05] } }, HALKA = { R: { f: [.86, .5, .05], n: [.05, .02, -1] } };
// Dinlenmede a0 yönüne bakan ve ekseni b0 olan kemiği a yönüne, b eksenine çeviren dönüş
const hA = new THREE.Vector3(), hB = new THREE.Vector3(), hC = new THREE.Vector3(), hD = new THREE.Vector3(), hE = new THREE.Vector3(), hF = new THREE.Vector3(), hX = new THREE.Vector3(), hY = new THREE.Vector3(), hZ = new THREE.Vector3(), hM = new THREE.Matrix4(), hQ = new THREE.Quaternion(), qH = new THREE.Quaternion();
const axes = (q, a, b) => { hX.copy(a).normalize(); hZ.crossVectors(hX, b).normalize(); hY.crossVectors(hZ, hX); return q.setFromRotationMatrix(hM.makeBasis(hX, hY, hZ)); };
const turned = (q, a, b, a0, b0) => { axes(hQ, a0, b0).invert(); return axes(q, a, b).multiply(hQ); };
const PALM = [.085, .034], palmAt = (o, s) => o.set(s * (.1 * PALM[0] - .56 * PALM[1]), -.68 * PALM[0] - .62 * PALM[1], .73 * PALM[0] - .54 * PALM[1]);

export class Person {
  constructor(look, kit) {
    const l = LOOK[look]; this.g = new THREE.Group(); this.tilt = new THREE.Group(); this.g.add(this.tilt); this.kaleci = look === 'k'; this.govdeler = {}; this.ufak = touch && !(look === 'k' || look === 'c');
    this.kitM = new THREE.MeshStandardMaterial({ normalMap: folds, normalScale: new THREE.Vector2(.5, .5), roughness: .84, side: THREE.DoubleSide });
    this.govde(l.g, l.renk, l.ton); this.dress(kit);
  }
  // Kıyafeti giydirir. sleeve 'ten' ise kollar çıplak görünür
  dress(k) { this.kitM.map?.dispose(); this.kitM.map = D.kit({ ...k, skin: this.ton, sleeve: k.sleeve === 'ten' ? this.ton : k.sleeve }, ao); this.pants(k.legs); }
  // Gövdeyi bağlar: kemikler, malzemeler, uzaklığa göre sadeleşme
  kur(M) {
    this.b = {};
    this.body.traverse((o) => {
      if (o.isBone) this.b[o.name] = o;
      if (o.isMesh) { o.material = M[o.name]; o.frustumCulled = false; o.castShadow = o.name !== 'eyes' && o.name !== 'brows'; o.receiveShadow = o.castShadow; const r = o.geometry.userData.lod; if (r) { const back = () => o.geometry.setDrawRange(...r[0]); o.onBeforeRender = (a, b, c) => { const e = this.g.matrixWorld.elements, d = Math.hypot(e[12] - c.position.x, e[13] + .9 - c.position.y, e[14] - c.position.z); o.geometry.setDrawRange(...r[c.userData.sade ? 2 : d > 5.5 ? 1 : 0]); }; o.onBeforeShadow = () => o.geometry.setDrawRange(...r[2]); o.onAfterRender = o.onAfterShadow = back; } }
    });
    { const l = []; this.body.updateMatrixWorld(true); this.body.traverse((o) => { if (o.isSkinnedMesh) l.push(o); }); this.bonesets = unite(l); PEOPLE.push(this); }
    this.list = bones.map((n) => this.b[n]); this.scale = this.b.hips.position.y / clips.hip;
  }
  // Gövdeyi seçer: kiz ya da oglan. renk: saç ve kaş rengi, ton: tenin rengini çarpan
  govde(ad, renk, ton = '#ffffff') {
    const A = ['body', 'b', 'bonesets', 'list', 'scale', 'leg', 'legM', 'maneO', 'maneN', 'maneM'];
    if (ad !== this.govdeN) {
      const eski = this.govdeler[this.govdeN]; if (eski) { for (const k of A) eski[k] = this[k]; this.body.removeFromParent(); } let y = this.govdeler[ad];
      if (!y) {
        y = this.govdeler[ad] = {}; this.body = clone(models[ad]); const at = []; this.body.traverse((o) => { if (!o.isMesh) return; const k = o.name.endsWith('k'); if (/^(skin|kit)/.test(o.name) && k !== this.kaleci) at.push(o); else if (k) o.name = o.name.slice(0, -1); }); for (const o of at) o.removeFromParent();
        const ks = new THREE.Vector2(.8, .8); y.M = { kit: this.kitM, skin: new THREE.MeshStandardMaterial({ map: tex[ad + '-ten'], normalMap: tex[ad + '-kabart'], normalScale: ks, roughness: .58 }), eyes: new THREE.MeshStandardMaterial({ map: tex.goz, roughness: .15 }), hair: new THREE.MeshStandardMaterial({ normalMap: tex[ad + '-sackabart'], normalScale: ks, roughness: .5, side: THREE.DoubleSide }), brows: new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }) };
        this.leg = this.legM = this.maneO = this.maneN = this.maneM = undefined; this.tilt.add(this.body); this.kur(y.M); for (const k of A) y[k] = this[k];
      }
      for (const k of A) this[k] = y[k]; this.tilt.add(this.body); this.govdeN = ad;
    }
    const m = this.govdeler[ad].M; m.hair.color.set(renk); m.brows.color.set(renk).multiplyScalar(.45); m.skin.color.set(ton).multiplyScalar(1.5); this.ton = '#' + new THREE.Color('#c58d68').multiply(m.skin.color).getHexString(); return this;
  }
  // Kel: bütün saçlar gizlenir. kendi: modelin kendi saçına döner
  kel(kendi) { this.body.traverse((o) => { if (o.name === 'hair') o.visible = !!kendi; }); if (this.maneO) this.maneO.visible = false; this.maneN = ''; }
  // Saçı değiştirir; saçlar inmediyse eldeki kalır
  mane(style, color) {
    const [n, gain] = SAC[style] || SAC.kisa, src = manes[n]; if (!src) return false;
    if (!this.maneM) { const m = this.maneM = new THREE.MeshStandardMaterial({ alphaTest: .45, side: THREE.DoubleSide, roughness: .62 }), u = m.userData.gain = { value: 1 }; m.onBeforeCompile = (s) => { s.uniforms.gain = u; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float gain;').replace('#include <map_fragment>', 'vec4 hc=texture2D(map,vMapUv);diffuseColor.rgb*=min(1.7,.12+dot(hc.rgb,vec3(.3,.6,.1))*gain);diffuseColor.a*=hc.a;'); }; m.customProgramCacheKey = () => 'sac'; }
    this.maneM.map = tex['hair-' + n]; this.maneM.userData.gain.value = gain; this.maneM.color.set(color); if (this.maneN === n) return true; this.maneN = n;
    this.body.traverse((o) => { if (o.name === 'hair') o.visible = false; }); this.maneO?.removeFromParent();
    let skin; this.body.traverse((o) => { if (o.isSkinnedMesh && o.name === 'skin') skin = o; }); const o = this.maneO = new THREE.SkinnedMesh(src.geometry, this.maneM); o.position.copy(src.position); o.quaternion.copy(src.quaternion); o.scale.copy(src.scale); o.frustumCulled = false; o.castShadow = o.receiveShadow = true;
    // Saçlar başka bir kafaya göre çizilmiştir: biraz küçültülüp geri alınır, bütünüyle baş kemiğine bağlanır
    const hi = src.skeleton.bones.findIndex((b) => b.name === 'head'), uy = new THREE.Matrix4().makeScale(.97, 1, .95).setPosition(0, .003, -.006).multiply(src.skeleton.boneInverses[hi]);
    o.bind(new THREE.Skeleton(src.skeleton.bones.map(() => this.b.head), src.skeleton.boneInverses.map(() => uy.clone())), src.bindMatrix); skin.parent.add(o); this.bonesets = [...new Set([...this.bonesets, ...unite([skin, o])])]; return true;
  }
  // Uzun pantolon: şortun altında kalan dizi ve baldırı örten paça. Rengi yoksa gizlenir
  pants(color) {
    if (!color) { this.leg?.forEach((o) => { o.visible = false; }); return; }
    if (!this.leg) { const m = new THREE.MeshStandardMaterial({ roughness: .9 }); this.leg = []; const dn = new THREE.Vector3(0, -1, 0);
      const ka = this.govdeN === 'kiz' ? 1.08 : 1.12, tube = (bone, to, a, b, r0, r1, back) => { r0 *= ka; r1 *= ka; const d = to.clone(), l = d.length(), o = new THREE.Mesh(new THREE.LatheGeometry([[r1, -.5], [(r0 + r1) / 2 + .006, -.05], [r0 + .008, .25], [r0, .5]].map(([x, y]) => new THREE.Vector2(x, y * l * (b - a))), 20), m); o.position.copy(d).multiplyScalar((a + b) / 2); o.position.z -= back; o.quaternion.setFromUnitVectors(dn, d.normalize()); bone.add(o); this.leg.push(o); };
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
