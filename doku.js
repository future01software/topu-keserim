// Kodla üretilen yüzey dokuları: asfalt, sıva, tuğla, kaldırım, kumaş, pencere, tabela, top.
import * as THREE from 'three';

const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Kenarları birleşen gürültü. n: karo başına hücre
function noise(size, n, seed) {
  const r = rng(seed), g = Float32Array.from({ length: n * n }, r), o = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size * n, y0 = v | 0, fy = v - y0, sy = fy * fy * (3 - 2 * fy), a = (y0 % n) * n, b = ((y0 + 1) % n) * n;
    for (let x = 0; x < size; x++) {
      const u = x / size * n, x0 = u | 0, fx = u - x0, sx = fx * fx * (3 - 2 * fx), i = x0 % n, j = (x0 + 1) % n;
      o[y * size + x] = (g[a + i] * (1 - sx) + g[a + j] * sx) * (1 - sy) + (g[b + i] * (1 - sx) + g[b + j] * sx) * sy;
    }
  }
  return o;
}
function fbm(size, n, oct, seed) {
  const o = new Float32Array(size * size); let a = .5, sum = 0;
  for (let k = 0; k < oct && n <= size; k++, n *= 2, a *= .5) { const q = noise(size, n, seed + k * 17); for (let i = 0; i < o.length; i++) o[i] += q[i] * a; sum += a; }
  for (let i = 0; i < o.length; i++) o[i] /= sum;
  return o;
}
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function tex(c, color = true, rep = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// f(i, x, y) -> [r, g, b (0..255), yükseklik (0..1), pürüz (0..1)]
function surface(size, tile, bump, f) {
  const [a, ga] = canvas(size), [b, gb] = canvas(size), [c, gc] = canvas(size), A = ga.createImageData(size, size), B = gb.createImageData(size, size), C = gc.createImageData(size, size), H = new Float32Array(size * size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const q = f(i, x, y), k = i * 4; A.data[k] = q[0]; A.data[k + 1] = q[1]; A.data[k + 2] = q[2]; H[i] = q[3]; B.data[k] = B.data[k + 1] = B.data[k + 2] = q[4] * 255; A.data[k + 3] = B.data[k + 3] = C.data[k + 3] = 255;
  }
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const dx = (H[y * size + (x + 1) % size] - H[y * size + (x + size - 1) % size]) * bump, dy = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * bump, l = Math.hypot(dx, dy, 1), k = i * 4;
    C.data[k] = (-dx / l * .5 + .5) * 255; C.data[k + 1] = (dy / l * .5 + .5) * 255; C.data[k + 2] = (1 / l * .5 + .5) * 255;
  }
  ga.putImageData(A, 0, 0); gb.putImageData(B, 0, 0); gc.putImageData(C, 0, 0);
  const o = { map: tex(a), roughnessMap: tex(b, false), normalMap: tex(c, false) };
  for (const t of Object.values(o)) t.repeat.set(1 / tile, 1 / tile);
  return o;
}
const S = 512, mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function asphalt() {
  const big = fbm(S, 3, 4, 1), fine = noise(S, 256, 2), mid = noise(S, 128, 3), cr = fbm(S, 5, 5, 9);
  return surface(S, 3.2, 1.5, (i) => {
    const crack = (1 - step(.0, .006, Math.abs(cr[i] - .5))) * step(.5, .62, big[i]) * .7, st = step(.62, .95, mid[i]), v = 50 + big[i] * 26 + fine[i] * 16 + st * 18 - crack * 34;
    return [v * 1.0, v * .98, v * .98, fine[i] * .34 + mid[i] * .5 - crack * .9, .74 + big[i] * .2];
  });
}
export function plaster() {
  const big = fbm(S, 4, 5, 21), fine = noise(S, 200, 22), chip = fbm(S, 6, 5, 25), run = noise(S, 48, 26);
  return surface(S, 3.4, 1.1, (i, x, y) => {
    const streak = run[((y >> 5) * S) + x] * .10, c = step(.68, .80, chip[i]) * .16, v = 1 - big[i] * .2 - streak * .5 - fine[i] * .04;
    return [mix(255 * v, 142, c), mix(252 * v, 132, c), mix(246 * v, 122, c), big[i] * .55 + fine[i] * .22 - c * .5, .86];
  });
}
export function brick() {
  const big = fbm(S, 4, 4, 31), fine = noise(S, 160, 32), R = rng(33), tone = Array.from({ length: 256 }, R), W = S / 8, H = S / 16;
  return surface(S, 1.9, 2, (i, x, y) => {
    const row = y / H | 0, u = (x + (row % 2) * W / 2) % S, col = u / W | 0, fx = u % W, fy = y % H, e = Math.min(fx, W - fx, fy, H - fy) + fine[i] * 2.2, b = step(2.2, 4.6, e), t = tone[row * 16 + col], v = .62 + t * .36 + big[i] * .25 - fine[i] * .12;
    return [mix(120 + big[i] * 30, 176 * v, b), mix(112 + big[i] * 28, 96 * v, b), mix(104 + big[i] * 25, 74 * v, b), b * .8 + fine[i] * .22, mix(.95, .8, b)];
  });
}
export function pavers() {
  const big = fbm(S, 4, 4, 41), fine = noise(S, 220, 42), R = rng(43), tone = Array.from({ length: 64 }, R), W = S / 4;
  return surface(S, 1.6, 1.8, (i, x, y) => {
    const fx = x % W, fy = y % W, e = Math.min(fx, W - fx, fy, W - fy), b = step(1.5, 5, e), v = (110 + tone[(y / W | 0) * 4 + (x / W | 0)] * 34 + big[i] * 40 + fine[i] * 16) * mix(.45, 1, b);
    return [v, v * .97, v * .92, b * .7 + fine[i] * .2, .82];
  });
}
export function metal() { // Boyalı, yer yer paslı sac
  const big = fbm(S, 4, 5, 51), fine = noise(S, 190, 52), run = noise(S, 60, 53);
  return surface(S, 2.6, 1.2, (i, x, y) => {
    const rust = step(.66, .82, big[i] + run[(y >> 6) * S + x] * .1) * .45, v = 1 - big[i] * .22 - fine[i] * .05;
    return [mix(255 * v, 122, rust), mix(255 * v, 74, rust), mix(255 * v, 46, rust), big[i] * .4 + rust * .25 * fine[i], mix(.42, .92, rust)];
  });
}
// Su birikintisi haritası: kırmızı kanal ıslaklık
export function puddles() {
  const a = fbm(S, 5, 5, 61), b = noise(S, 90, 62), [c, g] = canvas(S), d = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { d.data[i * 4] = step(.50, .575, a[i]) * 255; d.data[i * 4 + 1] = b[i] * 255; d.data[i * 4 + 2] = a[i] * 255; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0); return tex(c, false);
}
export function weave() {
  const f = noise(256, 128, 71), w = fbm(256, 4, 3, 72);
  return surface(256, .35, 1.4, (i, x, y) => [255, 255, 255, (Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2)) * .25 + f[i] * .2 + w[i] * .5, .92]).normalMap;
}
export function sheets() { // Çamaşır desenleri
  return [
    (g) => { g.fillStyle = '#e9e4da'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#8fa9bd'; for (let x = 16; x < 512; x += 64) { g.fillRect(x, 0, 20, 256); g.fillRect(x + 26, 0, 3, 256); } },
    (g) => { g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, 512, 256); const r = rng(5); for (let i = 0; i < 80; i++) { const x = r() * 512, y = r() * 256; g.fillStyle = ['#a8433f', '#c58a3c', '#5f7f5a'][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 6, y + Math.sin(k * 1.257) * 6, 4.4, 0, 7); g.fill(); } g.fillStyle = '#ecd9a0'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } },
    (g) => { g.fillStyle = '#efece6'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#b8b2a6'; g.lineWidth = 2; g.strokeRect(10, 10, 492, 236); },
    (g) => { g.fillStyle = '#7d2f33'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#d8c9a6'; for (let y = 20; y < 256; y += 54) for (let x = 0; x < 512; x += 32) { g.save(); g.translate(x + 16, y); g.rotate(.785); g.fillRect(-7, -7, 14, 14); g.restore(); } },
    (g) => { g.fillStyle = '#3f6173'; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(240,235,220,.55)'; for (let x = 0; x < 512; x += 48) g.fillRect(x, 0, 14, 256); for (let y = 0; y < 256; y += 48) g.fillRect(0, y, 512, 14); },
  ].map((f) => { const [c, g] = canvas(512, 256); f(g); return tex(c); });
}
// Sekiz pencere: 0-3 ışıklı, 4-7 karanlık. 4x2 karo
export function windows() {
  const [c, g] = canvas(1024, 1024), [e, h] = canvas(1024, 1024), r = rng(81); h.fillStyle = '#000'; h.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 8; i++) {
    const x = i % 4 * 256, y = (i / 4 | 0) * 512, lit = i < 4;
    for (const [q, on] of [[g, 1], [h, lit]]) {
      if (!on) continue; q.save(); q.beginPath(); q.rect(x, y, 256, 512); q.clip();
      const f = q.createRadialGradient(x + 128, y + 90, 10, x + 128, y + 220, 380);
      if (lit) { const [a, b] = [['#ffe2ae', '#a85a22'], ['#ffd08a', '#8a451b'], ['#cfe0ff', '#3b5e9c'], ['#fff0cf', '#b9793c']][i]; f.addColorStop(0, a); f.addColorStop(1, b); } else { f.addColorStop(0, '#1a2230'); f.addColorStop(1, '#080b12'); }
      q.fillStyle = f; q.fillRect(x, y, 256, 512);
      if (lit) { q.fillStyle = 'rgba(40,18,8,.55)'; if (i === 0) { q.fillRect(x + 150, y + 210, 70, 300); q.beginPath(); q.arc(x + 185, y + 190, 34, 0, 7); q.fill(); } if (i === 1) { q.fillRect(x + 30, y + 300, 190, 220); q.fillRect(x + 60, y + 240, 40, 70); } if (i === 3) for (let k = 0; k < 9; k++) { q.beginPath(); q.ellipse(x + 60 + k * 14, y + 440 - r() * 90, 8, 46, (k - 4) * .22, 0, 7); q.fill(); } }
      // Tül perde
      const tone = lit ? 'rgba(255,232,196,' : 'rgba(150,160,180,';
      for (const s of [0, 1]) for (let k = 0; k < 9; k++) { q.fillStyle = tone + (lit ? .16 + (k % 2) * .16 : .05 + (k % 2) * .06) + ')'; q.fillRect(x + (s ? 256 - (k + 1) * 9 : k * 9), y, 9, 512); }
      if (i === 5 || i === 2) for (let k = 0; k < 26; k++) { q.fillStyle = k % 2 ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.07)'; q.fillRect(x, y + k * 11, 256, 6); }
      q.restore();
    }
  }
  return { map: tex(c, true, false), emissiveMap: tex(e, true, false) };
}
export function sign(text, bg, ink, w = 1024, h = 192) {
  const [c, g] = canvas(w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, 'rgba(0,0,0,.35)'); f.addColorStop(.5, 'rgba(255,255,255,.12)'); f.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${h * .72}px "Saira Condensed","Arial Narrow",sans-serif`; g.fillText(text, w / 2, h * .54, w * .92); return tex(c, true, false);
}
export function shelves() { // Vitrin içi: ışıklı raflar ve ürünler
  const [c, g] = canvas(1024, 512), r = rng(95), f = g.createLinearGradient(0, 0, 0, 512); f.addColorStop(0, '#ffe3b0'); f.addColorStop(1, '#8a5a30'); g.fillStyle = f; g.fillRect(0, 0, 1024, 512);
  for (let s = 0; s < 4; s++) { const y = 118 + s * 118; let x = 6; while (x < 1010) { const w = 14 + r() * 30, h = 34 + r() * 52, n = 1 + (r() * 4 | 0); g.fillStyle = `hsl(${[8, 28, 45, 95, 205, 350][r() * 6 | 0]} ${30 + r() * 35}% ${26 + r() * 34}%)`; for (let k = 0; k < n && x < 1010; k++) { g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(255,245,220,.35)'; g.fillRect(x + 2, y - h * .65, w - 4, h * .25); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + w - 3, y - h, 3, h); g.fillStyle = `hsl(${r() * 50 | 0} 45% 40%)`; x += w + 3; } x += r() * 22; } g.fillStyle = '#4a2f1a'; g.fillRect(0, y, 1024, 10); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, y + 10, 1024, 12); }
  return tex(c, true, false);
}
export function glow() { const [c, g] = canvas(128), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(.35, 'rgba(255,255,255,.45)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); return tex(c, true, false); }
export function fade() { const [c, g] = canvas(4, 128), f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = f; g.fillRect(0, 0, 4, 128); return tex(c, true, false); }

// Klasik 32 parçalı deri top
export function football() {
  const F = (1 + Math.sqrt(5)) / 2, V = [], T = [], n = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
  for (const a of [-1, 1]) for (const b of [-F, F]) V.push(n([0, a, b]), n([a, b, 0]), n([b, 0, a]));
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const d = (p, q) => V[p][0] * V[q][0] + V[p][1] * V[q][1] + V[p][2] * V[q][2]; if (d(i, j) > .4 && d(j, k) > .4 && d(i, k) > .4) T.push(n([0, 1, 2].map((q) => V[i][q] + V[j][q] + V[k][q]))); }
  const W = 1024, H = 512, dirt = fbm(512, 6, 5, 91), [a, ga] = canvas(W, H), [b, gb] = canvas(W, H), A = ga.createImageData(W, H), B = gb.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = x / W * 6.28318, t = y / H * Math.PI, v = [-Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)]; let m1 = -2, m2 = -2, who = 0;
    for (let i = 0; i < 32; i++) { const q = i < 12 ? V[i] : T[i - 12], d = q[0] * v[0] + q[1] * v[1] + q[2] * v[2] - (i < 12 ? .0 : -.018); if (d > m1) { m2 = m1; m1 = d; who = i; } else if (d > m2) m2 = d; }
    const seam = step(0, .016, m1 - m2), g = dirt[y * 512 + (x >> 1)], c = (who < 12 ? 26 : 226) * mix(.35, 1, seam) * (1 - g * .28), i = (y * W + x) * 4;
    A.data[i] = c; A.data[i + 1] = c * .985; A.data[i + 2] = c * .95; B.data[i] = B.data[i + 1] = B.data[i + 2] = seam * 200; A.data[i + 3] = B.data[i + 3] = 255;
  }
  ga.putImageData(A, 0, 0); gb.putImageData(B, 0, 0); return { map: tex(a), bumpMap: tex(b, false) };
}

// Elle çizilmiş tebeşir hedefi
export function chalk() {
  const [c, g] = canvas(512), r = rng(41); g.translate(256, 256); g.lineCap = 'round';
  const ring = (R, w, n) => { for (let k = 0; k < n; k++) { const e = r() * 6.28, o = (r() - .5) * 9, p = (r() - .5) * 9; g.strokeStyle = `rgba(255,252,240,${.45 + r() * .4})`; g.lineWidth = w * (.5 + r() * .6); g.beginPath(); for (let i = 0; i <= 80; i++) { const a = e + i / 80 * 6.6, q = R + Math.sin(a * 3 + e) * 4 + (r() - .5) * 2.5; g.lineTo(Math.cos(a) * q + o, Math.sin(a) * q + p); } g.stroke(); } };
  ring(226, 20, 4); ring(112, 15, 3); g.fillStyle = 'rgba(255,252,240,.85)'; g.beginPath(); g.arc(3, -2, 27, 0, 7); g.fill();
  // Tebeşirin tutmadığı yerler
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${.2 + r() * .6})`; g.fillRect(r() * 512 - 256, r() * 512 - 256, 1 + r() * 3, 1 + r() * 3); }
  return tex(c, true, false);
}

// Toplar. Her biri { geo, mat }: yüzey, biçim ve parlaklık; oyunun kuralını değiştirmez
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function globe(fn, seed) {
  const W = 512, H = 256, n = fbm(512, 8, 5, seed), [a, ga] = canvas(W, H), [b, gb] = canvas(W, H), A = ga.createImageData(W, H), B = gb.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = x / W * 6.28318, t = y / H * Math.PI, g = n[y * 512 + x], o = fn([-Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t)], g, p, t), i = (y * W + x) * 4, d = 1 - g * .22;
    for (let k = 0; k < 3; k++) { A.data[i + k] = o[0][k] * d; B.data[i + k] = o[1] * 255; } A.data[i + 3] = B.data[i + 3] = 255;
  }
  ga.putImageData(A, 0, 0); gb.putImageData(B, 0, 0); return { map: tex(a), bumpMap: tex(b, false) };
}
let leather;
export function ball(id, R) {
  const S = () => new THREE.SphereGeometry(R, 40, 28), M = (o) => new THREE.MeshPhysicalMaterial({ bumpScale: 1.2, roughness: .42, clearcoat: .35, clearcoatRoughness: .4, ...o }), C = (l) => l.map(hex), lt = () => (leather ||= football());
  switch (id) {
    case 'plastik': { const [r, w, y] = C(['#d8281e', '#f3efe4', '#f0b51c']); return { geo: S(), mat: M({ ...globe((v, g, p, t) => { const k = p / 6.28318 * 8, e = Math.abs(k - Math.round(k)), cap = t < .28 || t > 2.86; return [cap ? y : Math.floor(k) % 2 ? r : w, cap || e > .03 ? .8 : .4]; }, 51), roughness: .2, clearcoat: .8, clearcoatRoughness: .12 }) }; }
    case 'basket': { const [o, k] = C(['#c9602a', '#1d1512']); return { geo: S(), mat: M({ ...globe((v, g, p) => { const e = Math.min(Math.abs(v[0]), Math.abs(v[1]), Math.abs(Math.abs(v[2]) - .62 - v[1] * v[1] * .18)); return e < .022 ? [k, .1] : [o, .55 + .3 * (Math.sin(v[0] * 95) * Math.sin(v[1] * 95) * Math.sin(v[2] * 95) > .1)]; }, 53), roughness: .62, clearcoat: .1 }) }; }
    case 'voleybol': { const l = C(['#f0c22e', '#f4f1e8', '#1f4f9c']); return { geo: S(), mat: M({ ...globe((v) => { const a = v.map(Math.abs), m = a.indexOf(Math.max(...a)), q = v[(m + 1) % 3] / a[m], z = Math.abs(v[(m + 2) % 3] / a[m]), k = Math.min(2, Math.floor((q + 1) * 1.5)), f = (q + 1) * 1.5, e = Math.min(Math.abs(f - Math.round(f)) * .66, 1 - z); return [l[k], e < .03 ? .1 : .8]; }, 57), roughness: .5, clearcoat: .2 }) }; }
    case 'altin': return { geo: S(), mat: M({ bumpMap: lt().bumpMap, map: globe(() => [[255, 206, 98], .5], 58).map, metalness: 1, roughness: .2, clearcoat: .5, clearcoatRoughness: .1, envMapIntensity: 2.2 }) };
    default: return { geo: S(), mat: M({ ...lt() }) };
  }
}

// Kıyafet atlası: sırt solda, göğüs ortada, kollar sağda; altında şort, ayakkabı, çorap, eldiven
export function kit(k, ao) {
  const N = 1024, [c, g] = canvas(N), r = rng(k.seed || 7), R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x * N, y * N, w * N, h * N); }, arm = k.sleeve || k.shirt;
  R(k.shirt, 0, 0, 1, .4); R(arm, .71, 0, .29, .4); R(k.shorts, 0, .4, 1, .32); R(arm, .84, .44, .14, .26);
  const cloth = [[0, 0, 1, .4], [.84, .44, .14, .26]];
  if (k.style === 'cizgi') for (const [x, y, w, h] of cloth) for (let q = y + .012; q < y + h; q += .034) R(k.trim, x, q, w, .013);
  if (k.style === 'ekose') for (const [x, y, w, h] of cloth) { g.globalAlpha = .5; for (let q = x; q < x + w; q += .05) { R(k.trim, q, y, .02, h); R('#e8e0d0', q + .031, y, .003, h); } for (let q = y; q < y + h; q += .05) { R(k.trim, x, q, w, .02); R('#e8e0d0', x, q + .031, w, .003); } g.globalAlpha = 1; }
  if (k.style === 'ekose') { R('rgba(0,0,0,.35)', .553, .03, .003, .37); for (let q = .06; q < .37; q += .05) { g.fillStyle = '#e8e0d0'; g.beginPath(); g.arc(.5545 * N, q * N, 4, 0, 7); g.fill(); } }
  if (k.style === 'baski') { g.save(); g.translate(.555 * N, .17 * N); g.globalAlpha = .75; g.fillStyle = k.trim; g.beginPath(); g.arc(0, 0, 58, 0, 7); g.fill(); g.fillStyle = k.shirt; for (let q = -40; q < 60; q += 17) g.fillRect(-60, q, 120, 4 + (q + 40) * .08); g.restore(); }
  for (const x of [.168, .555]) { g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 11; g.beginPath(); g.ellipse(x * N, .012 * N, .062 * N, (x < .3 ? .02 : .05) * N, 0, 0, Math.PI); g.stroke(); }
  if (k.style === 'serit') for (const [x, y, w, h] of [[0, .13, .71, .055], [0, .195, .71, .012]]) R(k.trim, x, y, w, h);
  if (k.style === 'batik') { g.save(); g.beginPath(); g.rect(0, 0, N, .4 * N); g.rect(.84 * N, .44 * N, .14 * N, .26 * N); g.clip(); g.lineWidth = 15; for (const [x, y] of [[.168, .2], [.555, .19], [.86, .2], [.91, .57]]) for (let a = 0; a < 5; a++) { g.strokeStyle = a % 2 ? '#f4ead8' : k.trim; g.globalAlpha = .62; g.beginPath(); for (let t = 0; t < 30; t++) { const d = t * 6.5, e = a * 1.257 + t * .13; g.lineTo(x * N + Math.cos(e) * d, y * N + Math.sin(e) * d); } g.stroke(); } g.restore(); }
  const kamuflaj = (l, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x * N, y * N, w * N, h * N); g.clip(); for (let i = 0; i < 1500 * w * h; i++) { g.fillStyle = l[i % l.length]; const a = (x + r() * w) * N, b = (y + r() * h) * N; g.beginPath(); for (let t = 0; t < 7; t++) { const e = t * .9, d = 12 + r() * 30; g.lineTo(a + Math.cos(e) * d * 1.5, b + Math.sin(e) * d); } g.fill(); } g.restore(); };
  if (k.style === 'kamuflaj') for (const c of cloth) kamuflaj(['#3c4a2c', '#8a8458', '#2a3022'], ...c);
  if (k.desen === 'kamuflaj') kamuflaj(['#4a4f58', '#9aa0a8', '#2c3038'], 0, .4, .84, .32);
  if (k.name) { g.save(); g.translate(.168 * N, .115 * N); g.font = '800 58px "Saira Condensed","Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(20,14,18,.9)'; g.strokeText(k.name, 0, 0, 200); g.fillStyle = '#fff8e8'; g.fillText(k.name, 0, 0, 200); g.restore(); }
  // Yıkanmış kumaş: solukluk ve kırışık lekeleri
  for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.022)' : 'rgba(0,0,0,.028)'; g.beginPath(); g.ellipse(r() * N, r() * .72 * N, 12 + r() * 60, 5 + r() * 26, r() * 3, 0, 7); g.fill(); }
  // Baldır ten renginde, altta kısa çorap
  R(k.legs || k.skin, .34, .72, .34, .28); R(k.socks, .34, .925, .34, .075);
  R(k.shoes, 0, .72, .34, .28); R('#d9d5cb', .08, .72, .245, .078); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(.137 * N, (.86 + i * .012) * N); g.lineTo(.183 * N, (.866 + i * .012) * N); g.stroke(); }
  // Renkli sporlar ve kramponlar: taban kenarı, yanda iki çizgi, burunda parlak bölüm. Ayakkabının açılımı 690 x 490 ölçüsünde çizilidir
  if (k.taban) {
    R(k.taban, .08, .72, .245, .078); g.save(); g.beginPath(); g.rect(0, .803 * N, .34 * N, .2 * N); g.clip(); g.translate(0, .72 * N); g.scale(.34 * N / 690, .28 * N / 490); g.lineJoin = 'round';
    g.strokeStyle = k.serit; g.lineWidth = 15; for (const [a, b] of [[[150, 190], [212, 330]], [[184, 180], [236, 300]], [[500, 190], [438, 330]], [[466, 180], [414, 300]]]) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    g.fillStyle = k.serit; g.beginPath(); g.ellipse(322, 448, 88, 34, 0, 0, 7); g.fill(); g.strokeStyle = k.taban; g.lineWidth = 44; g.beginPath(); g.moveTo(62, 150); g.lineTo(130, 305); g.lineTo(205, 402); g.quadraticCurveTo(320, 535, 440, 402); g.lineTo(520, 275); g.lineTo(590, 138); g.stroke();
    g.strokeStyle = k.serit; g.lineWidth = 6; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(292, 250 + i * 22); g.lineTo(354, 258 + i * 22); g.stroke(); } g.restore();
  }
  if (k.terlik) { R(k.socks, 0, .80, .34, .2); R(k.shoes, 0, .855, .34, .06); R('#ffffff', 0, .872, .34, .006); R('#ffffff', 0, .888, .34, .006); }
  R(k.gloves || k.skin, .68, .72, .32, .28);
  g.globalCompositeOperation = 'multiply'; g.drawImage(ao, 0, 0, N, .72 * N, 0, 0, N, .72 * N);
  // Uzakta duranların kıyafeti telefonda yarı boyda saklanır
  let e = c; if (k.ufak) { const [s, q] = canvas(N / 2); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, N / 2, N / 2); c.width = c.height = 0; e = s; }
  const t = tex(e, true, false); t.flipY = false; return t;
}
