// Oynanan yerler: sokak, okul bahçesi, yağmurlu sokak, halı saha, semt sahası.
// Işık sayısı hiç değişmez, yalnız rengi ve gücü değişir; böylece yer değişince takılma olmaz.
import * as THREE from 'three';
import { bake, shade } from './cizim.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as D from './doku.js';

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, rx = 0, ry = rx) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; };
const FONT = '"Saira Condensed","Arial Narrow",sans-serif';

export const PLACES = { sokak: 'Bizim sokak', okul: 'Okul bahçesi', yagmur: 'Yağmurlu sokak', hali: 'Halı saha', semt: 'Semt sahası' };
// lamp: sokak lambası [renk, güç, yükseklik], flood: kapı ışığı, key: ay ya da güneş
const MOOD = {
  sokak: { sky: 0, fog: ['#c98f78', .0085], hemi: ['#b9c4e4', '#8a6a55', 2.3], key: ['#ffc08c', 4.2], lamp: ['#ffb163', 70, 5.6], flood: ['#ffe2b8', 45], glass: .7, env: 1.15, exp: 1.2, zemin: [1.02, .95, .92] },
  okul: { sky: 1, fog: ['#d9b896', .0075], hemi: ['#bcd0ee', '#8a7358', 1.25], key: ['#ffd9a0', 3.1], lamp: ['#ffb163', 0, 5.6], flood: ['#ffe2b8', 14], glass: .22, env: .62, exp: .92 },
  yagmur: { sky: 2, fog: ['#161a26', .021], hemi: ['#7f92c4', '#2a2c3a', 1.1], key: ['#8fa4d8', .55], lamp: ['#ffc48c', 150, 5.6], flood: ['#ffe2b8', 95], glass: 1.1, env: 1.0, exp: 1.5 },
  semt: { sky: 4, fog: ['#b9d3ee', .0045], hemi: ['#cfe2ff', '#5d7a3c', 1.5], key: ['#fff1d6', 3.7], lamp: ['#ffffff', 0, 8.6], flood: ['#ffffff', 0], glass: .2, env: .7, exp: .95 },
  hali: { sky: 3, fog: ['#10151d', .009], hemi: ['#a9bcd8', '#2c4a30', 1.0], key: ['#dfe9ff', 1.3], lamp: ['#e9f1ff', 330, 8.6], flood: ['#eef4ff', 90], glass: 1.0, env: .8, exp: 1.2 },
};

export function venues(scene, S, SIM, low) {
  const { M, std, T } = S, { bag, rot, facade, pane } = S.make, r = SIM.rng(505), G = { okul: new THREE.Group(), hali: new THREE.Group(), semt: new THREE.Group() }, far = { okul: new THREE.Group(), hali: new THREE.Group(), semt: new THREE.Group() };
  scene.add(G.okul, G.hali, G.semt); S.end.add(far.okul, far.hali, far.semt);
  const mesh = (p, g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; p.add(o); return o; };
  const flat = (p, w, l, m, y, z) => { const o = mesh(p, new THREE.PlaneGeometry(w, l), m, 0, y, z, false); o.rotation.x = -Math.PI / 2; return o; };
  const merged = (p, list, m) => mesh(p, mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g)), m);

  const net = (w, h, col = '#2f6b45') => { const [c, x] = canvas(64); x.strokeStyle = col; x.lineWidth = 6; x.beginPath(); x.moveTo(0, 32); x.lineTo(32, 0); x.lineTo(64, 32); x.lineTo(32, 64); x.closePath(); x.stroke(); return std({ map: tex(c, w / .16, h / .16), transparent: true, opacity: .8, side: THREE.DoubleSide, roughness: .7, depthWrite: false }); };
  // Direkli, ağlı kale. band: varsa ikinci renk şerit olur (hentbol kalesi). dep: ağın derinliği
  const frameGoal = (col, band, dep) => {
    const g = new THREE.Group(), [c, x] = canvas(16, 256); x.fillStyle = col; x.fillRect(0, 0, 16, 256); if (band) { x.fillStyle = band; for (let i = 0; i < 4; i++) x.fillRect(0, i * 64, 16, 32); }
    const mt = (l) => std({ map: tex(c, 1, l / 1.6), roughness: .4, emissive: col, emissiveIntensity: .06 }), rad = band ? .065 : .06, post = (x, y, l, rz) => { const o = mesh(g, band ? new THREE.BoxGeometry(rad * 2, l, rad * 2) : new THREE.CylinderGeometry(rad, rad, l, 14), mt(l), x, y, -.2); o.rotation.z = rz; };
    for (const s of [-1, 1]) post(s * 2.56, 1.25, 2.5, 0); post(0, 2.56, 5.22, Math.PI / 2); const w = '#ffffff', ip = (a, b) => { const m = net(a, b, w); m.emissive = new THREE.Color('#fff'); m.emissiveMap = m.map; m.emissiveIntensity = .28; m.opacity = .95; return m; }, low = Math.hypot(dep * .45, 2.5), bk = g.ag = mesh(g, new THREE.PlaneGeometry(5.1, low, 22, 12), ip(5.1, low), 0, 1.25, -.2 + dep * .775, false); bk.rotation.x = -Math.atan2(dep * .45, 2.5); bk.home = bk.geometry.attributes.position.array.slice(); bk.yari = low / 2 + .02;
    const top = mesh(g, new THREE.PlaneGeometry(5.1, dep * .55, 22, 3), ip(5.1, dep * .55), 0, 2.5, -.2 + dep * .275, false); top.rotation.x = Math.PI / 2; g.yan = [top]; for (const s of [-1, 1]) { const q = mesh(g, new THREE.PlaneGeometry(dep, 2.5, 4, 12), ip(dep, 2.5), s * 2.55, 1.25, -.2 + dep / 2, false); q.rotation.y = Math.PI / 2; g.yan.push(q); } g.visible = false; return g;
  };
  /* ---------- Okul bahçesi ---------- */
  {
    const g = G.okul, wide = std({ ...T.asphalt, color: new THREE.Color(3.1, 2.95, 2.7), roughness: 1 }); for (const k of ['map', 'normalMap', 'roughnessMap']) { wide[k] = wide[k].clone(); wide[k].repeat.set(60 / 3.2, 90 / 3.2); } flat(g, 60, 90, wide, -.004, 8);
    // Yer çizgileri: saha çizgisi, orta yuvarlak, seksek
    { const [c, x] = canvas(512, 2048), q = SIM.rng(3), m = (v) => v * 512 / 9.2, line = (col, w, f) => { x.strokeStyle = col; x.lineWidth = m(w); x.beginPath(); f(); x.stroke(); }; const Z = (z) => 2048 - m(z);
      line('#e9e4d6', .07, () => x.rect(m(.35), Z(35.5), m(8.5), m(34.6))); line('#e9e4d6', .07, () => { x.moveTo(m(.35), Z(12)); x.lineTo(m(8.85), Z(12)); }); line('#e0b23c', .08, () => x.arc(m(4.6), Z(12), m(1.7), 0, 7)); line('#c9574a', .07, () => { x.rect(m(1.5), Z(27), m(6.2), m(5)); });
      x.font = `800 ${m(.5)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; [[0, 0], [1, 0], [2, -.5], [2, .5], [3, 0], [4, -.5], [4, .5], [5, 0]].forEach(([a, b], i) => { const u = m(7.4 + b * .72), v = Z(5.2 + a * .72); x.strokeStyle = x.fillStyle = ['#e9e4d6', '#e0b23c', '#7fb0d6'][i % 3]; x.lineWidth = m(.05); x.strokeRect(u - m(.33), v - m(.33), m(.66), m(.66)); x.fillText(i + 1, u, v + 3); });
      x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(0,0,0,${q() * .8})`; x.fillRect(q() * 512, q() * 2048, 1 + q() * 4, 1 + q() * 4); }
      flat(g, 9.2, 36.8, std({ map: tex(c), transparent: true, roughness: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), .002, 17.6); }
    // Alçak duvar ve demir parmaklık
    const cream = std({ ...T.plaster, color: '#e6d3a4' }), blue = std({ ...T.plaster, color: '#3f6d92' }), iron = (() => { const [c, x] = canvas(64, 256); x.fillStyle = '#23445f'; x.fillRect(26, 0, 11, 256); x.fillRect(0, 22, 64, 14); x.fillRect(0, 216, 64, 14); x.beginPath(); x.moveTo(22, 14); x.lineTo(31, 0); x.lineTo(41, 14); x.fill(); const t = tex(c, 90 / .22, 1); t.wrapT = THREE.ClampToEdgeWrapping; return std({ map: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .5, metalness: .3 }); })();
    for (const s of [-1, 1]) { mesh(g, new THREE.BoxGeometry(.3, .62, 90), cream, s * 4.93, .59, 8); mesh(g, new THREE.BoxGeometry(.33, .28, 90), blue, s * 4.93, .14, 8); mesh(g, new THREE.BoxGeometry(.4, .08, 90), M.trim, s * 4.93, .94, 8); const f = mesh(g, new THREE.PlaneGeometry(90, 1.35), iron, s * 4.93, 1.64, 8); f.rotation.y = Math.PI / 2; }
    mesh(g, new THREE.BoxGeometry(24, 1.6, .3), cream, 0, .8, -19); mesh(g, new THREE.BoxGeometry(24, .3, .33), blue, 0, .15, -19);
    // Ağaçlar
    const trunk = [], crown = [], lit = [], put = (l, q, x, y, z) => { q.translate(x, y, z); l.push(q); };
    for (const s of [-1, 1]) for (let z = -16; z < 40; z += 6.4) { const x = s * (6.5 + r() * 1.2), w = z + r() * 2, h = 2.4 + r() * .7; put(trunk, new THREE.CylinderGeometry(.1, .17, h, 8), x, h / 2, w); for (let k = 0; k < 11; k++) { const q = new THREE.SphereGeometry(.55 + r() * .5, z < -4 || z > 20 ? 10 : 15, z < -4 || z > 20 ? 7 : 11), p = q.attributes.position, e = r() * 9; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), n = 1 + .10 * Math.sin(a * 11 + e) * Math.sin(b * 13 + e) * Math.sin(c * 12 + e) + .10 * Math.sin(c * 23 + a * 19) * Math.sin(b * 21 + e); p.setXYZ(i, a * n, b * n * .85, c * n); } q.computeVertexNormals(); put(k % 3 ? crown : lit, q, x + (r() - .5) * 2, h + .5 + (r() - .3) * 1.5, w + (r() - .5) * 2); } }
    merged(g, trunk, std({ color: '#5b4330', roughness: 1 })); 
    const [lc, lx] = canvas(256); for (let i = 0; i < 1500; i++) { lx.save(); lx.translate(r() * 256, r() * 256); lx.rotate(r() * 6.3); const v = 120 + i / 1500 * 110 + r() * 25; lx.fillStyle = `rgb(${v},${v},${v * .9})`; lx.beginPath(); lx.ellipse(0, 0, 8 + r() * 4, 3.5 + r() * 1.5, 0, 0, 7); lx.fill(); lx.restore(); }
    const leafy = (c) => { const t = tex(lc, 3, 2); return std({ color: c, map: t, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 }); }; merged(g, crown, leafy('#6f9440')); merged(g, lit, leafy('#a3b554'));
    // Basket potası: sevinçlerin arkasında görünür
    { const h = new THREE.Group(); mesh(h, new THREE.CylinderGeometry(.07, .08, 3.4, 10), M.steel, 0, 1.7, 0); mesh(h, new THREE.BoxGeometry(1.5, 1, .05), M.frame, 0, 3.3, .35); const k = mesh(h, new THREE.TorusGeometry(.23, .016, 8, 24), std({ color: '#d1451f' }), 0, 2.98, .64); k.rotation.x = Math.PI / 2; mesh(h, new THREE.BoxGeometry(.5, .36, .056), std({ color: '#c0402a' }), 0, 3.12, .352); h.position.set(1.8, 0, -11); g.add(h); }
    // Okul binasının kanatları ve bayrak direği garaj cephesiyle birlikte ileri geri kayar
    const e = far.okul, E = bag(), R0 = rot(Math.PI, 0, .5); for (const s of [-1, 1]) { E.frame(R0.clone().multiply(new THREE.Matrix4().makeTranslation(s * 12.4, 0, 0))); const w = []; for (let f = 0; f < 3; f++) for (let k = 0; k < 6; k++) w.push([(k - 2.5) * 2.4, 1.75 + f * 2.95, 1.6, 1.7]); facade(E, 'okulD', -7.5, 15, 9, w); for (const q of w) pane(E, r, ...q, r() < .3); E.box('trim', 0, 9.05, .1, 15.1, .26, .7); E.box('dark', 0, 4.4, -1.6, 14.9, 8.8, 1.6); }
    M.okulD = std({ ...T.plaster, color: '#e2bd6c' }); E.build(e); mesh(e, new THREE.PlaneGeometry(5.1, 2.6), std({ ...T.plaster, color: '#4f7f9c' }), 0, 1.3, .5, false).rotation.y = Math.PI;
    { const [c, x] = canvas(480, 320); x.fillStyle = '#e30a17'; x.fillRect(0, 0, 480, 320); x.fillStyle = '#fff'; x.beginPath(); x.arc(160, 160, 80, 0, 7); x.fill(); x.fillStyle = '#e30a17'; x.beginPath(); x.arc(180, 160, 64, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 5; i++) { const a = Math.PI + i * 4 * Math.PI / 5; x.lineTo(267 + Math.cos(a) * 40, 160 + Math.sin(a) * 40); } x.fill();
      const f = (S.flag = mesh(e, new THREE.PlaneGeometry(1.8, 1.2, 14, 4), std({ map: tex(c), side: THREE.DoubleSide, roughness: .9 }), -6.65, 6.2, -2.4)); f.rotation.y = Math.PI; f.home = f.geometry.attributes.position.array.slice(); mesh(e, new THREE.CylinderGeometry(.035, .05, 7, 10), M.steel, -5.72, 3.5, -2.4); mesh(e, new THREE.SphereGeometry(.07, 10, 8), M.steel, -5.72, 7.04, -2.4); }
  }

  /* ---------- Halı saha ---------- */
  {
    const g = G.hali, q = SIM.rng(9), [c, x] = canvas(512);
    x.fillStyle = '#2f7a35'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { x.fillStyle = ['rgba(20,70,26,.5)', 'rgba(90,160,70,.42)', 'rgba(40,110,44,.5)', 'rgba(16,16,14,.30)'][i % 4]; x.fillRect(q() * 512, q() * 512, 1.5, 2 + q() * 5); }
    flat(g, 60, 90, std({ color: '#2a2d2c', roughness: 1 }), -.02, 8); const turf = std({ color: '#a9b8a0', map: tex(c, 13 / 1.6, 70 / 1.6), roughness: .95 }); flat(g, 13, 70, turf, -.002, 14);
    { const [c, x] = canvas(768, 2256), m = (v) => v * 60, Z = (z) => 2256 - m(z); for (let z = 0; z < 38; z += 5) { x.fillStyle = 'rgba(200,240,170,.06)'; x.fillRect(0, Z(z + 2.5), 768, m(2.5)); } x.strokeStyle = 'rgba(245,250,240,.92)'; x.lineWidth = m(.09); x.strokeRect(m(.3), Z(37.4), m(12.2), m(37.2)); x.beginPath(); x.moveTo(m(.3), Z(9)); x.lineTo(m(12.5), Z(9)); x.stroke(); x.beginPath(); x.arc(m(6.4), Z(9), m(1.9), 0, 7); x.stroke(); flat(g, 12.8, 37.6, std({ map: tex(c), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), .002, 18.8); }
    // Tel örgü, direkler ve reklam panoları
    const pole = [], pipe = std({ color: '#2d5c40', roughness: .5, metalness: .4 }), fence = net(80, 5.2);
    for (const s of [-1, 1]) { const f = mesh(g, new THREE.PlaneGeometry(80, 5.2), fence, s * 6.56, 2.6, 8, false); f.rotation.y = Math.PI / 2; for (let z = -30; z < 47; z += 3.5) { const p = new THREE.CylinderGeometry(.04, .04, 5.2, 8); p.translate(s * 6.58, 2.6, z); pole.push(p); } for (const y of [.06, 2.6, 5.2]) { const p = new THREE.CylinderGeometry(.03, .03, 80, 6); p.rotateX(Math.PI / 2); p.translate(s * 6.58, y, 8); pole.push(p); } }
    { const f = mesh(g, new THREE.PlaneGeometry(13.1, 5.2), net(13.1, 5.2), 0, 2.6, -14, false); for (const x of [-3.3, 0, 3.3]) { const p = new THREE.CylinderGeometry(.04, .04, 5.2, 8); p.translate(x, 2.6, -14.05); pole.push(p); } f.receiveShadow = false; }
    merged(g, pole, pipe);
    const ADS = [['KEBAPÇI HALİL USTA', '#a3231c', '#fff0d0'], ['BERBER NİYAZİ', '#16406b', '#ffffff'], ['OTO YIKAMA', '#e0a21c', '#1c1c1c'], ['DÖNERCİ CELAL', '#1f6b3a', '#fff6d8'], ['KRAL ÇAY OCAĞI', '#5a2a5c', '#ffe9b8']].map(([t, a, b]) => { const m = std({ map: D.sign(t, a, b, 1024, 200), roughness: .5 }); m.emissiveMap = m.map; m.emissive = new THREE.Color('#fff'); m.emissiveIntensity = .12; return m; });
    let i = 0; for (const s of [-1, 1]) for (let z = -8; z < 44; z += 3.5) { const p = mesh(g, new THREE.PlaneGeometry(3.3, .62), ADS[i++ % 5], s * 6.49, .36, z + 1.75, false); p.rotation.y = -s * Math.PI / 2; }
    // Karşı kale ve projektör direkleri
    const white = std({ color: '#f4f4ee', roughness: .4 }), bar = (p, x, y, z, l, rz = 0) => { mesh(p, new THREE.CylinderGeometry(.055, .055, l, 12), white, x, y, z).rotation.z = rz; };
    for (const s of [-1, 1]) bar(g, s * 1.9, 1.1, -11, 2.2); bar(g, 0, 2.2, -11, 3.9, Math.PI / 2); mesh(g, new THREE.PlaneGeometry(3.8, 2.4), net(3.8, 2.4, '#e8ebe6'), 0, 1.1, -11.5, false).rotation.x = .3;
    const beam = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7.6, 8.4) }); for (const s of [-1, 1]) for (const z of [-7, 12, 31]) { mesh(g, new THREE.CylinderGeometry(.07, .11, 9.4, 10), M.steel, s * 7.3, 4.7, z, false); for (let k = 0; k < 4; k++) { const b = mesh(g, new THREE.BoxGeometry(.5, .36, .12), M.dark, s * 7.15, 9.1 + (k > 1 ? .42 : 0), z + (k % 2 ? .3 : -.3), false); b.rotation.set(0, -s * Math.PI / 2, 0); const f = mesh(g, new THREE.PlaneGeometry(.44, .3), beam, s * 7.08, 9.1 + (k > 1 ? .42 : 0), z + (k % 2 ? .3 : -.3), false); f.rotation.y = -s * Math.PI / 2; } }
    // Kale: beyaz borular, arkaya inen ağ. Arkasında bina yok, tel örgü ve uzakta apartman var
    S.nets = { hali: frameGoal('#f4f4ee', null, 1.1), okul: frameGoal('#f0ede4', '#c8281e', .5), semt: frameGoal('#f7f7f2', null, 1.5) }; for (const q of Object.values(S.nets)) S.door.add(q);
    const back = mesh(far.hali, new THREE.PlaneGeometry(13.1, 5.2), net(13.1, 5.2), 0, 2.6, 1.5, false); back.receiveShadow = false; for (const x of [-6.5, -3.25, 0, 3.25, 6.5]) mesh(far.hali, new THREE.CylinderGeometry(.04, .04, 5.2, 8), pipe, x, 2.6, 1.55, false); for (const y of [2.6, 5.2]) mesh(far.hali, new THREE.CylinderGeometry(.03, .03, 13.1, 6), pipe, 0, y, 1.55, false).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const p = mesh(far.hali, new THREE.PlaneGeometry(3.4, .62), ADS[s > 0 ? 2 : 0], s * 4.7, .36, 1.42, false); p.rotation.y = Math.PI; }
    // Ceza sahası kaleyle birlikte ilerler
    { const [c, x] = canvas(512, 384), k = 512 / 8.6; x.strokeStyle = 'rgba(245,250,240,.92)'; x.lineWidth = .09 * k; x.strokeRect(.1 * k, .1 * k, 8.4 * k, 6.25 * k); const p = flat(far.hali, 8.6, 6.45, std({ map: tex(c), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), .004, -3.3); p.rotation.z = Math.PI; }
    const E = bag(); for (const [x, z, w, fl, m] of [[-9, 17, 13, 5, 'w1'], [5.5, 20, 14, 6, 'w3']]) { E.frame(rot(Math.PI, x, z)); const q = []; for (let f = 0; f < fl; f++) for (let k = 0; k < 5; k++) q.push([(k - 2) * w / 5.4, 1.9 + f * 2.9, 1.2, 1.5]); facade(E, m, -w / 2, w, fl * 2.9 + .8, q); for (const o of q) pane(E, r, ...o, r() < .5); E.box('trim', 0, fl * 2.9 + .9, .1, w + .2, .26, .7); } E.build(far.hali);
  }

  /* ---------- Semt sahası: geniş çim, koşu pisti, tel örgü ve servi sırası ---------- */
  {
    const g = G.semt, e = far.semt, q = SIM.rng(31), [c, x] = canvas(512);
    x.fillStyle = '#5f8a34'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 30000; i++) { x.fillStyle = ['rgba(44,84,24,.5)', 'rgba(140,172,78,.42)', 'rgba(82,124,44,.5)', 'rgba(30,54,18,.34)'][i % 4]; x.fillRect(q() * 512, q() * 512, 1.5, 2 + q() * 5); }
    const turf = (w, l) => std({ color: '#b4bd9c', map: tex(c, w / 1.7, l / 1.7), roughness: 1 }); flat(g, 64, 84, turf(64, 84), -.002, 2);
    // Biçilmiş şeritler
    { const [c, x] = canvas(4, 128); x.fillStyle = 'rgba(214,240,150,.13)'; x.fillRect(0, 0, 4, 64); flat(g, 64, 84, std({ map: tex(c, 1, 84 / 9), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), .001, 2); }
    const white = 'rgba(248,250,244,.95)', line = { transparent: true, roughness: 1, depthWrite: false, polygonOffset: true };
    // Ceza sahası, altı pas ve kale çizgisi kaleyle birlikte ilerler
    { const W = 40, H = 16, k = 1600 / W, [c, x] = canvas(1600, 640); x.strokeStyle = white; x.lineWidth = .11 * k; const X = (v) => (v + W / 2) * k, Z = (v) => v * k; x.beginPath(); x.moveTo(0, Z(.1)); x.lineTo(1600, Z(.1)); x.rect(X(-5.2), Z(.1), 10.4 * k, 4.6 * k); x.rect(X(-11), Z(.1), 22 * k, 12.8 * k); x.stroke(); x.beginPath(); x.arc(X(0), Z(11), 4 * k, Math.asin(1.9 / 4), Math.PI - Math.asin(1.9 / 4)); x.stroke(); x.fillStyle = white; x.beginPath(); x.arc(X(0), Z(11), .15 * k, 0, 7); x.fill();
      x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 7000; i++) { x.fillStyle = `rgba(0,0,0,${q() * .5})`; x.fillRect(q() * 1600, q() * 640, 1 + q() * 3, 1 + q() * 3); } const p = flat(e, W, H, std({ map: tex(c), ...line, polygonOffsetFactor: -3 }), .004, -H / 2); p.rotation.z = Math.PI; }
    // Kırmızı koşu pisti kalenin arkasından geçer
    { const [c, x] = canvas(256, 512); x.fillStyle = '#b0412c'; x.fillRect(0, 0, 256, 512); for (let i = 0; i < 16000; i++) { x.fillStyle = i % 2 ? 'rgba(70,16,10,.28)' : 'rgba(230,120,90,.20)'; x.fillRect(q() * 256, q() * 512, 2, 2); } x.fillStyle = white; for (let i = 0; i <= 4; i++) x.fillRect(0, Math.min(504, i * 126), 256, 8); flat(e, 64, 4.8, std({ map: tex(c, 16, 1), roughness: .95 }), .012, 5); flat(e, 64, 30, turf(64, 30), .006, 22); }
    // Pistin arkasında alçak tel örgü, üstünde topları tutan yüksek ağ ve çelik kiriş
    const pole = [], dark = std({ color: '#2b2f36', roughness: .6, metalness: .4 }), grey = std({ color: '#b9bec2', roughness: .5, metalness: .4 }), pipe = (l, r, len, x, y, z, rz = 0, rx = 0) => { const p = new THREE.CylinderGeometry(r, r, len, 7); if (rz) p.rotateZ(rz); if (rx) p.rotateX(rx); p.translate(x, y, z); l.push(p); };
    { const f = mesh(e, new THREE.PlaneGeometry(60, 2.5), net(60, 2.5, '#aeb6ba'), 0, 1.25, 8, false); f.receiveShadow = false; for (let x = -30; x <= 30; x += 3) pipe(pole, .035, 2.5, x, 1.25, 8.04); for (const y of [.1, 1.25, 2.5]) pipe(pole, .028, 60, 0, y, 8.04, Math.PI / 2); merged(e, pole, grey).castShadow = false; }
    { const t = [], H = 8.6; pipe(t, .13, H + .6, 0, (H + .6) / 2, 8.5); for (const s of [-1, 1]) pipe(t, .13, H + .6, s * 15, (H + .6) / 2, 8.5); for (const y of [H, H + .75]) pipe(t, .055, 60, 0, y, 8.5, Math.PI / 2); for (let i = 0; i < 50; i++) pipe(t, .03, 1.15, -30 + i * 1.2 + .6, H + .375, 8.5, (i % 2 ? 1 : -1) * .96 + Math.PI / 2); merged(e, t, dark).castShadow = false;
      const [c, x] = canvas(64); x.strokeStyle = 'rgba(30,34,40,.85)'; x.lineWidth = 3; x.strokeRect(0, 0, 64, 64); const m = mesh(e, new THREE.PlaneGeometry(60, H - 2.5), std({ map: tex(c, 60 / .42, (H - 2.5) / .42), transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }), 0, (H + 2.5) / 2, 8.5, false); m.receiveShadow = false; }
    // Serviler: her biri üst üste binen, kenarı kabarık koniler
    const [lc, lx] = canvas(256); for (let i = 0; i < 2600; i++) { const v = 70 + i / 2600 * 130 + q() * 40; lx.strokeStyle = `rgb(${v * .86},${v},${v * .72})`; lx.lineWidth = 2 + q() * 2.5; const a = q() * 256, b = q() * 256; lx.beginPath(); lx.moveTo(a, b); lx.lineTo(a + (q() - .5) * 12, b - 8 - q() * 16); lx.stroke(); }
    const needle = (col) => std({ color: col, map: tex(lc, 5, 3), alphaTest: .45, side: THREE.DoubleSide, roughness: 1 });
    const fir = (l, x, z, h, w) => { const n = 6; for (let i = 0; i < n; i++) { const u = i / n, hh = h * .42 * (1 - u * .45), r = w * (1 - u) ** .8 * (.9 + q() * .2), p = new THREE.ConeGeometry(r, hh, 11, 2, true), a = p.attributes.position; for (let k = 0; k < a.count; k++) { const y = a.getY(k), f = y < hh * .4 ? 1 + (q() - .5) * .42 : 1; a.setXYZ(k, a.getX(k) * f, y + (q() - .5) * .2, a.getZ(k) * f); } p.computeVertexNormals(); p.rotateY(q() * 6); p.translate(x + (q() - .5) * .1, .25 + h * u * .78 + hh / 2, z); l.push(p); } };
    const A = [], B = []; for (let x = -29, i = 0; x < 30; x += 1.45 + q() * .7, i++) fir(i % 2 ? A : B, x, 10.6 + q() * 1.2, 4.2 + q() * 2.1, 1.05 + q() * .4); for (let x = -28; x < 30; x += 2.3) fir(B, x + q(), 13.6, 5.6 + q() * 1.6, 1.5);
    for (const [l, col] of [[A, '#5d8a3e'], [B, '#3f6b34']]) merged(e, l, needle(col)).castShadow = false; flat(e, 60, 3, std({ color: '#3f4a26', roughness: 1 }), .014, 10.4);
    // Yan çizgiler, yandaki örgü ve ağaçlar
    const C = [], D2 = [], side = []; for (const s of [-1, 1]) { const f = mesh(g, new THREE.PlaneGeometry(80, 2.5), net(80, 2.5, '#aeb6ba'), s * 19, 1.25, 2, false); f.rotation.y = Math.PI / 2; f.receiveShadow = false; for (let z = -36; z < 42; z += 3.5) pipe(side, .035, 2.5, s * 19.04, 1.25, z); pipe(side, .028, 80, s * 19.04, 2.5, 2, 0, Math.PI / 2); for (let z = -22; z < 40; z += 2.6) fir(z % 2 ? C : D2, s * (21 + q() * 1.5), z + q(), 4 + q() * 2.2, 1.2 + q() * .4); } merged(g, side, grey).castShadow = false; for (const [l, col] of [[C, '#5d8a3e'], [D2, '#3f6b34']]) if (l.length) merged(g, l, needle(col)).castShadow = false;
    for (const s of [-1, 1]) { const p = mesh(g, new THREE.PlaneGeometry(.11, 80), std({ color: '#f4f6ee', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), s * 16, .003, 2, false); p.rotation.x = -Math.PI / 2; }
    // Arkada küçük tribün: sevinçlerde görünür
    { const st = std({ ...T.plaster, color: '#c9c6bd' }), seat = [[], []]; for (let i = 0; i < 4; i++) { mesh(g, new THREE.BoxGeometry(22, .42, .8), st, 0, .21 + i * .42, -13 - i * .8); for (let k = 0; k < 40; k++) { const p = new THREE.BoxGeometry(.42, .08, .4); p.translate(-10.7 + k * .55, .47 + i * .42, -13 - i * .8); seat[(k >> 2) % 2].push(p); const b = new THREE.BoxGeometry(.42, .34, .06); b.translate(-10.7 + k * .55, .64 + i * .42, -13.22 - i * .8); seat[(k >> 2) % 2].push(b); } } merged(g, seat[0], std({ color: '#c8332a', roughness: .6 })); merged(g, seat[1], std({ color: '#f0ece0', roughness: .6 })); const T2 = []; for (let x = -20; x < 21; x += 2) fir(T2, x, -18.5 + q(), 4.6 + q() * 2, 1.3); merged(g, T2, needle('#4a7636')).castShadow = false; }
  }

  /* ---------- Yağmur ---------- */
  const n = low ? 900 : 1500, rain = (() => { const g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [r(), r(), r()]; for (const k of [0, 1]) { p.set(a, (i * 2 + k) * 3); e[i * 2 + k] = k; } } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() } }, vertexShader: 'attribute float e;uniform float t;uniform vec3 eye;varying float a;void main(){vec3 b=vec3(13.,9.,17.),p=position*b;p.y-=t*(9.+position.x*3.);p.x+=t*.7;p.xz-=eye.xz;p=mod(p,b)-vec3(b.x*.5,0.,0.);p.xz+=eye.xz;p.y+=e*.34;p.x-=e*.026;a=(1.-e)*.8;vec4 q=viewMatrix*vec4(p,1.);a*=smoothstep(.6,2.5,-q.z)*(1.-smoothstep(9.,17.,-q.z));gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.62,.70,.86)*a*.55,1.);}' });
    const o = new THREE.LineSegments(g, m); o.frustumCulled = false; scene.add(o); return o; })();
  // Poyrazda uçuşan yaprak ve kâğıtlar
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(.15, .10), std({ side: THREE.DoubleSide, roughness: .9 }), 80), L4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Eu = new THREE.Euler(), P = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), seeds = [...Array(80)].map(() => [r(), r(), r(), r()]);
  leaves.frustumCulled = false; for (let i = 0; i < 80; i++) leaves.setColorAt(i, new THREE.Color(['#b9752c', '#8f9a3a', '#d8d2c0', '#a2502a'][i % 4])); scene.add(leaves);

  // Rüzgâr çizgileri: esen yöne uzanan ince, soluk izler
  const gale = (() => { const n = 80, g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [r(), r(), r()]; for (const k of [0, 1]) { p.set(a, (i * 2 + k) * 3); e[i * 2 + k] = k; } } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, dir: { value: 1 }, len: { value: 20 } }, vertexShader: 'attribute float e;uniform float t,dir,len;varying float a;void main(){float x=mod(position.x*10.+t*(7.+position.y*4.),10.);vec3 p=vec3((x-5.-e*1.5)*dir,.2+position.y*position.y*4.,position.z*len);p.y+=sin(p.x*1.3+position.z*30.)*.12;a=(1.-e)*smoothstep(0.,2.5,x)*(1.-smoothstep(8.,10.,x));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.8,.84,.9)*a*.32,1.);}' });
    const o = new THREE.LineSegments(g, m); o.frustumCulled = false; scene.add(o); return o; })();

  /* ---------- Yer değiştirme ---------- */
  const cloth = (() => { const [c, x] = canvas(256); for (const [q, col] of [[126, '#f5f2ea'], [104, '#c8261c'], [74, '#f5f2ea'], [44, '#c8261c']]) { x.fillStyle = col; x.beginPath(); x.arc(128, 128, q, 0, 7); x.fill(); } const t = tex(c); return std({ map: t, transparent: true, roughness: .9, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .3 }); })();
  const chalk0 = S.chalk.material, brick0 = S.face.brick.material, names = { yagmur: 'MARANGOZ', okul: 'MAHALLE İLKOKULU', hali: 'YILDIZ HALI SAHA' }, boards = {};
  for (const [k, a, b] of [['yagmur', '#5a3a1c', '#ffe9b8'], ['okul', '#1f4d7a', '#ffffff'], ['hali', '#14613a', '#fff6d8']]) { const m = S.board.material.clone(); m.map = m.emissiveMap = D.sign(names[k], a, b); boards[k] = m; } boards.sokak = S.board.material;
  const walls = { sokak: brick0, yagmur: std({ ...T.plaster, color: '#b4d2de' }), okul: M.okulD, hali: std({ ...T.plaster, color: '#8fa79a' }) }, deco = S.lamps.map((g) => g.children.filter((o) => !o.isLight && o !== g.children[1])), shut = S.door.children.slice(0, 3);
  // Marangozun iki kanatlı tahta kapısı
  const wood = (() => { const g = new THREE.Group(), [c, x] = canvas(512, 512), q = SIM.rng(17); for (let i = 0; i < 9; i++) { x.fillStyle = `hsl(${22 + q() * 8} ${48 + q() * 10}% ${34 + q() * 10}%)`; x.fillRect(i * 57, 0, 57, 512); for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(${q() < .5 ? '0,0,0' : '190,170,130'},${q() * .16})`; x.fillRect(i * 57 + q() * 55, q() * 512, 1 + q() * 2, 20 + q() * 160); } x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(i * 57 + 54, 0, 4, 512); }
    const m = std({ map: tex(c), roughness: .8 }), b = std({ color: '#8a5a34', roughness: .75 }); for (const s of [-1, 1]) { mesh(g, new THREE.BoxGeometry(2.47, 2.48, .05), m, s * 1.245, 1.25, 0); for (const y of [.35, 1.25, 2.15]) mesh(g, new THREE.BoxGeometry(2.4, .16, .05), b, s * 1.245, y, -.045); for (const [y, k] of [[.8, 1], [1.7, -1]]) { const d = mesh(g, new THREE.BoxGeometry(2.4, .12, .04), b, s * 1.245, y, -.04); d.rotation.z = s * k * .33; } for (const y of [.35, 2.15]) mesh(g, new THREE.BoxGeometry(.5, .07, .02), M.dark, s * 2.2, y, -.08); } mesh(g, new THREE.TorusGeometry(.07, .014, 8, 20), M.dark, .16, 1.15, -.09); mesh(g, new THREE.TorusGeometry(.07, .014, 8, 20), M.dark, -.16, 1.15, -.09); S.door.add(g); return g; })();
  for (const q of [...Object.values(G), ...Object.values(far)]) bake(q, [S.flag]); for (const k of ['car', 'sira', 'cop']) { const f = S[k]; S[k] = (h) => { const q = f(h), { tail } = q; bake(q); if (tail) q.tail = tail; shade(q); return q; }; }
  bake(S.town); for (const s of [-1, 1]) bake(S.sides[s]); { const f = S.cart; S.cart = (corn) => { const q = f(corn); for (const w of q.wheels) bake(w); return bake(q, q.wheels); }; }
  shade(S.town); for (const s of [-1, 1]) shade(S.sides[s]); { const { kasa, ...own } = S.face, n = shade(S.end, Object.values(own)); if (n) S.face.golge = n; }
  // Cam çerçeveleri: kırılınca kalkan orta kayıt dışında hepsi tek parça
  { const f = new THREE.Group(); for (const p of S.panes) for (const o of [...p.q.children]) if (o !== p.glass && o !== p.mid && o !== p.room) { p.q.updateMatrix(); o.applyMatrix4(p.q.matrix); f.add(o); } S.end.add(f); bake(f); S.face.cerceve = f; }
  S.places = [...Object.values(G), ...Object.values(far), rain, leaves, gale, wood, ...Object.values(S.nets)]; S.now = '';
  S.place = (k) => {
    if (S.now === k) return; S.now = k; const o = MOOD[k], open = k in G, alan = k === 'hali' || k === 'semt'; // alan: kalenin arkasında bina yok
    S.town.visible = !open; for (const s of [-1, 1]) { S.sides[s].position.x = open ? s * 7.5 : 0; S.sides[s].visible = k !== 'semt'; } S.road.visible = !open;
    for (const q in G) G[q].visible = far[q].visible = q === k; rain.visible = k === 'yagmur'; S.U.kWet.value = S.U.kPud.value = k === 'yagmur' ? 1 : 0;
    // Kale: sokakta kepenk, yağmurda tahta kapı, okulda hentbol kalesi, halı sahada ağlı kale
    S.face.brick.material = walls[k] || brick0; S.board.visible = k !== 'semt'; S.board.material = boards[k] || boards.hali; S.board.position.set(0, k === 'okul' ? 5.5 : k === 'hali' ? 4.4 : 3.06, k === 'hali' ? 1.4 : -.06); S.board.scale.setScalar(k === 'okul' ? 1.7 : k === 'hali' ? 1.3 : 1); S.chalk.material = open ? cloth : chalk0; S.chalk.position.z = open ? -.2 : k === 'yagmur' ? -.1 : -.055;
    for (const q of shut) q.visible = k === 'sokak'; wood.visible = k === 'yagmur'; for (const q in S.nets) S.nets[q].visible = q === k; for (const q of Object.values(S.face)) q.visible = !alan; S.face.kasa.visible = !open; for (const q of S.panes) q.q.visible = !alan; S.netted = open;
    S.sky.mood.value = o.sky; scene.fog.color.set(o.fog[0]); scene.fog.density = o.fog[1]; S.hemi.color.set(o.hemi[0]); S.hemi.groundColor.set(o.hemi[1]); S.hemi.intensity = o.hemi[2]; S.key.color.set(o.key[0]); S.key.intensity = o.key[1]; M.glass.emissiveIntensity = o.glass;
    S.lamps.forEach((g, i) => { const l = g.children[0], f = i === 3; l.color.set((f ? o.flood : o.lamp)[0]); l.intensity = (f ? o.flood : o.lamp)[1]; if (!f) { g.position.y = o.lamp[2]; for (const q of deco[i]) q.visible = !open; } });
    if (S.envs) { scene.environment = S.envs[o.sky]; scene.environmentIntensity = o.env; } S.exp = o.exp; S.asfalt.color.setRGB(...(o.zemin || [.552, .565, .604]));
  };
  // Her kare: yağmur, bayrak ve rüzgârın sürükledikleri
  S.weather = (time, eye, wind, len) => {
    S.U.tim.value = time; rain.material.uniforms.t.value = time; rain.material.uniforms.eye.value.copy(eye);
    if (far.okul.visible) { const a = S.flag.geometry.attributes.position, h = S.flag.home; for (let i = 0; i < a.count; i++) { const x = h[i * 3], k = (x + .9) / 1.8; a.setZ(i, Math.sin(x * 4 - time * 5) * .13 * k); a.setY(i, h[i * 3 + 1] - k * k * .12); } a.needsUpdate = true; S.flag.geometry.computeVertexNormals(); }
    gale.visible = leaves.visible = !!wind; if (wind) { const u = gale.material.uniforms; u.t.value = time; u.dir.value = -Math.sign(wind); u.len.value = len; seeds.forEach(([a, b, c, d], i) => { const v = 4.6 + d * 3.4, x = ((a * 12 + time * v) % 12 - 6) * -Math.sign(wind); P.set(x, .15 + b * b * 2.6 + Math.sin(time * 3 + a * 20) * .22, c * len); Q.setFromEuler(Eu.set(time * (3 + b * 5) + a * 9, time * 2 + c * 9, time * (2 + d * 4))); leaves.setMatrixAt(i, L4.compose(P, Q, One)); }); leaves.instanceMatrix.needsUpdate = true; }
  };

  /* ---------- Okul bahçesinin ve yağmurlu sokağın engelleri ---------- */
  // Okul bahçesinin bankı: tahta oturak, beton ayak, üstünde ve yanında sırt çantaları
  S.sira = () => {
    const g = new THREE.Group(), w = std({ color: '#9a6a3c', roughness: .7 }), st = std({ ...T.plaster, color: '#b9b4a8' });
    for (const z of [-.62, .62]) mesh(g, new THREE.BoxGeometry(.4, .4, .14), st, 0, .2, z); for (const x of [-.15, 0, .15]) mesh(g, new THREE.BoxGeometry(.13, .045, 1.8), w, x, .425, 0);
    const bag = (c, c2, x, y, z, ry, rx) => { const q = new THREE.Group(), m = std({ color: c, roughness: .85 }), m2 = std({ color: c2, roughness: .8 }), soft = (W, H, D, r) => { const s = new THREE.Shape(), a = W / 2, h = H / 2; s.moveTo(-a + r, -h); s.lineTo(a - r, -h); s.quadraticCurveTo(a, -h, a, -h + r); s.lineTo(a, h - r * 2); s.quadraticCurveTo(a, h, a - r * 2, h); s.lineTo(-a + r * 2, h); s.quadraticCurveTo(-a, h, -a, h - r * 2); s.lineTo(-a, -h + r); s.quadraticCurveTo(-a, -h, -a + r, -h); const e = new THREE.ExtrudeGeometry(s, { depth: D - .05, bevelSize: .025, bevelThickness: .025, bevelSegments: 3, curveSegments: 6 }); e.translate(0, 0, -(D - .05) / 2); return e; };
      mesh(q, soft(.27, .37, .17, .04), m, 0, .21, 0); mesh(q, soft(.2, .16, .07, .03), m2, 0, .14, .1); const t = mesh(q, new THREE.TorusGeometry(.035, .009, 6, 14), m2, 0, .42, -.02); t.scale.y = 1.2; q.position.set(x, y, z); q.rotation.set(rx, ry, 0, 'YXZ'); g.add(q); };
    bag('#b5342c', '#2c2f38', 0, .45, -.45, -Math.PI / 2 + .25, -.12); bag('#2c5f9e', '#e2b53a', .02, .45, .12, -Math.PI / 2 - .3, -.1); bag('#3c7a55', '#22262c', -.02, .45, .55, Math.PI - .5, 0);
    return g;
  };
  // Tekerlekli çöp konteyneri
  S.cop = () => { const g = new THREE.Group(), b = std({ ...T.metal, color: '#3f7a4d', metalness: .3 }), k = std({ color: '#16181a', roughness: .8 }), body = mesh(g, new THREE.BoxGeometry(1.2, .86, .88, 1, 1, 1), b, 0, .62, 0); { const p = body.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * .86); p.setZ(i, p.getZ(i) * .82); } body.geometry.computeVertexNormals(); } const lid = mesh(g, new THREE.CylinderGeometry(.47, .47, 1.24, 24, 1, false, 0, Math.PI), std({ ...T.metal, color: '#336640', metalness: .3 }), 0, 1.05, 0); lid.rotation.z = Math.PI / 2; lid.scale.x = .38; for (const x of [-.45, .45]) for (const z of [-.3, .3]) mesh(g, new THREE.CylinderGeometry(.09, .09, .05, 14), k, x, .09, z).rotation.z = Math.PI / 2; for (const x of [-.38, 0, .38]) mesh(g, new THREE.BoxGeometry(.04, .7, .03), b, x, .64, -.42); for (const s of [-1, 1]) mesh(g, new THREE.CylinderGeometry(.018, .018, .7, 8), k, s * .64, .95, 0).rotation.x = Math.PI / 2; return g; };
  return S;
}
