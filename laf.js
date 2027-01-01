// Atıştan önce laf atanlar, camdaki teyze ve kaçırınca verilen öğütler.
import * as THREE from 'three';
import { secim } from './yorum.js';

const any = (l) => l[Math.floor(Math.random() * l.length)], q = new THREE.Quaternion(), eu = new THREE.Euler();
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Her satır: [ses dosyası, söz]
export const LAF = {
  baraj: [['laf-baraj-1', 'Vur da görelim, topçu!'], ['laf-baraj-2', 'Bacak aranı kapat lan!'], ['laf-baraj-3', 'Bu buradan atamaz, rahat olun.'], ['laf-baraj-4', 'Yüzüme gelirse eve gidiyorum!']],
  kaleci: [['laf-kaleci-1', 'Gel gel, ellerim ısınsın!'], ['laf-kaleci-2', 'Nereye atacağını biliyorum!'], ['laf-kaleci-3', 'Bugün gol yok, dağılın!'], ['laf-kaleci-4', 'Kaleyi kapattım, anahtar bende!'], ['laf-kaleci-5', 'Hadi vur, yemeğe geç kalıyorum!'], ['laf-kaleci-6', 'Ben bu kalede doğdum!']],
  teyze: [['laf-teyze-1', 'Camıma gelirse topu keserim!'], ['laf-teyze-2', 'Oğlum terledin, üşüteceksin!'], ['laf-teyze-3', 'Bir tane daha at, eve gel!'], ['yine', 'Yine mi siz!'], ['gidin', 'Gidin başka yerde oynayın!'], ['basim', 'Başım şişti sabahtan beri!']],
  cevap: { baraj: [['cevap-baraj-1', 'Aynen kardeşim, aynen!'], ['cevap-baraj-2', 'Konuşma da vur!']], kaleci: [['cevap-kaleci-1', 'Hepsini tutarım ben!'], ['cevap-kaleci-2', 'Atarsa gazozlar benden!']], teyze: [['cevap-teyze-1', 'Bağırmayın, bebek uyuyor!'], ['cevap-teyze-2', 'Hadi yemek soğuyor!']] },
  altin: [['baraj', ['laf-altin', 'Top altın lan, kaybetme!']]], abi: [['kaleci', ['laf-abi', 'Çekilin, kaleye abi geçti!']]], poyraz: [['baraj', ['laf-poyraz', 'Poyraz çıktı, topu alır götürür!']]],
  yagmur: [['teyze', ['laf-yagmur', 'Yağmurda top mu oynanır, içeri!']]], okul: [['kaleci', ['laf-okul', 'Zil çalmadan at şunu!']]], hali: [['baraj', ['laf-hali', 'Saat doluyor, para verdik!']]],
  seri: [['baraj', ['laf-seri', 'Bu çocuk milli olur bak!']], ['kaleci', ['laf-seri-2', 'Şansın bitti, bunu tutarım!']]],
  dustu: [['baraj', ['laf-dustu', 'Son hakkın, titreme!']]],
};
// Bu atışta kim ne diyecek: en çok iki kişi, ikincisi cevap verir. Söyleyecek yeni sözü olmayan susar
const sec = (l) => secim(l, 24, (q) => q[1]);
export function banter(c) {
  if (c.n === 0 || !c.sur && Math.random() > .8) return [];
  const who = [...(c.baraj ? ['baraj'] : []), 'kaleci', ...(c.mek === 'hali' || c.mek === 'semt' ? [] : ['teyze'])]; let a = c.sur ? any(LAF[c.sur]) : c.yeni && LAF[c.mek] ? any(LAF[c.mek]) : c.son ? any(LAF.dustu) : c.seri ? any(LAF.seri) : null;
  if (a) a = [a[0], sec([a[1]])]; if (!a?.[1]) { const w = any(who); a = [w, sec(LAF[w])]; } if (!a[1]) return [];
  // Barajın olmadığı yerde onun sözünü kaleci söyler
  if (a[0] === 'baraj' && !c.baraj) a = ['kaleci', a[1]];
  const o = [{ who: a[0], line: a[1], at: 0 }], diger = who.filter((k) => k !== a[0]); if (diger.length && Math.random() < .55) { const w = any(diger), q = sec(LAF.cevap[w]); if (q) o.push({ who: w, line: q, at: 2.3 }); }
  return o;
}

// Kaçırılan atışa bakıp ne yapılacağını söyler. p: çizilen vuruş, s: biten atış
export function advice(s, p) {
  const L = s.L, bent = Math.abs(p.a) + Math.abs(p.b) > 1, out = Math.abs(p.gx) > 2.5 || p.gy > 2.5;
  // Aynı öğüt üst üste gelmez; hepsi yeni söylendiyse satır boş kalır
  const o = (...l) => secim(l, 30) || '';
  if (L.wind && ['disari', 'cam', 'tel'].includes(s.hit)) { const a = L.wind > 0 ? 'sağa' : 'sola', b = L.wind > 0 ? 'Sola' : 'Sağa'; return o(`Rüzgâr topu ${a} attı. ${b} nişan al, sert vurursan az savrulur.`, `Rüzgâr ${a} esiyor. Çizgiyi biraz ${b.toLowerCase()} kaydır.`); }
  switch (s.hit) {
    case 'baraj': return p.yer ? o('Yerden vurunca baraja takılır. Yanından eğri çiz.', 'Yerden geçecek yol yok, topu havalandır.') : p.lob < .3 && !bent ? o('Barajın üstünden aşır: çizgiyi önce yukarı, sonra kapıya çek.', 'Dümdüz gitti. Barajın bir yanından kavis ver.') : bent ? o('Eğriyi biraz daha aç, barajın yanından dolansın.', 'Kavis az kaldı, daha geniş çiz.') : o('Az daha yükselt ya da yanından eğri çiz.', 'Barajdakilerin başına geldi, bir karış daha kaldır.');
    case 'kaleci': return Math.abs(p.gx) < 1.2 ? o('Ortaya attın, kaleci bekliyordu. Köşeye savur.', 'Kaleci yerinden oynamadı. Direğin dibini seç.', 'Orta onun yeri. Çizgiyi köşede bitir.') : p.hiz < -.1 ? o('Köşe doğru, vuruş yavaş. Daha hızlı savur.', 'Yavaş gidince kaleci yetişti. Çizgiyi çabuk çek.') : !bent ? o('Köşe iyi, bir de falso ver ki kaleci ters kalsın.', 'Düz topu okudu. Çizgini biraz bük.', 'Önce öbür yana aç, sonra köşeye kır.') : p.gy < 1.2 ? o('Alçak topu uzanıp aldı. Üst köşeyi dene.', 'Yerden köşeyi kapattı, yukarıyı boş bıraktı.') : o('Az kalmış. Çizgini direğin dibinde bitir.', 'Parmak ucuyla aldı. Bir karış daha köşeye.', 'İyi vuruştu. Falsoyu biraz geç ver.');
    case 'camasir': return o('Çamaşırın yanından dolan ya da altından yerden gönder.');
    case 'car': return o('Arabanın öbür yanından dolan ya da üstünden aşır.');
    case 'sira': return o('Bank alçak, biraz havalandırman yeter.');
    case 'cop': return o('Konteynerin yanından dolan ya da üstünden aşır.');
    case 'cart': return o('Tezgâhın geçmesini bekle, sonra vur.');
    case 'cam': return out ? o('Çizgiyi pencerede bitirdin. Parmağını kapının içinde kaldır.') : o('Havada fazla kırdın. Vuruştan sonra parmağını az oynat.');
    case 'direk': return o('Santim meselesi. Çizgini bir karış içeride bitir.', 'Direğe değdi. Aynı vuruş, azıcık içeri.');
    case 'yavas': return o('Top kapıya varmadı. Parmağını daha hızlı savur.', 'Güç yetmedi, çizgiyi daha çabuk çek.');
    default: return out ? (p.gy > 2.5 ? o('Çok yükseğe bitirdin. Parmağını kapının içinde kaldır.', 'Üstten gitti. Çizgiyi direğin altında bitir.') : o('Çizgi direğin dışında bitti. Biraz içeride bırak.', 'Yandan gitti. Köşeyi değil, köşenin içini hedefle.')) : o('Havada fazla kırdın. Vuruştan sonra parmağını az oynat.', 'Nişan doğruydu, falso fazla geldi.');
  }
}

export function crew(W, mother) {
  return {
    mother,
    lean(L, t, talk, on) {
      const p = mother; mother.skirt.visible = !on; if (!on) return; const n = W.panes[3], s = Math.sin(t * 8), y = n.y - .6; n.open(true); p.g.visible = true; p.loop('idle', t, { still: true }); const h = p.b.hips.position.y; p.hold(0, h, 0, q.setFromEuler(eu.set(.36 + talk * s * .02, Math.sin(t * .7) * .1, 0))); p.face(Math.sin(t * .6) * .2, .16 + s * .06 * talk, .95);
      p.hand('L', .28, h + .09, .42, 1, .2, -.3); if (talk > .5) p.hand('R', -.36, h + .58 + s * .1, .48, -1, -.5, -.2); else p.hand('R', -.26, h + .09, .42, -1, .2, -.3); p.g.position.set(-n.x, y - h + .02, L.D + .18); p.g.rotation.y = Math.PI;
    },
  };
}
