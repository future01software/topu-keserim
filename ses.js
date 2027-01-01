// Top, file, kapı ve direk sesleri. Her ses bir kez hesaplanıp saklanır; çalarken tek kaynak açılır, oyun yavaşlamaz.
const HZ = 44100, TAU = Math.PI * 2;
let tohum = 7; const rnd = () => { tohum = Math.imul(tohum ^ tohum >>> 15, 1 | tohum) + 0x6D2B79F5 | 0; return ((tohum ^ tohum >>> 14) >>> 0) / 4294967296; };

class Kayit {
  constructor(s) { this.d = new Float32Array(Math.round(s * HZ)); }
  // Titreşim kipi: f frekans, g güç, w sönme süresi, k ilk andaki tizlik fazlası (vurulan cismin ezilip toparlanması)
  kip(f, g, w, k = 0, at = 0) { const d = this.d, o = Math.round(at * HZ); let p = 0; for (let i = o; i < d.length; i++) { const t = (i - o) / HZ, e = Math.exp(-t / w); if (e < .0005) break; p += f * (1 + k * Math.exp(-t / .014)) / HZ; d[i] += Math.sin(p * TAU) * g * e * Math.min(1, t / .0008); } return this; }
  // Süzülmüş gürültü: f orta frekans, q darlık, a yükseliş, w sönme
  gur(f, q, g, w, a = .0006, at = 0) {
    const d = this.d, o = Math.round(at * HZ), c = TAU * f / HZ, al = Math.sin(c) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(c) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const boost = Math.sqrt(q * HZ / f / 6);
    for (let i = o; i < d.length; i++) { const t = (i - o) / HZ, e = t < a ? t / a : Math.exp(-(t - a) / w); if (t > a && e < .0005) break; const x = rnd() * 2 - 1, y = b * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] += y * g * e * boost; } return this;
  }
  // Çıtırtı: n kısa tıkırtı, yoğunluğu önce hızla artıp sonra seyrelir
  tik(n, lo, hi, g, a, w, len = .0022, at = 0) { for (let i = 0; i < n; i++) { const t = a * rnd() - Math.log(1 - rnd() * .985) * w; this.gur(lo * (hi / lo) ** rnd(), 2.5, g * (.3 + rnd() * .7) * Math.exp(-t / w * .55), len * (.6 + rnd()), .0003, at + t); } return this; }
  // Sokağın yankısı: duvarlardan geç ve boğuk dönen birkaç kopya
  oda(g = .22) { const n = this.d.length, k = new Float32Array(n + Math.round(.16 * HZ)), s = this.d; k.set(s); for (const [ms, w] of [[13, 1], [21, .8], [34, .62], [47, .5], [63, .36], [86, .24], [118, .14]]) { const o = Math.round(ms * HZ / 1000); let y = 0, z = 0; for (let i = 0; i < n; i++) { y += (s[i] - y) * .13; z += (y - z) * .2; k[i + o] += z * g * w; } } this.d = k; return this; }
  bitir(tepe = .9, yum = 1.6) { const d = this.d; let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); let n = 0; for (let i = 0; i < d.length; i++) { d[i] = Math.tanh(d[i] / m * yum); n = Math.max(n, Math.abs(d[i])); } const son = Math.min(400, d.length); for (let i = 0; i < d.length; i++) d[i] *= tepe / n * Math.min(1, (d.length - i) / son); return d; }
}

// p: tizlik, g: gövdenin dolgunluğu, s: derinin şaklaması, u: gövdenin uzaması
const top = (p, g, s = 1, u = 1) => new Kayit(.3).gur(1100 * p ** .5, .5, .34 * s, .005, .0012).gur(300 * p, .5, .8, .016, .0015).kip(66 * p, g, .04 * u, 1).kip(148 * p, .34 * g, .026 * u, .4).kip(291 * p, .1, .016 * u).oda().bitir(.85, 1.1);
export const TARIF = {
  // Toplar: ayağın topa değişi kısa ve boğuktur, ardından içi hava dolu gövde bir kez 'pat' der; çınlama yok
  deri: () => top(1, .8), plastik: () => top(1.65, .55, 1.3), basket: () => top(.82, 1, .8, 1.5), voleybol: () => top(1.3, .7, 1.15), altin: () => top(1.05, .85),
  // File: ipler bir anda gerilir, yumuşak bir 'fış' ile durulur
  file: () => new Kayit(.6).gur(2600, .35, .5, .075, .022).gur(5200, .5, .16, .05, .03).gur(900, .45, .3, .09, .03).kip(82, .2, .05, .3, .01).tik(26, 1800, 4800, .07, .05, .1, .004).oda(.15).bitir(.8, 1),
  // Garaj kapısı: ince sac levha gümler, sonra yuvasında zangırdar
kapi: () => { const k = new Kayit(.8).gur(420, .5, .7, .03); [[58, .9, .1], [91, .7, .12], [143, .5, .12], [212, .6, .1], [297, .45, .08], [431, .28, .06], [640, .12, .05]].forEach(([f, g, w]) => k.kip(f, g, w, .05)); for (let i = 0, t = .06; i < 4; i++, t += .05 + rnd() * .02) k.gur(1100 + rnd() * 500, .8, .14 * Math.exp(-i * .6), .01, .001, t); return k.oda(.3).bitir(.85, 1.1); },
  // İnce sac (klima, çöp konteyneri, araba) ve tok yüzey (bank, tahta)
  sac: () => { const k = new Kayit(.4).gur(1500, .6, .5, .008); [[214, .7, .06], [391, .5, .07], [702, .28, .05], [1130, .12, .04]].forEach((m) => k.kip(...m)); return k.oda(.2).bitir(.8, 1.1); },
  tok: () => new Kayit(.25).gur(900, .6, .6, .007).kip(168, .8, .03, .3).kip(342, .3, .02).oda(.2).bitir(.8, 1.1),
  // Tahta kapı
  tahta: () => new Kayit(.4).gur(600, .6, .7, .016).kip(118, .9, .05, .3).kip(233, .4, .035).oda(.25).bitir(.85, 1.1),
  // Direk: içi boş boru
  direk: () => { const k = new Kayit(1.1).gur(2600, .7, .4, .004).kip(128, .7, .04, .5); [[412, .8, .2], [1096, .4, .15], [2118, .16, .09], [420, .35, .18]].forEach((m) => k.kip(...m)); return k.oda(.2).bitir(.8, 1.1); },
  // Tel örgü: halkalar birbirine vurur
  tel: () => { const k = new Kayit(1).gur(700, .6, .4, .02); for (let i = 0; i < 60; i++) { const t = -Math.log(1 - rnd() * .98) * .16, g = .34 * Math.exp(-t * 3.5) * (.3 + rnd()); k.kip(1700 + rnd() * 3600, g, .02 + rnd() * .03, 0, t); } return k.gur(3400, .7, .25, .14, .01).bitir(.75, 1.2); },
  // Kırılan cam: çatırtı, ardından dökülen parçalar
  cam: () => new Kayit(1).gur(5200, .5, .8, .05).gur(2400, .6, .5, .03).tik(60, 2500, 9000, .5, .03, .2, .006).bitir(.85, 1.2),
  // Barajdaki çocuğun gövdesi ve kalecinin eldiveni
  govde: () => new Kayit(.3).gur(520, .6, .9, .022).gur(1500, .8, .25, .008).kip(88, 1, .045, .6).kip(232, .45, .035, .3).bitir(.85),
  eldiven: () => new Kayit(.3).gur(1250, .7, .9, .011).gur(380, .7, .6, .028).kip(118, .7, .042, .5).kip(236, .25, .03).bitir(.9),
};
const hazir = {};
// Gerçek kayıtlar, 16 bit. vurus.bin: beş top vuruşu; carpma.bin: bir file, üç kepenk; engel.bin (32000 Hz): bir direk, üç tel örgü, bir cam
const havuz = { vurus: [], file: [], kapi: [], direk: [], tel: [], cam: [] }, son = {};
// Hangi ses hangi kayıttan çalar: [kayıt, hız, en tiz, güç]. Tahta kapı, kepenk kaydının ağır ve boğuk çalınışıdır
const GERCEK = { deri: ['vurus', 1, 9000, 1], plastik: ['vurus', 1.32, 12000, .8], basket: ['vurus', .8, 5000, 1.1], voleybol: ['vurus', 1.16, 10000, .9], altin: ['vurus', 1.05, 11000, 1], govde: ['vurus', .78, 1400, 1.4], eldiven: ['vurus', 1.1, 3200, 1.1], file: ['file', 1, 15000, 1], kapi: ['kapi', 1, 12000, 1], tahta: ['kapi', .8, 1300, 1.3], direk: ['direk', 1, 12000, 1], tel: ['tel', 1, 15000, 1], cam: ['cam', 1, 16000, 1] };
// boy: parçaların uzunluğu eşit değilse örnek sayıları
async function al(f, yer, hz = HZ, boy) { const r = await fetch('ses/' + f); if (!r.ok) return; const d = new Int16Array(await r.arrayBuffer()), esit = d.length / yer.length; let o = 0; yer.forEach((k, i) => { const n = boy ? boy[i] : esit, b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: hz }), c = b.getChannelData(0); for (let j = 0; j < n; j++) c[j] = d[o + j] / 32768; o += n; havuz[k].push(b); }); }
export const indir = () => Promise.allSettled([al('vurus.bin', Array(5).fill('vurus')), al('carpma.bin', ['file', 'kapi', 'kapi', 'kapi']), al('engel.bin', ['direk', 'tel', 'tel', 'tel', 'cam'], 32000, [32000, 19200, 19200, 19200, 56000])]);
// Seslendirilmiş sözler tek bir mp3'te art arda durur; her söz kendi aralığından çalınır: [başlangıç, süre]. İnene kadar sözler yalnız yazıyla çıkar.
// ElevenLabs ile üretildi; süreleri araclar/konusma-kes.py verir. Sonu -k olan kız oyuncunun, b- berberin, c- çırağındır. SOZV dosyanın özetidir: tablo eski kayıtla eşleşmesin
const SOZV = '1dd5ba9f4', KONUS = { 'golbe': [0.2, 1.07], 'ters': [1.47, 2.17], 'dolmus': [3.84, 1.96], 'alo': [6, 2.83], 'yine': [9.03, 0.83], 'kimkirdi': [10.06, 1.76], 'gidin': [12.02, 1.22], 'basim': [13.44, 1.43], 'vallahi': [15.07, 2.56], 'kaleci-1': [17.83, 1.71], 'kaleci-2': [19.74, 1.37], 'laf-kaleci-1': [21.31, 1.84], 'laf-kaleci-2': [23.35, 1.52], 'laf-kaleci-3': [25.07, 1.55], 'cevap-kaleci-1': [26.82, 1.21], 'cevap-kaleci-2': [28.23, 1.67], 'laf-seri-2': [30.1, 1.93], 'satici-1': [32.23, 2.18], 'satici-2': [34.61, 1.58], 'cayci': [36.39, 1.63], 'zabita': [38.22, 1.78], 'golbe-k': [40.2, 1.28], 'ters-k': [41.68, 2.76], 'dolmus-k': [44.64, 2.3], 'alo-k': [47.14, 3.28], 'b-derbi': [50.62, 1.68], 'b-perde': [52.5, 2.07], 'b-vurdu': [54.77, 1.16], 'b-kose': [56.13, 3.23], 'b-nerede': [59.56, 2.28], 'c-derbi': [62.04, 1.59], 'c-perde': [63.83, 1.99], 'c-kose': [66.02, 3.3], 'c-nerede': [69.52, 2.19], 'gol-1': [71.91, 1.33], 'gol-2': [73.44, 1.35], 'gol-3': [74.99, 1.52], 'gol-4': [76.71, 1.02], 'gol-5': [77.93, 1.3], 'disari-1': [79.43, 1.02], 'disari-2': [80.65, 1.06], 'direk-1': [81.91, 1.36], 'direk-2': [83.47, 1.73], 'laf-teyze-1': [85.4, 1.76], 'laf-teyze-2': [87.36, 1.94], 'laf-teyze-3': [89.5, 1.43], 'cevap-teyze-1': [91.13, 1.59], 'cevap-teyze-2': [92.92, 1.19], 'laf-yagmur': [94.31, 1.87], 'anne': [96.38, 1.65], 'b-jilet': [98.23, 2.01], 'b-kolonya': [100.44, 2.52], 'b-alkis': [103.16, 2.61], 'b-milim': [105.97, 2.52], 'b-selam': [108.69, 1.86], 'b-kombi': [110.75, 2], 'b-balon': [112.95, 3.1], 'b-kuyruk': [116.25, 2.72], 'b-bebek': [119.17, 2.61], 'b-firca': [121.98, 2.76], 'b-matkap': [124.94, 2.26], 'b-ayna': [127.4, 2.48], 'b-manav': [130.08, 2.36], 'b-vida': [132.64, 2.43], 'b-gormedim': [135.27, 2.89], 'b-mandal': [138.36, 2.71], 'b-yine': [141.27, 3.36], 'b-tiras': [144.83, 3.05], 'b-namaz': [148.08, 2.39], 'b-uc': [150.67, 2.44], 'b-sonhak': [153.31, 3.11], 'b-sakal': [156.62, 2.7], 'b-gerildi': [159.52, 3.5], 'b-gobek': [163.22, 2.46], 'baraj-1': [165.88, 1.65], 'baraj-2': [167.73, 1.69], 'laf-baraj-1': [169.62, 1.34], 'laf-baraj-2': [171.16, 1.28], 'laf-baraj-3': [172.64, 1.69], 'laf-baraj-4': [174.53, 1.75], 'cevap-baraj-1': [176.48, 1.6], 'cevap-baraj-2': [178.28, 0.99], 'laf-altin': [179.47, 1.66], 'laf-poyraz': [181.33, 2.14], 'laf-hali': [183.67, 1.65], 'laf-seri': [185.52, 1.43], 'laf-dustu': [187.15, 1.42] }; let kaset = null;
export async function sozIndir() {
  const r = await fetch('ses/konusma.mp3?v=' + SOZV); if (!r.ok) return; const b = await r.arrayBuffer(), A = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  kaset = await new Promise((f, h) => { const p = new A(1, 1, 24000).decodeAudioData(b, f, h); p?.catch?.(() => {}); });
}
export const sozKayit = (k) => kaset && KONUS[k] ? [kaset, ...KONUS[k]] : null;
// Alttaki yazıda geçen ve kaydı olan sözler
const YAZI = { 'Mahalle derbisi başlıyor!': 'derbi', 'Bütün sokak perdenin arkasında.': 'perde', 'Nasıl vurdu ama!': 'vurdu', 'Nasıl vurdu ama, top köşeye perde gibi oturdu!': 'kose', 'Kaleci nerede, topu arıyor herhâlde!': 'nerede', 'Gol! Jiletten keskin!': 'jilet', 'Kaleciye bir kolonya tutun, kendine gelsin!': 'kolonya', 'Bunu görüp de alkışlamayanın kulağını keserim!': 'alkis', 'Milim milim taradı, köşeye yatırdı!': 'milim', 'Direğe selam verip içeri girdi!': 'selam', 'Bu top değil, kombi patlaması!': 'kombi', 'On ikiden vurdu, düğünde balonları buna patlattırın!': 'balon', 'Dur durak bilmiyor, cumartesi kuyruğu gibi!': 'kuyruk', 'Kaleci aldı! Bebek gibi de sarıldı.': 'bebek', 'Barajdan döndü, çocuğun fırçası bozuldu!': 'firca', 'Et duvarı bu, matkapla girilmez!': 'matkap', 'Direk! Az kaldı aynayı kırıyordum!': 'ayna', 'Kale burada evladım, o taraf manav!': 'manav', 'Ayağına ayar lazım, vidası gevşemiş!': 'vida', 'Cam gitti! Ben görmedim, dükkândaydım.': 'gormedim', 'Çarşaf topu kaptı, mandal bile düşmedi!': 'mandal', 'Yine olmadı. Otur, bir tıraş ol, kafan dağılsın.': 'yine', 'Tıraşı yarım bıraktım, maça çıktım. Hadi bakalım!': 'tiras', 'Baraj değil, bayram namazı safı!': 'namaz', 'Bunu kaçıranın saçını üç numaraya vururum!': 'uc', 'Son hak! Usturayı bıraktım, elim titriyor.': 'sonhak', 'Evladım sakalım uzadı, vur artık!': 'sakal', 'Gerildi, baktı, burnunu çekti. Geliyor!': 'gerildi', 'Ben de topçuydum, sonra göbek çıktı.': 'gobek' };
export const yaziSes = (kim, soz) => { const k = `${{ Berber: 'b', Çırak: 'c' }[kim]}-${YAZI[soz]}`; return kaset && KONUS[k] ? k : ''; };
// Çalınacak ses: kayıt indiyse içlerinden biri (birden çoksa aynısı üst üste gelmez), inmediyse hesaplanan
export function sec(k) { const g = GERCEK[k], l = g && havuz[g[0]], n = l?.length; if (!n) return [kayit(k), 1, 15000, 1]; const i = son[g[0]] = n > 1 ? ((son[g[0]] ?? 0) + 1 + Math.floor(Math.random() * (n - 1))) % n : 0; return [l[i], ...g.slice(1)]; }
export function kayit(k) { if (!hazir[k]) { const d = TARIF[k](), b = hazir[k] = new AudioBuffer({ length: d.length, numberOfChannels: 1, sampleRate: HZ }); b.copyToChannel(d, 0); } return hazir[k]; }
