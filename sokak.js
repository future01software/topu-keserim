// Akşam sokağı: binalar, garaj, ışıklar, ıslak asfalt, araba, tezgâh, çamaşır.
// Eksen: oyunun sağı burada -x'tir. X(x) bu çevrimi yapar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as D from './doku.js';

export const X = (x) => -x;
const V = THREE.Vector3, C = (c) => new THREE.Color(c);
const std = (o) => new THREE.MeshStandardMaterial(o);

export function street(scene, SIM, low) {
  const S = {}, T = { plaster: D.plaster(), brick: D.brick(), pavers: D.pavers(), metal: D.metal(), asphalt: D.asphalt(), win: D.windows(), fade: D.fade(), glow: D.glow(), weave: D.weave() };
  const M = {
    brick: std({ ...T.brick }), stone: std({ ...T.pavers, color: '#c9c0b4' }), pave: std({ ...T.pavers }),
    trim: std({ ...T.plaster, color: '#d8d0c2' }), dark: std({ color: '#15171b', roughness: .55, metalness: .6 }), frame: std({ color: '#d9d5cc', roughness: .5 }), wood: std({ ...T.metal, color: '#5a3a28', metalness: 0 }),
    steel: std({ ...T.metal, color: '#8c9499', metalness: .55 }), glass: std({ map: T.win.map, emissiveMap: T.win.emissiveMap, emissive: '#ffffff', emissiveIntensity: 1.15, roughness: .1, envMapIntensity: 1.6 }),
    shop: (() => { const t = D.shelves(); return std({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .6, roughness: .07, envMapIntensity: 1.4 }); })(), leaf: std({ color: '#3d5a2b', roughness: .8 }), pot: std({ color: '#a4573a', roughness: .85 }),
    ao: new THREE.MeshBasicMaterial({ map: T.fade, color: '#000000', transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.2, 3.4) }), cone: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: .1 } }, vertexShader: 'varying vec3 n,p;varying float h;void main(){h=uv.y;vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,p;varying float h;uniform float k;void main(){float e=abs(dot(normalize(n),normalize(-p)));gl_FragColor=vec4(vec3(1.,.72,.42)*pow(e,3.)*(1.-h)*(1.-h)*k,1.);}' }),
  };
  const WALL = ['#c9995a', '#a9604c', '#7f9a8f', '#d3bf9b', '#6f8799', '#b5764f', '#9c9a78'];
  WALL.forEach((c, i) => { M['w' + i] = std({ ...T.plaster, color: c }); });
  for (const m of Object.values(M)) if (m.normalMap) m.normalScale = new THREE.Vector2(.9, .9);

  // Parçalar malzemeye göre toplanıp tek ağda birleşir
  const bag = () => {
    const parts = {}; let F = new THREE.Matrix4();
    const put = (mat, geo, m) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (m) g.applyMatrix4(m); g.applyMatrix4(F); (parts[mat] ||= []).push(g); };
    const box = (mat, u, y, o, w, h, d, r = 0) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const a = p.getX(i) + u, b = p.getY(i) + y, c = p.getZ(i) + o; if (Math.abs(n.getX(i)) > .5) t.setXY(i, c, b); else if (Math.abs(n.getY(i)) > .5) t.setXY(i, a, c); else t.setXY(i, a, b); }
      put(mat, g, new THREE.Matrix4().makeRotationX(r).setPosition(u, y, o));
    };
    const plane = (mat, u, y, o, w, h, rx = 0, uv) => { const g = new THREE.PlaneGeometry(w, h); if (uv) { const t = g.attributes.uv; for (let i = 0; i < 4; i++) t.setXY(i, uv[0] + t.getX(i) * uv[2], uv[1] + t.getY(i) * uv[3]); } put(mat, g, new THREE.Matrix4().makeRotationX(rx).setPosition(u, y, o)); };
    const build = (parent) => { const made = {}; for (const [k, g] of Object.entries(parts)) { const m = new THREE.Mesh(mergeGeometries(g), M[k]); m.castShadow = !['ao', 'glass', 'shop', 'lamp', 'cone'].includes(k); m.receiveShadow = !['ao', 'lamp', 'cone'].includes(k); if (k === 'ao') m.renderOrder = 1; parent.add(m); made[k] = m; } return made; };
    // Topun çarpacağı çıkıntı: sokak ölçüsünde kutu olarak kurallara bildirilir
    const solid = (u, y, o, w, h, d) => { const a = new V(u - w / 2, y - h / 2, o - d / 2).applyMatrix4(F), b = new V(u + w / 2, y + h / 2, o + d / 2).applyMatrix4(F); SIM.FIX.push({ x: X((a.x + b.x) / 2), y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, hx: Math.abs(a.x - b.x) / 2, hy: Math.abs(a.y - b.y) / 2, hz: Math.abs(a.z - b.z) / 2 }); };
    return { solid, put, box, plane, build, frame: (m) => { F = m; } };
  };
  const rot = (y, x, z) => new THREE.Matrix4().makeRotationY(y).setPosition(x, 0, z);
  const winUV = (i) => [i % 4 / 4 + .003, i < 4 ? .5 : 0, .244, .5];
  // Derin yuvalı pencere: cam geride, çevresi doğrama
  const pane = (B, r, u, y, w, h, lit) => {
    B.plane('glass', u, y, -.2, w, h, 0, winUV(lit ? Math.floor(r() * 4) : 4 + Math.floor(r() * 4)));
    for (const s of [-1, 1]) B.box('frame', u + s * (w / 2 - .03), y, -.17, .06, h, .07); B.box('frame', u, y, -.17, .055, h, .06);
    for (const s of [-1, 1]) B.box('frame', u, y + s * (h / 2 - .03), -.17, w, .06, .07); B.box('frame', u, y + h * .22, -.17, w, .045, .06);
    B.box('trim', u, y - h / 2 - .05, .03, w + .24, .09, .26);
  };
  // Pencere boşlukları bırakılmış cephe. wins: [u, y, en, boy]
  const facade = (B, mat, u0, w, h, wins) => {
    const us = [...new Set(wins.map((q) => q[0]))].sort((a, b) => a - b); let c = u0;
    for (const u of us) { const col = wins.filter((q) => q[0] === u).sort((a, b) => a[1] - b[1]), W = col[0][2]; B.box(mat, (c + u - W / 2) / 2, h / 2, -.15, u - W / 2 - c, h, .3); let y = 0; for (const q of col) { const e = q[1] - q[3] / 2; if (e > y) B.box(mat, u, (y + e) / 2, -.15, W, e - y, .3); y = q[1] + q[3] / 2; } B.box(mat, u, (y + h) / 2, -.15, W, h - y, .3); c = u + W / 2; }
    B.box(mat, (c + u0 + w) / 2, h / 2, -.15, u0 + w - c, h, .3);
  };

  /* Yan binalar */
  const r = SIM.rng(77), IN = 4.82, town = (S.town = new THREE.Group()), sides = (S.sides = {}); scene.add(town); let B;
  const NAMES = [['BAKKAL', '#b3201f', '#fff6e0'], ['KURUYEMİŞ', '#12466b', '#ffffff'], ['ŞARKÜTERİ', '#215c3f', '#ffe9b8'], ['TEKEL BÜFE', '#6b2a52', '#ffe6f0'], ['MARKET', '#2f6b28', '#fff3c4'], ['KIRTASİYE', '#a3551a', '#fff2d8']]; let ni = 0;
  for (const s of [-1, 1]) {
    B = bag(); const half = (sides[s] = new THREE.Group()); scene.add(half);
    const F = rot(-s * Math.PI / 2, s * IN, 0); let a = -34, i = s > 0 ? 0 : 3; ni += 2;
    const G0 = SIM.LANE - 1.6, G1 = SIM.LANE + 1.6;
    while (a < 48) {
      // Ara sokak: binalar boşluğun iki yanında köşe yapar
      if (Math.abs(a - G0) < .01) a = G1; const room = a < G0 ? G0 - a : 99;
      const w = room < 11 ? (room < 8.9 ? room : room / 2) : 6.2 + r() * 2.6, fl = 3 + Math.floor(r() * 2), h = 3.5 + fl * 3 + .7, mat = r() < .28 ? 'brick' : 'w' + (i % 7), shop = r() < .55, n = w > 7.4 ? 3 : 2; i++;
      B.frame(F.clone().multiply(new THREE.Matrix4().makeTranslation(s * (a + w / 2), 0, 0)));
      const wins = [], U = (k) => (k - (n - 1) / 2) * w / n;
      for (let f = 0; f < fl; f++) for (let k = 0; k < n; k++) wins.push([U(k), 5.05 + f * 3, 1.15, 1.65, r() < .4 && f > 0]);
      const ground = shop ? [[0, 1.45, w * .72, 2.3]] : [[-w * .27, 1.1, 1.05, 2.2], [w * .2, 1.75, 1.3, 1.4]];
      // Zemin kat ayrı cephe: pencereleri üst katla hizalı değil
      facade(B, shop ? 'stone' : mat, -w / 2, w, 3.4, ground);
      B.frame(F.clone().multiply(new THREE.Matrix4().makeTranslation(s * (a + w / 2), 3.4, 0))); facade(B, mat, -w / 2, w, h - 3.4, wins.map((q) => [q[0], q[1] - 3.4, q[2], q[3]]));
      B.frame(F.clone().multiply(new THREE.Matrix4().makeTranslation(s * (a + w / 2), 0, 0)));
      B.box('dark', 0, h / 2, -2.6, w - .02, h - .1, 4.6); B.box('trim', 0, 3.42, .05, w, .2, .26); B.box('trim', 0, h + .1, .12, w + .1, .22, .72); B.box('trim', 0, h - .12, .06, w, .14, .4);
      B.box('stone', 0, .28, .03, w, .56, .1);
      for (const [u, y, ww, hh, bal] of wins) {
        pane(B, r, u, y, ww, hh, r() < .42);
        if (bal) { B.box('trim', u, y - .98, .42, 1.9, .14, .9); B.box('dark', u, y - .02, .84, 1.9, .05, .05); for (let q = 0; q < 14; q++) B.box('dark', u - .92 + q * .1415, y - .46, .84, .022, .88, .022); for (const e of [-1, 1]) { B.box('dark', u + e * .93, y - .02, .42, .04, .05, .86); for (let q = 0; q < 5; q++) B.box('dark', u + e * .93, y - .46, .1 + q * .17, .022, .88, .022); }
          for (let q = 0; q < 3; q++) if (r() < .75) { const px = u - .6 + q * .6; B.put('pot', new THREE.CylinderGeometry(.13, .09, .22, 10), new THREE.Matrix4().setPosition(px, y - .8, .62)); for (let z = 0; z < 5; z++) B.put('leaf', new THREE.IcosahedronGeometry(.09 + r() * .08, 0), new THREE.Matrix4().makeRotationZ(r() * 6).setPosition(px + (r() - .5) * .22, y - .62 + r() * .22, .62 + (r() - .5) * .2)); } }
        else if (r() < .3) { B.box('frame', u + .1, y - 1.32, .2, .84, .56, .32); if (y < 6) B.solid(u + .1, y - 1.32, .2, .84, .56, .34); B.put('dark', new THREE.CylinderGeometry(.21, .21, .02, 20), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(u, y - 1.32, .37)); }
      }
      if (shop) {
        B.plane('shop', 0, 1.45, -.2, w * .72, 2.3); for (let q = 0; q <= 4; q++) B.box('dark', (q / 4 - .5) * w * .72, 1.45, -.14, .07, 2.3, .1); B.box('dark', 0, .36, -.12, w * .72, .1, .14);
        const [t, bg, ink] = NAMES[ni++ % 6], m = new THREE.MeshStandardMaterial({ map: D.sign(t, bg, ink), roughness: .4 }); m.emissiveMap = m.map; m.emissive = C('#ffffff'); m.emissiveIntensity = .85;
        const q = new THREE.Mesh(new THREE.BoxGeometry(w * .62, .56, .16), m); q.applyMatrix4(F.clone().multiply(new THREE.Matrix4().makeTranslation(s * (a + w / 2), 3.02, .1))); half.add(q);
        // Kasalar ve sebze; vuruşun yapıldığı yere konmaz, oyuncu orada durur
        if (a + w < -5 || a > 2) for (let q = 0; q < 3; q++) { const u = w * .16 + q * .56; B.box('wood', u, .3, .34, .5, .26, .42, -.25); B.solid(u, .3, .34, .5, .5, .42); for (let z = 0; z < 9; z++) B.put(['pot', 'leaf', 'pot'][q], new THREE.IcosahedronGeometry(.075, 1), new THREE.Matrix4().setPosition(u - .17 + (z % 3) * .17, .46 + ((z / 3 | 0) - 1) * -.03, .2 + (z / 3 | 0) * .13)); }
      } else { B.box('wood', -w * .27, 1.1, -.18, 1.05, 2.2, .08); B.box('dark', -w * .27, 1.72, -.13, .7, .6, .02); B.box('stone', -w * .27, .06, .18, 1.3, .14, .34); pane(B, r, w * .2, 1.75, 1.3, 1.4, r() < .5); for (let q = 0; q < 8; q++) B.box('dark', w * .2 - .58 + q * .166, 1.75, .02, .02, 1.4, .02); }
      B.put('steel', new THREE.CylinderGeometry(.05, .05, h - .2, 8), new THREE.Matrix4().setPosition(-w / 2 + .14, h / 2, .1));
      if (r() < .6) { const d = new THREE.SphereGeometry(.42, 14, 6, 0, 6.3, 0, .8); B.put('frame', d, new THREE.Matrix4().makeRotationX(-1.1).setPosition((r() - .5) * w * .6, h + .9, -.6)); B.box('dark', 0, h + .4, -.7, .04, .7, .04); }
      B.plane('ao', 0, .62, .1, w, 1.2, Math.PI); B.plane('ao', 0, 3.05, .012, w, .7); B.plane('ao', 0, h - .55, .012, w, 1); // rx=π: koyu uç altta
      if (Math.abs(a + w - G0) < .01 || Math.abs(a - G1) < .01) { const e = s * (a < G0 ? 1 : -1); B.box(mat, e * (w / 2 - .1), h / 2, -2.6, .22, h, 5); B.box('stone', e * (w / 2 - .08), .28, -2.6, .24, .56, 5.02); }
      a += w;
    }
    B.build(half);
  }
  B = bag();
  // Kaldırım ara sokakta kesilir
  for (const s of [-1, 1]) for (const [z0, z1] of [[-37, SIM.LANE - 1.6], [SIM.LANE + 1.6, 53]]) { const m = (z0 + z1) / 2, l = z1 - z0; B.box('pave', s * 4.32, .03, m, 1.1, .12, l); B.box('stone', s * 3.72, .04, m, .14, .15, l); }
  // Arka sokağın karşısındaki cephe
  for (const s of [-1, 1]) { const w = []; for (let f = 0; f < 3; f++) for (let k = -2; k < 3; k++) w.push([k * 2.2, 1.9 + f * 3, 1.2, 1.6]); B.frame(rot(-s * Math.PI / 2, s * 14.4, SIM.LANE + 1)); facade(B, s > 0 ? 'w0' : 'w2', -7, 14, 11, w); for (const q of w) pane(B, r, ...q, r() < .6); } B.frame(new THREE.Matrix4());
  B.build(town);
  // Sokağın gerisini kapatan bina
  { const E = bag(); E.frame(rot(0, 0, -31)); const w = []; for (let f = 0; f < 4; f++) for (let k = -2; k < 3; k++) w.push([k * 2.1, 2 + f * 2.9, 1.1, 1.6]); facade(E, 'w3', -6, 12, 13, w); for (const q of w) pane(E, r, ...q, r() < .5); E.build(scene); }
  // Teller
  { const pts = []; for (let z = -6; z < 40; z += 7.5) for (let q = 0; q < 3; q++) { const a = new V(-4.8, 6.6 + r() * 1.4, z + r() * 3), b = new V(4.8, 6.6 + r() * 1.4, z + r() * 5), m = a.clone().lerp(b, .5); m.y -= .7 + r() * .5; pts.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 14, .013, 4)); } const g = new THREE.Mesh(mergeGeometries(pts), M.dark); town.add(g); }

  /* Garajlı bina: bölüme göre ileri geri kayar */
  const end = (S.end = new THREE.Group()); scene.add(end);
  { const E = bag(); E.frame(rot(Math.PI, 0, 0)); // u = oyunun sağı
    const W = SIM.WINDOWS.map(([x, y]) => [x, y, 1, 1.2]), low3 = W.filter((q) => q[1] < 3), up = W.filter((q) => q[1] > 3), top = [-3.2, 0, 3.2].map((u) => [u, 7, 1, 1.5]);
    facade(E, 'brick', -4.9, 9.8, 3.1, [low3[0], [0, 1.25, 5, 2.5], low3[1]]); E.frame(rot(Math.PI, 0, 0).multiply(new THREE.Matrix4().makeTranslation(0, 3.1, 0))); facade(E, 'brick', -4.9, 9.8, 5.9, [...up, ...top].map((q) => [q[0], q[1] - 3.1, q[2], q[3]])); E.frame(rot(Math.PI, 0, 0));
    E.box('dark', 0, 4.4, -3.4, 9.7, 8.8, 5.6); for (const q of top) pane(E, r, ...q, q[0] === 0); E.box('trim', 0, 9.05, .1, 10, .26, .7); M.kasa = M.trim.clone(); E.box('kasa', 0, 2.62, .05, 5.5, .26, .2); for (const s of [-1, 1]) E.box('kasa', s * 2.62, 1.25, .05, .24, 2.5, .2); E.box('stone', -3.8, .3, .03, 2.1, .6, .1); E.box('stone', 3.8, .3, .03, 2.1, .6, .1);
    E.plane('ao', 0, .6, .09, 9.7, 1.2, Math.PI); E.plane('ao', 0, 2.2, -.03, 5, .7);
    E.box('dark', 0, 3.62, .42, .5, .12, .5); E.box('lamp', 0, 3.55, .46, .42, .03, .4); S.face = E.build(end);
    const slat = new THREE.Group(); const g = []; for (let i = 0; i < 24; i++) { const q = new THREE.CylinderGeometry(.062, .062, 5, 8, 1, false, 0, Math.PI); q.rotateZ(Math.PI / 2); q.scale(1, .86, .5); q.translate(0, .06 + i * .104, 0); const t = q.attributes.uv; for (let k = 0; k < t.count; k++) t.setXY(k, q.attributes.position.getX(k), q.attributes.position.getY(k)); g.push(q.toNonIndexed()); }
    const m = new THREE.Mesh(mergeGeometries(g), std({ ...T.metal, color: '#4f7f8c', metalness: .35 })); m.receiveShadow = true; m.rotation.y = Math.PI; slat.add(new THREE.Mesh(new THREE.BoxGeometry(5, 2.5, .04), std({ ...T.metal, color: '#4f7f8c', metalness: .3 })), m); slat.children[0].position.y = 1.25; slat.children[0].receiveShadow = true;
    const h = new THREE.Mesh(new THREE.BoxGeometry(.6, .06, .08), M.dark); h.position.set(0, .3, -.06); slat.add(h); slat.position.z = .16; end.add(slat); S.door = slat;
    // Hedefler: tebeşir kapıyla birlikte sarsılır, lastik saçağa bağlı ipte sallanır
    const ct = D.chalk(), cm = std({ map: ct, transparent: true, roughness: 1, depthWrite: false, emissive: '#fff6e0', emissiveMap: ct, emissiveIntensity: .3 }), ch = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.08), cm); ch.rotation.y = Math.PI; ch.position.z = -.055; slat.add(ch); S.chalk = ch;
    const ty = new THREE.Group(), rub = std({ color: '#17181a', roughness: .8 }), tg = new THREE.TorusGeometry(.41, .115, 16, 48); { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), d = Math.hypot(x, y), k = d > .49 ? 1 + .022 * Math.sign(Math.sin(a * 30 + p.getZ(i) * 30)) : 1; p.setXYZ(i, x * k, y * k, p.getZ(i) * 1.05); } tg.computeVertexNormals(); }
    const tm = new THREE.Mesh(tg, rub), wh = new THREE.Mesh(new THREE.TorusGeometry(.40, .012, 8, 48), std({ color: '#efe9da', roughness: .7, emissive: '#efe9da', emissiveIntensity: .35 })), rp = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .86, 6), std({ color: '#cfc6b2', roughness: 1 })), hk = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .5), M.dark); tm.castShadow = true; tm.position.y = -1.35; wh.position.set(0, -1.35, -.118); rp.position.y = -.42; ty.add(tm, wh, rp); hk.position.z = .22; const th = new THREE.Group(); th.add(ty, hk); th.position.z = -.42; end.add(th);
    // dt sonrası hız: vurulunca lastik geriye savrulur
    S.hedef = (v) => { ch.visible = th.visible = v; };
    S.aim = (g, t, u) => { ch.visible = !g.swing; th.visible = !!g.swing; if (g.swing) { th.position.x = X(g.x); th.position.y = g.top; const ip = g.len - .49; tm.position.y = wh.position.y = -g.len; rp.scale.y = ip / .86; rp.position.y = .01 - ip / 2; const a = SIM.targetAt(g, t).a; ty.rotation.set(u > 0 ? -.45 * Math.exp(-u * 1.3) * Math.sin(u * 5) : 0, 0, -a); } else { ch.position.x = X(g.x); ch.position.y = g.y; ch.material.emissiveIntensity = .3 + (u > 0 ? 1.4 * Math.exp(-u * 2.5) : 0); } };
    const sg = new THREE.MeshStandardMaterial({ map: D.sign('OTO TAMİR', '#8f1d1a', '#fff1d0'), roughness: .5 }); sg.emissiveMap = sg.map; sg.emissive = C('#fff'); sg.emissiveIntensity = .5; const sm = new THREE.Mesh(new THREE.PlaneGeometry(3.1, .56), sg); sm.rotation.y = Math.PI; sm.position.set(0, 3.06, -.06); end.add(sm); S.board = sm;
    // Kırılabilen camlar
    S.panes = SIM.WINDOWS.map(([x, y], i) => { const parts = []; const q = new THREE.Group(), lit = [0, 4, 5, 1, 6][i], g = new THREE.PlaneGeometry(1, 1.2), t = g.attributes.uv, uv = winUV(lit); for (let k = 0; k < 4; k++) t.setXY(k, uv[0] + t.getX(k) * uv[2], uv[1] + t.getY(k) * uv[3]); const gl = new THREE.Mesh(g, M.glass); gl.rotation.y = Math.PI; q.add(gl); for (const [w, h, dx, dy] of [[.06, 1.2, -.47, 0], [.06, 1.2, .47, 0], [.05, 1.2, 0, 0], [1, .06, 0, -.57], [1, .06, 0, .57]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, .07), M.frame); f.position.set(dx, dy, -.03); q.add(f); if (!dx && !dy) parts.push(f); } const sill = new THREE.Mesh(new THREE.BoxGeometry(1.24, .09, .26), M.trim); sill.position.set(0, -.65, -.22); q.add(sill); q.position.set(X(x), y, .2); end.add(q);
      // Oda: cam açılınca ya da kırılınca görünen aydınlık iç
      const room = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.2), new THREE.MeshBasicMaterial({ map: T.win.map, color: new THREE.Color(1.5, 1.35, 1.15) })); { const t = room.geometry.attributes.uv, uv = winUV([0, 1, 3][i % 3]); for (let k = 0; k < 4; k++) t.setXY(k, uv[0] + t.getX(k) * uv[2], uv[1] + t.getY(k) * uv[3]); } room.scale.set(1.5, 1.4, 1); room.rotation.y = Math.PI; room.position.z = .38; room.visible = false; q.add(room);
      return { q, x, y, glass: gl, mid: parts[0], room, open(v) { gl.visible = parts[0].visible = !v; room.visible = v; } }; });
    // Cam kırıkları: çarpma noktasından ışınsal ve halkasal çatlar
    const shardM = new THREE.MeshPhysicalMaterial({ color: '#d6e8ec', transparent: true, opacity: .4, roughness: .03, envMapIntensity: 5, side: THREE.DoubleSide, depthWrite: false }), edgeM = new THREE.LineBasicMaterial({ color: '#f4fbff', transparent: true, opacity: .55 });
    // Bütün kırıklar tek geometride durur ve önceden hazırdır. Çarpma anında yüzlerce parça yaratmak oyunu donduruyordu
    const MAXS = 160, camG = new THREE.BufferGeometry(), sp = new Float32Array(MAXS * 12), sn = new Float32Array(MAXS * 12), fi = [], li = []; for (let k = 0; k < MAXS; k++) { const a = k * 4; fi.push(a, a + 1, a + 2, a, a + 2, a + 3); li.push(a, a + 1, a + 1, a + 2, a + 2, a + 3, a + 3, a); }
    camG.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); camG.setAttribute('normal', new THREE.BufferAttribute(sn, 3).setUsage(THREE.DynamicDrawUsage)); camG.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAXS * 8), 2)); camG.setIndex(fi);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', camG.attributes.position); lg.setIndex(li); const pile = new THREE.Mesh(camG, shardM), rims = new THREE.LineSegments(lg, edgeM), sq = new THREE.Quaternion(), sv = new THREE.Vector3(); pile.frustumCulled = rims.frustumCulled = false; end.add(pile, rims);
    const put = (s, k) => { sq.setFromEuler(s.me.rotation); for (let i = 0; i < 4; i++) { const [x, y] = s.P[Math.min(i, s.P.length - 1)]; sv.set(x, y, 0).applyQuaternion(sq).add(s.me.position).toArray(sp, (k * 4 + i) * 3); sv.set(0, 0, 1).applyQuaternion(sq).toArray(sn, (k * 4 + i) * 3); } };
    const sent = () => { const n = S.shards.length; pile.visible = rims.visible = n > 0; camG.setDrawRange(0, n * 6); lg.setDrawRange(0, n * 8); camG.attributes.position.needsUpdate = camG.attributes.normal.needsUpdate = true; };
    S.shards = []; sent(); S.smash = (i, sx, sy) => {
      if (S.shards.length + 76 > MAXS) S.shards.length = 0;
      const p = S.panes[i], W2 = .47, H2 = .57, cx = Math.max(-.4, Math.min(.4, sx)), cy = Math.max(-.5, Math.min(.5, sy)), an = [[W2, H2], [-W2, H2], [-W2, -H2], [W2, -H2]].map(([a, b]) => Math.atan2(b - cy, a - cx)); for (let k = 0; k < 11; k++) an.push(-Math.PI + (k + .15 + Math.random() * .7) / 11 * 6.2832); an.sort((a, b) => a - b); p.open(true);
      const edge = (a) => { const c = Math.cos(a), s = Math.sin(a); return Math.min(c > 1e-6 ? (W2 - cx) / c : c < -1e-6 ? (-W2 - cx) / c : 9, s > 1e-6 ? (H2 - cy) / s : s < -1e-6 ? (-H2 - cy) / s : 9); }, rings = an.map((a) => { const e = edge(a); return [0, .1 + Math.random() * .06, .28 + Math.random() * .12, .55 + Math.random() * .16, .84 + Math.random() * .08, 1].map((k) => k * e); });
      for (let k = 0; k < an.length; k++) { const m = (k + 1) % an.length; for (let g = 0; g < 5; g++) {
        const P = [[k, g], [k, g + 1], [m, g + 1], [m, g]].map(([u, v]) => [cx + Math.cos(an[u]) * rings[u][v], cy + Math.sin(an[u]) * rings[u][v]]); if (!g) P.pop(); const mx = P.reduce((a, b) => a + b[0], 0) / P.length, my = P.reduce((a, b) => a + b[1], 0) / P.length;
        const me = { position: new THREE.Vector3(p.q.position.x + mx, p.q.position.y + my, .2), rotation: new THREE.Euler() }, Q = P.map(([a, b]) => [(a - mx) * .985, (b - my) * .985]);
        const stay = g === 4 && Math.random() < .72, dx = mx - cx, dy = my - cy, near = 1 - g / 5; S.shards.push({ me, P: Q, stay, t: stay ? 9e9 : .05 + g * .045 + Math.random() * (g > 2 ? .55 : .05), vx: dx * (2 + near * 3) + (Math.random() - .5) * .5, vy: dy * (1.5 + near * 2) + Math.random() * .6, vz: (Math.random() < .3 ? 1.4 : -1) * (.4 + Math.random() * 2.2 * near + .3), rx: (Math.random() - .5) * 11, ry: (Math.random() - .5) * 11, rz: (Math.random() - .5) * 5, down: 0 }); } }
      S.shards.forEach(put); sent();
    };
    S.fall = (dt) => { let hit = 0, moved = false; for (let k = 0; k < S.shards.length; k++) { const s = S.shards[k]; if ((s.t -= dt) > 0) continue; if (s.down > 2) continue; const m = s.me, floor = m.position.z > .3 ? -9 : .012; s.vy -= 9.8 * dt; m.position.x += s.vx * dt; m.position.y += s.vy * dt; m.position.z += s.vz * dt; m.rotation.x += s.rx * dt; m.rotation.y += s.ry * dt; m.rotation.z += s.rz * dt; if (m.position.z > .3) { if (m.position.y < -1) s.down = 9; put(s, k); moved = true; continue; } if (m.position.y < floor) { m.position.y = floor; s.vy *= -.22; s.vx *= .55; s.vz *= .55; s.rx = s.ry = 0; m.rotation.x = -Math.PI / 2; m.rotation.y = 0; if (!s.down++) hit++; } put(s, k); moved = true; } if (moved) sent(); return hit; };
    S.sweep = () => { S.shards = []; sent(); S.panes.forEach((p) => p.open(false)); };

  }

  /* Zemin: ıslak asfalt, aynalı su birikintileri */
  const ref = (S.ref = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  const U = { tRef: { value: ref.texture }, mRef: { value: new THREE.Matrix4() }, tPud: { value: D.puddles() }, kRef: { value: 1 }, kWet: { value: 0 }, kPud: { value: 0 }, tim: { value: 0 } };
  const am = std({ ...T.asphalt, normalScale: new THREE.Vector2(.8, .8), color: '#c4c6cc' }); S.asfalt = am;
  am.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mRef;varying vec4 vRef;varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vRef=mRef*vec4(vWp,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRef,tPud;uniform float kRef,kWet,kPud,tim;varying vec4 vRef;varying vec3 vWp;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nvec3 pud=texture2D(tPud,vWp.xz*.085).rgb;float wet=clamp(pud.r*kPud+kWet*smoothstep(.36,.48,pud.b),0.,1.);float damp=max(smoothstep(.30,.60,pud.b)*kPud,kWet);diffuseColor.rgb*=mix(1.,.42,max(wet,damp*.7));roughnessFactor=mix(roughnessFactor*mix(1.,.72,damp),.08,wet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec2 rp=vec2(0.);if(kWet>.5){for(int k=0;k<2;k++){vec2 g=vWp.xz*(k==0?2.6:3.7)+float(k)*7.3,c=floor(g),f=fract(g)-.5;float h=fract(sin(dot(c,vec2(41.3,289.1)))*43758.5),a=fract(tim*1.3+h),d=length(f);rp+=f/max(d,.02)*sin((d-a*.5)*42.)*smoothstep(.09,.0,abs(d-a*.5))*(1.-a);}}normal=normalize(mix(normal,normalize(vNormal),wet*.96)+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz*.22);')
      .replace('#include <opaque_fragment>', 'vec2 rv=vRef.xy/vRef.w+(texture2D(normalMap,vNormalMapUv).xy-.5)*mix(.11,.012,wet);float fr=pow(1.-max(dot(normalize(vViewPosition),normalize(vNormal)),0.),3.);vec3 rc=texture(tRef,rv,mix(4.2,.6,wet)).rgb;outgoingLight+=rc*kRef*mix(.05+.42*damp*fr,.16+.84*fr,wet);\n#include <opaque_fragment>');
  };
  const road = (S.road = new THREE.Group()), lay = (w, l, x, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, l), am), p = o.geometry.attributes.position, t = o.geometry.attributes.uv; for (let i = 0; i < 4; i++) t.setXY(i, p.getX(i) + x, p.getY(i) - z); o.rotation.x = -Math.PI / 2; o.position.set(x, 0, z); o.receiveShadow = true; road.add(o); }; lay(7.4, 90, 0, 8); for (const s of [-1, 1]) { lay(6.3, 3.2, s * 6.85, SIM.LANE); lay(4.4, 14, s * 12.2, SIM.LANE + 1); }
  scene.add(road); S.U = U;
  // Tebeşir işareti
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), q = SIM.rng(8); g.strokeStyle = '#fff'; for (let k = 0; k < 260; k++) { const a = q() * 6.3; g.globalAlpha = .2 + q() * .5; g.lineWidth = 1 + q() * 3; g.beginPath(); g.arc(128, 128, 96 + q() * 9, a, a + .12); g.stroke(); } S.spot = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })); S.spot.rotation.x = -Math.PI / 2; S.spot.position.y = .004; scene.add(S.spot); }

  /* Gökyüzü ve ışık */
  const skyM = new THREE.ShaderMaterial({ uniforms: (S.sky = { mood: { value: 0 } }), side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float mood;varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.),w=smoothstep(-.6,1.,v.z);vec3 c=mix(vec3(1.25,.62,.30)*mix(.7,1.15,w),vec3(.80,.46,.46),smoothstep(0.,.22,y));c=mix(c,vec3(.24,.34,.60),smoothstep(.12,.66,y));vec2 p=v.xz/(v.y+.12)*1.4;float f=n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.13+n(p*8.7)*.07;float k=smoothstep(.48,.75,f)*smoothstep(.02,.2,y);c=mix(c,mix(vec3(.62,.50,.60),vec3(1.35,.72,.45),smoothstep(.6,.05,y)),k*.7);if(mood>3.5){c=mix(vec3(.66,.84,1.06),vec3(.10,.30,.78),smoothstep(-.02,.55,y));c=mix(c,mix(vec3(.86,.90,.98),vec3(1.22,1.23,1.24),smoothstep(.5,.8,f)),smoothstep(.40,.66,f)*smoothstep(.0,.14,y)*.92);}else if(mood>2.5)c=mix(vec3(.10,.11,.17),vec3(.012,.018,.05),smoothstep(0.,.5,y))+step(.9975,h(floor(v.xy*260.)+floor(v.z*260.)))*smoothstep(.2,.6,y)*.5;else if(mood>1.5)c=mix(vec3(.13,.13,.17),vec3(.035,.042,.07),smoothstep(0.,.55,y))*(.7+f*.7);else if(mood>.5){c=mix(vec3(1.05,.86,.62),vec3(.30,.52,.86),smoothstep(-.02,.42,y));c=mix(c,vec3(1.12,.98,.86),smoothstep(.46,.76,f)*smoothstep(.02,.22,y)*.8);}gl_FragColor=vec4(c*.8,1.);}` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), skyM)); scene.fog = new THREE.FogExp2('#33263a', .0125);
  S.envScene = new THREE.Scene(); S.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), skyM)); for (const [x, y, z] of [[4, 5, 3], [-4, 5, 10], [4, 5, -8]]) { const q = new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(22, 14, 7) })); q.position.set(x, y, z); S.envScene.add(q); } { const w = new THREE.MeshBasicMaterial({ color: '#2b211e', side: THREE.DoubleSide }); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(60, 9), w); q.rotation.y = Math.PI / 2; q.position.set(s * 6, 3, 0); S.envScene.add(q); } const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#15141a', side: THREE.DoubleSide })); f.rotation.x = Math.PI / 2; f.position.y = -1.6; S.envScene.add(f); }
  S.hemi = new THREE.HemisphereLight('#7f86b8', '#3a2a22', .75); scene.add(S.hemi);
  const key = (S.key = new THREE.DirectionalLight('#9fb0e8', .8)); key.castShadow = true; key.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 13, bottom: -13, near: 1, far: 50 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; scene.add(key, key.target);
  S.lamps = [0, 1, 2, 3].map((i) => {
    const flood = i === 3, l = new THREE.SpotLight(flood ? '#ffe2b8' : '#ffb163', flood ? 95 : 230, flood ? 14 : 22, flood ? 1.15 : 1.12, .75, 2); if (i === 0 || flood && !low) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0008; l.shadow.normalBias = .03; l.shadow.camera.near = .4; }
    const g = new THREE.Group(); g.add(l, l.target); l.target.position.set(0, -5, 0);
    if (!flood) { const s = i % 2 ? 1 : -1, arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new V(s * 1.7, -.7, 0), new V(s * 1.1, .35, 0), new V(0, .16, 0)), 16, .035, 8), M.dark), hat = new THREE.Mesh(new THREE.ConeGeometry(.34, .24, 20, 1, true), std({ color: '#20242a', side: THREE.DoubleSide, metalness: .6, roughness: .5 })), bulb = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M.lamp), cone = new THREE.Mesh(new THREE.ConeGeometry(2.7, 5.4, 32, 1, true), M.cone), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: '#ff9d4a', transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); hat.position.y = .1; cone.position.y = -2.7; cone.scale.y = 1; { const t = cone.geometry.attributes.uv; for (let k = 0; k < t.count; k++) t.setY(k, 1 - t.getY(k)); } halo.scale.set(2.2, 2.2, 1); g.add(arm, hat, bulb, cone, halo); g.position.set(s * 3.1, 5.6, 0); l.target.position.set(-s * 1.4, -5.6, 0); }
    scene.add(g); return g;
  });
  S.warm = new THREE.PointLight('#ffb668', 0, 9, 2); scene.add(S.warm);
  S.lay = (L) => {
    end.position.z = L.D; [1.5, L.D * .42, L.D * .74].forEach((z, i) => { S.lamps[i].position.z = z; }); S.lamps[3].position.set(0, 3.5, L.D - .5); S.lamps[3].children[1].position.set(0, -3.5, -2.4);
    S.spot.position.x = X(L.x0); S.sweep();
  };

  /* Oyun nesneleri */
  S.car = (hue) => {
    const g = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color: ['#c9c4b6', '#7d1418', '#1d3f5e', '#7a7f45'][hue], metalness: .25, roughness: .34, clearcoat: 1, clearcoatRoughness: .08 }), chrome = std({ color: '#c8ccd2', metalness: 1, roughness: .18 }), rub = std({ color: '#0f1012', roughness: .85 }), gl = std({ color: '#0a0f14', roughness: .04, metalness: .2, envMapIntensity: 2.2 });
    const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    const ext = (pts, w, m, holes) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); if (holes) { for (const z of [-1.08, 1.08]) { s.lineTo(z - .36, pts[0][1]); s.absarc(z, .33, .37, Math.PI, 0, true); } } pts.slice(1).forEach((p) => s.lineTo(...p)); const e = new THREE.ExtrudeGeometry(s, { depth: w - .1, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 14 }); e.translate(0, 0, -(w - .1) / 2); e.rotateY(-Math.PI / 2); return add(e, m, 0, 0, 0); };
    ext([[-1.7, .3], [1.7, .3], [1.73, .62], [1.62, .76], [.72, .86], [-1.08, .88], [-1.66, .84], [-1.73, .6]], 1.66, paint, true);
    ext([[-1.2, .86], [.78, .86], [.3, 1.27], [-.92, 1.29]], 1.42, gl); ext([[-.95, 1.27], [.32, 1.25], [.2, 1.32], [-.8, 1.335]], 1.36, paint);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.05, .44, .09), paint, s * .69, 1.07, -.2); add(new THREE.BoxGeometry(.03, .04, 3.2), chrome, s * .845, .62, 0); add(new THREE.BoxGeometry(.16, .11, .1), paint, s * .84, .95, .55);
      for (const z of [-1.08, 1.08]) { add(new THREE.TorusGeometry(.235, .085, 12, 26), rub, s * .74, .32, z).rotation.y = Math.PI / 2; add(new THREE.CylinderGeometry(.19, .19, .1, 22), chrome, s * .76, .32, z, 0, Math.PI / 2); for (let k = 0; k < 6; k++) add(new THREE.CylinderGeometry(.028, .028, .11, 8), rub, s * .765, .32 + Math.sin(k * 1.047) * .11, z + Math.cos(k * 1.047) * .11, 0, Math.PI / 2); }
      const t = add(new THREE.BoxGeometry(.34, .15, .05), std({ color: '#5a0606', emissive: '#ff1a10', emissiveIntensity: .9, roughness: .2 }), s * .6, .68, -1.77); (g.tail ||= []).push(t.material); add(new THREE.BoxGeometry(.3, .15, .05), std({ color: '#fff', emissive: '#fff1cf', emissiveIntensity: .3, roughness: .1 }), s * .6, .64, 1.75); }
    for (const z of [-1.8, 1.8]) add(new THREE.BoxGeometry(1.64, .1, .1), chrome, 0, .43, z); const pl = add(new THREE.PlaneGeometry(.46, .11), new THREE.MeshStandardMaterial({ map: D.sign('34 FLS 915', '#e8e8e4', '#111', 512, 122) }), 0, .56, -1.79); pl.rotation.y = Math.PI; return g;
  };
  S.torus = (() => { const g = new THREE.TorusGeometry(.27, .085, 14, 44), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + Math.sin(a * 13 + u.getY(i) * 12.566) * .02; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * (1 + Math.sin(a * 13 + u.getY(i) * 12.566) * .1)); } g.computeVertexNormals(); return g; })();
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'), q = SIM.rng(4); g.fillStyle = '#9a5420'; g.fillRect(0, 0, 1024, 256); for (let k = 0; k < 2600; k++) { g.save(); g.translate(q() * 1024, q() * 256); g.rotate(q() * 6.3); g.fillStyle = ['#ecd3a0', '#dcb878', '#f3e2bd'][k % 3]; g.beginPath(); g.ellipse(0, 0, 7, 3.6, 0, 0, 7); g.fill(); g.restore(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; S.bun = std({ map: t, bumpMap: t, bumpScale: .5, roughness: .55, emissive: '#ff8a2a', emissiveIntensity: .16 }); }
  S.cart = (corn) => {
    const g = new THREE.Group(), red = std({ ...T.metal, color: corn ? '#b98a1e' : '#8e1c1a', metalness: .2 }), br = std({ color: '#c39a4a', metalness: 1, roughness: .28 }), gl = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .16, roughness: .04, side: THREE.DoubleSide, depthWrite: false });
    const add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = m !== gl; q.receiveShadow = true; g.add(q); return q; };
    add(new THREE.BoxGeometry(1.3, .42, .76), red, 0, .82, 0); add(new THREE.BoxGeometry(1.34, .04, .8), br, 0, 1.05, 0); add(new THREE.BoxGeometry(1.34, .04, .8), br, 0, .6, 0); add(new THREE.BoxGeometry(1.2, .52, .68), gl, 0, 1.33, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) add(new THREE.CylinderGeometry(.018, .018, .84, 8), br, a * .61, 1.46, b * .35); add(new THREE.BoxGeometry(1.46, .05, .96), red, 0, 1.89, 0); add(new THREE.BoxGeometry(1.1, .02, .1), M.lamp, 0, 1.855, 0);
    const ear = std({ color: '#e2a92c', roughness: .5, emissive: '#ff9a20', emissiveIntensity: .12 }), husk = std({ color: '#7f9a4c', roughness: .8 });
    for (let k = 0; k < 15; k++) { const x = -.46 + (k % 5) * .23, y = 1.16 + (k / 5 | 0) * .14, z = -.12 + (k % 2) * .2; if (corn) { const q = add(new THREE.CapsuleGeometry(.045, .2, 5, 10), ear, x, y, z); q.rotation.set(1.45, 0, k * .3); add(new THREE.ConeGeometry(.05, .16, 7), husk, x, y - .01, z + .17).rotation.x = -1.6; } else { const q = add(S.torus, S.bun, x, y, z); q.scale.setScalar(.45); q.rotation.set(1.2, 0, k); } }
    const sm = new THREE.MeshStandardMaterial({ map: D.sign(corn ? 'SÜT MISIR' : 'TAZE SİMİT', corn ? '#7a5510' : '#8e1c1a', '#ffe3a1', 1024, 240) }); for (const s of [-1, 1]) { const q = add(new THREE.PlaneGeometry(1.1, .26), sm, 0, .82, s * .385); if (s < 0) q.rotation.y = Math.PI; } for (const s of [-1, 1]) { const h = add(new THREE.CylinderGeometry(.014, .014, .34, 6), br, -.8, 1.0, s * .26); h.rotation.z = Math.PI / 2; } const bar = add(new THREE.CylinderGeometry(.018, .018, .56, 8), br, -.96, 1.0, 0); bar.rotation.x = Math.PI / 2;
    g.wheels = [-.42, .42].map((x) => { const w = new THREE.Group(); w.position.set(x, .3, 0); for (const z of [-.42, .42]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.27, .03, 8, 30), M.dark); t.position.z = z; w.add(t); for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .52, 5), br); s.rotation.z = k * .785; s.position.z = z; w.add(s); } } g.add(w); return w; }); return g;
  };
  const cloths = D.sheets(), rope = std({ color: '#cfc6b2', roughness: 1 });
  S.sheet = (h) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(h.w, h.top - h.bot, 30, 14), std({ map: cloths[h.hue], normalMap: T.weave, side: THREE.DoubleSide, roughness: .95 })); m.castShadow = m.receiveShadow = true; m.position.set(X(h.x), (h.top + h.bot) / 2, h.z); m.home = m.geometry.attributes.position.array.slice(); g.add(m); g.cloth = m; const l = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, 9.64, 5), rope); l.rotation.z = Math.PI / 2; l.position.set(0, h.top + .015, h.z); g.add(l); for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.03, .11, .05), M.wood); p.position.set(X(h.x) + (k / 4 - .5) * (h.w - .1), h.top + .01, h.z); g.add(p); } return g; };
  S.M = M; S.T = T; S.std = std; S.make = { bag, rot, facade, pane }; return S;
}
