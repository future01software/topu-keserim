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
  bitir(tepe = .9, yum = 1.6) { const d = this.d; let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); let n = 0; for (let i = 0; i < d.length; i++) { d[i] = Math.tanh(d[i] / m * yum); n = Math.max(n, Math.abs(d[i])); } const son = Math.min(400, d.length); for (let i = 0; i < d.length; i++) d[i] *= tepe / n * Math.min(1, (d.length - i) / son); return d; }
}

export const TARIF = {
  // Toplar: önce derinin şaklaması, sonra içi hava dolu gövdenin tok sesi
  deri: () => new Kayit(.4).gur(1900, .7, .5, .006).gur(420, .7, .8, .022).kip(84, 1, .062, 1.1).kip(196, .75, .05, .3).kip(338, .42, .036).kip(520, .2, .024).bitir(),
  plastik: () => new Kayit(.35).gur(2700, .8, .3, .004).kip(228, .9, .06, .35).kip(486, .5, .042, .15).kip(870, .22, .028).kip(1420, .08, .016).bitir(.75),
  gazete: () => new Kayit(.4).gur(520, .6, .7, .024).kip(120, .5, .03, .4).tik(46, 1500, 5200, .55, .01, .07).bitir(.75),
  basket: () => new Kayit(.6).gur(1300, .7, .35, .005).kip(72, 1, .085, .9).kip(158, .6, .075, .35).kip(604, .16, .15).kip(872, .11, .12).kip(1240, .05, .08).bitir(),
  patlak: () => new Kayit(.5).gur(300, .6, 1, .05).kip(66, .8, .045, .5).gur(3200, .7, .14, .12, .02, .02).tik(12, 500, 1400, .4, .02, .05, .006).bitir(.85),
  karpuz: () => new Kayit(.35).gur(700, .7, .5, .012).kip(104, 1, .05, .35).kip(176, .7, .042, .15).kip(301, .3, .028).gur(1700, .8, .2, .022, .004, .012).bitir(),
  corap: () => new Kayit(.3).gur(330, .5, 1, .035, .003).kip(92, .5, .035, .3).gur(1400, .6, .16, .02, .003).bitir(.65),
  kutu: () => { const k = new Kayit(.5).gur(4200, .7, .35, .006); [[1184, .7, .08], [1733, .6, .11], [2461, .45, .09], [3312, .3, .07], [4727, .2, .05], [386, .4, .03]].forEach((m) => k.kip(...m)); return k.tik(9, 2200, 6000, .4, .02, .05).bitir(.7); },
  voleybol: () => new Kayit(.35).gur(1500, .7, .8, .008).gur(560, .7, .5, .014).kip(168, .8, .045, .6).kip(372, .3, .03).bitir(.85),
  altin: () => new Kayit(1).gur(1900, .7, .4, .006).gur(420, .7, .7, .02).kip(84, 1, .06, 1.1).kip(196, .75, .05, .3).kip(338, .4, .036).kip(1760, .07, .3).kip(2637, .045, .24).kip(4186, .02, .16).bitir(),
  // Abanınca alta binen tok darbe
  aban: () => new Kayit(.35).kip(56, 1, .075, 1.3).kip(174, .6, .05, .8).gur(300, .6, .7, .03).bitir(),
  // File: ipler gerilir (hışırtı), top ağı çeker (yumuşak pat), ağ sallanıp durulur
  file: () => new Kayit(1.1).kip(98, .32, .05, .5, .012).gur(420, .5, .32, .05, .012).gur(2500, .55, .55, .1, .03).gur(5200, .7, .28, .07, .02).tik(170, 1800, 7000, .34, .05, .13).gur(1700, .6, .13, .16, .12, .2).tik(46, 1500, 5000, .16, .1, .2, .003, .25).bitir(.9, 1.3),
  // Garaj kapısı: ince sac levha gümler, sonra yuvasında zangırdar
  kapi: () => { const k = new Kayit(1.2).gur(900, .6, .5, .012); [[61, .9, .16], [94, .8, .2], [143, .6, .22], [208, .5, .2], [281, .42, .18], [367, .34, .16], [452, .28, .14], [588, .22, .12], [747, .16, .1], [1012, .1, .08], [1385, .06, .06]].forEach(([f, g, w]) => k.kip(f, g, w, .05)); for (let i = 0, t = .05; i < 9; i++, t += .038 + rnd() * .018) { const e = Math.exp(-i * .42) * .4; k.gur(1500 + rnd() * 900, 1.2, e, .008, .0005, t).kip(281 + rnd() * 180, e * .4, .03, 0, t); } return k.bitir(.95); },
  // Direk: içi boş boru
  direk: () => { const k = new Kayit(1.1).gur(2600, .7, .4, .004).kip(128, .7, .04, .5); [[438, .8, .3], [1196, .6, .24], [2318, .36, .17], [3764, .2, .1], [446, .4, .27]].forEach((m) => k.kip(...m)); return k.bitir(.9); },
  // Tel örgü: halkalar birbirine vurur
  tel: () => { const k = new Kayit(1).gur(700, .6, .4, .02); for (let i = 0; i < 60; i++) { const t = -Math.log(1 - rnd() * .98) * .16, g = .34 * Math.exp(-t * 3.5) * (.3 + rnd()); k.kip(1700 + rnd() * 3600, g, .02 + rnd() * .03, 0, t); } return k.gur(3400, .7, .25, .14, .01).bitir(.75, 1.2); },
  // Barajdaki çocuğun gövdesi ve kalecinin eldiveni
  govde: () => new Kayit(.3).gur(520, .6, .9, .022).gur(1500, .8, .25, .008).kip(88, 1, .045, .6).kip(232, .45, .035, .3).bitir(.85),
  eldiven: () => new Kayit(.3).gur(1250, .7, .9, .011).gur(380, .7, .6, .028).kip(118, .7, .042, .5).kip(236, .25, .03).bitir(.9),
};
const hazir = {};
export function kayit(k) { if (!hazir[k]) { const d = TARIF[k](), b = hazir[k] = new AudioBuffer({ length: d.length, numberOfChannels: 1, sampleRate: HZ }); b.copyToChannel(d, 0); } return hazir[k]; }
