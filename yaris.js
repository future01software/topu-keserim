// "3 Şut" yarışmasının kuralları: kim, sırayla, hangi vuruşu yapar; sonuç tablosu ve eşitlikte penaltı.
// Çizimden bağımsızdır. Sonuç kodları: gol, cift (iki sayılan gol), kaleci, direk, disari
export const DORT = 4;
// Turlar. Her vuruş: [ad, vuruş türü, açıklama]. surpriz: abi, poyraz ya da altın toptan biri
export const TURLAR = {
  karisik: ['Karışık', 'Penaltı, frikik, sürpriz', [['Penaltı', 'penalti', '11 metre, yalnız sen ve kaleci.'], ['Frikik', 'frikik', 'Baraj kuruldu.'], ['Sürpriz', 'surpriz', '']]],
  tek: ['Tek dokunuş', 'Penaltı, frikik, gelen topa vuruş', [['Penaltı', 'penalti', '11 metre, yalnız sen ve kaleci.'], ['Frikik', 'frikik', 'Baraj kuruldu.'], ['1 Dokunuş', 'dokunus', 'Top gelirken köşeye çiz, halka kapanınca bırak.']]],
  aci: ['Üç açı', 'Sağdan, ortadan, soldan', [['Sağ açı', 'aci-sag', 'Sağdan vuruyorsun.'], ['Orta', 'aci-orta', 'Tam karşıdan.'], ['Sol açı', 'aci-sol', 'Soldan vuruyorsun.']]],
};
const SURPRIZ = { abi: 'Kalede abi var, köşeye vur.', poyraz: 'Rüzgâr topu yana atıyor.', altin: 'Altın top: gol iki sayılır.' };
const UZATMA = ['Uzatma', 'penalti', 'Eşitlik! Kaçıran elenir.'];
export const say = (l) => l.reduce((t, v) => t + (v === 'gol' ? 1 : v === 'cift' ? 2 : 0), 0);
// Bilgisayarın vuruşu. Videolardaki gibi yaklaşık yarısı gol olur
const bilgi = (r, zar = Math.random()) => zar < .5 ? r.sur === 'altin' ? 'cift' : 'gol' : zar < .8 ? 'kaleci' : zar < .88 ? 'direk' : 'disari';
// oy: [{ ad, kisi }], kisi: telefondaki gerçek oyuncu mu. zar: 0-1 arası sayı üreten işlev
export function kur(tur, oy, zar = Math.random) {
  const t = TURLAR[tur] || TURLAR.karisik, y = { tur, oy: oy.map((o) => ({ ...o, son: [] })), r: 0, sira: oy.map((_, i) => i), p: 0, bitti: false, birinci: -1, sur: Object.keys(SURPRIZ)[Math.floor(zar() * 3)], uzat: 0 };
  const satir = () => { const [ad, tip, yazi] = y.uzat ? UZATMA : t[2][y.r]; return tip === 'surpriz' ? { ad, tip: '', sur: y.sur, yazi: SURPRIZ[y.sur] } : { ad, tip, sur: null, yazi }; };
  // Uzatmada her tur yeni baştan yazılır: yalnız son penaltılar görünür
  const turBitti = () => {
    y.p = 0; if (!y.uzat && y.r < 2) { y.r++; return; }
    let on = y.sira; if (!y.uzat) { const en = Math.max(...y.oy.map((o) => say(o.son))); on = y.sira.filter((i) => say(y.oy[i].son) === en); } else { const atan = on.filter((i) => say([y.oy[i].uz])); if (atan.length) on = atan; }
    y.sira = on; if (on.length === 1) { y.bitti = true; y.birinci = on[0]; return; } y.uzat++; y.r = 3; for (const i of on) y.oy[i].uz = null;
  };
  const yaz = (v) => { const o = y.oy[y.sira[y.p]]; if (y.uzat) o.uz = v; else o.son[y.r] = v; if (++y.p >= y.sira.length) turBitti(); };
  // Sıra gerçek bir oyuncuya gelene ya da yarışma bitene dek bilgisayarlar vurur
  const ilerle = () => { let n = 0; while (!y.bitti && !y.oy[y.sira[y.p]].kisi && n++ < 400) yaz(bilgi(satir(), zar())); };
  ilerle();
  return Object.assign(y, { satir, yaz: (v) => { if (!y.bitti) { yaz(v); ilerle(); } }, kim: () => y.sira[y.p], satirlar: () => [...t[2].map((q) => q[0]), ...(y.oy.some((o) => 'uz' in o) ? [UZATMA[0]] : [])] });
}
// Atışın sonucunu tablo koduna çevirir
export const kod = (S) => S.done === 'gol' ? S.L.sur === 'altin' ? 'cift' : 'gol' : S.hit === 'kaleci' ? 'kaleci' : S.hit === 'direk' ? 'direk' : 'disari';
