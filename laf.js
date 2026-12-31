// Atıştan önce laf atanlar, kaldırımdaki dayı, camdaki teyze ve kaçırınca verilen öğütler.
import * as THREE from 'three';
import { Person, TUT } from './insan.js';

const any = (l) => l[Math.floor(Math.random() * l.length)], q = new THREE.Quaternion(), eu = new THREE.Euler();
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Her satır: [ses dosyası, söz]
export const LAF = {
  baraj: [['laf-baraj-1', 'Vur da görelim, topçu!'], ['laf-baraj-2', 'Bacak aranı kapat lan!'], ['laf-baraj-3', 'Bu buradan atamaz, rahat olun.'], ['laf-baraj-4', 'Yüzüme gelirse eve gidiyorum!']],
  kaleci: [['laf-kaleci-1', 'Gel gel, ellerim ısınsın!'], ['laf-kaleci-2', 'Nereye atacağını biliyorum!'], ['laf-kaleci-3', 'Bugün gol yok, dağılın!']],
  dayi: [['laf-dayi-1', 'Biz bunları terlikle atardık!'], ['laf-dayi-2', 'Köşeye yeğenim, köşeye!'], ['laf-dayi-3', 'Çayım soğudu, vur artık!'], ['laf-dayi-4', 'Bende bu diz olacaktı ki...']],
  teyze: [['laf-teyze-1', 'Camıma gelirse topu keserim!'], ['laf-teyze-2', 'Oğlum terledin, üşüteceksin!'], ['laf-teyze-3', 'Bir tane daha at, eve gel!']],
  cevap: { baraj: [['cevap-baraj-1', 'Aynen dayı, aynen!'], ['cevap-baraj-2', 'Konuşma da vur!']], kaleci: [['cevap-kaleci-1', 'Hepsini tutarım ben!'], ['cevap-kaleci-2', 'Atarsa gazozlar benden!']], dayi: [['cevap-dayi-1', 'Bırakın çocuk vursun!'], ['cevap-dayi-2', 'Lafla gol olmaz yeğenim!']], teyze: [['cevap-teyze-1', 'Bağırmayın, bebek uyuyor!'], ['cevap-teyze-2', 'Hadi yemek soğuyor!']] },
  altin: [['baraj', ['laf-altin', 'Top altın lan, kaybetme!']]], abi: [['kaleci', ['laf-abi', 'Çekilin, kaleye abi geçti!']]], poyraz: [['dayi', ['laf-poyraz', 'Poyraz çıktı, topu alır götürür!']]],
  yagmur: [['teyze', ['laf-yagmur', 'Yağmurda top mu oynanır, içeri!']]], okul: [['kaleci', ['laf-okul', 'Zil çalmadan at şunu!']]], hali: [['baraj', ['laf-hali', 'Saat doluyor, para verdik!']]],
  seri: [['dayi', ['laf-seri', 'Bu çocuk milli olur bak!']], ['kaleci', ['laf-seri-2', 'Şansın bitti, bunu tutarım!']]],
  dustu: [['baraj', ['laf-dustu', 'Son hakkın, titreme!']]],
  carpti: ['laf-carpti', 'Kafama atma lan topu!'],
};
// Bu atışta kim ne diyecek: en çok iki kişi, ikincisi cevap verir
let last = '';
export function banter(c) {
  if (c.n === 0 || !c.sur && Math.random() > .8) return [];
  const who = ['baraj', 'kaleci', ...(c.mek === 'hali' ? [] : ['teyze']), ...(c.dayi ? ['dayi', 'dayi'] : [])]; let a = c.sur ? any(LAF[c.sur]) : c.yeni && LAF[c.mek] ? any(LAF[c.mek]) : c.son ? any(LAF.dustu) : c.seri ? any(LAF.seri) : null;
  if (!a || a[0] === 'dayi' && !c.dayi) { const w = any(who); a = [w, any(LAF[w].filter((l) => l[0] !== last))]; }
  last = a[1][0]; const o = [{ who: a[0], line: a[1], at: 0 }]; if (Math.random() < .55) { const w = any(who.filter((k) => k !== a[0])); o.push({ who: w, line: any(LAF.cevap[w]), at: 2.3 }); }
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
    case 'masa': return 'Masa alçak, biraz havalandırman yeter.';
    case 'cop': return 'Konteynerin yanından dolan ya da üstünden aşır.';
    case 'maket': return 'Maket ince, azıcık eğri çizsen yanından geçer.';
    case 'bank': return 'Kulübenin öbür yanından eğri çiz.';
    case 'cart': return 'Tezgâhın geçmesini bekle, sonra vur.';
    case 'cam': return out ? 'Çizgiyi pencerede bitirdin. Parmağını kapının içinde kaldır.' : 'Havada fazla kırdın. Vuruştan sonra parmağını az oynat.';
    case 'direk': return 'Santim meselesi. Çizgini bir karış içeride bitir.';
    case 'yavas': return 'Top kapıya varmadı. Parmağını daha hızlı savur.';
    default: return out ? (p.gy > 2.5 ? 'Çok yükseğe bitirdin. Parmağını kapının içinde kaldır.' : 'Çizgi direğin dışında bitti. Biraz içeride bırak.') : 'Havada fazla kırdın. Vuruştan sonra parmağını az oynat.';
  }
}

export function crew(scene, W, mother) {
  const std = (o) => new THREE.MeshStandardMaterial(o), mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  // Dayı: kasket, bıyık, yelek; hasır taburede çay içer
  const dayi = new Person('a', { shirt: '#6d5b46', trim: '#3c3226', sleeve: '#d8d2c4', shorts: '#3b3f46', legs: '#3b3f46', socks: '#2a2a2e', shoes: '#2b1d15', style: 'ekose', seed: 31 }); scene.add(dayi.g);
  { const cl = std({ color: '#4a4238', roughness: .95 }), cap = new THREE.Mesh(new THREE.LatheGeometry([[.108, .145], [.122, .165], [.135, .185], [.125, .215], [.07, .235], [0, .24]].map((p) => new THREE.Vector2(...p)), 24), cl); cap.scale.set(.95, 1, 1.12); const v = mesh(new THREE.CylinderGeometry(.115, .12, .012, 24, 1, false, -1.15, 2.3), cl, 0, .158, .04); v.rotation.x = .2; cap.castShadow = true;
    const hair = std({ color: '#8d8a86', roughness: 1 }), mo = new THREE.Group(); for (const s of [-1, 1]) { const m = mesh(new THREE.CapsuleGeometry(.0085, .026, 4, 8), hair, s * .017, .022, .118); m.rotation.z = s * 1.2; mo.add(m); } dayi.b.head.add(cap, v, mo); }
  const stool = new THREE.Group(), wood = std({ color: '#7a4f2c', roughness: .8 }), straw = std({ color: '#c9a765', roughness: 1 }); stool.add(mesh(new THREE.BoxGeometry(.34, .05, .34), straw, 0, .40)); for (const x of [-.14, .14]) for (const z of [-.14, .14]) stool.add(mesh(new THREE.CylinderGeometry(.018, .018, .4, 7), wood, x, .2, z)); dayi.g.add(stool);
  const glass = new THREE.Group(); glass.add(mesh(new THREE.CylinderGeometry(.024, .02, .065, 12), std({ color: '#a83a10', emissive: '#a83a10', emissiveIntensity: .25, roughness: .1 })), mesh(new THREE.CylinderGeometry(.045, .03, .008, 16), std({ color: '#f2efe8', roughness: .3 }), 0, -.036)); dayi.g.add(glass);
  return {
    dayi, mother,
    // talk: konuşurken 1
    sit(L, t, talk) {
      const p = dayi; p.g.visible = !!L.dayi; if (!L.dayi) return; const sip = sm(.1, .18, t / 7 % 1) * (1 - sm(.3, .38, t / 7 % 1)) * (1 - talk); p.at(-L.dayi.x, W.town.visible ? .09 : 0, L.dayi.z, Math.atan2(L.dayi.x * .55, -L.dayi.z * .55) );
      p.loop('idle', t, { still: true }); p.hold(0, .50, -.02, q.setFromEuler(eu.set(.10 + Math.sin(t * .8) * .02, 0, 0))); for (const [Q, s] of [['L', 1], ['R', -1]]) p.foot(Q, s * .17, .088, .38, 1, 0, s * .3); p.face(Math.sin(t * .5) * .15 * (1 - talk), -.05 - sip * .12 + Math.sin(t * 9) * .05 * talk, .95);
      p.joint('head'); const hx = p.jp.x, hy = p.jp.y, hz = p.jp.z, w = Math.sin(t * 7); p.hand('L', .2, .56, .3, 1, -.5, -.2); const x = -.18 + (hx + .18) * sip, y = .72 + (hy - .035 - .72) * sip, z = .40 + (hz + .16 - .40) * sip; if (talk > .5) p.hand('R', -.34, 1.02 + w * .08, .36, -1, -.6, -.2); else p.hand('R', x, y, z, -1, -.6, 0, TUT.R);
      glass.position.copy(p.palm('R')); glass.rotation.x = -.6 * sip; glass.visible = talk < .5;
    },
    lean(L, t, talk, on) {
      const p = mother; mother.skirt.visible = !on; if (!on) return; const n = W.panes[3], s = Math.sin(t * 8), y = n.y - .6; n.open(true); p.g.visible = true; p.loop('idle', t, { still: true }); const h = p.b.hips.position.y; p.hold(0, h, 0, q.setFromEuler(eu.set(.36 + talk * s * .02, Math.sin(t * .7) * .1, 0))); p.face(Math.sin(t * .6) * .2, .16 + s * .06 * talk, .95);
      p.hand('L', .28, h + .09, .42, 1, .2, -.3); if (talk > .5) p.hand('R', -.36, h + .58 + s * .1, .48, -1, -.5, -.2); else p.hand('R', -.26, h + .09, .42, -1, .2, -.3); p.g.position.set(-n.x, y - h + .02, L.D + .18); p.g.rotation.y = Math.PI;
    },
  };
}
