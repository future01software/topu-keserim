// Atıştan önce laf atanlar, camdaki teyze ve kaçırınca verilen öğütler.
import * as THREE from 'three';

const any = (l) => l[Math.floor(Math.random() * l.length)], q = new THREE.Quaternion(), eu = new THREE.Euler();
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Her satır: [ses dosyası, söz]
export const LAF = {
  baraj: [['laf-baraj-1', 'Vur da görelim, topçu!'], ['laf-baraj-2', 'Bacak aranı kapat lan!'], ['laf-baraj-3', 'Bu buradan atamaz, rahat olun.'], ['laf-baraj-4', 'Yüzüme gelirse eve gidiyorum!']],
  kaleci: [['laf-kaleci-1', 'Gel gel, ellerim ısınsın!'], ['laf-kaleci-2', 'Nereye atacağını biliyorum!'], ['laf-kaleci-3', 'Bugün gol yok, dağılın!']],
  teyze: [['laf-teyze-1', 'Camıma gelirse topu keserim!'], ['laf-teyze-2', 'Oğlum terledin, üşüteceksin!'], ['laf-teyze-3', 'Bir tane daha at, eve gel!'], ['yine', 'Yine mi siz!'], ['gidin', 'Gidin başka yerde oynayın!'], ['basim', 'Başım şişti sabahtan beri!']],
  cevap: { baraj: [['cevap-baraj-1', 'Aynen kardeşim, aynen!'], ['cevap-baraj-2', 'Konuşma da vur!']], kaleci: [['cevap-kaleci-1', 'Hepsini tutarım ben!'], ['cevap-kaleci-2', 'Atarsa gazozlar benden!']], teyze: [['cevap-teyze-1', 'Bağırmayın, bebek uyuyor!'], ['cevap-teyze-2', 'Hadi yemek soğuyor!']] },
  altin: [['baraj', ['laf-altin', 'Top altın lan, kaybetme!']]], abi: [['kaleci', ['laf-abi', 'Çekilin, kaleye abi geçti!']]], poyraz: [['baraj', ['laf-poyraz', 'Poyraz çıktı, topu alır götürür!']]],
  yagmur: [['teyze', ['laf-yagmur', 'Yağmurda top mu oynanır, içeri!']]], okul: [['kaleci', ['laf-okul', 'Zil çalmadan at şunu!']]], hali: [['baraj', ['laf-hali', 'Saat doluyor, para verdik!']]],
  seri: [['baraj', ['laf-seri', 'Bu çocuk milli olur bak!']], ['kaleci', ['laf-seri-2', 'Şansın bitti, bunu tutarım!']]],
  dustu: [['baraj', ['laf-dustu', 'Son hakkın, titreme!']]],
};
// Bu atışta kim ne diyecek: en çok iki kişi, ikincisi cevap verir
let last = '';
export function banter(c) {
  if (c.n === 0 || !c.sur && Math.random() > .8) return [];
  const who = [...(c.baraj ? ['baraj'] : []), 'kaleci', ...(c.mek === 'hali' || c.mek === 'semt' ? [] : ['teyze'])]; let a = c.sur ? any(LAF[c.sur]) : c.yeni && LAF[c.mek] ? any(LAF[c.mek]) : c.son ? any(LAF.dustu) : c.seri ? any(LAF.seri) : null;
  if (!a) { const w = any(who); a = [w, any(LAF[w].filter((l) => l[0] !== last))]; }
  // Barajın olmadığı yerde onun sözünü kaleci söyler
  if (a[0] === 'baraj' && !c.baraj) a = ['kaleci', a[1]];
  last = a[1][0]; const o = [{ who: a[0], line: a[1], at: 0 }]; const diger = who.filter((k) => k !== a[0]); if (diger.length && Math.random() < .55) { const w = any(diger); o.push({ who: w, line: any(LAF.cevap[w]), at: 2.3 }); }
  return o;
}

// Kaçırılan atışa bakıp ne yapılacağını söyler. p: çizilen vuruş, s: biten atış
export function advice(s, p) {
  const L = s.L, bent = Math.abs(p.a) + Math.abs(p.b) > 1, out = Math.abs(p.gx) > 2.5 || p.gy > 2.5;
  if (L.wind && ['disari', 'cam', 'tel'].includes(s.hit)) return `Rüzgâr topu ${L.wind > 0 ? 'sağa' : 'sola'} attı. ${L.wind > 0 ? 'Sola' : 'Sağa'} nişan al, sert vurursan az savrulur.`;
  switch (s.hit) {
    case 'baraj': return p.yer ? 'Yerden vurunca baraja takılır. Yanından eğri çiz.' : p.lob < .3 && !bent ? 'Barajın üstünden aşır: çizgiyi önce yukarı, sonra kapıya çek.' : bent ? 'Eğriyi biraz daha aç, barajın yanından dolansın.' : 'Az daha yükselt ya da yanından eğri çiz.';
    case 'kaleci': return Math.abs(p.gx) < 1.2 ? 'Ortaya attın, kaleci bekliyordu. Köşeye savur.' : p.hiz < -.1 ? 'Köşe doğru, vuruş yavaş. Daha hızlı savur.' : !bent ? 'Köşe iyi, bir de falso ver ki kaleci ters kalsın.' : p.gy < 1.2 ? 'Alçak topu uzanıp aldı. Üst köşeyi dene.' : 'Az kalmış. Çizgini direğin dibinde bitir.';
    case 'camasir': return 'Çamaşırın yanından dolan ya da altından yerden gönder.';
    case 'car': return 'Arabanın öbür yanından dolan ya da üstünden aşır.';
    case 'sira': return 'Bank alçak, biraz havalandırman yeter.';
    case 'cop': return 'Konteynerin yanından dolan ya da üstünden aşır.';
    case 'cart': return 'Tezgâhın geçmesini bekle, sonra vur.';
    case 'cam': return out ? 'Çizgiyi pencerede bitirdin. Parmağını kapının içinde kaldır.' : 'Havada fazla kırdın. Vuruştan sonra parmağını az oynat.';
    case 'direk': return 'Santim meselesi. Çizgini bir karış içeride bitir.';
    case 'yavas': return 'Top kapıya varmadı. Parmağını daha hızlı savur.';
    default: return out ? (p.gy > 2.5 ? 'Çok yükseğe bitirdin. Parmağını kapının içinde kaldır.' : 'Çizgi direğin dışında bitti. Biraz içeride bırak.') : 'Havada fazla kırdın. Vuruştan sonra parmağını az oynat.';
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
