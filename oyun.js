// Oyun akışı, kamera, ses ve çizim. Kurallar index.html içindeki SIM'dedir.
import * as THREE from 'three';
import { pipeline, bake, single } from './cizim.js';
import * as D from './doku.js';
import * as H from './insan.js';
import { street, X } from './sokak.js';
import { scenes } from './sevinc.js';
import { venues, PLACES } from './mekan.js';
import { banter, advice, crew } from './laf.js';
import { TARIF, kayit, sec, indir, sozIndir, sozKayit, sozAc, yaziSes } from './ses.js';
import { soz, secim, taze, anlat } from './yorum.js';
import * as SR from './sira.js';
import * as O from './oda.js';
import * as Y from './yaris.js';

const SIM = window.SIM, $ = (i) => document.getElementById(i), { clamp, R } = SIM, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, low = matchMedia('(pointer: coarse)').matches;
let hafif = false; try { hafif = sessionStorage.getItem('falso.hafif') === '1'; } catch { /* depolama kapalı */ }
const cv = $('c'), fail = (t) => { $('info').textContent = t; $('play').hidden = true; $('load').hidden = true; };

/* ---------- Ses ---------- */
// late: sesin ileri bir ana kurulması, saniye
let late = 0;
// Sesin hoparlöre varması için geçen süre; kulaklıkta uzar
const lag = () => clamp((ac?.outputLatency || 0) + (ac?.baseLatency || .01), .01, .3);
let ac = null, mute = false, nb, out, kabin, bog, hush = null, said = false, stuck = 0, heard = -1;
// Telefonda ses ancak parmak kalkarken açılır; sessize alma anahtarı da kısa sesleri keser. Bu yüzden her dokunuşta denenir.
const wake = () => { try {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* desteklenmiyor */ }
  // Çalıştığını söyleyip saati ilerlemeyen motor yenilenir
  if (ac && ac.currentTime === heard && ++stuck > 5) { ac.close().catch(() => {}); ac = null; } else if (ac && ac.currentTime !== heard) { stuck = 0; heard = ac.currentTime; }
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); stuck = 0; heard = -1; out = ac.createGain(); out.gain.value = 1.4; const c = ac.createDynamicsCompressor(); c.threshold.value = -12; c.ratio.value = 8; c.attack.value = .002; c.release.value = .15; c.connect(ac.destination);
    // out: efektler, söz sırasında kısılır ve ağır çekimde boğuklaşır. kabin: konuşmalar, ikisinden de etkilenmez
    bog = ac.createBiquadFilter(); bog.type = 'lowpass'; bog.frequency.value = 2e4; bog.acik = true; out.connect(bog).connect(c); kabin = ac.createGain(); kabin.gain.value = 1.4; kabin.connect(c); }
  if (ac.state !== 'running' && !paused) { ac.resume().catch(() => {}); const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(out); s.start(0); }
  if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } } catch { ac = null; } };
function quiet() {
  // Eski iPhone'larda sessiz bir kayıt çalarken oyunun sesi de duyulur
  if (!navigator.audioSession && /iP(hone|ad|od)/.test(navigator.userAgent) && !hush) { const n = 800, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (i, t) => [...t].forEach((c, k) => { b[i + k] = c.charCodeAt(0); }); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); hush = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); hush.loop = true; }
  if (hush?.paused) hush.play().catch(() => {});
  // Okuma sesi de ilk kez dokunuş içinde açılmalı
  if (!said && reads) { said = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'tr-TR'; speechSynthesis.speak(u); } catch { /* okuma sesi yok */ } }
}
for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, () => { wake(); quiet(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { setPause(true); hush?.pause(); ac?.suspend().catch(() => {}); } else if (!paused) ac?.resume().catch(() => {}); });
function tone(f, t, g = .3, type = 'sine', to = f, at = 0) { if (!ac || mute) return; const o = ac.createOscillator(), v = ac.createGain(), n = ac.currentTime + at + late; o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + t); v.gain.setValueAtTime(g, n); v.gain.exponentialRampToValueAtTime(.001, n + t); o.connect(v).connect(out); o.onended = () => v.disconnect(); o.start(n); o.stop(n + t); if (f < 260) tone(f * 3.2, t * .7, g * .5, 'triangle', Math.max(150, to * 3.2), at); }
function hiss(f, t, g = .3, at = 0, type = 'bandpass') { if (!ac || mute) return; const o = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(), n = ac.currentTime + at + late; o.buffer = nb; b.type = type; b.frequency.value = f; v.gain.setValueAtTime(g, n); v.gain.exponentialRampToValueAtTime(.001, n + t); o.connect(b).connect(v).connect(out); o.onended = () => v.disconnect(); o.start(n, Math.random() * .4); o.stop(n + t); }
// Hazır kayıt çalar. hiz: çalma hızı; her vuruş azıcık başka tınlasın diye biraz oynar. Uzaktaki ses kısılır ve boğuklaşır
function play(k, g = 1, hiz = 1, at = 0) {
  if (!ac || mute) return; const [b, h, tiz, guc] = sec(k), s = ac.createBufferSource(), v = ac.createGain(), f = ac.createBiquadFilter(), d = mode === 'fly' || mode === 'replay' ? Math.max(0, S.z) : 0; s.buffer = b; s.playbackRate.value = h * hiz * (.96 + Math.random() * .08);
  f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = tiz / (1 + d / 7); v.gain.value = g * guc / (1 + d / 40); s.connect(f).connect(v).connect(out); s.onended = () => v.disconnect(); s.start(ac.currentTime + at + late);
}
// Uzun süren söz kaydı: sahne değişince kısılıp susar. tiz: geçen en tiz frekans
let suren = [];
function sozCal(k, g, at, tiz) {
  const sure = sozKayit(k); if (!sure) return 0; const c = ac, s = c.createBufferSource(), v = c.createGain(), f = c.createBiquadFilter(), x = { s, v, dur: false }, n = c.currentTime + at, bit = () => { v.disconnect(); suren = suren.filter((o) => o !== x); };
  f.type = 'lowpass'; f.frequency.value = tiz; v.gain.value = g; s.connect(f).connect(v).connect(kabin); suren.push(x); s.onended = bit;
  sozAc(k).then(([b, bas, boy]) => { if (x.dur || c !== ac) return bit(); s.buffer = b; const t = Math.max(n, c.currentTime); s.start(t, bas, boy); out.gain.setTargetAtTime(.6, t, .06); out.gain.setTargetAtTime(1.4, t + sure, .2); }).catch(bit); return sure;
}
// Seslendirilmiş söz. Süren sözün bitmesini bekler; sözün bitmesine kaç saniye kaldığını verir, çalmadıysa 0
let sozBit = 0, sonSoz = ''; const TEYZE = ['yine', 'kimkirdi', 'gidin', 'basim', 'vallahi', 'laf-teyze-1', 'laf-teyze-2', 'laf-teyze-3', 'cevap-teyze-1', 'cevap-teyze-2', 'laf-yagmur', 'anne', 'kim-kirdi', 'keserim', 'nas-nas', 'babani-cagir', 'yeni-taktim', 'bu-saatte', 'kac-kere', 'iniyorum', 'parasini'], konusuyor = () => !!ac && sozBit - ac.currentTime > .15;
function konus(k, at = 0) { if (!ac || mute || !sozKayit(k) || mod === 'sure' && mode !== 'aim' && mode !== 'over') return 0; const t = Math.max(at, sozBit - ac.currentTime + .1), d = sozCal(k, .8, t, TEYZE.includes(k) || /^[td]-/.test(k) ? 6500 : 12000); sozBit = ac.currentTime + t + d; sonSoz = k; return t + d; }
function sozSus() { if (ac && suren.length) { out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(1.4, ac.currentTime, .1); } for (const x of suren) { const { s, v } = x, n = ac.currentTime; x.dur = true; v.gain.setTargetAtTime(0, n, .09); try { s.stop(n + .5); } catch { /* zaten durmuş */ } } suren = []; sozBit = 0; sonSoz = ''; }
const knock = (k, p = 1) => play(cur(), k, p);
// Yağmur ve poyraz: tek gürültü kaynağı, yere ve atışa göre açılır
let amb = null;
function ambient() {
  if (!ac || !nb) return; if (amb?.ac !== ac) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); amb = { ac, f, g }; }
  const on = !mute && mode !== 'menu' && mode !== 'over', rain = on && L.wet, wind = on && L.wind, n = ac.currentTime; amb.f.frequency.setTargetAtTime(rain ? 3400 : 420 + Math.sin(time * 1.3) * 160, n, .2); amb.f.Q.value = rain ? .4 : 1.6; amb.g.gain.setTargetAtTime(rain ? .05 : wind ? .22 + Math.sin(time * .9) * .08 : 0, n, .25);
}
let sekT = 0;
// Ağır çekimde efektler boğuklaşır
function bogla(v) { if (!ac || bog.acik === !v) return; bog.acik = !v; bog.frequency.setTargetAtTime(v ? 520 : 2e4, ac.currentTime, v ? .04 : .09); }
const SND = {
  // Vuruşa koşan ayaklar; koşu uzunsa bir adım fazla
  adim() { const n = kosu > .4 ? 3 : 2; for (let i = 0; i < n; i++) { const t = kosu * (.06 + .78 * i / n); hiss(420 + i * 60, .07, .5, t, 'lowpass'); hiss(1900, .035, .1, t + .012); } },
  // Peş peşe goller: her gol bir öncekinden tiz çınlar
  dizi(n) { const f = 523 * 2 ** ([0, 4, 7, 12, 16, 19][Math.min(5, n - 2)] / 12); tone(f, .3, .1, 'triangle', f, .1); tone(f * 2, .2, .05, 'sine', f * 2, .1); },
  vur() { const h = pre.hiz; knock(.68 + h * .2, 1 - h * .06); }, direk() { play('direk', .7); },
  // Peş peşe seken top her seferinde ses çıkarmaz
  sek() { const n = time; if (n - sekT < .28) return; sekT = n; knock(.13, 1.12); }, duvar() { knock(.26, .92); },
  siyir() { play('govde', .2, 1.2); }, klima() { play('sac', .4, 1.25); }, sira() { play('tok', .4); }, cop() { play('sac', .5, .6); },
  baraj() { play('govde', .45); }, camasir() { play('file', .25, .6); }, car() { play('sac', .5, .75); for (let i = 0; i < 5; i++) tone(i % 2 ? 620 : 820, .16, .025, 'square', i % 2 ? 620 : 820, .2 + i * .2); }, cart() { play('tok', .4, .8); },
  kaleci() { play('eldiven', .5); }, disari() { knock(.22, .85); }, cam() { play('cam', .8); },
  hedef() { [660, 880, 1175, 1568].forEach((f, i) => tone(f, .3, .14, 'triangle', f, .06 + i * .07)); hiss(3000, .25, .12, .02); },
  tel() { play('tel', .7); },
  gol() { if (W.netted) play('file', .8); else play(L.mek === 'yagmur' ? 'tahta' : 'kapi', .75); },
};

/* ---------- Durum ---------- */
// Sokak ağzı. Her satır: [ses dosyası, söz]
const MISS = { baraj: ['Baraj!', [['baraj-1', 'Buradan ekmek çıkmaz koçum!'], ['baraj-2', 'Duvar gibiyiz oğlum, duvar!'], ['baraj-3', 'Karnımda topun markası çıktı!'], ['baraj-4', 'Geçiş yok, köprü kapalı!'], ['baraj-5', 'Kaşıma geldi lan, kaşıma!']]], car: ['Arabaaa!', [['araba-1', 'Lan arabaya dikkat etsene!'], ['araba-2', 'Eyvah, alarm öttü, topukla!']]], sira: ['Tak!', [['sira-1', 'Çantama vurdun lan, içinde karne var!']]], cop: ['Güm!', [['cop-1', 'Konteyneri mi hedefledin lan?']]], cart: ['Hoop!', [['satici-1', 'Birader ekmek teknem o benim!'], ['satici-2', 'Tezgâhı devirecektin be!']]], camasir: ['Çamaşır!', [['camasir-1', 'Çarşafı da götürdün helal olsun!'], ['camasir-2', 'Annem beni öldürecek lan!']]], kaleci: ['Çıkardı!', [['kaleci-1', 'Beleş top bu, beleş!'], ['kaleci-2', 'Bana mı atıyorsun lan bunu?'], ['kaleci-3', 'Anneme bile böyle sarılmadım!'], ['kaleci-4', 'Posta geldi, teslim aldım!'], ['kaleci-5', 'Uyuyordum, yine tuttum!'], ['kaleci-6', 'Bunu cebime koyuyorum!'], ['kaleci-7', 'Bir dahaki sefere haber ver!'], ['kaleci-8', 'Eldivenim bile terlemedi!']]], cam: ['Şangır!', [['cam-1', 'Eyvah lan, topukla topukla!']]], tel: ['Tele gitti!', [['disari-1', 'Nereye vuruyon oğlum?'], ['disari-2', 'Topu sen alıyosun ha!'], ['disari-3', 'Top benden küstü gitti!'], ['disari-4', 'Ayağım kaydı, sayılmaz!'], ['disari-5', 'Kaleyi mi taşıdınız lan?']]], direk: ['Direk!', [['direk-1', 'Direk de bizden değilmiş lan!'], ['direk-2', 'Bir santim be, bir santim!'], ['direk-3', 'Kim koydu lan oraya direği?'], ['direk-4', 'Direğin de canı acıdı!']]], disari: ['Dağa taşa!', [['disari-1', 'Nereye vuruyon oğlum?'], ['disari-2', 'Topu sen alıyosun ha!'], ['disari-3', 'Top benden küstü gitti!'], ['disari-4', 'Ayağım kaydı, sayılmaz!'], ['disari-5', 'Kaleyi mi taşıdınız lan?']]], yavas: ['Pıt!', [['yavas-1', 'Karnın mı aç, vursana şuna!']]] };
const GOAL = [['gol-1', 'Çaktı be, çaktı!'], ['gol-2', 'Kaleciyi bakkala yolladın!'], ['gol-3', 'Falsoya bak lan falsoya!'], ['gol-4', 'Al bunu da eve götür!'], ['gol-5', 'Mahallenin abisi benim!'], ['gol-6', 'Kaleye imzamı attım!'], ['gol-7', 'Bunu videoya çeken var mı?'], ['gol-8', 'Ayağıma sağlık be!'], ['gol-9', 'Eve gidip anneme anlatacağım!']], any = (l) => l[Math.floor(Math.random() * l.length)];
let best = 0; try { best = +localStorage.getItem('falso.best') || 0; } catch { /* depolama kapalı */ }
// Golden sonra sevincin başladığı an, saniye
const SEV = 1.25;
let mode = 'menu', L = SIM.level(4, 3), S = SIM.shot(L), seed = 1, clock = 0, score = 0, combo = 1, lives = 3, goals = 0, wait = 0, acc = 0, runT = 0, input = { x: 0, y: 0 }, keys = {}, ptr = null, trail = [], shake = 0, door = 0, time = 0, resT = 0, cheer = false;
// Ayarlar: oynanan yer, kıyafet, sırt ismi ve elden ele maçın adları. Yalnız bu cihazda durur.
const ORDER = ['sokak', 'okul', 'yagmur', 'hali'], HEPSI = [...ORDER, 'semt'], GIFT = ['altin', 'abi', 'poyraz'];
let opt = { uc: { tur: 'karisik', oy: [] }, yer: 'karisik', kar: 0, ust: 0, alt: 0, ayak: 0, sac: 0, renk: 0, isim: '', ad: ['Ev sahibi', 'Misafir'] }; try { opt = { ...opt, ...JSON.parse(localStorage.getItem('falso.ayar') || '{}') }; } catch { /* depolama kapalı */ }
const keepOpt = () => { try { localStorage.setItem('falso.ayar', JSON.stringify(opt)); } catch { /* depolama kapalı */ } };
// Oyun türü: '' üç canlı oyun, sure iki dakika, gun herkese aynı on atış, link arkadaşın yolladığı on atış
const TUR = { pen: ['penalti', 'Penaltı', '11 metre, baraj yok. Kaleci bazen köşesini önceden seçer.'], fri: ['frikik', 'Frikik', 'Okulda ve halı sahada, dört beş kişilik baraja karşı.'], kon: ['kontrol', 'Kontrol ve şut', 'Gelen topu iki dokunuşla durdur, sonra vur. Temiz kontrol puan getirir, yeşil alanı büyütür.'] }, calis = () => mod in TUR;
const SURE = 120, ONLUK = 10, ADRES = 'https://future01software.github.io/topu-keserim/';
let mod = '', kalan = 0, atis = 0, zincir = 0, rakip = null; const onluk = () => mod === 'gun' || mod === 'link', bugun = () => { const d = new Date(); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
let rekor = { sure: 0, gun: 0, gunP: 0, xp: 0 }; try { rekor = { ...rekor, ...JSON.parse(localStorage.getItem('falso.rekor') || '{}') }; } catch { /* depolama kapalı */ }
const keepRekor = () => { try { localStorage.setItem('falso.rekor', JSON.stringify(rekor)); } catch { /* depolama kapalı */ } };
{ const q = new URLSearchParams(location.search), m = +q.get('mac'), p = +q.get('puan'); if (Number.isInteger(m) && m > 0 && m < 1e9) rakip = { mac: m, puan: Number.isInteger(p) && p > 0 && p < 1e6 ? p : 0 }; }
const RUTBE = [[0, 'Top toplayıcı'], [1500, 'Mahallenin çırağı'], [5000, 'Yedek kulübesi'], [12000, 'İlk on bir'], [25000, 'Duran topçu'], [45000, 'Kaptan'], [80000, 'Mahallenin abisi'], [140000, 'Efsane']];
const rutbe = (x = rekor.xp) => RUTBE.findLastIndex((r) => x >= r[0]);
let duo = null, paused = false, aimAge = 0, crews = null, chat = [], abi = null, kal = null;
// Altın vuruşta top bir atışlığına değişir
const cur = () => L.sur === 'altin' ? 'altin' : duo?.oda ? duo.kit[duo.k % 2].top : save.b;
// Canlı odada sıra rakipteyse sahada onun yolladığı vuruş oynar
const izle = () => !!duo?.oda && duo.k % 2 !== duo.ben, adlar = () => duo?.oda ? duo.ad : opt.ad;
const PANELS = ['menu', 'over', 'pass', 'pause', 'duo', 'shop', 'wear', 'yer', 'sira', 'oda', 'calis', 'uc'], busy = () => PANELS.some((i) => !$(i).hidden), playing = () => ['aim', 'run', 'fly', 'result', 'replay'].includes(mode);
const cam = new THREE.Vector3(0, 3, -7), look = new THREE.Vector3(0, 1.5, 10), ce = new THREE.Vector3(), cl = new THREE.Vector3();
// Görevler ve toplar. top: birikmeyen, tek seferde ulaşılan sayı
const TRAIT = { deri: 'Dengeli, bildiğin top', plastik: 'Hafif: çok kıvrılır, rüzgârda yalpalar', basket: 'Yerden ve duvardan çok seker, az kıvrılır', voleybol: 'Süzülür, geç alçalır', altin: 'Hızlı, kıvrak, falsosu geç biter' };
const BALLS = [['deri', 'Deri top', 'Babadan kalma'], ['plastik', 'Plastik top', 'Bakkaldan, üç günlük ömrü var'], ['basket', 'Basket topu', 'Duvardan sektirip 3 gol at', 3], ['voleybol', 'Voleybol topu', 'Sallanan lastikten 3 gol geçir', 3], ['altin', 'Altın top', 'Çarpanı ×5 yap', 5, 1]];
let save = { p: {}, b: 'deri' }; try { const q = JSON.parse(localStorage.getItem('falso.top')); if (q && q.p) save = q; if (!BALLS.some((b) => b[0] === save.b)) save.b = 'deri'; } catch { /* depolama kapalı */ }
const keepSave = () => { try { localStorage.setItem('falso.top', JSON.stringify(save)); } catch { /* depolama kapalı */ } }, got = (b) => Math.min(b[3] || 0, save.p[b[0]] || 0), owned = (b) => got(b) >= (b[3] || 0), thumbs = {}, toasts = [];
function task(id, n) {
  const b = BALLS.find((q) => q[0] === id), had = owned(b); if (had || !n) return; save.p[id] = b[4] ? Math.max(save.p[id] || 0, n) : (save.p[id] || 0) + n; keepSave(); if (owned(b)) { toasts.push(b); if (toasts.length === 1) toast(); }
}
function toast() {
  const b = toasts[0], e = $('toast'); if (!b) return; e.textContent = ''; const d = document.createElement('div'), t = document.createElement('b'), s = document.createElement('span'), c = document.createElement('canvas'); c.width = c.height = 144; if (thumbs[b[0]]) c.getContext('2d').drawImage(thumbs[b[0]], 0, 0); t.textContent = b[1] + ' açıldı'; s.textContent = 'Oyun bitince Toplar bölümünden seç'; d.append(t, s); e.append(c, d); e.classList.add('on');
  [523, 659, 784].forEach((f, i) => tone(f, .25, .1, 'triangle', f, i * .09)); setTimeout(() => { e.classList.remove('on'); setTimeout(() => { toasts.shift(); toast(); }, 260); }, 3200);
}
const showBest = () => { const e = $('best'), n = (v) => v.toLocaleString('tr-TR'); e.hidden = !rakip && !best; e.firstElementChild.textContent = rakip ? `Arkadaşın ${n(rakip.puan)} puan yaptı` : `Rekorun ${n(best)}`; e.lastElementChild.textContent = rakip ? '10 atışta geç' : rekor.xp ? RUTBE[rutbe()][1] : ''; $('play').textContent = rakip ? 'Meydan okumayı kabul et' : 'Oyna'; $('sureS').textContent = rekor.sure ? `Rekorun ${rekor.sure}` : '2 dakika, en çok puan'; $('gunS').textContent = rekor.gun === bugun() ? `Bugün ${rekor.gunP} puan` : 'Herkese aynı 10 atış'; };
const saat = () => { const s = Math.max(0, Math.ceil(kalan)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hud = () => {
  $('hud').classList.toggle('uc', mod === 'uc'); tabelaYer(); if (mod === 'uc') return;
  const p = duo ? duo.oda ? duo.ben : duo.k % 2 : 0, left = duo ? Math.max(1, 5 - (duo.k >> 1)) : lives, all = duo ? Math.max(5, left) : 3;
  $('score').textContent = duo ? duo.s[p] : score; $('combo').textContent = !duo && combo > 1 ? '×' + combo : ''; $('kim').textContent = duo ? `${adlar()[p]} · ${adlar()[1 - p]} ${duo.s[1 - p]}` : '';
  const yazi = !duo && mod; $('balls').className = yazi ? 'yazi' : ''; if (yazi) { const t = mod === 'sure' ? saat() : `${Math.min(ONLUK, atis + 1)}/${ONLUK}`; $('balls').textContent = t; if (mod !== 'sure') { const i = document.createElement('span'); i.className = 'iz'; for (let k = 0; k < ONLUK; k++) { const b = document.createElement('i'); b.className = izler[k] === undefined ? 'off' : izler[k] ? 'gol' : 'yok'; i.append(b); } $('balls').append(i); } $('balls').setAttribute('aria-label', mod === 'sure' ? `Kalan süre ${t}` : `Atış ${t}`); return; }
  $('balls').innerHTML = Array.from({ length: all }, (_, i) => `<i class="${i < left ? '' : 'off'}"></i>`).join(''); $('balls').setAttribute('aria-label', `Kalan ${duo ? 'atış' : 'hak'} ${left}`);
};
// Golün yıldızları: gol bir, hedef bir, köşe, falso ya da duvar bir
let stars = 0;
function starRow(n) { const e = document.createElement('div'); e.className = 'yildiz'; e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${n} yıldız`); e.innerHTML = [0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'var' : ''}" style="animation-delay:${i * .12}s"><path d="M12 1.8 15.1 8.600 22.500 9.400 17 14.400 18.500 21.700 12 18 5.500 21.700 7 14.400 1.500 9.400 8.900 8.600z"/></svg>`).join(''); $('say').prepend(e); }
function say(a, b) { const e = $('say'); e.textContent = ''; e.classList.remove('pop'); if (a) { const q = document.createElement('b'); q.textContent = a; e.append(q); } const s = document.createElement('span'); s.textContent = b || ''; e.append(s); void e.offsetWidth; e.classList.add('pop'); }

/* ---------- Sahne ---------- */
const YOL = 60;
let under, gags, gag = null, gl, scene, camera, comp, casts, W, ball, ballSpin = new THREE.Quaternion(), wall = [], keeper, kicker, things = [], ribbon, sparks, shards, bits = [], mirror, ratio, path, tip;
// Mahalle kıyafeti: forma yok, herkes evden çıktığı gibi
const TEE = [['a', { shirt: '#c8bfae', trim: '#394a63', shorts: '#4b5667', socks: '#e2ded6', shoes: '#2a2b30', style: 'cizgi', seed: 1 }], ['b', { shirt: '#d9d4c8', trim: '#a2492f', shorts: '#3b3a35', socks: '#d9d5cc', shoes: '#8c2f27', style: 'cizgi', seed: 2 }], ['d', { shirt: '#3d5547', trim: '#22302a', shorts: '#8b7a5e', socks: '#cfcac0', shoes: '#c9c4ba', seed: 3 }], ['a', { shirt: '#7d3a33', trim: '#26222a', shorts: '#2c3442', socks: '#e2ded6', shoes: '#a9a49a', style: 'ekose', seed: 4 }], ['e', { shirt: '#8e8a80', trim: '#555', shorts: '#5d6b7a', socks: '#2a2a2e', shoes: '#26262a', seed: 5 }]];
const NEIGH = [['g', { shirt: '#e4e0d6', trim: '#999', shorts: '#3a3f4d', socks: '#ddd', shoes: '#4a3a30', seed: 6 }], ['c', { shirt: '#5b7391', trim: '#dfe4ea', shorts: '#5b7391', socks: '#ddd', shoes: '#4a3a30', style: 'cizgi', seed: 7 }], ['f', { shirt: '#7a5a3a', trim: '#2f3b2c', shorts: '#333', socks: '#ddd', shoes: '#333', style: 'ekose', seed: 8 }]];
let folk = [], anger = null, turn = 0, keepV = 0, keepL = 0, keepX = 0, stepP = 0, stepD = 0;
function build() {
  gl = new THREE.WebGLRenderer({ canvas: cv, antialias: false, stencil: false, powerPreference: 'high-performance' }); gl.debug.checkShaderErrors = /^(localhost|127\.)/.test(location.hostname);
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.4; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.info.autoReset = true;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(55, 1, .08, 260); mirror = new THREE.PerspectiveCamera(); W = venues(scene, street(scene, SIM, low), SIM, low);
  const pm = new THREE.PMREMGenerator(gl); W.envs = [0, 1, 2, 3, 4].map((k) => { W.sky.mood.value = k; return pm.fromScene(W.envScene, .02, .1, 100).texture; }); W.place('sokak'); pm.dispose();
  mirror.userData.sade = true; comp = pipeline(gl, scene, camera, hafif ? 0 : 4); setTimeout(() => { scene.traverse((o) => { if (o.name === 'eyes' || o.name === 'brows' || o === W.face.cerceve || o === W.face.ao || o === W.face.trim) tiny.push(o); }); for (const g of [W.town, W.sides[-1], W.sides[1]]) for (const o of g.children) if (o.isMesh && [W.M.ao, W.M.frame, W.M.steel, W.M.dark].includes(o.material)) tiny.push(o); }); for (const l of (casts = [W.key, ...W.lamps.map((g) => g.children[0])].filter((q) => q.castShadow))) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }
  ball = new THREE.Mesh(); ball.castShadow = true; scene.add(ball);
  // Topun altındaki temas gölgesi: yükseldikçe büyür ve silinir
  { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 2, 32, 32, 32); f.addColorStop(0, 'rgba(0,0,0,.9)'); f.addColorStop(.45, 'rgba(0,0,0,.5)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); under = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); under.rotation.x = -Math.PI / 2; under.renderOrder = 1; scene.add(under); } photo(); wear(save.b);
  for (const [l, k] of TEE) { const p = new H.Person(l, k); scene.add(p.g); wall.push(p); }
  kicker = new H.Person('c', outfit()); scene.add(kicker.g);
  keeper = kal = new H.Person('k', { shirt: '#e0862a', sleeve: '#e0862a', trim: '#2b2f3a', shorts: '#2b3040', socks: '#e8e4da', shoes: '#33353b', gloves: '#f1ead8', style: 'baski', seed: 10 }); scene.add(keeper.g, cerceve);
  // Mahallenin abisi: daha iri, atletli
  abi = new H.Person('b', { shirt: '#e9e6dc', sleeve: 'ten', trim: '#e9e6dc', shorts: '#1f2b45', socks: '#ece8de', shoes: '#c22f24', gloves: '#c22f24', seed: 12 }); abi.g.scale.setScalar(1.1); abi.kel(); abi.g.visible = false; scene.add(abi.g);
  for (const [l, k] of NEIGH) { const p = new H.Person(l, k); (folk.length === 1 ? scene : W.end).add(p.g); folk.push(p); }
  gags = scenes({ scene, W, R, kicker, keeper, wall, tone, hiss, shout, spray }); crews = crew(W, gags.mother); dress();
  // İz
  { const n = 26, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix); ribbon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); ribbon.frustumCulled = false; ribbon.renderOrder = 1; scene.add(ribbon); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(360), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(360), 3)); sparks = new THREE.Points(g, new THREE.PointsMaterial({ size: .09, map: W.T.glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.4, 0, .6, -.2, 0, -.1, .6, 0], 3)); g.computeVertexNormals(); shards = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#cfe6ef', roughness: .05, metalness: .3, side: THREE.DoubleSide, envMapIntensity: 3 }), 60); shards.frustumCulled = false; shards.count = 0; scene.add(shards); }
  // Topun gideceği yol: yerdeki tebeşir gibi oklar ve ucundaki çarpı
  { const g = new THREE.BufferGeometry(), uv = new Float32Array(YOL * 4), ix = []; for (let i = 0; i < YOL; i++) { uv.set([i / (YOL - 1), 0, i / (YOL - 1), 1], i * 4); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(YOL * 6), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    path = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { renk: { value: new THREE.Color() }, ak: { value: 0 }, sert: { value: 0 }, kotu: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // Oklar kaleye doğru yürür; renk sertliği gösterir. Tebeşir pütürü kenarı kırar. Yol kapalıysa ucu kızarır
      fragmentShader: `varying vec2 vUv; uniform vec3 renk; uniform float ak, sert, kotu;
        float h(vec2 p){ return fract(sin(dot(floor(p), vec2(41.3, 289.1))) * 43758.5); }
        void main(){ float y = abs(vUv.y - .5) * 2., f = fract(vUv.x * 13. - ak + y * .42), w = fwidth(vUv.x * 13. + y * .42) + .02, g = h(vec2(vUv.x * 420., vUv.y * 22.));
          float a = smoothstep(.0, w, f) * (1. - smoothstep(.5 - w, .5, f)) * (1. - smoothstep(.86, 1., y)); a = mix(a, .55 * (1. - smoothstep(.5, 1., y)), smoothstep(.35, .8, w));
          vec3 k = mix(renk, vec3(1.3, .10, .06), kotu * smoothstep(.72, .86, vUv.x)); gl_FragColor = vec4(k * (.9 + .2 * g), a * (.72 + .28 * step(.22, g)) * smoothstep(.015, .06, vUv.x)); }` })); path.frustumCulled = false; path.visible = false; path.renderOrder = 2; scene.add(path); const carpi = new THREE.Shape(), c1 = .045, c2 = .24; [[c1, c1], [c1, c2], [-c1, c2], [-c1, c1], [-c2, c1], [-c2, -c1], [-c1, -c1], [-c1, -c2], [c1, -c2], [c1, -c1], [c2, -c1], [c2, c1]].forEach(([x, y], i) => carpi[i ? 'lineTo' : 'moveTo'](x, y)); carpi.closePath(); tip = new THREE.Mesh(new THREE.ShapeGeometry(carpi).rotateZ(Math.PI / 4), new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, side: THREE.DoubleSide })); tip.visible = false; scene.add(tip); }
  ratio = top = Math.min(devicePixelRatio || 1, hafif ? 1.25 : low ? 1.75 : 2); tune();
}
// Topların küçük resimleri oyunun kendi ışığıyla bir kez çizilir
const skins = {};
function photo() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, .05, 5), m = new THREE.Mesh(), l = new THREE.DirectionalLight('#fff0dc', 3.4); s.background = new THREE.Color('#2a2230'); s.environment = scene.environment; s.environmentIntensity = 1.3; l.position.set(-1, 1.6, 1.4); s.add(m, l, new THREE.HemisphereLight('#c9c6e0', '#5a4438', 1.6)); c.position.set(0, .12, .82); c.lookAt(0, 0, 0); gl.setPixelRatio(1); gl.setSize(144, 144, false);
  for (const [id] of BALLS) { const k = skins[id] = D.ball(id, R * .98); m.geometry = k.geo; m.material = k.mat; m.rotation.set(.25, .5, .12); gl.render(s, c); const t = thumbs[id] = document.createElement('canvas'); t.width = t.height = 144; t.getContext('2d').drawImage(cv, 0, 0); }
  fw = 0;
}
function wear(id) { const b = BALLS.find((q) => q[0] === id); if (!b || !owned(b)) id = 'deri'; save.b = id; skin(); }
function skin() { const k = skins[cur()]; ball.geometry = k.geo; ball.material = k.mat; }
/* ---------- Kıyafet ---------- */
const TOPS = [['Baskılı tişört', { shirt: '#a63a30', trim: '#e8dfcf', style: 'baski' }], ['Çizgili tişört', { shirt: '#e4e0d4', trim: '#27406b', style: 'cizgi' }], ['Ekose gömlek', { shirt: '#4f7a4a', trim: '#22301f', style: 'ekose' }], ['Siyah tişört', { shirt: '#24262c', trim: '#c9a24a', style: 'baski' }], ['Mavi tişört', { shirt: '#2f6fae', trim: '#f2efe6', style: 'baski' }], ['Pembe gömlek', { shirt: '#c96f86', trim: '#7d2f45', style: 'ekose' }], ['Şeritli tişört', { shirt: '#1f3a63', trim: '#f0b429', style: 'serit' }], ['Kolu renkli tişört', { shirt: '#ece8dc', trim: '#c8402f', sleeve: '#c8402f', style: 'baski' }], ['Batik tişört', { shirt: '#5b3fa0', trim: '#f0709a', style: 'batik' }], ['Kamuflaj tişört', { shirt: '#5f6b42', trim: '#2a3022', style: 'kamuflaj' }]];
// Karakterler yalnız görünüştür; vuruş ve kurtarış herkeste aynıdır. en, boy: gövde ölçeği, bas: baş ölçeği
const KAR = [['Mahalleli', { govde: 'oglan', ozel: 1 }], ['Goddik', { govde: 'oglan', en: .78, boy: .74, bas: 1.22, sac: 'yana', renk: '#b08850', sakal: 1 }], ['Karadavut', { govde: 'oglan', en: 1.22, boy: 1.12, bas: .95, kel: 1, renk: '#17120f', ton: '#4a3128' }], ['Zeyno', { govde: 'kiz', sac: 'kuyruk', renk: '#6b452b' }], ['Sibel', { govde: 'kiz', en: .98, boy: .98, sac: 'kut', renk: '#a94e26' }], ['Ceylin', { govde: 'kiz', renk: '#a8642f' }], ['Poyraz', { govde: 'oglan', renk: '#4a2c1a' }], ['Derya', { govde: 'kiz', renk: '#1d1618', ton: '#a8765c', en: 1.02 }], ['Kuzey', { govde: 'oglan', renk: '#c9a15c', en: 1.04, boy: 1.02 }], ['Mahalleli', { govde: 'kiz', ozel: 1 }]];
const boyla = (p, i, renk = '#2a2526') => { const k = (KAR[i] || KAR[0])[1]; p.govde(k.govde, k.renk || renk, k.ton, k.sakal); p.g.scale.set(k.en || 1, k.boy || 1, k.en || 1); p.b.head.scale.setScalar(k.bas || 1); };
const KLAF = [null, { gol: ['Boyu bir karış, golü on numara!', 'Goddik attı, kale küçüldü!', 'Topla aynı boydasın be Goddik!'], kacti: ['Goddik, topun altında kaldın!', 'Büyüyünce atarsın Goddik!'] }, { gol: ['Karadavut vurdu, mahalle sallandı!', 'Kalecinin rüyasına gireceksin Karadavut!', 'Yer yarıldı be Karadavut!'], kacti: ['Karadavut, topu değil sokağı dövdün!', 'O cüsseyle bu mu Karadavut?'] }, { gol: ['Zeyno vurdu, kaleci hâlâ arıyor!', 'Mahallenin en iyisi Zeyno, tartışmayın!', 'Zeyno affetmez!'], kacti: ['Zeyno, bu sana yakışmadı!', 'Zeyno, bir daha çek!'] }, { gol: ['Sibel çaktı, ortalık karıştı!', 'Sibel geldi, kaleci dağıldı!', 'Eline sağlık Sibel, ayağına da!'], kacti: ['Sibel, az kalsın camcı çağırıyorduk!', 'Olur öyle Sibel, yenisini at!'] }, { gol: ['Ceylin çekti, file havalandı!', 'Ceylin durdurulamıyor!'], kacti: ['Ceylin, direk sana selam söyledi!'] }, { gol: ['Poyraz esti, kaleci üşüdü!', 'Poyraz gibi vurdu!'], kacti: ['Poyraz bugün ters esti!'] }, { gol: ['Derya coştu, kale su aldı!', 'Dalga gibi vurdun Derya!'], kacti: ['Derya, bu dalga kıyıya vurmadı!'] }, { gol: ['Kuzey buz gibi bitirdi!', 'Kuzey vurdu, pusula şaştı!'], kacti: ['Kuzey, yönünü şaşırdın!'] }];
const LOWS = [['Gri şort', { shorts: '#46505f' }], ['Haki şort', { shorts: '#8a7a55' }], ['Siyah şort', { shorts: '#1e2026' }], ['Kot pantolon', { shorts: '#37547d', legs: '#37547d' }], ['Eşofman', { shorts: '#2a2d36', legs: '#2a2d36' }], ['Kırmızı şort', { shorts: '#b3332a' }], ['Kamuflaj şort', { shorts: '#6b7079', desen: 'kamuflaj' }], ['Gri eşofman', { shorts: '#8b9099', legs: '#8b9099' }], ['Haki pantolon', { shorts: '#85764f', legs: '#85764f' }]];
const FEET = [['Beyaz spor', { shoes: '#e2ded4', socks: '#e6e2da' }], ['Kırmızı spor', { shoes: '#c22f24', socks: '#e6e2da' }], ['Siyah spor', { shoes: '#1d1e22', socks: '#2a2a2e' }], ['Çorap üstü terlik', { shoes: '#23508c', socks: '#efece4', terlik: 1 }], ['Turuncu krampon', { shoes: '#ff5a1f', socks: '#f2efe6', taban: '#22242a', serit: '#ffe45c', krampon: 1 }], ['Altın krampon', { shoes: '#d9a930', socks: '#1f2126', taban: '#f4f1e8', serit: '#fff6d8', krampon: 1 }], ['Neon krampon', { shoes: '#b4ee2b', socks: '#1f2126', taban: '#1d1e22', serit: '#1d1e22', krampon: 1 }], ['Mavi koşu', { shoes: '#2468d8', socks: '#f2efe6', taban: '#f4f1e8', serit: '#ff8a3c' }], ['Pembe koşu', { shoes: '#e8508f', socks: '#f2efe6', taban: '#f4f1e8', serit: '#ffffff' }]];
const HAIRS = [['Kâküllü', 'kisa'], ['Yana taralı', 'yana'], ['Kısa', 'daginik'], ['Dalgalı', 'gur'], ['Afro', 'afro'], ['Küt', 'kut'], ['At kuyruğu', 'kuyruk'], ['Havalı', '']], HUES = [['Kahve', { c: '#6b452b' }], ['Siyah', { c: '#2a2526' }], ['Kumral', { c: '#b08850' }], ['Kızıl', { c: '#a94e26' }], ['Kır', { c: '#b9b4ac' }]];
const comb = (p, o) => { const k = (KAR[o.kar] || KAR[0])[1]; return k.kel ? p.kel() : k.sac ? p.mane(k.sac, k.renk) : !k.ozel || HAIRS[o.sac]?.[1] === '' ? p.kel(true) : tara(p, o); }, tara = (p, o) => p.mane((HAIRS[o.sac] || HAIRS[0])[1], (HUES[o.renk] || HUES[0])[1].c);
const up = (v) => v.toLocaleUpperCase('tr'), outfit = (o = opt, name = o.isim) => ({ ...(TOPS[o.ust] || TOPS[0])[1], ...(LOWS[o.alt] || LOWS[0])[1], ...(FEET[o.ayak] || FEET[0])[1], name: up(name || ((KAR[o.kar] || KAR[0])[1].ozel ? '' : KAR[o.kar][0])), seed: 9 });
// Elden ele maçta ikinci oyuncu başka kıyafetle çıkar
function dress() { const yr = mod === 'uc' ? ya.oy[ya.atan] : null, p = duo ? duo.k % 2 : 0, o = yr ? kiligi(yr.kar) : duo?.oda ? duo.kit[p] : p ? { ust: opt.ust === 4 ? 1 : 4, alt: opt.alt === 2 ? 1 : 2, ayak: opt.ayak === 1 ? 0 : 1, sac: opt.sac === 4 ? 1 : 4, renk: opt.renk === 1 ? 0 : 1 } : opt, key = JSON.stringify([o.kar, o.ust, o.alt, o.ayak, yr ? yr.ad : duo ? adlar()[p] : opt.isim]); boyla(kicker, o.kar, (HUES[o.renk] || HUES[0])[1].c); comb(kicker, o); if (kicker.key === key) return; kicker.key = key; kicker.dress(outfit(o, yr ? yr.sirt : duo ? adlar()[p] : opt.isim)); }
// Önizleme oyuncunun kendisidir: gündüz ışığında, sokağın boş tarafına bakan kamerayla önden ve arkadan çizilir
const booth = new THREE.PerspectiveCamera(30, .75, .1, 200); let lookT = 0;
function preview() { clearTimeout(lookT); lookT = setTimeout(() => { if (!$('wear').hidden) portrait(); }, 40); }
function portrait() {
  dress(); const p = kicker, x = $('look').getContext('2d'), hide = [ball, under, W.spot].map((o) => [o, o.visible]); for (const [o] of hide) o.visible = false; booth.position.set(0, 1.15, 3); booth.lookAt(0, 1.0, -1.6); p.g.visible = true;
  p.loop('idle', 1, { still: true }); p.hold(0, p.b.hips.position.y, 0, new THREE.Quaternion()); p.arms(.42, -1, .02, .22, -1, .18, .9).face(0, 0, 1); gl.setPixelRatio(1); gl.setSize(360, 480, false);
  visit('okul', () => { for (const l of casts) l.shadow.needsUpdate = l.intensity > 0; for (const i of [0, 1]) { p.at(0, 0, -1.6, i ? Math.PI + .25 : -.25); comp.still(booth, 360, 480); x.drawImage(cv, i * 360, 0, 360, 480); } });
  p.tilt.position.set(0, 0, 0); p.body.position.set(0, 0, 0); for (const [o, v] of hide) o.visible = v; fw = 0;
}
// Bir yeri kısa süreliğine kurar, işi yapar, eskisine döner
function visit(k, f) { const was = W.now, on = W.road.visible, exp = gl.toneMappingExposure; W.place(k); gl.toneMappingExposure = W.exp; try { return f(); } finally { W.place(was); W.road.visible = on; gl.toneMappingExposure = exp; } }
// Öteki karakterlerin saçı kendine özgüdür; saç seçimi yalnız Mahalleli'de görünür
const sacli = () => { for (const i of ['sac', 'renk']) { const v = (KAR[opt.kar] || KAR[0])[1].ozel ? '' : 'none'; $(i).style.display = v; $(i).previousElementSibling.style.display = v; } };
// Kız ve erkek oyuncular ayrı listelenir; her birinin son seçileni hatırlanır
const cinsi = (i) => (KAR[i] || KAR[0])[1].govde, sonKar = { kiz: 3, oglan: 0 };
const cinsler = () => { const c = cinsi(opt.kar); sonKar[c] = opt.kar; for (const b of $('cins').children) b.setAttribute('aria-pressed', b.dataset.c === c); [...$('kar').children].forEach((b, i) => { b.hidden = cinsi(i) !== c; b.style.order = KAR[i][1].ozel ? -1 : 0; }); };
for (const b of $('cins').children) b.onclick = () => { if (cinsi(opt.kar) === b.dataset.c) return; $('kar').children[sonKar[b.dataset.c]].click(); };
function wardrobe() {
  for (const [id, key, list, hue] of [['kar', 'kar', KAR], ['ust', 'ust', TOPS, 'shirt'], ['alt', 'alt', LOWS, 'shorts'], ['ayak', 'ayak', FEET, 'shoes'], ['sac', 'sac', HAIRS], ['renk', 'renk', HUES, 'c']]) { const box = $(id); box.textContent = ''; list.forEach(([name, k], i) => { const b = document.createElement('button'), d = document.createElement('i'), s = document.createElement('span'); if (hue) d.style.background = k[hue]; else d.hidden = true; if (k.trim) d.style.borderColor = k.trim; s.textContent = name; b.append(d, s); b.setAttribute('aria-pressed', opt[key] === i); b.onclick = () => { opt[key] = i; keepOpt(); [...box.children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); cinsler(); sacli(); dress(); preview(); }; box.append(b); }); } cinsler(); sacli();
  $('isim').value = opt.isim; preview(); H.hairs().then(() => { dress(); if (!$('wear').hidden) preview(); }).catch(() => {});
}
const clean = (v) => v.replace(/[^\p{L}\p{N} .'-]/gu, '').trimStart().slice(0, 10);
$('isim').oninput = (e) => { const v = clean(e.target.value); if (v !== e.target.value) e.target.value = v; opt.isim = v.trim(); keepOpt(); dress(); preview(); };

/* ---------- Yer seçimi ---------- */
const VIEWS = {}, YERLER = [['karisik', 'Karışık', 'Üç golde bir yer değişir'], ['sokak', PLACES.sokak, 'Akşam vakti, park etmiş arabalar'], ['okul', PLACES.okul, 'Gündüz, teneffüste baraj kuruldu'], ['yagmur', PLACES.yagmur, 'Zemin kaygan: top az seker, kaleci ağır kalır'], ['hali', PLACES.hali, 'Projektör altında, yalnız baraj ve kaleci'], ['semt', PLACES.semt, 'Açık havada geniş çim saha, arkası koşu pisti']];
const ready4 = {}, eye = new THREE.PerspectiveCamera(48, 1.5, .1, 200); for (const [id] of YERLER) { const c = VIEWS[id] = document.createElement('canvas'); c.width = 240; c.height = 160; }
function view(k) {
  if (ready4[k]) return; ready4[k] = true; eye.position.set(.6, 1.9, -4); eye.lookAt(0, 2.1, 12); gl.setPixelRatio(1); gl.setSize(240, 160, false); const hide = [ball, under, kicker.g, ribbon, path, tip].map((o) => [o, o.visible]); for (const [o] of hide) o.visible = false;
  visit(k, () => { W.weather(3, eye.position, 0, L.D); W.U.kRef.value = 0; for (const l of casts) l.shadow.needsUpdate = l.intensity > 0; comp.still(eye, 240, 160); VIEWS[k].getContext('2d').drawImage(cv, 0, 0); }); for (const [o, v] of hide) o.visible = v; fw = 0;
  if (ORDER.includes(k)) VIEWS.karisik.getContext('2d').drawImage(VIEWS[k], 90, 0, 60, 160, ORDER.indexOf(k) * 60, 0, 60, 160);
}
let filling = false;
async function fillViews() { if (filling) return; filling = true; for (const k of HEPSI) if (!ready4[k]) { await soon(visit(k, () => comp.compile()), 4000); await nap(40); view(k); await nap(40); } filling = false; }
function spots() {
  if (HEPSI.some((k) => !ready4[k])) fillViews();
  const l = $('yerler'); l.textContent = ''; for (const [id, name, text] of YERLER) { const li = document.createElement('li'), b = document.createElement('button'), d = document.createElement('div'), h = document.createElement('b'), s = document.createElement('small'); h.textContent = name + (opt.yer === id ? ' (seçili)' : ''); s.textContent = text; d.append(h, s); b.append(VIEWS[id], d); b.setAttribute('aria-pressed', opt.yer === id); b.onclick = () => { opt.yer = id; keepOpt(); spots(); l.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }; li.append(b); l.append(li); }
}
let shopBack = null;
function shop() {
  const l = $('list'); l.textContent = '';
  for (const b of BALLS) {
    const [id, name, text, need] = b, has = owned(b), li = document.createElement('li'), e = document.createElement('button'), d = document.createElement('div'), t = document.createElement('b'), s = document.createElement('small'); e.append(thumbs[id], d); t.textContent = name; t.textContent += save.b === id ? ' (seçili)' : ''; const h = document.createElement('small'); h.textContent = TRAIT[id]; s.textContent = has && need ? 'Açıldı' : text; d.append(t, h, s);
    if (has) { e.setAttribute('aria-pressed', save.b === id); e.onclick = () => { wear(id); keepSave(); shop(); l.children[BALLS.indexOf(b)].firstElementChild.focus({ preventScroll: true }); }; }
    else { e.setAttribute('aria-disabled', 'true'); s.textContent += ` (${got(b)}/${need})`; const w = document.createElement('div'), i = document.createElement('i'); w.className = 'track'; i.style.transform = `scaleX(${got(b) / need})`; w.append(i); d.append(w); }
    li.append(e); l.append(li);
  }
}
const pool = { car: {}, cart: [], man: [] };
function setLevel() {
  // Çözünürlük yalnız sahne değişirken ayarlanır: nişan alırken yapılırsa ekran takılır
  if (due) { due = false; tune(); }
  for (const t of things) if (t.h) t.g.traverse((o) => { if (o.geometry && o.geometry !== W.torus) o.geometry.dispose(); });
  for (const t of things) scene.remove(t.g, ...(t.man ? [t.man.g] : [])); things = []; let nc = 0; const used = {};
  W.place(L.mek || 'sokak'); gl.toneMappingExposure = W.exp; W.lay(L); aimT = 0; W.warm.intensity = 0; anger = null; $('talk').textContent = ''; for (const p of folk) p.g.visible = false; keepV = keepL = keepX = keepR = 0;
  for (const b of L.boxes) {
    if (b.kind === 'car') { const h = b.look || b.hue, k = h + '-' + (used[h] = (used[h] || 0) + 1), g = pool.car[k] ||= b.look ? W[b.look]() : W.car(b.hue); if (b.look) g.rotation.y = b.x > 0 ? Math.PI : 0; g.position.set(X(b.x), 0, b.z); scene.add(g); things.push({ b, g }); }
    else { const i = nc++, g = pool.cart[i] ||= W.cart(i % 2), man = pool.man[i] ||= new H.Person(i % 2 ? 'a' : 'b', { shirt: i % 2 ? '#cfc8b8' : '#6c7f8d', trim: '#4c5a66', shorts: '#2f3138', socks: '#ddd8cc', shoes: '#3a2c22', style: i % 2 ? 'ekose' : 'cizgi', seed: 11 + i }); scene.add(g, man.g); things.push({ b, g, man }); }
  }
  for (const h of L.sheets) { const g = W.sheet(h); scene.add(g); things.push({ h, g }); }
  bits = []; single(scene); if (slimmed) slim();
}
function next(n) {
  const round = duo ? duo.k >> 1 : 0, was = L.mek, at = duo ? round : Math.floor(n / 3), acikYer = ['okul', 'hali', 'semt'].includes(opt.yer), mek = mod === 'uc' ? 'semt' : mod === 'fri' ? acikYer ? opt.yer : ORDER[at % 2 ? 1 : 3] : PLACES[opt.yer] && !onluk() && !duo?.oda ? opt.yer : ORDER[at % 4], late = calis() || mod === 'uc' ? false : duo ? round % 2 === 1 && round < 4 : n >= 2 && n % 3 === 2, bag = GIFT.filter((g) => !duo?.oda || g !== 'abi').sort((a, b) => (SIM.rng(seed + GIFT.indexOf(a) * 97)() - SIM.rng(seed + GIFT.indexOf(b) * 97)())), yr = mod === 'uc' ? ya.satir() : null, sur = yr ? yr.sur : late ? bag[(duo ? round >> 1 : (n - 2) / 3) % bag.length] : null;
  // Karşılıklı maçların beşinci turu ve uzatması penaltıdır. Üç canlı oyunda araya penaltı ve top kontrolü girer
  const tip = yr ? yr.tip : calis() ? TUR[mod][0] : duo ? round > 3 ? 'penalti' : '' : !mod && !sur && n % 4 === 3 ? (n >> 2) % 2 ? 'kontrol' : 'penalti' : ''; if (ko) koKapa();
  // Elden ele: iki oyuncu aynı turda aynı dizilime vurur
  const S0gol = duo || S.done !== 'kacti'; L = SIM.level(n, seed, duo ? round : onluk() ? 0 : ++turn, mek, sur, tip); if (tip === 'kontrol') ko = { t: 0, q: [] }; gel = tip === 'dokunus' ? { t: -GT - 1.1, yol: 0, son: 0 } : null;
  // Yarışmada puan değil gol sayılır: hedef kaldırılır, herkese aynı rüzgâr ve baraj gelir
  if (yr) { L.target = { x: 0, y: -5, r: 0 }; clock = 3; }
  if (duo?.oda) { L.insan = 3.2; L.reach = 1.6; } if (duo) clock = 3 + round; else if (onluk()) clock = 3 + n; keeper = L.sur === 'abi' ? abi : kal; kal.g.visible = keeper === kal; abi.g.visible = keeper === abi; skin(); dress(); S = SIM.shot(L, clock, cur(), pre); yerK = { x: 0, git: 0, son: 0, at: 0 }; setLevel(); if (S0gol) $('ogut').textContent = ''; aimAge = 0; if (n && !tip && donTip > 0 && !izle() && !$('ogut').textContent) { donTip--; try { localStorage.setItem('falso.don', donTip); } catch { /* depolama kapalı */ } $('ogut').textContent = 'Açını değiştir: topun uzağına bas, parmağını yana kaydır.'; } yon = yonS = 0; don = null; ambient(); padOn(true); trail = []; door = 0; mode = 'aim'; wait = acc = resT = 0; runT = 0; cheer = false; act = null; endGag(); if (held) held.visible = false; kicker.tilt.position.set(0, 0, 0); kicker.tilt.quaternion.identity(); kicker.body.position.set(0, 0, 0); for (const p of wall) { p.tilt.position.set(0, 0, 0); p.tilt.quaternion.identity(); p.body.position.set(0, 0, 0); } cam.set(X(L.x0), 2.3, -6.2); look.set(X(L.x0), 1.1, 6); ballSpin.identity(); hud();
  const yeni = mek !== was || begun; begun = false; from = n === 0 ? 'Topa bas, köşeye savur, halka yeşilken bırak' : `${{ sag: 'Sağdan', sol: 'Soldan', yakin: 'Yakından', uzak: 'Uzaktan', orta: 'Ortadan' }[L.yer]}, ${Math.round(L.D)} metre`; if (tip) from = `${{ penalti: 'Penaltı', frikik: 'Frikik', kontrol: 'Top geliyor' }[tip]}, ${Math.round(L.D)} metre`;
  if (yr) { from = yr.yazi; say(yr.ad + '!', from); chat = []; if (!gel && Math.random() < .5) sozOnce(n, mek, sur, false); return; }
  if (sur) { const [a, b] = { altin: ['Altın vuruş!', 'Bu topun puanı üç katı'], abi: ['Abi kalede!', 'Geçersen 150 puan fazladan'], poyraz: ['Poyraz!', `Topu ${L.wind > 0 ? 'sağa' : 'sola'} atacak. ${L.wind > 0 ? 'Sola' : 'Sağa'} nişan al, sert vur`] }[sur]; from = { altin: 'Altın vuruş', abi: 'Abi kalede', poyraz: `Rüzgâr ${L.wind > 0 ? 'sağa' : 'sola'}` }[sur] + ', ' + Math.round(L.D) + ' metre'; say(a, b); if (sur === 'altin') [880, 1175, 1568].forEach((f, i) => tone(f, .4, .1, 'triangle', f, i * .1)); } else if (tip === 'kontrol') say('Top geliyor!', 'Çember kapanınca dokun, iki kez'); else if (tip === 'penalti' && !mod) say('Penaltı!', '11 metre, yalnız sen ve kaleci'); else if (yeni && n) say(PLACES[mek], from); else say('', from);
  chat = tip === 'kontrol' ? [] : banter({ n, sur, mek, yeni, baraj: L.kids.length > 0, son: !duo && !mod && lives === 1, seri: !duo && combo > 2 }).map((c) => ({ ...c, at: c.at + (sur || yeni && n ? 2.5 : .9) }));
  // Ya mahalleli laf atar ya berber anlatır; ikisi birden okunmaz
  if (tip !== 'kontrol' && (!chat.length || Math.random() < .5)) { chat = []; sozOnce(n, mek, sur, yeni); }
}
let begun = false, from = '';
let izler = [];
function begin(m = '') { odaBit(); mod = m; izler = []; kalan = SURE; atis = zincir = kacan = dizi = 0; duo = null; begun = true; wake(); tone(2350, .16, .12, 'triangle', 2250, .05); tone(2350, .34, .14, 'triangle', 2200, .26); seed = mod === 'gun' ? bugun() : mod === 'link' ? rakip.mac : Math.floor(Math.random() * 1e6); score = 0; combo = 1; lives = 3; goals = stars = 0; start(); if (m === 'uc') return yarisBasla(); next(0); }
function start() { setPause(false); calm0(); for (const i of PANELS) { $(i).hidden = true; $(i).inert = false; } $('hud').hidden = false; pre = { ...FREE }; document.activeElement?.blur(); }
/* ---------- Elden ele maç: beşer atış, eşitlikte uzar ---------- */
function versus() { odaBit(); mod = ''; duo = { k: 0, s: [0, 0], g: [0, 0] }; begun = true; wake(); seed = Math.floor(Math.random() * 1e6); score = goals = 0; combo = 1; lives = 3; start(); turnTo(); }
function turnTo() {
  const p = duo.k % 2, r = duo.k >> 1, [a, b] = opt.ad; next([1, 3, 5, 6, 8][r] ?? 8 + r); if (duo.oda) { duo.gel = duo.ucus = null; duo.bas = Date.now(); O.hazir(duo.k); kaleGiy(); $('ogut').textContent = ''; if (izle()) { chat = []; say('Kaleye geç!', `${duo.ad[p]} vuracak. Sağa sola dokun, yürü. Top gelirken gideceği yere dokun, uç`); } else if (!L.sur) say(L.tip === 'penalti' ? 'Penaltı!' : 'Sıra sende', `${duo.ad[1 - p]} kalede`); return turYaz(); } say('', ''); $('passT').textContent = duo.k ? `Telefonu ver: ${opt.ad[p]}` : `Önce ${opt.ad[0]}`;
  $('passS').textContent = `${a} ${duo.s[0]}, ${b} ${duo.s[1]}`; $('passI').textContent = r >= 5 ? 'Eşitlik! Fark açılana kadar birer penaltı daha.' : `${r + 1}. atış${r === 4 ? ', penaltı' : ''}. ` + (p ? 'Aynı yerden, aynı engellerle vuracaksın.' : { sokak: 'Yer: bizim sokak.', okul: 'Yer: okul bahçesi.', yagmur: 'Yer: yağmurlu sokak.', hali: 'Yer: halı saha.', semt: 'Yer: semt sahası.' }[L.mek]); $('hud').hidden = true; $('pass').hidden = false; $('ready').focus({ preventScroll: true });
}
function ready() { if (mod === 'uc') { $('pass').hidden = true; $('hud').hidden = false; aimAge = 0; document.activeElement?.blur(); tabelaYer(); return; } $('pass').hidden = true; $('hud').hidden = false; clock = 3 + (duo.k >> 1); aimAge = 0; begun = false; document.activeElement?.blur(); const s = { altin: ['Altın vuruş!', 'Bu topun puanı üç katı'], abi: ['Abi kalede!', 'Geçersen 150 puan fazladan'], poyraz: ['Poyraz!', from] }[L.sur]; if (s) say(...s); else say('', from); }
/* ---------- 3 Şut: dört kişi, üçer vuruş, en çok gol atan kazanır (kurallar yaris.js) ---------- */
// ya: süren yarışma. atan: şu an sahadaki oyuncu; ya.kim() sonuç yazılınca sıradakine geçer
let ya = null; const UST = [0, 7, 3, 5, 9, 8, 4, 1, 6, 2];
const kiligi = (k) => k === opt.kar ? opt : { ...opt, kar: k, ust: UST[k], alt: [0, 2, 4, 5, 3, 1, 8, 0, 6, 2][k], ayak: k % 4 };
const adi = (k) => KAR[k][1].ozel && k === opt.kar ? opt.isim || 'Sen' : KAR[k][0];
// Koltuklar: [karakter, kişi mi]. İlk koltuk oyuncunun kendisidir; boş kalanlar bilgisayarındır
function koltuk() { const o = opt.uc.oy, l = []; for (let i = 0; i < Y.DORT; i++) { let k = i ? o[i]?.[0] : opt.kar; if (!KAR[k] || l.some((q) => q[0] === k)) k = [1, 2, 3, 4, 5].find((v) => v !== opt.kar && !l.some((q) => q[0] === v) && !o.slice(i + 1).some((q) => q[0] === v)) ?? KAR.findIndex((_, v) => !l.some((q) => q[0] === v)); l.push([k, i ? !!o[i]?.[1] : true]); } return opt.uc.oy = l; }
function yarisBasla() { ya = Y.kur(opt.uc.tur, koltuk().map(([k, kisi]) => ({ ad: adi(k), sirt: KAR[k][1].ozel ? opt.isim : '', kar: k, kisi }))); ya.atan = ya.kim(); tabela(); siradaki(true); }
function siradaki(ilk) {
  const q = ya.satir(); ya.atan = ya.kim(); next([4, 5, 7, 8][ya.r]); tabela(); const o = ya.oy[ya.atan];
  if (ya.oy.filter((p) => p.kisi).length < 2) return;
  say('', ''); altyazi(null); $('passT').textContent = ilk ? `Önce ${o.ad}` : `Telefonu ver: ${o.ad}`; $('passS').textContent = q.ad; $('passI').textContent = q.yazi; $('hud').hidden = true; $('pass').hidden = false; tabelaYer(); $('ready').focus({ preventScroll: true });
}
const SIMGE = { gol: ['⚽', 'gol'], cift: ['⚽⚽', 'iki gol'], kaleci: ['🧤', 'kaleci tuttu'], direk: ['', 'direkten döndü'], disari: ['❌', 'dışarı'] };
// Yüzler hazır resimden gelir; Mahalleli'nin saçı değişebildiği için onunki bir kez çekilir
const yuzler = {}, yuz = (k) => { const e = document.createElement('i'); e.className = 'yuz'; if (yuzler[k]) { e.style.backgroundImage = `url(${yuzler[k]})`; e.style.backgroundSize = 'cover'; } else e.style.backgroundPosition = `${k / (KAR.length - 1) * 100}% 0`; return e; };
function yuzCek(k) {
  const eski = opt.kar, c = document.createElement('canvas'), hide = [ball, under, W.spot].map((o) => [o, o.visible]); c.width = c.height = 128; for (const [o] of hide) o.visible = false; const was = mod; mod = ''; opt.kar = k; if (k !== eski) opt = { ...opt, ust: UST[k] }; dress(); const p = kicker;
  p.g.visible = true; p.tilt.position.set(0, 0, 0); p.body.position.set(0, 0, 0); p.loop('idle', 1, { still: true }); p.hold(0, p.b.hips.position.y, 0, new THREE.Quaternion()); p.face(0, 0, 1); p.at(0, 0, -1.6, -.2); p.g.updateMatrixWorld(true); const h = p.b.head.getWorldPosition(new THREE.Vector3()), s = (KAR[k][1].bas || 1) * (KAR[k][1].boy || 1); h.y += .1 * s;
  gl.setPixelRatio(1); gl.setSize(128, 128, false); booth.aspect = 1; booth.far = 2.5; booth.updateProjectionMatrix(); const zemin = gl.getClearColor(new THREE.Color()).clone(), saydam = gl.getClearAlpha(); gl.setClearColor('#7fa8d6', 1); booth.position.set(h.x, h.y + .02, h.z + .66 * s); booth.lookAt(h); visit('semt', () => { gl.toneMappingExposure *= 1.25; for (const l of casts) l.shadow.needsUpdate = l.intensity > 0; comp.still(booth, 128, 128); c.getContext('2d').drawImage(cv, 0, 0); });
  gl.setClearColor(zemin, saydam); booth.aspect = .75; booth.far = 200; booth.updateProjectionMatrix(); for (const [o, v] of hide) o.visible = v; fw = 0; mod = was; opt.kar = eski; dress(); return c;
}
function ozelYuz() { const k = opt.kar; if (!KAR[k][1].ozel) return; const a = [opt.ust, opt.sac, opt.renk, k].join(); if (ozelYuz.a === a) return; ozelYuz.a = a; yuzler[k] = yuzCek(k).toDataURL(); }
// Sonuç tablosu. kim: az önce vuran; onun sonucu hemen, ardından vuran bilgisayarlarınki sırayla düşer
let eskiT = {};
function tabela(kim, v) {
  const e = $('tabela'), h = (t, c, ...k) => { const q = document.createElement(t); if (c) q.className = c; q.append(...k); return q; }, bos = !ya.oy.some((o) => o.son.length); if (bos) eskiT = {}; let gec = 0;
  const hucre = (o, i, r, d, adr) => { const s = d && SIMGE[d], c = h('div', 'h' + (!ya.bitti && r === ya.r && i === ya.atan && !d ? ' simdi' : ''), ...(s ? [s[0]] : [])), a = `${ya.uzat}${r}${i}`; if (s) { c.classList.add(d); c.setAttribute('aria-label', `${o.ad}, ${adr}: ${s[1]}`); c.setAttribute('role', 'img'); if (eskiT[a] !== d) { eskiT[a] = d; c.classList.add('yeni'); c.style.animationDelay = (i === kim && gec === 0 ? 0 : .35 * ++gec) + 's'; } } return c; };
  const L0 = [h('div', 'ad0', `En çok`, document.createElement('br'), 'gol atan'), ...ya.oy.map((o, i) => h('div', 'kisi' + (i === ya.atan && !ya.bitti ? ' simdi' : '') + (ya.bitti && i === ya.birinci ? ' ilk' : '') + (ya.uzat && !ya.bitti && !ya.sira.includes(i) ? ' elendi' : ''), yuz(o.kar), h('span', '', o.ad)))];
  const sat = ya.satirlar(); const govde = sat.flatMap((ad, r) => [h('div', 'ad0', ad), ...ya.oy.map((o, i) => hucre(o, i, r, r < 3 ? o.son[r] : o.uz, ad))]); e.replaceChildren(...L0, ...govde);
}
// Tablo oyunda üstte, sıra değişirken ve yarışma sonunda o ekranın içinde durur
function tabelaYer() { const e = $('tabela'), y = mod !== 'uc' ? null : !$('over').hidden ? 'over' : !$('pass').hidden ? 'pass' : 'hud'; e.hidden = !y; if (y && e.parentElement !== $(y)) { $(y).prepend(e); } }
function yarisBitti() {
  const b = ya.oy[ya.birinci], ben = ya.oy.filter((o) => o.kisi).length < 2; mode = 'over'; pen = don = null; calm0(); L.sur = null; L.wind = 0; ya.atan = ya.birinci; skin(); dress(); ambient(); sonTur = ''; $('hud').hidden = $('bar').hidden = true; $('siraS').hidden = $('rutbe').hidden = $('meydan').hidden = true; $('over').hidden = false; tabela(); tabelaYer();
  $('total').className = 'ad'; $('total').textContent = ben && b.kisi ? 'Kazandın!' : `${b.ad} kazandı`; $('sum').textContent = `${Y.say(b.son)} gol` + (ya.uzat ? ', uzatmada penaltıyla.' : '.'); $('near').textContent = ben && !b.kisi ? 'Rövanşı iste, bırakma.' : ''; $('again').textContent = 'Bir daha';
  if (b.kisi) [523, 659, 784, 1047].forEach((f, i) => tone(f, .35, .12, 'triangle', f, i * .11)); else tone(330, .5, .1, 'triangle', 196); $('again').focus({ preventScroll: true }); sonSoz2(ben && !b.kisi ? ['kaybetti'] : Math.random() < .2 ? ['borek', 'kazandi'] : ['kazandi', 'borek']);
}
// Kurulum sayfası: yarışma türü ve dört koltuk
function ucSayfa() {
  const sec = (e, v) => e.setAttribute('aria-pressed', v), yap = (t, c, m) => { const e = document.createElement(t); if (c) e.className = c; if (m) e.textContent = m; return e; };
  $('ucTur').replaceChildren(...Object.entries(Y.TURLAR).map(([k, [ad, t]]) => { const b = yap('button'); b.append(yap('b', '', ad), yap('small', '', t)); sec(b, opt.uc.tur === k); b.onclick = () => { opt.uc.tur = k; keepOpt(); [...$('ucTur').children].forEach((q) => sec(q, q === b)); }; return b; }));
  const ciz = () => { const l = koltuk(); $('ucOy').replaceChildren(...l.map(([k, kisi], i) => { const d = yap('div', 'koltuk'), b = yap('button', 'kisiB'), t = yap('button', 'turB', i ? kisi ? 'Oyuncu' : 'Bilgisayar' : 'Sen'); b.append(yuz(k), yap('span', '', adi(k))); b.setAttribute('aria-label', i ? `${adi(k)}, karakteri değiştir` : adi(k)); sec(t, kisi); if (i) { b.onclick = () => { let n = k; do n = (n + 1) % KAR.length; while (l.some((q) => q[0] === n)); l[i][0] = n; keepOpt(); ciz(); $('ucOy').children[i].firstElementChild.focus({ preventScroll: true }); }; t.onclick = () => { l[i][1] = !kisi; keepOpt(); ciz(); $('ucOy').children[i].lastElementChild.focus({ preventScroll: true }); }; } else b.disabled = t.disabled = true; d.append(b, t); return d; })); keepOpt(); };
  ozelYuz(); ciz();
}
/* ---------- Tek dokunuş: top yerden yuvarlanarak gelir, durdurulmadan vurulur ---------- */
// t: halkanın kapanmasına kalan süre (eksi), yol: koşu sırasında topun aldığı pay. Çizgi top gelirken çizilir, halka topa kapanınca bırakılır
const GT = 1.9, GGEC = .42; let gel = null;
function gelAkis(dt) {
  if (!gel || busy() || paused) return; if (mode === 'aim' || mode === 'result') gel.t += dt; if (mode === 'aim' && gel.t > GGEC) { S.done = 'kacti'; S.hit = 'disari'; pen = ptr = null; tell = { e: 'disari', q: null }; gel.gecti = true; finish(); say('Kaçırdın!', 'Top geçip gitti'); altyazi(null); $('ogut').textContent = 'Halka topa kapanınca bırak.'; }
}
// Top koşu bitince tam vuruş noktasında olur: kalan yolu koşu boyunca tamamlar
function gelYer() { const H = 3.6, sd = solak() ? 1 : -1, d = mode === 'run' ? gel.d0 * (1 - Math.min(1, runT / kosu)) : (RUN - gel.t) * H; if (mode === 'aim') gel.d0 = d; const z = d * .93, h = Math.max(0, d - 1.2); return [X(L.x0) + sd * d * .36, R + Math.abs(Math.sin(h * 1.5)) * Math.min(.34, h * .06), z]; }
/* ---------- Canlı oda: biri açar, öteki şifreyle girer, başkan başlatır (oda.js) ---------- */
const ATIS_SN = 25; let odaSon = false;
// Kalede kim varsa onun nick'i ve kıyafeti görünür
const KAL = { shirt: '#e0862a', sleeve: '#e0862a', trim: '#2b2f3a', shorts: '#2b3040', socks: '#e8e4da', shoes: '#33353b', gloves: '#f1ead8', style: 'baski', seed: 10 };
function kaleGiy() { const p = duo?.oda ? 1 - duo.k % 2 : -1, key = p < 0 ? '' : p + duo.ad[p] + duo.kit[p].ust + duo.kit[p].kar; if ((kal.key || '') === key) return; kal.key = key; if (p < 0) boyla(kal, 0); else boyla(kal, duo.kit[p].kar, (HUES[duo.kit[p].renk] || HUES[0])[1].c); if (p < 0) kal.kel(true); else comb(kal, duo.kit[p]); kal.dress(p < 0 ? KAL : { ...outfit(duo.kit[p], duo.ad[p]), gloves: KAL.gloves }); }
const kalede = () => izle() && (['aim', 'run', 'fly'].includes(mode) || mode === 'result' && !cheer && !anger);
// Kaleci ekrana dokununca kapı düzleminde o noktaya uçar
function uc(x, y) {
  if (!ucabilir()) return; nd.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(nd, camera); const o = ray.ray.origin, d = ray.ray.direction; if (d.z > -.05) return; const k = (L.D - .7 - o.z) / d.z;
  ucur(X(o.x + d.x * k), o.y + d.y * k);
}
// Kaleci vuruştan önce çizgide yürür: dokunulan yana gider. x: yeri, git: gideceği yer. Öteki telefon bunu oda.yer ile izler
const KENAR = 1.6; let yerK = { x: 0, git: 0, son: 0, at: 0 };
function yuru(x) { nd.set(x / innerWidth * 2 - 1, 0); ray.setFromCamera(nd, camera); const o = ray.ray.origin, d = ray.ray.direction; if (d.z < -.05) yerK.git = clamp(X(o.x + d.x * (L.D - .7 - o.z) / d.z), -KENAR, KENAR); }
function kaleYuru(dt) {
  if (!duo?.oda || !['aim', 'run', 'fly'].includes(mode)) return; const ben = izle(), y = O.oda.yer; if (mode === 'fly' && (ben || duo.ucus || S.hit || S.done)) return;
  if (!ben && y?.k === duo.k) yerK.git = sayi(y.x, -KENAR, KENAR); const v = (ben ? 2.7 : 4.5) * dt; yerK.x += clamp(yerK.git - yerK.x, -v, v); S.k.x = yerK.x;
  if (ben && yerK.x !== yerK.son && (time - yerK.at > .1 || yerK.x === yerK.git)) { yerK.at = time; yerK.son = yerK.x; O.yer(duo.k, yerK.x); }
}
const yavas = () => L.tip === 'penalti' ? .28 : YAVAS;
const ucabilir = () => izle() && !duo.ucus && mode === 'fly' && !S.hit && !S.done;
function ucur(x, y) {
  // Yarım adım pay: uçuş iki telefonda da aynı hesap adımında başlar
  duo.ucus = { t: S.t + SIM.STEP / 2, x: clamp(x, -2.6, 2.6), y: clamp(y, .3, 2.2), kx: S.k.x }; S.dal = duo.ucus; O.dal(duo.k, duo.ucus);
}
// Top gelirken kalecinin parmağı: dokununca dokunulan yere, savurunca o yöne uçar.
// Yalnız son 150 ms'lik hareket sayılır: vuruşu beklerken ekranda duran ya da gezinen parmak uçuşu bozmaz
let kp = null; const SAVUR = 12, KISA = 150;
function kpBak(now, son) {
  if (!kp) return; if (!ucabilir()) { if (son) kp = null; return; }
  const p = kp.p, e = p[p.length - 1]; let a = e; for (let i = p.length - 1; i >= 0 && now - p[i].t < KISA; i--) a = p[i];
  const dx = e.x - a.x, dy = a.y - e.y, m = Math.hypot(dx, dy);
  // Yön belli olunca kısa bir süre daha beklenir ki savurmanın boyu da okunsun
  if (m >= (kp.yeni ? SAVUR : 30)) { kp.bas ??= now; if (!son && now - kp.bas < 45 && m < innerWidth * .2) return; const g = Math.min(1, .55 + m / (innerWidth * .4)), yk = dy / m; ucur(S.k.x + X(dx / m) * L.reach * g, 1.1 + yk * (yk > 0 ? 1.1 : .8)); kp = null; }
  else if (kp.yeni && (son || now - kp.t0 > 60 && Math.hypot(e.x - p[0].x, e.y - p[0].y) < SAVUR && Math.abs(e.x - toScreen(S.k.x, 1, L.D - .7)[0]) > innerWidth * .15)) { uc(e.x, e.y); kp = null; } else if (son) kp = null;
}
// Uçuş haberi top yoldayken gelir. O an geçilmişse atış baştan hesaplanır; topun yolu değişmez
function ucusGeldi() {
  const m = O.oda.dal; if (!duo?.oda || izle() || m.k !== duo.k || duo.ucus) return; duo.ucus = { t: sayi(m.t, 0, 9), x: sayi(m.x, -2.6, 2.6), y: sayi(m.y, .3, 2.2, 1), kx: sayi(m.kx, -KENAR, KENAR) }; yerK.x = yerK.git = duo.ucus.kx; if (mode !== 'fly') return;
  if (S.t < duo.ucus.t) { S.k.x = duo.ucus.kx; S.dal = duo.ucus; return; } const n = rec.in.length, s = SIM.shot(L, rec.clock, cur(), rec.pre); s.dal = duo.ucus; s.k.x = duo.ucus.kx; for (let i = 0; i < n && !s.done; i++) SIM.step(s, 0, 0); s.ev.length = 0; S = s;
}
// Vuranın topu, kalecinin ne yaptığı bilinmeden kapıya varmaz
// Kaleci geç kaldıysa bunu hemen bildirir ki vuranın topu havada asılı kalmasın
function gecKaldi() { kpBak(performance.now()); if (izle() && mode === 'fly' && !duo.ucus && !S.hit && !S.done && L.D - S.z < (L.tip === 'penalti' ? 2.5 : 3.6)) { duo.ucus = { t: 9, x: 0, y: 1, kx: S.k.x }; O.dal(duo.k, duo.ucus); } }
const bekler = () => gecKaldi() || !!duo?.oda && !izle() && !duo.ucus && !S.hit && L.D - S.z < 2.2 && O.oda.atis.length <= duo.k;
const sonucAl = () => { if (!duo?.oda || izle()) return true; const m = O.oda.atis[duo.k]; if (!m) return false; const g = ac1(m), p = duo.k % 2; duo.s[p] = g.s; duo.s[1 - p] = g.ks; duo.g[p] = g.g; return true; };
const sayi = (v, a, b, y = 0) => Number.isFinite(v) ? clamp(v, a, b) : y;
const ac1 = (m) => { const p = m.pre || {}; return { pas: !!m.pas, clock: sayi(m.clock, 0, 1e5), yon: sayi(m.yon, -DON, DON), ks: sayi(m.ks, 0, 1e6), done: m.done === 'gol' ? 'gol' : 'kacti', hit: String(m.hit || ''), s: sayi(m.s, 0, 1e6), g: sayi(m.g, 0, 1e3), top: BALLS.some((b) => b[0] === m.top) ? m.top : 'deri', pre: { gx: sayi(p.gx, -7, 7), gy: sayi(p.gy, 0, 5, 1.2), a: sayi(p.a, -20, 20), b: sayi(p.b, -20, 20), lob: sayi(p.lob, -5, 5), hiz: sayi(p.hiz, -1, 1), yer: !!p.yer } }; };
const kimlikO = () => ({ ad: SR.adim(), ust: opt.ust, alt: opt.alt, ayak: opt.ayak, sac: opt.sac, renk: opt.renk, kar: opt.kar, top: save.b, surum: SURUM });
const SURUM = document.querySelector('meta[name=surum]')?.content || '';
function odaBit() { odaSon = false; $('again').disabled = false; $('tur').hidden = true; $('restart').hidden = false; if (kal?.key) { const d = duo; duo = null; kaleGiy(); duo = d; } }
function odaBasla() {
  shut(); mod = ''; odaBit(); $('restart').hidden = true; const ilk = O.oda.mac % 2 ? 'b' : 'm', ben = O.oda.rol === ilk ? 0 : 1, r = O.oda.rakip, kit = ben ? [r, kimlikO()] : [kimlikO(), r]; kit[1] = { ...kit[1] }; if (kit[0].ust === kit[1].ust) kit[1].ust = kit[1].ust === 4 ? 1 : 4;
  duo = { k: 0, s: [0, 0], g: [0, 0], oda: true, ben, kit, ad: kit.map((q) => q.ad), gel: null, bas: 0 }; if (!BALLS.some((b) => b[0] === r.top)) kit[1 - ben].top = 'deri';
  begun = true; tone(2350, .16, .12, 'triangle', 2250, .05); tone(2350, .34, .14, 'triangle', 2200, .26); seed = O.oda.seed; score = goals = 0; combo = 1; lives = 3; start(); turnTo();
}
// Rakibin vuruşu gelince, onun nişan aldığı kadar beklenmişse, aynı vuruş burada oynar
function rakipVur() {
  const m = O.oda.atis[duo.k] || O.oda.sut?.k === duo.k && O.oda.sut; if (!m || busy()) return; const g = duo.gel = ac1(m); if (!g.pas) duo.kit[duo.k % 2].top = g.top;
  if (g.pas) { return pasGec(`${duo.ad[duo.k % 2]} süreyi kaçırdı`); } pre = g.pre; kick(); clock = g.clock - kosu;
}
function pasGec(t) { pen = don = null; ptr = null; chat = []; $('talk').textContent = $('ogut').textContent = ''; $('bar').hidden = true; mode = 'result'; S.done = 'kacti'; S.hit ||= 'yavas'; resT = 0; wait = 1.5; say('Süre doldu', t); hud(); }
function turYaz() {
  const e = $('tur'), on = duo?.oda && playing() && !paused && mode !== 'replay'; e.hidden = !on; if (!on) return; const ben = !izle(), kal = Math.max(0, Math.ceil(ATIS_SN - (Date.now() - duo.bas) / 1000)), kop = O.oda.sessiz > O.KOPUK;
  e.textContent = !O.oda.bagli ? 'Bağlantın koptu, yeniden bağlanıyor' : kop ? `${duo.ad[1 - duo.ben]} koptu, ${Math.max(0, Math.ceil((O.TERK - O.oda.sessiz) / 1000))} sn bekleniyor` : mode !== 'aim' ? (ben ? 'Senin vuruşun' : 'Dokun, uç!') : ben && O.oda.hazir < duo.k ? `${duo.ad[1 - duo.ben]} kaleye geçiyor` : ben ? `Sıra sende · ${kal}` : `${duo.ad[duo.k % 2]} nişan alıyor`;
  e.className = ben && mode === 'aim' ? kal <= 5 ? 'az' : 'sen' : '';
}
function odaOver(ben, neden) {
  const d = duo, b = d.ben, r = 1 - b, bas = O.oda.rol === 'b', var_ = !!O.oda.rakip; setPause(false); calm0(); mode = 'over'; sonTur = ''; $('siraS').hidden = $('tur').hidden = true; L.sur = null; L.wind = 0; skin(); ambient(); $('hud').hidden = $('bar').hidden = true; for (const i of PANELS) if (i !== 'over') $(i).hidden = true;
  $('total').textContent = ben ? 'Kazandın!' : `${d.ad[r]} kazandı`; $('total').className = 'ad'; $('sum').textContent = `Sen ${d.s[b]} puan, ${d.g[b]} gol. ${d.ad[r]} ${d.s[r]} puan, ${d.g[r]} gol.`; $('near').textContent = neden || `Gazozlar: ${d.ad[ben ? r : b]} ısmarlıyor.`; odaSon = true; odaAlt(); $('rutbe').hidden = $('meydan').hidden = true; $('over').hidden = false; $('over').inert = false; if (ben) [523, 659, 784, 1047].forEach((f, i) => tone(f, .35, .12, 'triangle', f, i * .11));
}
function odaAlt() { if (!odaSon) return; const v = !!O.oda.rakip && O.oda.faz === 'son', b = $('again'); b.disabled = !v || O.oda.rol !== 'b'; b.textContent = !v ? 'Rakip odadan çıktı' : O.oda.rol === 'b' ? 'Rövanş' : 'Rövanşı başkan başlatır'; }
const ODA = { dolu: 'Bu oda dolu.', bulunamadi: 'Bu şifreyle açık oda yok. Şifreyi yokla.', baglanti: 'Bağlanılamadı. İnternetini yokla.', baskan: 'Başkan odadan çıktı, oda kapandı.' };
function odaYaz(t, kotu) {
  const o = O.oda, f = o.faz, ad = SR.adim(), ic = f === 'lobi'; $('odaI').hidden = !!ad || ic; $('odaG').hidden = !ad || ic || f === 'ara'; $('odaL').hidden = !ic; $('odaA').hidden = ic; if (t !== undefined) { $('odaN').textContent = t; $('odaN').className = kotu ? 'kotu' : ''; } if (!ic) return;
  $('odaK').lastElementChild.textContent = o.kod; const bas = o.rol === 'b', r = o.rakip, l = [[ad, bas ? 'Başkan, sen' : 'Sen'], r ? [r.ad, bas ? 'Rakip' : 'Başkan'] : null]; if (!bas) l.reverse();
  $('odaO').replaceChildren(...l.map((q) => { const e = document.createElement('li'); if (!q) { e.className = 'bos'; e.textContent = 'Arkadaşın bekleniyor'; return e; } const a = document.createElement('span'), s = document.createElement('small'); a.textContent = q[0]; s.textContent = q[1]; e.append(a, s); return e; }));
  const fark = r && r.surum !== SURUM; $('odaBas').hidden = !bas; $('odaBas').disabled = !r || fark; $('odaN').className = fark ? 'kotu' : ''; $('odaN').textContent = fark ? 'Oyun sürümleriniz farklı. İkiniz de sayfayı kapatıp yeniden açın.' : !o.bagli ? 'Bağlanıyor' : bas ? r ? 'Herkes hazır. Maçı sen başlatırsın.' : 'Bu şifreyi arkadaşına söyle: Karşılıklı, Odaya gir.' : 'Başkan başlatınca maç açılır.';
}
// Son atış da gelmişse maç bitmiştir: rakip çıksa bile sonuç sahada tamamlanır
const belli = () => { const a = O.oda.atis; return a.length > 9 && a.length % 2 === 0 && a[a.length - 1].s !== a[a.length - 1].ks; };
let durdu = 0;
O.dinle((ne, neden) => {
  if (ne === 'basla') return odaBasla(); if (ne === 'dal') return ucusGeldi();
  // Rakip sevinci geçip yerini aldıysa burada da geçilir: iki taraf aynı atışta kalır
  if (ne === 'hazir') { if (duo?.oda && O.oda.hazir > duo.k) { if (mode === 'replay') endReplay(); if (mode === 'result') wait = Math.min(wait, .2); } return; }
  if (ne === 'kazandin' || ne === 'kaybettin') { if (!duo?.oda || belli()) return; if (openId) shut(); return odaOver(ne === 'kazandin', ne === 'kaybettin' ? 'Bağlantın çok uzun koptu.' : `${duo.ad[1 - duo.ben]} ${neden === 'cikti' ? 'maçtan çıktı' : 'bağlantısı koptu'}.`); }
  if (ne === 'kapandi') { if (duo?.oda && mode !== 'over' && !belli()) { if (openId) shut(); odaOver(false, neden === 'koptun' ? 'İnternetin koptu, maç yarım kaldı.' : ODA[neden] || ''); } else if (!odaSon) odaYaz(ODA[neden] || '', true); return odaAlt(); }
  if (ne === 'tik') {
    if (duo?.oda && mode === 'aim' && O.oda.hazir < duo.k) duo.bas = Date.now(); turYaz(); if (duo?.oda && mode === 'aim' && !izle() && !pen && Date.now() - duo.bas > ATIS_SN * 1000) { O.vur({ pas: true, s: duo.s[duo.ben], g: duo.g[duo.ben], ks: duo.s[1 - duo.ben] }); pasGec('Atış hakkın yandı'); }
    // Mola rakibi bekletir: yarım dakikayı geçince oyun kendiliğinden sürer
    if (duo?.oda && mode !== 'over' && paused && !document.hidden) { durdu ||= Date.now(); if (Date.now() - durdu > 20000) { durdu = 0; if (openId) shut(); setPause(false); } } else durdu = 0;
    if (openId === 'oda' && O.oda.faz === 'lobi') { O.kimim(kimlikO()); odaYaz(); } return;
  }
  if (openId === 'oda') odaYaz(); if (ne === 'geldi' || ne === 'girdin') tone(880, .12, .1, 'triangle', 1320); odaAlt();
});
/* ---------- Duraklatma ve menüye dönüş ---------- */
function setPause(v) { if (v && (!playing() || paused || busy())) return; paused = v; $('pause').hidden = !v; if (v) { $('hud').hidden = true; pen = null; ptr = null; input = { x: 0, y: 0 }; keys = {}; $('stick').hidden = true; if (reads) try { speechSynthesis.cancel(); } catch { /* okuma sesi yok */ } for (const a of Object.values(clipsA)) a.pause(); ac?.suspend().catch(() => {}); $('resume').focus({ preventScroll: true }); } else { $('hud').hidden = mode === 'replay'; ac?.resume().catch(() => {}); document.activeElement?.blur(); } }
// Süren sahneyi bırakır: sevinç, tekrar, kızan komşular
function calm0() { if (ko) koKapa(); gel = null; altyazi(null); rep = null; cheer = false; act = null; chat = []; anger = null; $('talk').textContent = $('ogut').textContent = ''; $('tekrar').hidden = true; endGag(); if (held) held.visible = false; if (cep) cep.visible = false; sozSus(); for (const p of folk) p.g.visible = false; kicker.hold(0, 0, 0, new THREE.Quaternion()); kicker.tilt.position.set(0, 0, 0); kicker.body.position.set(0, 0, 0); say('', ''); }
// Yeni sürüm yalnız ana menüde yüklenir (index.html)
let kuruldu = true; window.birak = () => { if (gl) gl.forceContextLoss(); }; window.mesgul = () => !kuruldu || mode !== 'menu' || $('menu').hidden || $('menu').inert;
function goMenu() { if (O.oda.faz !== 'yok') O.cik(); odaBit(); if (mod === 'link') rakip = null; setPause(false); calm0(); duo = null; mod = ''; L.sur = null; L.wind = 0; skin(); dress(); W.sweep(); S = SIM.shot(L, clock, save.b); trail = []; mode = 'menu'; ambient(); for (const i of PANELS) { $(i).hidden = i !== 'menu'; $(i).inert = false; } tabelaYer(); $('hud').hidden = $('bar').hidden = true; showBest(); $('play').focus({ preventScroll: true }); window.surumBak?.(); }
function kick() { if (mode !== 'aim' || busy() || izle() && !duo.gel) return; kosu = gel ? RUN : RUN - .08 * kurul;
  // Şut kalecinin telefonuna ulaşsın diye vuranın koşusu uzundur; iki topun yolu böylece aynı ana denk gelir
  if (duo?.oda) { if (izle()) kosu = .26; else { if (O.oda.hazir < duo.k) { say('Bir saniye', `${duo.ad[1 - duo.ben]} kaleye geçiyor`); return false; } kosu = .64; duo.saat = clock + kosu; O.sut(duo.k, { clock: duo.saat, pre, yon, top: save.b }); } }
  chat = []; $('talk').textContent = ''; mode = 'run'; runT = 0; hushUp(); sozSus(); altyazi(null); sent = []; tell = null; SND.adim(); late = Math.max(0, kosu - lag()); SND.vur(); late = 0; padOn(false); say('', ''); $('ogut').textContent = ''; }
function finish() {
  // Kalecinin telefonundaki sonuç geçerlidir; iki tarayıcının hesabı kıl payı ayrılırsa ona uyulur
  if (duo?.oda && !izle() && O.oda.atis[duo.k]) { const g = ac1(O.oda.atis[duo.k]); if (S.done !== g.done) { S.done = g.done; S.end ??= { x: S.x, y: S.y, vx: 0 }; if (S.done !== 'gol') S.hit = g.hit in MISS ? g.hit : 'kaleci'; } }
  mode = 'result'; resT = 0; aimT = 0; $('bar').hidden = true; atis++; izler.push(S.done === 'gol'); if (mod === 'uc') { const v = Y.kod(S); ya.yaz(v); tabela(ya.atan, v); } wait = mod === 'sure' ? (S.done === 'gol' ? .72 : S.hit === 'cam' ? 1.1 : .8) : S.done === 'gol' ? SEV + 2.9 : S.hit === 'cam' ? (anger?.who[0].kim ? 5.2 : 3.8) : 1.7; let geri = false;
  if (S.done === 'gol') {
    { let n = 0; while (izler[izler.length - 1 - n]) n++; if (!duo && mod !== 'uc' && n > 1) SND.dizi(n); }
    if (S.tgt) { if (!duo) combo = Math.min(5, combo + 1); if (!duo && !mod && ++zincir % 2 === 0 && lives < 3) { lives++; geri = true; } if (L.target.swing && !izle()) task('voleybol', 1); if (!duo) task('altin', combo); }
    const rows = SIM.points(S), has = (n) => rows.some((q) => q[0] === n), sum = rows.reduce((a, q) => a + q[1], 0) * combo; if (duo) { duo.s[duo.k % 2] += sum; duo.g[duo.k % 2]++; } else { score += sum; goals++; } if (has('Duvardan') && !izle()) task('basket', 1);
    const st = 1 + (S.tgt ? 1 : 0) + (has('Köşe') || has('Falso') || has('Duvardan') ? 1 : 0); if (!duo) stars += st; if (geri) $('ogut').textContent = 'İki hedef üst üste: bir hakkın geri geldi!'; rec.nice = mod !== 'sure' && (st === 3 || has('Şansa bak') || has('Direkten') || has('Barajın altından')); rec.high = has('Falso') || has('Duvardan'); say(S.tgt ? any(L.target.swing ? ['Lastikten!', 'İçinden geçti!'] : ['Tam on iki!', 'Hedef!']) : any(['Gol be!', 'Çaktı!', 'Oturdu!', 'Yapıştırdı!']), mod === 'uc' ? L.sur === 'altin' ? 'Altın top: iki gol sayılır' : '' : rows.map((q) => q[0] + ' ' + q[1]).join(' + ') + (combo > 1 ? ' ×' + combo : '')); if (mod !== 'uc') starRow(st);
    sozSonra(S, geri, rows);
  } else { if (tell?.e !== S.hit) { utter(S.hit); say(MISS[S.hit][0], ''); } sozSonra(S); if (!duo) { if (!mod) lives--; combo = 1; zincir = 0; } if (!gel?.gecti) $('ogut').textContent = advice(S, rec.pre); }
  if (duo?.oda) { const p = duo.k % 2, kurtar = S.hit === 'kaleci' && S.done !== 'gol'; if (kurtar) duo.s[1 - p] += 100; if (izle()) { $('ogut').textContent = ''; if (S.done === 'gol') say('Gol yedin', $('say').lastElementChild?.textContent || ''); else if (kurtar) { say('Kurtardın!', 'Kaleciye 100 puan'); [660, 880, 1175].forEach((f, i) => tone(f, .25, .1, 'triangle', f, i * .08)); } O.vur({ done: S.done, hit: S.hit || '', s: duo.s[p], g: duo.g[p], ks: duo.s[1 - p] }); } }
  // Söylenen söz yarım kalmasın
  if (ac && mod !== 'sure') wait = Math.max(wait, sozBit - ac.currentTime + .1);
  hud();
}
/* ---------- Ağır çekim tekrar: aynı atış, kaydedilen parmak hareketiyle yeniden oynatılır ---------- */
let rec = { clock: 0, in: [], nice: false }, rep = null, aimT = 0;
function replay() {
  rec.nice = false; const dik = innerWidth < innerHeight * .8; rep = { S0: S, i: 0, hold: 0, dik, side: S.end.x > 0 ? -1 : 1, z: L.D - (dik ? 9.5 : rec.high ? 7 : 6), v: .8 };
  // Kamera kapıya bakar; önünü kapatan çamaşırın önüne geçer, kapıya yakın arabanın karşı kaldırımında durur
  for (const h of L.sheets) rep.z = Math.max(rep.z, h.z + .9); for (const b of L.boxes) if (b.kind === 'car' && b.z > L.D - 12) rep.side = -Math.sign(b.x); else if (b.kind === 'cart') { const c = SIM.cartAt(b, S.clock); if (c.z > rep.z - 1.5) { rep.side = c.x > 0 ? -1 : 1; rep.z = L.D - 5.2; } }
  S = SIM.shot(L, rec.clock, cur(), rec.pre); S.dal = rep.S0.dal; if (duo?.oda) S.k.x = rep.S0.k.x; const from = Math.max(0, rec.in.length - Math.round(.95 / SIM.STEP)); if (dik && L.kids?.length) rep.z = Math.max(rep.z, L.kids[0].z + 1.4); while (rep.i < from || dik && rep.i < rec.in.length && S.z < rep.z + 1.2 && !S.done) SIM.step(S, ...rec.in[rep.i++]);
  sent = []; S.ev.length = 0; keepV = keepL = keepR = 0; keepX = S.k.x; stepD = 0; trail = []; bits = []; acc = 0; aimT = 0; say('', ''); mode = 'replay'; $('bar').hidden = $('hud').hidden = true; $('tekrar').hidden = false; tone(700, .25, .08, 'sine', 180); replayCam(); cam.copy(ce); look.copy(cl);
}
// Dik ekranda kamera kapının tam karşısına yakın durur: kapı bütün görünür, top yanından geçip kareye girer
function replayCam() { const e = rep.S0.end; if (rep.dik) { ce.set(X(rep.side * .95), rec.high ? 2.3 : 1.25, rep.z); cl.set(X(e.x * .3), 1.35 + e.y * .1, L.D); return; } const k = .6 * sm(rep.z + .3, rep.z + 2.2, S.z); ce.set(X(rep.side * (rec.high ? 2.5 : 2)), rec.high ? 3.1 : .8, rep.z); cl.set(X(e.x * .7 * (1 - k) + S.x * k), (e.y * .5 + .6) * (1 - k) + S.y * k, L.D * (1 - k) + S.z * k); }
function endReplay() { S = rep.S0; rep = null; trail = []; mode = 'result'; resT = SEV + .01; $('tekrar').hidden = true; $('hud').hidden = false; }
function advance() {
  hushUp(); if (mod === 'uc') { pre = { ...FREE }; return ya.bitti ? yarisBitti() : siradaki(); }
  if (duo) { duo.k++; pre = { ...FREE }; if (duo.k < 10 || duo.k % 2 || duo.s[0] === duo.s[1]) return turnTo(); const w = duo.s[0] > duo.s[1] ? 0 : 1, d = duo; if (d.oda) { O.macBitti(); return odaOver(w === d.ben, ''); } calm0(); mode = 'over'; sonTur = ''; $('siraS').hidden = true; L.sur = null; L.wind = 0; skin(); ambient(); $('hud').hidden = $('bar').hidden = true; $('total').textContent = `${opt.ad[w]} kazandı`; $('total').className = 'ad'; $('sum').textContent = `${opt.ad[0]} ${d.s[0]} puan, ${d.g[0]} gol. ${opt.ad[1]} ${d.s[1]} puan, ${d.g[1]} gol.`; $('near').textContent = `Gazozlar: ${opt.ad[1 - w]} ısmarlıyor.`; $('again').textContent = 'Rövanş'; $('rutbe').hidden = $('meydan').hidden = true; $('over').hidden = false; [523, 659, 784, 1047].forEach((f, i) => tone(f, .35, .12, 'triangle', f, i * .11)); $('again').focus({ preventScroll: true }); return; }
  const on10 = onluk() || calis(); if (mod === 'sure' ? kalan > 0 : on10 ? atis < ONLUK : lives > 0) { pre = { ...FREE }; return next(on10 ? atis : S.done === 'gol' ? L.n + 1 : L.n); }
  bitti();
}
// Oyun sonu: puan, rekor, rütbe ve sıradaki top
function bitti() {
  mode = 'over'; pen = don = null; calm0(); L.sur = null; L.wind = 0; skin(); ambient(); $('total').className = ''; $('again').textContent = 'Bir daha'; $('hud').hidden = $('bar').hidden = true; $('over').hidden = false;
  const eski = mod === 'sure' ? rekor.sure : mod === 'gun' ? (rekor.gun === bugun() ? rekor.gunP : 0) : mod === 'link' ? rakip.puan : calis() ? rekor[mod] || 0 : best, yeni = score > eski, r0 = rutbe(); rekor.xp += score; if (calis() && yeni) rekor[mod] = score; if (mod === 'sure' && yeni) rekor.sure = score; if (mod === 'gun' && (yeni || rekor.gun !== bugun())) { rekor.gun = bugun(); rekor.gunP = score; } keepRekor(); if (!mod && yeni) { best = score; try { localStorage.setItem('falso.best', best); } catch { /* depolama kapalı */ } }
  $('total').textContent = score; $('sum').textContent = `${goals} gol, ${stars} yıldız. ` + (mod === 'link' ? yeni ? `Arkadaşını ${score - eski} puanla geçtin!` : score === eski ? 'Berabere! Bir daha vur.' : `Arkadaşın ${eski - score} puan önde.` : yeni ? mod === 'gun' ? 'Bugünkü en iyi puanın!' : 'Yeni rekor!' : eski ? (mod === 'gun' ? 'Bugünkü en iyin ' : 'Rekorun ') + eski + '.' : 'Topu geç kır, kaleci yanılsın.');
  const r = rutbe(), ust = RUTBE[r + 1], e = $('rutbe'); e.hidden = false; e.firstElementChild.textContent = (r > r0 ? 'Yeni rütben: ' : 'Rütben: ') + RUTBE[r][1] + (ust ? `. ${ust[1]} için ${ust[0] - rekor.xp} puan` : ''); e.querySelector('i').style.transform = `scaleX(${ust ? (rekor.xp - RUTBE[r][0]) / (ust[0] - RUTBE[r][0]) : 1})`; if (r > r0) [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, .1, 'triangle', f, i * .1));
  sonSoz2(yeni && score ? ['rekor'] : ['bitti']); $('siraS').hidden = true; sonTur = !score || mod === 'link' || calis() ? '' : mod || 'tek'; siraSon(); $('meydan').hidden = !onluk() || !score; $('meydan').textContent = 'Arkadaşına meydan oku'; $('again').focus({ preventScroll: true });
  const near = BALLS.filter((b) => !owned(b)).sort((a, b) => got(b) / b[3] - got(a) / a[3])[0]; $('near').textContent = near ? `Sıradaki top: ${near[1]}. ${near[2]} (${got(near)}/${near[3]})` : 'Bütün topları açtın.';
}
// Aynı on atışın bağlantısını paylaşır; paylaşma penceresi yoksa panoya kopyalar
async function meydan() {
  const text = `Topu Keserim'de 10 atışta ${score} puan yaptım. Aynı atışlar sende, geç bakalım!`, url = `${ADRES}?mac=${seed}&puan=${score}`;
  try { if (navigator.share) return await navigator.share({ text, url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); $('meydan').textContent = 'Kopyalandı, yapıştırıp yolla'; } catch { $('near').textContent = url; }
}
function burst(x, y, z, n, v, c, glass) { for (let i = 0; i < n && bits.length < 120; i++) bits.push({ glass, x: X(x), y, z, vx: (Math.random() - .5) * v, vy: Math.random() * v * .7, vz: (Math.random() - .8) * v * .8, c, s: .05 + Math.random() * .13, t: glass ? 2 : .4 + Math.random() * .6, r: Math.random() * 6 }); }
// Sevinç sahnelerinin damlaları ve kıvılcımları; x burada sahne eksenindedir
function spray(x, y, z, n, v, c, dir) { for (let i = 0; i < n && bits.length < 120; i++) bits.push({ x, y, z, vx: dir ? dir[0] : (Math.random() - .5) * v, vy: dir ? dir[1] : Math.random() * v * .7, vz: dir ? dir[2] : (Math.random() - .5) * v, c, s: .1, t: .5 + Math.random() * .6, r: 0 }); }
// Sesler olaydan önce kurulur: topun az sonraki yolu hesaplanır, çarpma sesi hoparlöre tam çarpma anında varacak şekilde ayarlanır.
// sent: kurulan sesler; tell: atışın sonucuna söylenen söz
let sent = [], tell = null;
// Uygun söz yakında söylendiyse kimse bağırmaz, sözü berber devralır
function utter(e) { const l = e === 'gol' ? GOAL : MISS[e][1], ses = l.filter((q) => sozKayit(q[0])); tell = { e, q: secim(ses.length && Math.random() < .7 ? ses : l, 24, (q) => q[1]) }; if (e !== 'cam' && tell.q) shout(...tell.q, 1); }
function foresee(ix, iy) {
  if (S.done) return; const lg = lag(), near = lg + .045, talk = mode === 'fly' && !S.hit && !tell, c = { ...S, ev: [], k: { ...S.k } }, n = Math.ceil(Math.max(near, talk ? lead : 0) * slow / SIM.STEP);
  for (let j = 1; j <= n && !c.done; j++) {
    c.ev.length = 0; SIM.step(c, ...(mode === 'replay' ? rec.in[rep.i + j - 1] || [0, 0] : [ix, iy])); const left = (j * SIM.STEP - acc) / slow;
    for (const e of c.ev) { if (SND[e] && left <= near && !sent.some((s) => s.e === e && Math.abs(s.t - c.t) < .1)) { sent.push({ e, t: c.t }); late = Math.max(0, left - lg); SND[e](); late = 0; } if (talk && !tell && left <= lead && (e === 'gol' || MISS[e])) utter(e); }
  }
}
function events() {
  for (const e of S.ev) {
    if (!sent.some((s) => s.e === e && Math.abs(s.t - S.t) < .15)) SND[e]?.();
    if (mode === 'fly' && (e === 'gol' || MISS[e])) { if (tell?.e !== e) utter(e); if (e !== 'gol') say(MISS[e][0], ''); }
    if (e === 'direk') { buz = .07; if (!calm) shake = .12; burst(S.x, S.y, S.z, 26, 3, [2, 2, 1.8]); }
    if (e === 'gol') { door = 1; shake = calm ? 0 : .16; burst(S.x, S.y, L.D - .1, 50, 5, [2.4, 1.5, .7]); }
    if (e === 'cam') { const p = W.panes[S.win]; W.smash(S.win, -(S.x - p.x), S.y - p.y); outrage(S.win); shake = calm ? 0 : .1; }
    if (e === 'hedef') burst(S.x, S.y, L.D - .15, 40, 3, L.target.swing ? [2.2, 1.6, .5] : [1.5, 1.5, 1.4]);
    if (e === 'direk') { burst(S.x, S.y, L.D - .1, 16, 2.6, [1.8, 1.6, 1.2]); if (!calm) shake = .1; } if (e === 'klima') burst(S.x, S.y, S.z, 14, 2.4, [1.6, 1.5, 1.3]); if (e === 'siyir' && !calm) shake = .04;
    if (e === 'sek' || e === 'duvar') burst(S.x, S.y, S.z, 6, 1.2, [.22, .2, .18]); if (MISS[e] && !calm) shake = .07;
  } S.ev.length = 0;
}

/* ---------- Sevinçler: golcü kameraya doğru koşar. t: saniye ---------- */
const run0 = (t, T, v = 4.2) => t < T ? t * v : T * v, kneel = (p, y, lean) => { p.hold(0, y, 0, kq.setFromEuler(eu.set(lean, 0, 0))); for (const [Q, s] of [['L', 1], ['R', -1]]) p.reach('upperLeg' + Q, 'lowerLeg' + Q, 'foot' + Q, s * .17, .09, -.46, 0, -1, .9); };
const stand = (p, t, o = {}) => { p.loop('idle', t, { still: true }); const H = p.b.hips.position.y - (o.dip || 0); p.hold(o.x || 0, H, 0, kq.setFromEuler(eu.set(o.lean || 0, o.yaw || 0, o.roll || 0))); for (const [Q, s] of [['L', 1], ['R', -1]]) p.foot(Q, s * (o.w || .16), .088 + ((o.up || {})[Q] || 0), (o.fz || {})[Q] || 0, 1, 0, s * .2); return H; };
const ACTS = [
  ['Asfaltta diz kayması, pantolon gitti', (p, t) => { const T = .75; if (t < T) { p.run(t * 4.4); return t * 4.4; } const u = t - T, k = sm(0, .22, u), z = T * 4.4 + 1.9 * (1 - Math.exp(-u * 2.1)); p.loop('idle', t, { still: true }); kneel(p, mixn(.86, .47, k), mixn(.2, -.34, k) + Math.sin(t * 5) * .02); p.face(0, -.35 * k, .9); for (const [Q, s] of [['L', 1], ['R', -1]]) p.hand(Q, s * mixn(.4, .78, k), mixn(1, 1.16 + Math.sin(t * 9 + s) * .03, k), mixn(.2, -.12, k), s * .3, -1, -.3); return z; }],
  ['Pilot kalkış izni istiyor', (p, t) => { const R = .8, a = t * 2.7 - .6; p.loop('idle', t, { still: true }).run(a * R, .26, -.3); p.face(-.35, -.15, .9); for (const [Q, k] of [['L', 1], ['R', -1]]) { const h = p.rel(k * .82, .52, .05); p.hand(Q, h.x, h.y, h.z, 0, -1, -.3); } return [R * (1 - Math.cos(a)) - R, 1.2 + R * Math.sin(a), a, 1.5]; }, false, 1.5],
  ['Omuzlar çalışıyor, davul nerede?', (p, t) => { const b = Math.abs(Math.sin(t * 7.2)), l = sm(.3, 1.4, t); stand(p, t, { dip: .07 + b * .07 + l * .10, lean: -.12 - l * .16, w: .24 }); q.setFromEuler(eu.set(0, Math.sin(t * 27) * .24, Math.sin(t * 27) * .05)); p.b.upperChest.quaternion.multiply(q); p.face(Math.sin(t * 3.6) * .22, -.1, .9); for (const [Q, s] of [['L', 1], ['R', -1]]) p.hand(Q, s * .68, 1.3 - l * .1 + Math.sin(t * 7.2 + s) * .07, .22, s * .2, -1, -.2); return .9 + t * .16; }],
  ['Mahallenin jimnastikçisi', (p, t) => { const T = .6, F = .72; if (t < T) { p.run(t * 4.3); return t * 4.3; } const u = (t - T) / F, z = T * 4.3 + Math.min(u, 1) * 1.7; if (u < 1) { p.loop('idle', t, { still: true }); const k = sm(0, .3, u) * (1 - sm(.68, .96, u)); p.hold(0, .92 + Math.sin(u * Math.PI) * .74, 0, kq.setFromEuler(eu.set(6.2832 * sm(.04, .96, u), 0, 0))); for (const [Q, s] of [['L', 1], ['R', -1]]) { const a = p.rel(s * .13, mixn(-.82, -.3, k), mixn(0, .2, k)), n = p.rel(0, .2, 1).sub(p.tilt.position); p.reach('upperLeg' + Q, 'lowerLeg' + Q, 'foot' + Q, a.x, a.y, a.z, n.x, n.y, n.z); const h = p.rel(s * .26, mixn(.75, -.12, k), .34); p.hand(Q, h.x, h.y, h.z, s, 0, -.2); } return z; }
      const v = t - T - F, d = (1 - sm(0, .45, v)); stand(p, t, { dip: d * .34 + .02, lean: d * .4 - .06, w: .22 }); p.face(0, -.15, .9); const up = sm(.15, .5, v); for (const [Q, s] of [['L', 1], ['R', -1]]) p.hand(Q, s * mixn(.5, .42, up), mixn(.9, 1.98 + Math.sin(t * 8) * .03, up), .16, s, -.2, -.2); return z; }, false, .8],
  ['Çömel, çekirdeği aç, keyfine bak', (p, t) => { const k = sm(.1, .6, t), c = (t * .95) % 1, m = sm(.1, .35, c) * (1 - sm(.5, .75, c)); p.loop('idle', t, { still: true }); const H = p.b.hips.position.y; p.hold(0, mixn(H, .34, k), -.12 * k, kq.setFromEuler(eu.set(.34 * k, 0, 0))); for (const [Q, s] of [['L', 1], ['R', -1]]) p.foot(Q, s * .21, .09, .10 * k, 1, 0, s * .45); p.face(Math.sin(t * 1.3) * .3, -.12 + m * .1, .95); p.joint('head'); const hx = p.jp.x, hy = p.jp.y, hz = p.jp.z; p.hand('L', .3, mixn(.9, .52, k), mixn(.1, .5, k), 1, -.4, 0); p.hand('R', mixn(-.16, hx, m), mixn(mixn(.9, .6, k), hy - .06, m), mixn(mixn(.2, .52, k), hz + .15, m), -1, -.6, 0, { f: [.72, .62, -.3], n: [.1, -.5, -.86] }); return 1.2; }],
  ['Üç kişilik mahalle halayı', (p, t, i = 0) => { const c = (t / 1.5) % 1, st = c * 4, h = Math.abs(Math.sin(c * 4 * Math.PI)), x = -(Math.floor(t / 1.5) * .3 + sm(0, .5, c) * .3) + .5; stand(p, t, { dip: .04 + (1 - h) * .05, w: .14, lean: -.05, up: { L: st > 2 && st < 3 ? Math.sin((st - 2) * Math.PI) * .26 : 0, R: st > 3 ? Math.sin((st - 3) * Math.PI) * .26 : 0 }, fz: { L: st > 2 && st < 3 ? Math.sin((st - 2) * Math.PI) * .42 : 0, R: st > 3 ? Math.sin((st - 3) * Math.PI) * .42 : 0 } }); p.face(i ? (i === 1 ? -.25 : .25) : 0, -.05, .9); const a = 1.12 + h * .07; p.hand('L', .36, i === 1 ? 1.82 + Math.sin(t * 8) * .1 : a, i === 1 ? .1 : .16, 1, -.6, -.3); p.hand('R', -.36, i === 2 ? 1.82 + Math.sin(t * 8) * .1 : a, i === 2 ? .1 : .16, -1, -.6, -.3); return [x, 1.0, 0]; }, true, 1.1],
  ['Simit dürbünü: Doksanı gördüm', (p, t) => { const k = sm(.1, .5, t), b = sm(2.1, 2.5, t); stand(p, t, { dip: .05, yaw: Math.sin(t * 1.7) * .3 * (1 - b), w: .2 }); p.face(Math.sin(t * 1.7) * .12 * (1 - b), b * .12, .95); p.joint('head'); const x = p.jp.x, y = p.jp.y, z = p.jp.z; p.hand('R', mixn(-.3, x + mixn(-.115, -.155, b), k), mixn(.9, y + mixn(.095, -.015, b), k), mixn(.3, z + mixn(.165, .135 + Math.abs(Math.sin(t * 7)) * .035, b), k), -1, -.6, 0, H.HALKA.R); p.palm('R'); p.prop = [p.jp.x + .081, p.jp.y, p.jp.z, k]; p.hand('L', mixn(.25, .3, k), mixn(.9, 1.02, k), .1, 1, -.2, -.8); return 1.1; }],

  // Buradan sonrası hazır hareket klipleriyle oynar; beşinci değer gereken klip, altıncısı baştan söylenen sözdür
  ['Düğün salonu burası mı?', (p, t, i = 0) => { klip(p, 'oyna', t + (i ? .5 : 0), { loop: true }); return [i === 1 ? .15 : i ? -.15 : 0, i ? .8 : 1.5, i === 1 ? -.25 : i ? .25 : 0, 1.5]; }, true, .9, 'oyna'],
  ['Asfaltta takla, dizler sağlam', (p, t) => { const T = .45, u = t - T; if (u < 0) { p.run(t * 4.2); return t * 4.2; } const k = Math.min(1, u / 1.1), z = T * 4.2 + k * 1.9; if (u < 1.45) { if (u < .14) p.run(T * 4.2); klip(p, 'takla', u, { w: Math.min(1, u / .14) }); return z; } const up = sm(1.45, 1.8, u); stand(p, t, { dip: (1 - up) * .1, w: .2 }); p.face(0, -.15, .9); for (const [Q, s] of [['L', 1], ['R', -1]]) p.hand(Q, s * mixn(.3, .44, up), mixn(.95, 1.95 + Math.sin(t * 9) * .03, up), .14, s, -.2, -.2); return z; }, false, .7, 'takla'],
  ['Deniz yok, asfaltta kulaç atıyor', (p, t) => { klip(p, 'kulac', t, { loop: true, y: YUZ }); return [0, .5 + t * .55, 0, 1.7]; }, false, .2, 'kulac'],
  ['Dolmuş kalkıyor, arkaya ilerleyelim!', (p, t, i = 0) => { klip(p, 'dolmus', t + i * .4, { loop: true, y: Math.sin(t * 21 + i) * .007 }); if (i) for (const [Q, s] of [['L', 1], ['R', -1]]) p.hand(Q, s * .17, .68, .34, s, -.3, -.5); p.face(i ? Math.sin(t * 1.9 + i * 2) * .5 : Math.sin(t * 2.3) * .2, -.05, .8); return i ? [i === 1 ? -.28 : .28, .9, 0] : [0, 1.75, 0, 1.75]; }, true, .7, 'dolmus', 'dolmus'],
  ['Alo anne, gol attım, yemeği ısıt, geliyorum!', (p, t) => { klip(p, 'telefon', t, { loop: true }); cep ||= new THREE.Mesh(new THREE.BoxGeometry(.07, .17, .012), new THREE.MeshStandardMaterial({ color: '#dfe4ea', roughness: .3 })); if (cep.parent !== p.b.handR) p.tut(cep); cep.visible = true; return [0, 1.3 + Math.sin(t * .8) * .1, .95, 1.5]; }, false, .1, 'telefon', 'alo'],
  ['Kaleci bu akşam böyle gezer', (p, t) => { klip(p, 'zombi', t, { loop: true }); return [0, .7 + t * .42, 0, 1.7]; }, false, .5, 'zombi'],
  ['Yan geldi yattı, çay nerede?', (p, t) => { const T = .45, u = t - T; if (u < 0) { p.run(t * 4.6); return t * 4.6; } if (u < .1) p.run(T * 4.6); klip(p, 'kay', u < .8 ? u : .775 + Math.cos((u - .8) * 5) * .025, { w: Math.min(1, u / .1) }); p.face(.35, -.1, sm(.6, 1, u) * .8); return T * 4.6 + 2 * (1 - Math.exp(-u * 2.4)); }, false, .2, 'kay'],
  ['Araba çalışmadı, bir el atın!', (p, t, i = 0) => { klip(p, 'it', t + i * .7, { loop: true }); return [i === 1 ? -.05 : i ? .05 : 0, (i ? .55 : .8) + t * .3, 0, 1.5]; }, true, 1, 'it'],
  ['Mahallenin ninjası indi', (p, t) => { const A = .85; if (t < A) klip(p, 'ninja', t); else klip(p, 'ninjain', t - A); return .4 + Math.min(t, A) * 1.3; }, false, 1, 'ninja'],
];
// Klibi oynatır, gövdeyi klibin kalçasında tutar. w: önceki duruşla karışım, y: yükseltme
const DUZ = new THREE.Quaternion(), YUZ = .38; let cep = null;
function klip(p, n, t, { w = 1, y = 0, loop = false } = {}) { const y0 = p.tilt.position.y; if (loop) p.loop(n, t, { w }); else p.pose(n, t * 30, { w }); const h = p.b.hips.position; p.hold(h.x, mixn(y0, h.y + y, w), h.z, kq.copy(p.tilt.quaternion).slerp(DUZ, w)); }
let bagActs = [], act = null, held = null;
const mixBag = () => { const sh = (l) => l.sort(() => Math.random() - .5), a = sh([...gags.list]), b = sh([...ACTS]), o = []; while (a.length || b.length) { if (b.length) o.push(b.pop()); if (a.length) o.push(a.pop()); } return o; };
function celebrate() {
  const t = resT - SEV; if (!act) { if (!bagActs.length) bagActs = mixBag(); const fit = (a) => (!a.yer || a.yer.includes(L.mek || 'sokak')) && (!a[4] || H.has(a[4])); let at = bagActs.findLastIndex(fit); if (at < 0) { bagActs = mixBag(); at = bagActs.findLastIndex(fit); } act = bagActs.splice(at, 1)[0]; gag = act.play ? act : null; $('say').textContent = ''; const s = document.createElement('span'); s.textContent = gag ? gag.name : act[0]; $('say').append(s); if (gag) { wait = gag.dur; gags.start(); gag.cut = true; } else if (act[5]) { const d = ac && sozBit - ac.currentTime > 1.2 ? 0 : konus(act[5] + kizSes()); if (d) wait = Math.max(wait, d + .15); } if ((gag || !act[5]) && Math.random() < .3) { const l = soz(['sevinc'], true, yaziSes, L.mek || 'sokak'); if (l) { if (yazi) yazi.l.push(...l); else altyazi(l); } } }
  if (gag) { kicker.prop = null; if (held) held.visible = false; W.warm.intensity = 0; for (const p of wall) p.g.visible = false; for (const o of things) { const b = o.b; if (o.man && b) o.g.visible = o.man.g.visible = o.g.position.z > 5; } gags.play(gag, t, gagX()); return; }
  kicker.prop = null; const x0 = X(L.x0), r = act[1](kicker, t), [ox, z, yaw, cz = z] = Array.isArray(r) ? r : [0, r, 0]; kicker.at(x0 + ox, 0, z - 1.6, yaw); cheerZ = Math.min(cz, 4.4) - 1.6;
  if (act[2]) for (const i of [1, 2]) { const p = wall[i], a = act[1](p, t, i); p.g.visible = true; p.at(x0 + a[0] + (i === 1 ? .7 : -.7), 0, a[1] - 1.6, 0); }
  held ||= (() => { const m = new THREE.Mesh(W.torus, W.bun); m.scale.setScalar(.3); scene.add(m); return m; })(); held.visible = !!kicker.prop && kicker.prop[3] > .3; if (kicker.prop) { const s = kicker.g.scale; held.position.set(kicker.g.position.x + kicker.prop[0] * s.x, kicker.prop[1] * s.y, kicker.g.position.z + kicker.prop[2] * s.z); }
}
let cheerZ = 0;
// Sahne duvar dibine sıkışmasın diye sokağın ortasına yakın kurulur
const gagX = () => clamp(X(L.x0), -.6, .6);
function endGag() { gag = null; gags.clear(); }

/* ---------- Top kontrolü: gelen top iki dokunuşla durdurulur, sonra vuruş çizilir ---------- */
// KT: topun ayağa geldiği anlar. q: her dokunuşun notu, 2 temiz, 1 idare eder, 0 kaçtı
const KT = [1.3, 2.02], KSON = 2.75, KTAM = .13, KOLUR = .25, KH = [.46, .3]; let ko = null;
function koVur() {
  if (!ko || ko.q.length > 1) return; const d = ko.t - KT[ko.q.length]; if (d < -.36) return;
  const n = Math.abs(d) < KTAM ? 2 : Math.abs(d) < KOLUR ? 1 : 0; ko.q.push(n); knock(.3, 1.1); if (n === 2) tone(1320, .1, .08, 'triangle', 1760); say(['Ayağına dolandı', 'İdare eder', 'Temiz!'][n], ko.q.length < 2 ? 'Bir daha: çember kapanınca dokun' : '');
}
function koKapa() { ko = null; $('halka').hidden = true; kicker.tilt.position.set(0, 0, 0); kicker.tilt.quaternion.identity(); kicker.body.position.set(0, 0, 0); }
function koAkis(dt) {
  if (!ko) return; if (mode !== 'aim') return koKapa(); if (busy() || paused) return; ko.t += dt; const i = ko.q.length;
  if (i < 2 && ko.t > KT[i] + KOLUR) { ko.q.push(0); say('Kaçırdın', i ? '' : 'Çember kapanınca dokun'); }
  if (ko.t >= KSON) { L.temiz = ko.q.filter((v) => v === 2).length; ko.not = ko.q[0] + ko.q[1]; L.kontrol = ko.not; koKapa(); aimAge = 0; say(L.temiz === 2 ? 'Top ayağında!' : 'Şimdi vur', L.temiz === 2 ? 'Yeşil alan genişledi, köşeye savur' : 'Köşeye savur, halka yeşilken bırak'); return; }
  const e = $('halka'), k = KT[ko.q.length], left = k - ko.t; e.hidden = !(left < (i ? .7 : .9)) || ko.q.length > 1; if (!e.hidden) { const [x, y] = toScreen(L.x0, KH[ko.q.length], 0); e.lastElementChild.textContent = ko.q.length + 1; e.style.transform = `translate(${x}px,${y}px)`; e.firstElementChild.style.transform = `scale(${1 + Math.max(0, left) * 2.6})`; e.classList.toggle('ol', Math.abs(left) < KTAM); }
}
// Topun kontrol sırasındaki yeri: oyuncunun boş yanından bir kez sekerek gelir, ayakta hafifçe havalanır, sonra önüne yatar.
// Yükselişler yerçekimine uyar; kötü dokunuşta top dışarı kaçar ve geri çekilir
function koTop() {
  const t = ko.t, dis = solak() ? 1 : -1, A = .62, dus = (w, a, b, s) => a + (b - a) * w + 4.9 * s * s * w * (1 - w), kay = (n) => [.42, .16, 0][ko.q[n] ?? 2]; let y, d = 0, yan = 0, on = 0;
  if (t < KT[0]) { d = 1 - t / KT[0]; y = t < A ? R + 1.1 * (1 - (t / A) ** 2) : dus((t - A) / (KT[0] - A), R, KH[0], KT[0] - A); }
  else if (t < KT[1]) { const w = (t - KT[0]) / (KT[1] - KT[0]); y = dus(w, KH[0], KH[1], KT[1] - KT[0]); yan = kay(0) * Math.sin(w * Math.PI); on = .1 * Math.sin(w * Math.PI); }
  else { const s = t - KT[1], B = .26, w = Math.min(1, s / (KSON - .1 - KT[1])); y = s < B ? dus(s / B, KH[1], R, B) : s < B + .2 ? dus((s - B) / .2, R, R, .2) : R; yan = kay(1) * Math.sin(w * Math.PI); on = .14 * Math.sin(w * Math.PI); }
  return [X(L.x0) + dis * (d * 3.4 + yan), y, d * 7.5 + on];
}
// Oyuncu topun yanında, dizleri kırık bekler. Her dokunuşta ağırlığını basan ayağa verir, ayağını topla birlikte geri çeker; sonra vuruş yerine çekilir
function koDur() {
  const sd = solak() ? -1 : 1, t = ko.t, Q = sd > 0 ? 'R' : 'L', kx = X(L.x0); kicker.pose('kick', FROM); if (solak()) kicker.mirror(); const hx = kicker.b.hips.position.x, hz = kicker.b.hips.position.z, g = sm(KT[1] + .22, KSON, t);
  const ls = KT.map((k) => sm(k - .3, k - .02, t) * (1 - sm(k + .03, k + .3, t))), lift = Math.max(...ls), yum = Math.max(...KT.map((k) => sm(k, k + .1, t) * (1 - sm(k + .1, k + .34, t)))), yh = (ls[0] * .27 + ls[1] * .13) / (ls[0] + ls[1] || 1), s = kicker.g.scale.x, by = kicker.g.scale.y, yol = Math.hypot(hx, hz + .5), [bx, , bz] = koTop(), ox = kx + mixn(sd * .4, hx, g), oz = mixn(-.46, hz, g);
  const gel = sm(.2, .9, t); kicker.loop('idle', time, { still: true });
  if (g > 0) kicker.walk(-g * yol, Math.sin(g * Math.PI));
  else {
    kicker.hold(sd * (.03 + .05 * lift), kicker.b.hips.position.y - .045 * gel - .03 * lift - .045 * yum, -.02 - .05 * lift, q.setFromEuler(new THREE.Euler(.1 * gel + .08 * lift + .1 * yum, -sd * .16 * lift, -sd * (.04 + .07 * lift))));
    kicker.foot(sd > 0 ? 'L' : 'R', sd * .1, .088, .02, 1, 0, sd * .25);
    kicker.foot(Q, mixn(-sd * .15, -sd * .38 / s, lift), mixn(.088, (.02 + yh) / by + .07, lift) - .05 * yum * lift, mixn(-.06, .42 / s, lift), 1, -lift * .3, -sd * (.2 + .5 * lift));
    // Kollar dengeler: topun olduğu yandaki kol geride ve açıkta kalır
    for (const [Q2, k] of [['L', 1], ['R', -1]]) { const dis = k === sd; kicker.hand(Q2, k * (dis ? .5 + .12 * lift : .33), dis ? 1.02 + lift * .2 : .93 + lift * .08, dis ? .16 + .1 * lift : -.26 - .1 * lift, k, -.6, -.4); }
  }
  kicker.face(clamp(Math.atan2(bx - ox, bz - oz), -.9, .9) * (1 - g) * .8, (.1 + .35 * sm(.5, KT[0], t)) * (1 - g), .9); kicker.at(ox, 0, oz, 0);
}

/* ---------- Kızan komşular ---------- */
// ses/liste.json içinde adı geçen kayıtlar çalınır; yoksa cihazın Türkçe okuma sesi kullanılır
const YELL = [['kim-kirdi', 'Lan kim kırdı bu camı?!'], ['keserim', 'Topu keserim ha, keserim!'], ['nas-nas', 'Naş naş! Gidin kendi sokağınızda oynayın!'], ['babani-cagir', 'Çağır lan babanı, gelsin!'], ['yeni-taktim', 'Daha dün taktırdım o camı be!'], ['bu-saatte', 'Bu saatte top mu oynanır lan?!'], ['kac-kere', 'Kaç kere dedim size, kaç kere!'], ['iniyorum', 'Bekle lan orda, iniyorum aşağı!'], ['parasini', 'Kim ödeyecek lan bunun parasını?!']];
const clipsA = {}; fetch('ses/liste.json').then((r) => r.ok ? r.json() : []).then((l) => l.forEach((n) => { clipsA[n] = new Audio(`ses/${n}.mp3`); clipsA[n].preload = 'auto'; })).catch(() => {});
// Yeni söz eskisini keser; sıraya giren sözler olayın çok gerisinde kalırdı
// Konuşmalar sessizdir, yazıyla görünür. Cihazın okuma sesini denemek için adrese ?soz
const reads = /[?&]soz/.test(location.search);
let speakT = 0, turk = null, lead = low ? .25 : .08, lastV = 0; try { speechSynthesis.addEventListener('voiceschanged', () => { turk = null; }); } catch { /* okuma sesi yok */ }
function hushUp() { if (!reads) return; clearTimeout(speakT); try { if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); } catch { /* okuma sesi yok */ } }
// Alttaki yazı: sırayla söylenen sözler. l: [[kim, söz], ...]
let yazi = null; const SOYLEYEN = { zabita: 'Satıcı', anne: 'Anne', cayci: 'Çaycı' };
function altyazi(l, at = 0) { yazi = l && { l: [...l], t: -at, son: 0 }; $('yorum').hidden = true; }
function yorumla(dt) {
  if (!yazi || paused) return; const e = $('yorum'); if (busy()) { altyazi(null); return; } yazi.t += dt; const gizli = (hb || !$('bar').hidden) && mode !== 'result'; if (yazi.t >= yazi.son) { const q = yazi.l.shift(); if (!q) { altyazi(null); return; } e.firstElementChild.textContent = q[0]; e.lastElementChild.textContent = q[1]; yazi.on = true; const k = gizli || anger || mode === 'result' && konusuyor() ? '' : yaziSes(...q), d = k ? konus(k) : 0; yazi.son = Math.max(0, yazi.t) + Math.max(1.3 + q[1].length * .045, d + .2); if (d && mode === 'result') wait = Math.max(wait, d + .1); }
  e.hidden = !yazi.on || gizli;
}
// Şu an vuran oyuncunun karakteri
const vuran = () => mod === 'uc' ? ya.oy[ya.atan].kar : duo?.oda ? duo.kit[duo.k % 2].kar : duo && duo.k % 2 ? 0 : opt.kar;
const kizSes = () => cinsi(vuran()) === 'kiz' ? '-k' : '';
// Atış öncesi ve sonrası ne söyleneceği. Söz yalnız sahada olanı anlatır
let kacan = 0, dizi = 0, bekledi = false, ibreK = '';
// Oyun bitince sonucu sesle söyler
function sonSoz2(k) { const l = soz(k, true, yaziSes, L.mek || 'sokak')?.[0], a = l && yaziSes(...l); if (a) konus(a, .9); }
function sozOnce(n, mek, sur, yeni) {
  bekledi = false; const r = Math.random(), k = [], ozel = mek && mek !== 'sokak'; if (mod === 'uc') k.push(...(ya.uzat ? ['uzatma'] : ya.r === 0 && r < .5 ? ['uc'] : []), ...(L.tip === 'penalti' ? ['penalti'] : L.tip === 'frikik' ? ['frikik'] : L.tip === 'dokunus' ? ['geliyor'] : []), any(['semt', 'laf', 'hazir'])); else if (L.tip === 'penalti' && r < .6) k.push('penalti', 'hazir'); else if (L.tip === 'frikik' && r < .4) k.push('frikik', 'baraj'); else if (n === 0 && atis === 0) k.push(mod === 'sure' ? 'sure' : onluk() ? 'onluk' : ozel && r < .5 ? mek : 'basla'); else if (sur) k.push(sur === 'poyraz' ? 'ruzgar' : sur); else if (!mod && !duo && lives === 1) k.push('son'); else if (yeni && ozel) k.push(mek); else if (r > (mod === 'sure' ? .25 : .6)) return; else k.push(any(['hazir', 'laf', 'laf', ...(duo ? ['sira', 'sira'] : []), ...(atis > 6 && mek !== 'hali' ? ['ter', ...(mek === 'semt' ? ['aksam'] : [])] : []), ...(ozel ? [mek, mek] : []), ...(L.kids.length ? ['baraj'] : ['hazir']), ...(L.target.swing ? ['lastik', 'lastik'] : []), ...(L.D < 20 ? ['yakin'] : L.D > 27 ? ['uzak', 'uzak'] : []), ...(L.yer === 'sag' || L.yer === 'sol' ? ['yan'] : []), ...(dizi > 2 ? ['seride', 'seride'] : [])]));
  const l = soz(k, mod === 'sure', yaziSes, L.mek || 'sokak'); if (l) altyazi(l, .5);
}
function sozSonra(s, geri, rows = []) {
  const has = (n) => rows.some((q) => q[0] === n), gol = s.done === 'gol', onceki = dizi, r = Math.random(), k = []; if (gol) { dizi++; kacan = 0; } else { kacan++; dizi = 0; }
  if (gol) { if (geri) k.push('can'); if (mod === 'uc' && !ya.uzat && ya.oy[ya.atan].son.length > 2 && ya.oy[ya.atan].son.every((v) => v === 'gol' || v === 'cift')) k.push('ucte'); if (has('Barajın altından')) k.push('altindan'); if (has('Direkten')) k.push('direkgol'); if (s.tgt) k.push('hedef'); if (has('Köşe') && r < .7) k.push('kose'); if (has('Parmak ucundan') && r < .6) k.push('parmak'); if (dizi > 2 && r < .5) k.push('seri'); if (has('Abanma') && r < .4) k.push('sert'); { const a = Math.random(); if (Math.abs(s.k.s) > .7 && a < .3) k.push('uctu'); else if (s.L.mek && s.L.mek !== 'sokak' && a < .45) k.push(s.L.mek === 'semt' && a < .37 ? 'semtgol' : 'file'); else if (a > .7) k.push('golu'); } k.push('gol', 'golu'); }
  else { if (mod === 'uc' && ya.uzat) k.push('uzkacti'); if (s.L.tip === 'penalti' && r > .4) k.push('penkacti'); if (gel?.gecti) k.push('bosa'); if (ibreK) k.push(ibreK); if (onceki > 2 && r < .7) k.push('bozuldu'); else if (kacan > 1 && r < .35) k.push('yine'); const w = SIM.DOOR_W + .55, h = SIM.DOOR_H + .55; k.push({ kaleci: 'kaleci', baraj: 'barajda', direk: 'direk', cam: 'cam', camasir: 'camasir', yavas: 'yavas', disari: 'dis', tel: 'dis' }[s.hit] || 'engel'); if ((s.hit === 'disari' || s.hit === 'tel') && Math.abs(pre.gx) < w && pre.gy < h) k.unshift('kil'); }
  const q = tell?.e === (gol ? 'gol' : s.hit) ? tell.q : null, kim = gol ? 'Arkadaş' : { baraj: 'Baraj', kaleci: 'Kaleci', cart: 'Satıcı' }[s.hit] || 'Arkadaş';
  // Sahadan biri zaten konuşuyorsa altta onun sözü yazar
  if (!gol && q && konusuyor()) return altyazi([[kim, q[1]]]);
  // Seslendirilmiş gol sözleri: kaleci öbür yana uçtuysa onunla dalga geçilir
  if (gol && mod !== 'sure') { const ters = Math.abs(s.x) > .5 && Math.abs(s.k.s) > .5 && s.x * s.k.s < 0; if (ters && taze('Kaleci nereye uçtun, top öbür tarafta!', 30)) { anlat('Kaleci nereye uçtun, top öbür tarafta!'); konus('ters' + kizSes(), .15); return altyazi([[kizSes() ? KAR[vuran()][0] : 'Abi', 'Kaleci nereye uçtun, top öbür tarafta!']]); } if (!izle() && taze('Gol be, gol!', 30) && Math.random() < .35) { anlat('Gol be, gol!'); konus('golbe' + kizSes(), .05); return altyazi([[kizSes() ? KAR[vuran()][0] : 'Abi', 'Gol be, gol!']]); } }
  // Arada sahadakiler de konuşur
  { const l = KLAF[duo && !duo.oda ? -1 : vuran()]; const q2 = l && Math.random() < .3 && secim(l[gol ? 'gol' : 'kacti'], 40); if (q2) return altyazi([['Arkadaş', q2]]); }
  if (q && r > (sozKayit(q[0]) ? .72 : .5) && mod !== 'sure') { if (sonSoz !== q[0]) konus(q[0], .05); return altyazi([[kim, q[1]]]); }
  const l = soz(k, mod === 'sure' || gol && !rec.nice, yaziSes, L.mek || 'sokak'); if (l) altyazi(l);
}
function shout(key, text, i) {
  if (SOYLEYEN[key]) altyazi([[SOYLEYEN[key], text]]);
  // Golde kimin konuşacağı sonuç belli olunca seçilir; kaçan topta ya sahadaki ya berber konuşur
  if (!((mode === 'fly' || mode === 'result' && !cheer && !anger) && (key.startsWith('gol-') || Math.random() < .45)) && konus(key)) return;
  if (mute) return; for (const a of Object.values(clipsA)) if (i === 1 && !a.paused && !anger) a.pause(); if (clipsA[key]) { clipsA[key].currentTime = 0; clipsA[key].play().catch(() => {}); return; }
  if (!reads) return;
  try {
    // Ses listesi her sözde yeniden sorulmaz, telefonda bu da bekletir
    if (!turk) { const all = speechSynthesis.getVoices(), tr = all.filter((q) => q.lang.startsWith('tr')); if (all.length) turk = tr; } if (turk && !turk.length) return;
    const busyV = speechSynthesis.speaking || speechSynthesis.pending, u = new SpeechSynthesisUtterance(text); if (turk) u.voice = turk[i % turk.length]; u.lang = 'tr-TR'; u.rate = 1.2; u.pitch = [.7, 1.15, .5][i]; hushUp();
    speakT = setTimeout(() => {
      const from = performance.now(); let on = false; speechSynthesis.speak(u);
      // Okuma sesinin başlama gecikmesi ölçülür, sonraki söz o kadar erken istenir
      u.onstart = () => { on = true; clearTimeout(speakT); const d = (performance.now() - from) / 1000; lead = clamp(lead + (d - lead) * .4, .03, .4); lastV = d; };
      // Çok geciken söz atılır: olay geçtikten sonra gelen söz kafa karıştırır, yazısı zaten ekranda
      speakT = setTimeout(() => { if (!on) { lastV = 9; speechSynthesis.cancel(); } }, 1200);
    }, busyV ? 60 : 0);
  } catch { /* okuma sesi yok */ }
}
function outrage(win) {
  // Yalnız camı kırılan komşu çıkar, iki söz söyler. Süreli oyun dışında teyzedir ve sesli konuşur; sözü bitene kadar beklenir
  const sesli = mod !== 'sure', teyze = sesli && Math.random() < .35, one = teyze ? ['kimkirdi', 'Camı kim kırdı, çabuk söyleyin!'] : YELL[Math.random() < .5 ? 0 : 4], rest = YELL.filter((l) => l !== one), two = teyze ? ['vallahi', 'Topu bir daha burada görürsem vallahi keserim!'] : rest[Math.floor(Math.random() * rest.length)], e = document.createElement('p'); e.hidden = true; e.textContent = one[1];
  $('talk').textContent = ''; anger = { t: 0, who: [{ w: win, at: .55, line: one, then: two, ara: sesli ? 1.95 : 2.5, kim: sesli ? 2 : 0, e, said: false }] }; $('talk').append(e);
}
// Laf atma: sırası gelen konuşur, çizerken ve vurunca susar
function gossip(dt) {
  // İlk atışta çizilecek yolu gösteren parmak
  { const e = $('el'), on = mode === 'aim' && !duo && L.n === 0 && lives === 3 && !pen && !hb && !ko && !keyed && !busy() && aimAge > .3; e.hidden = !on; if (on) { const t = aimAge % 1.9 / 1.1, f = sm(0, 1, t), [x0, y0] = toScreen(L.x0, R, 0), [x1, y1] = toScreen(1.7, 1.7, L.D); e.style.transform = `translate(${x0 + (x1 - x0) * f + Math.sin(f * Math.PI) * Math.min(70, innerWidth * .14)}px,${y0 + (y1 - y0) * f}px) scale(${t < 0 ? 1 : 1 - .25 * f})`; e.style.opacity = t > 1.25 ? 0 : 1; } }
  { const e = $('ruzgar'), on = !!L.wind && (mode === 'aim' && aimAge > 2.4 || mode === 'fly') && !busy(); e.hidden = !on; if (on) { const g = SIM.gust(L, mode === 'fly' ? S.clock : clock), n = clamp(Math.round(Math.abs(g) / 4), 1, 4), v = Math.round(Math.abs(g) * 3.6), txt = L.wind > 0 ? `Rüzgâr ${v} km/s ${'›'.repeat(n)}` : `${'‹'.repeat(n)} Rüzgâr ${v} km/s`; if (e.v !== txt) { e.v = txt; e.firstElementChild.textContent = txt; } } }
  if (!busy() || mode === 'fly' || mode === 'result') aimAge += dt; const aim = mode === 'aim', now = {}, lady = aim && chat.some((c) => c.who === 'teyze'); if (aim && !ko && aimAge > 2.4 && $('say').firstElementChild?.tagName === 'B') say('', from);
  chat = chat.filter((c) => {
    const t = aimAge - c.at; if (!aim && !c.free) { c.e?.remove(); return false; } if (t < 0) return true; if (t > 2.7) { c.e?.remove(); return false; }
    if (!c.e) { c.e = document.createElement('p'); c.e.textContent = c.line[1]; $('talk').append(c.e); shout(...c.line, { baraj: 1, kaleci: 2, teyze: 1 }[c.who]); } now[c.who] = 1; const low = c.who === 'teyze';
    if (c.who === 'baraj') proj.set(X(L.kids[0].x), 2.0, L.kids[0].z); else if (c.who === 'kaleci') proj.set(X(S.k.x), 2.15, L.D - .7); else proj.set(0, W.panes[3].y - .72, L.D - .3);
    c.e.classList.toggle('alt', low); proj.project(camera); const w = c.e.offsetWidth, x = clamp((proj.x * .5 + .5) * innerWidth - w / 2, 8, innerWidth - w - 8), y = (-proj.y * .5 + .5) * innerHeight + (low ? 8 : -c.e.offsetHeight - 8); c.e.style.transform = `translate(${x}px,${Math.max(8, y)}px)`; c.e.style.visibility = proj.z < 1 && !pen ? '' : 'hidden'; return true;
  });
  if (mode !== 'result') crews.lean(L, time, now.teyze || 0, lady); else if (!gag) gags.mother.g.visible = false; if (!lady && gags.mother.leaning) { gags.mother.g.visible = !!gag && gags.mother.g.visible; W.panes[3].open(false); } gags.mother.leaning = lady;
}
const proj = new THREE.Vector3();
function neighbours(dt) {
  gossip(dt); yorumla(dt); if (mode === 'aim' && !bekledi && !pen && !busy() && aimAge > 9) { bekledi = true; const l = soz(['bekle'], false, yaziSes, L.mek || 'sokak'); if (l) altyazi(l); } if (!anger) return; anger.t += dt; const t = anger.t; if (t > .65 && $('say').childElementCount) say('', '');
  // Komşuların yüzünü sokaktan vuran ışık
  W.warm.position.set(0, 4.5, L.D - 2.6); W.warm.intensity = 26 * sm(.4, 1, t);
  anger.who.forEach((o, i) => {
    const p = folk[o.kim], n = W.panes[o.w], a = t - o.at; if (a < -.35) return; if (i) n.open(true); if (a < 0) return; const k = clamp(a / .45, 0, 1), e = k * k * (3 - 2 * k), y = n.y - .6, s = Math.sin(t * 9 + i * 2), u = Math.sin(t * 2.3 + i), side = i % 2 ? 'L' : 'R', o2 = i % 2 ? 'R' : 'L', d = i % 2 ? 1 : -1;
    p.g.visible = true; p.loop('idle', t + i, { still: true }); const h = p.b.hips.position.y; p.hold(0, h, 0, q.setFromEuler(new THREE.Euler(.42 * e + s * .025, u * .12, 0))); p.face(u * .25, .1 + s * .07, .95);
    // Bir el denizlikte, öteki yumruk sallar
    p.hand(o2, -d * .3, h + .09, .42, -d, .2, -.3); const f = .5 + .5 * s; p.hand(side, d * (.36 + .06 * u), h + .62 + f * .2, .5 + f * .16, d, -.5, -.2); p.g.position.set(X(n.x), y - h + .02 - (1 - e) * .35, .34 - .16 * e); p.g.rotation.y = Math.PI;
    if (!o.said && a > .1) { o.said = true; o.e.hidden = false; shout(...o.line, i); }
    if (o.then && a > o.ara) { o.e.textContent = o.then[1]; shout(...o.then, i); o.then = null; }
    if (!o.e.hidden) { const low = o.w < 2; o.e.classList.toggle('alt', low); proj.set(X(n.x), n.y + (low ? -.72 : .72), L.D - .3).project(camera); const w = o.e.offsetWidth, x = clamp((proj.x * .5 + .5) * innerWidth - w / 2, 8, innerWidth - w - 8), yy = (-proj.y * .5 + .5) * innerHeight + (low ? 8 : -o.e.offsetHeight - 8); o.e.style.transform = `translate(${x}px,${Math.max(8, yy)}px)`; o.e.style.visibility = proj.z < 1 ? '' : 'hidden'; }
  });
}

/* ---------- Girdi ---------- */
const knob = () => { $('stick').firstElementChild.style.transform = `translate(${input.x * 42}px,${-input.y * 42}px)`; };
cv.addEventListener('pointerdown', (e) => { if (izle() && ['aim', 'run', 'fly'].includes(mode)) { wake(); const t = performance.now(); kp = { id: e.pointerId, t0: t, yeni: ucabilir(), p: [{ x: e.clientX, y: e.clientY, t }] }; if (mode !== 'fly') yuru(e.clientX); try { cv.setPointerCapture(e.pointerId); } catch { /* parmak kalkmış */ } return; } if (ptr !== null) return; wake(); if (mode === 'menu' && !$('menu').hidden && !$('menu').inert && !$('play').hidden) { begin(rakip ? 'link' : ''); return; } if (mode === 'replay') { if (rep.t > .3) endReplay(); return; } if (mode === 'result') { if (resT <= .35) return; if (duo) { wait = 0; return; } advance(); } if (ko && mode === 'aim') { koVur(); return; } if (hb && mode === 'aim') { barVur(); return; } if (mode === 'aim' && !izle()) { ptr = e.pointerId; cv.setPointerCapture(ptr); pen = { p: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }], told: nearBall(e.clientX, e.clientY) }; return; } if (mode === 'fly' && !duo?.oda) { ptr = e.pointerId; cv.setPointerCapture(ptr); input = { x: 0, y: 0, ox: e.clientX, oy: e.clientY }; const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; knob(); } });
cv.addEventListener('pointermove', (e) => { if (kp && e.pointerId === kp.id) { const t = performance.now(); kp.p.push({ x: e.clientX, y: e.clientY, t }); if (kp.p.length > 40) kp.p.shift(); if (mode === 'aim' || mode === 'run') yuru(e.clientX); kpBak(t); return; } if (e.pointerId !== ptr) return; if (don) { yon = yonSinir(don.yon + (e.clientX - don.x) / Math.min(innerWidth, 700)); return; }
  if (pen) { penAt(e); if (!pen.told) { const a = pen.p[0], dx = Math.abs(e.clientX - a.x), up = a.y - e.clientY; if (Math.hypot(dx, up) > 12) { pen.told = true; if (dx > 2.2 * up && dx > 6) { pen = null; $('bar').hidden = true; don = { x: e.clientX, yon }; if (donTip > 0) { donTip = 0; try { localStorage.setItem('falso.don', 0); } catch { /* depolama kapalı */ } $('ogut').textContent = ''; } } } } return; } let x = (e.clientX - input.ox) / 62, y = -(e.clientY - input.oy) / 62; const m = Math.hypot(x, y); { const k = m ? clamp((m - .22) / .78, 0, 1) / m : 0; x *= k; y *= k; } input.x = x; input.y = y; knob(); });
// Vuruş parmakla çizilir: ucu varış noktası, eğrisi falso, hızı sertlik. Çizerken yol ve hız canlı görünür.
// Topun uzağına basıp yana kaydırınca vuran topun çevresinde döner. yon: açı, radyan; don: döndüren parmak
// Soldan atışta vuran topun sağında durur ve sol ayağıyla vurur; kamera da sağdan atışın aynadaki eşidir
const solak = () => L.x0 < -1;
const DON = .38; let yon = 0, yonS = 0, don = null, donTip = 2; try { donTip = +(localStorage.getItem('falso.don') ?? 2); } catch { /* depolama kapalı */ }
// Topla kapı birbirinden en çok bu kadar açılır; yandan atışlarda dönüş bir yana daha kısadır
const yonSinir = (y) => { const ayri = (v) => Math.abs(v - Math.atan2(6 * Math.sin(v) - X(L.x0), L.D + 6 * Math.cos(v))); y = clamp(y, -DON, DON); while (Math.abs(y) > .02 && ayri(y) > .27) y *= .96; return y; };
let kosu = .3; const YAVAS = .5; // karşılıklı maçta top daha yavaş akar ki kaleci görüp uçabilsin
const nearBall = (x, y) => { const [bx, by] = toScreen(L.x0, R, 0); return Math.hypot(x - bx, y - by) < .24 * Math.min(innerWidth, innerHeight); };
const FREE = { gx: 0, gy: 1.2, a: 0, b: 0, lob: 0, hiz: 0, yer: false }; let pre = { ...FREE }, pen = null, keyed = false;
function padOn(v) { pen = null; keyed = false; $('bar').hidden = v || !!duo?.oda; $('barad').textContent = v ? 'Hız' : 'Falso'; $('fill').v = null; }
const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), pr = new THREE.Vector3();
const toScreen = (x, y, z) => { pr.set(X(x), y, z).project(camera); return [(pr.x + 1) / 2 * innerWidth, (1 - pr.y) / 2 * innerHeight]; };
// Çizgiyi vuruşa çevirir. Kısa ya da aşağı çekilen çizgi vuruş sayılmaz.
function read() {
  const P = pen.p, e = P[P.length - 1], [bx, by] = toScreen(L.x0, R, 0); let own = 0; for (let i = 1; i < P.length; i++) own += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); if (own < 40 || by - e.y < Math.max(36, innerHeight * .06)) return null;
  nd.set(e.x / innerWidth * 2 - 1, 1 - e.y / innerHeight * 2); ray.setFromCamera(nd, camera); const o = ray.ray.origin, d = ray.ray.direction; if (d.z < .05) return null;
  const k = (L.D - R - o.z) / d.z, kg = d.y < 0 ? (R - o.y) / d.y : Infinity; let yer = kg < k, kisa = 0; let gx = X(o.x + d.x * k), gy = o.y + d.y * k;
  if (yer) { const z = Math.max(3, o.z + d.z * kg), x = X(o.x + d.x * kg); gx = L.x0 + (x - L.x0) * L.D / z; gy = R; kisa = sm(.18, .5, 1 - z / L.D); }
  // Direği kıl payı kaçıran nişan içeri alınır
  const w = SIM.DOOR_W - R - .06, t = SIM.DOOR_H - R - .06; if (Math.abs(gx) > w && Math.abs(gx) < w + .45) gx = Math.sign(gx) * w; if (gy > t && gy < t + .35) gy = t;
  gx = clamp(gx, -L.half + .4, L.half - .4); gy = clamp(gy, R, 4.3);
  // Eğri: çizginin kendi iki ucunu birleştiren doğrudan sapması. Parmağın topun neresinden başladığı falsoyu etkilemez
  // Çizgi, kapıya giden düz yolun ekrandaki izine oturtulur: her noktada parmağın yana sapması metreye çevrilir.
  // a yayın açıklığı, b yayın yeri: geç kancalanan çizgide top da geç kancalanır
  const A = P[0], ux = e.x - A.x, uy = e.y - A.y, own2 = ux * ux + uy * uy || 1, own1 = Math.sqrt(own2);
  const sap = (f) => { let at = 0, was = 0; for (const q of P) { const k = ((q.x - A.x) * ux + (q.y - A.y) * uy) / own2, d = (ux * (q.y - A.y) - uy * (q.x - A.x)) / own1; if (k >= f) return k - at < 1e-6 ? d : was + (d - was) * (f - at) / (k - at); if (k > at) { at = k; was = d; } } return 0; };
  const [hx, hy] = toScreen(gx, gy, L.D - R), ex = hx - bx, ey = hy - by, el2 = ex * ex + ey * ey || 1, grow = clamp(Math.sqrt(el2) / own1, .8, 2); let aa = 0, ab = 0, bb = 0, ar = 0, br = 0, top = e.y, lo = 0, hi = 0;
  for (let u = .06; u < .97; u += .05) { const x = L.x0 + (gx - L.x0) * u, y = R + (gy - R) * u, z = (L.D - R) * u, [px, py] = toScreen(x, y, z), [rx, ry] = toScreen(x + 1, y, z), v = sap(clamp(((px - bx) * ex + (py - by) * ey) / el2, 0, 1)), off = v * grow / Math.max(1, Math.hypot(rx - px, ry - py)), q1 = u * (1 - u), q2 = q1 * (1 - 2 * u); aa += q1 * q1; ab += q1 * q2; bb += q2 * q2; ar += q1 * off; br += q2 * off; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (const q of P) top = Math.min(top, q.y); const det = aa * bb - ab * ab, S2 = (br * aa - ar * ab) / det, S1 = (ar * bb - br * ab) / det;
  // Elin titremesi falso sayılmaz; gerçek kavis azıcık büyütülür ki gözle görülsün
  const run = own1, bow = Math.max(-lo, hi) / run, snake = Math.min(-lo, hi) > Math.max(12, run * .045), m = 14 * BALLS_F(), gain = 1.15 * sm(.012, .05, bow), fit = (v) => clamp(v * gain, -m, m), fa = fit(S1), fb = snake ? fit(S2) : clamp(fit(S2), -.9 * Math.abs(fa), .9 * Math.abs(fa));
  // Sertlik: parmağın yoldaki hızı. Topun üstünde, kavis çizerken ya da çizgi bitince halkayı beklemek vuruşu yavaşlatmaz
  let bit = P[P.length - 1].t; { let c = 0; for (let i = 1; i < P.length; i++) { c += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); if (c >= .9 * own) { bit = P[i].t; break; } } }
  let g0 = 0; while (g0 < P.length - 1 && Math.hypot(P[g0 + 1].x - P[0].x, P[g0 + 1].y - P[0].y) < 9) g0++; const sp = Math.min(own, 1.4 * Math.hypot(e.x - P[0].x, e.y - P[0].y)) * .9 / Math.max(.04, (bit - Math.max(P[g0].t, P[Math.min(g0 + 1, P.length - 1)].t - 20)) / 1000) / innerHeight;
  const hiz = clamp(Math.log2(sp / .75) / 1.3, -1, 1); if (kisa) { gy = Math.max(gy, R + kisa * mixn(.95, 2, (hiz + 1) / 2)); yer = kisa < .15; }
  return { gx, gy, yer, a: fa, b: fb, lob: clamp((e.y - top) / innerHeight * 14 - .3, 0, 1.3), hiz };
}
const BALLS_F = () => SIM.BALLS[cur()].falso, power = (h) => h > .55 ? 'Abanma' : h > .1 ? 'Sert' : h > -.5 ? 'Plase' : 'Yavaş';
// Halka: parmak topa basınca topun çevresinde daralmaya başlar, kapanınca yeniden açılır. Yeşilden geçerken bırakılan
// vuruş çizildiği gibi gider. x: halkanın yeşile uzaklığı, eksisi erken; y: yeşilin yarı eni; v: x'in saniyedeki değişimi
let halka = null; const HBAS = -.8, HSON = .7, HR = 46, hEn = (x) => 1 - x * .75;
const halkaY = () => halka.y - .03 * Math.max(0, pre.hiz);
function halkaAc() {
  // Seviye arttıkça halka hızlanır, yeşil daralır; sert vuruşta yeşil daha da dardır. Karşılıklıda iki tarafa da aynısı çıkar
  halka = { t: 0, x: HBAS, v: duo ? 1.95 : Math.min(2.4, 1.75 + L.n * .04), y: (duo ? .16 : Math.max(.13, .19 - L.n * .004)) + (L.kontrol === undefined ? 0 : (L.kontrol - 2) * .03) };
}
function halkaAkis(dt) {
  if (gel ? gel.t < HBAS / 1.1 || mode !== 'aim' : !pen || mode !== 'aim') { if (halka) { halka = null; $('vhalka').hidden = true; } return; }
  if (!halka) halkaAc(); else if (!busy()) halka.t += dt; halka.x = gel ? gel.t * 1.1 : HBAS + halka.v * halka.t % (HSON - HBAS);
  const e = $('vhalka'), y = halkaY(), iyi = Math.abs(halka.x) <= y + .02, [x0, y0] = toScreen(L.x0, R, 0), dis = HR * hEn(-y), ic = HR * hEn(y); e.hidden = false; e.style.transform = `translate(${x0}px,${y0}px)`;
  const s = Math.round(dis - ic) + '/' + Math.round(dis); if (e.s !== s) { e.s = s; const b = $('vhalkaY').style; b.width = b.height = dis * 2 + 'px'; b.margin = `${-dis}px`; b.borderWidth = dis - ic + 'px'; }
  $('vhalkaI').style.transform = `scale(${hEn(halka.x)})`; if (e.iyi !== iyi) { e.iyi = iyi; e.classList.toggle('iyi', iyi); }
}
// Vuruş barı, yalnız klavyede: ibre gidip gelir, boşlukla durur. Yeşilde vuruş çizildiği gibi gider;
// yeşilden uzaklaştıkça top durduğu yana kaçar ve hızı düşer. x: ibrenin yeri, -1..1; m: yeşilin ortası, y: yarı eni
let hb = null;
const ibre = (t) => { const u = t % 1; return u < .5 ? 4 * u - 1 : 3 - 4 * u; };
function barAc(v) {
  if (duo?.oda && O.oda.hazir < duo.k) { kick(); return; }
  // Yeşilin yeri her atışta değişir. Seviye arttıkça ibre hızlanır, yeşil daralır; sert vuruşta yeşil daha da dardır.
  // Karşılıklıda aynı turda ikisine de aynı bar çıkar
  const r = duo ? SIM.rng(seed * 31 + (duo.k >> 1) * 977 + 5) : Math.random, sert = .03 * Math.max(0, v.hiz);
  hb = { t: 0, x: 0, m: (r() - .5) * 1.1, y: (duo ? .16 : Math.max(.13, .19 - L.n * .004)) - sert + (L.kontrol === undefined ? 0 : (L.kontrol - 2) * .03), sn: duo ? 1.15 : Math.max(1.05, 1.35 - L.n * .025) };
  { const p = (d) => (50 + (hb.m + d) * 50).toFixed(1) + '%', y = hb.y; $('vbarI').parentElement.style.background = `linear-gradient(90deg,#c22f24 ${p(-y - .42)},#e0862a ${p(-y - .24)},#f2c230 ${p(-y - .1)},#f2c230 ${p(-y - .01)},#2fa84f ${p(-y)},#2fa84f ${p(y)},#f2c230 ${p(y + .01)},#f2c230 ${p(y + .1)},#e0862a ${p(y + .24)},#c22f24 ${p(y + .42)})`; } pre = v; $('bar').hidden = true; $('vbar').hidden = false; $('vbarI').parentElement.w = $('vbarI').parentElement.clientWidth; $('ogut').textContent = ''; say('', '');
}
const barKapa = () => { hb = null; $('vbar').hidden = true; };
function barVur() {
  if (!hb || hb.t < .09) return; const x = hb.x - hb.m, y = hb.y; barKapa(); vurus(x, y);
}
// x: yeşilin ortasına uzaklık, y: yeşilin yarı eni. Yeşilin dışında top yana kaçar ve yavaşlar
function vurus(x, y, erken) {
  const k = clamp((Math.abs(x) - y - .02) / .6, 0, 1), s = Math.sign(x), tam = pre; ibreK = k > .3 && erken ? x < 0 ? 'erken' : 'gec' : '';
  if (k) pre = { ...pre, gx: pre.gx + s * k * 1.7, gy: pre.yer ? pre.gy : Math.max(R, pre.gy + s * k * .8), hiz: clamp(pre.hiz - k * .9, -1, 1) };
  const q = SIM.shot(L, clock, cur(), pre); if (kick() === false) { pre = tam; return; }
  if (!k) tone(1320, .12, .09, 'triangle', 1760); else tone(240 - 90 * k, .16, .09, 'sawtooth', 120); say(k ? erken ? x < 0 ? 'Erken bıraktın' : 'Geç bıraktın' : k < .45 ? 'Az kaçtı' : 'Kötü vurdun' : 'Tam yeşil!', `${power(pre.hiz)}, ${Math.round(q.vz * 3.6)} km/s`);
}
const penAt = (e) => { for (const c of (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])) { const l = pen.p[pen.p.length - 1]; if (Math.hypot(c.clientX - l.x, c.clientY - l.y) > 2) pen.p.push({ x: c.clientX, y: c.clientY, t: c.timeStamp || e.timeStamp }); } };
const drop = (e) => { if (kp && e.pointerId === kp.id) { if (e.type === 'pointerup') { const t = performance.now(); kp.p.push({ x: e.clientX, y: e.clientY, t }); kpBak(t, true); } kp = null; return; } if (e.pointerId !== ptr) return; ptr = null; if (don) { don = null; return; } if (pen) { if (mode === 'aim' && e.type === 'pointerup') { penAt(e); const v = read(); if (v) { const h = halka || { x: HBAS }; pre = v; const y = halka ? halkaY() : .15; pen = null; halkaAkis(0); $('ogut').textContent = ''; vurus(h.x, y, true); return; } } const p = pen.p, uz = p.some((q) => Math.hypot(q.x - p[0].x, q.y - p[0].y) > 14); pen = null; $('bar').hidden = true; if (mode === 'aim' && uz) say('', 'Topa bas, köşeye savur, halka yeşilken bırak'); return; } input.x = input.y = 0; $('stick').hidden = true; };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop); cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || busy()) return; if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return; keys[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'Space' || e.code === 'Enter') { wake(); if (mode === 'aim') { if (ko) koVur(); else if (hb) barVur(); else if (gel) { if (halka) { if (!pre.gx && pre.gy === FREE.gy) pre = { ...pre, gx: 1.4 }; vurus(halka.x, halkaY(), true); } } else if (!izle()) barAc(pre); } else if (mode === 'replay') { if (rep.t > .3) endReplay(); } else if (mode === 'result' && resT > .6) wait = 0; } });
addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { keys = {}; });
$('play').onclick = () => begin(rakip ? 'link' : ''); $('ucGo').onclick = () => { shut(); begin('uc'); }; $('sureB').onclick = () => begin('sure'); $('gunB').onclick = () => begin('gun'); $('meydan').onclick = meydan; $('again').onclick = $('restart').onclick = () => odaSon ? O.baslat() : duo ? versus() : begin(mod); $('ready').onclick = ready; $('resume').onclick = () => setPause(false); $('dur').onclick = () => setPause(true);
for (const b of document.querySelectorAll('[data-menu]')) b.onclick = goMenu;
for (const i of [0, 1]) $('ad' + i).oninput = (e) => { const v = clean(e.target.value); if (v !== e.target.value) e.target.value = v; };
$('odaAc').onclick = () => { O.ac(kimlikO()); odaYaz(); }; $('odaC').onclick = () => { O.cik(); odaYaz(''); }; $('odaBas').onclick = () => { if (O.oda.rakip?.surum === SURUM) O.baslat(); };
$('odaS').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); };
$('odaG').onsubmit = (e) => { e.preventDefault(); const k = $('odaS').value; if (k.length !== 4) return odaYaz('Şifre 4 rakam.', true); $('odaS').blur(); O.gir(k, kimlikO()); odaYaz('Oda aranıyor'); };
$('odaNick').oninput = (e) => { const v = SR.temiz(e.target.value); if (v !== e.target.value) e.target.value = v; };
$('odaI').onsubmit = async (e) => { e.preventDefault(); odaYaz('Bakılıyor'); try { const s = await SR.adKoy($('odaNick').value); odaYaz(s === 'tamam' ? '' : NICK[s] || NICK.kisa, s !== 'tamam'); } catch { odaYaz(siraYok(), true); } };
$('duoGo').onclick = () => { opt.ad = [0, 1].map((i) => $('ad' + i).value.trim() || ['Ev sahibi', 'Misafir'][i]); if (opt.ad[0] === opt.ad[1]) opt.ad[1] = opt.ad[1].slice(0, 8) + ' 2'; keepOpt(); shut(); versus(); };
// Açılır bölümler: toplar, kıyafet, yer, elden ele
let openId = null;
// Puan sıralaması: ad yazılınca eldeki rekorlar gider, sonra her maçın en iyisi
let sekme = 'tek', soruS = 0; const say3 = (v) => v.toLocaleString('tr-TR'), enler = () => ({ gun: [bugun(), rekor.gun === bugun() ? rekor.gunP : 0], sure: [0, rekor.sure], tek: [0, best] });
const siraYok = () => /github\.io$|^localhost$|^127\./.test(location.hostname) ? 'Sıralamaya ulaşılamadı. Bağlantını yokla, biraz sonra yine aç.' : 'Sıralama yalnız sitede çalışır: ' + ADRES.replace('https://', '');
async function tablo() {
  const no = ++soruS, t = sekme; for (const b of $('sekme').children) b.setAttribute('aria-pressed', b.dataset.tur === t); $('siraA').textContent = SR.ACIK[t]; $('siraN').textContent = 'Yükleniyor'; $('tablo').replaceChildren();
  try {
    await SR.yolla(enler()).catch(() => {}); const l = await SR.oku(t, bugun()); if (no !== soruS) return;
    $('siraN').textContent = l.length ? '' : t === 'gun' ? 'Bugün daha kimse oynamadı. Ana menüden Günün maçı\'nı oyna, ilk sen yaz.' : 'Liste boş. İlk sen yaz.';
    $('tablo').replaceChildren(...l.map((q, i) => { const e = document.createElement('li'); e.className = (q.ben ? 'ben ' : '') + (q.sira < 4 ? 'ilk ' : '') + (i && q.sira > l[i - 1].sira + 1 ? 'ara' : ''); for (const [k, v] of [['i', q.sira + '.'], ['span', q.ad], ['b', say3(q.puan)]]) { const c = document.createElement(k); c.textContent = v; e.append(c); } return e; }));
  } catch { if (no === soruS) $('siraN').textContent = siraYok(); }
}
for (const [k, v] of Object.entries(SR.TUR)) { const b = document.createElement('button'); b.dataset.tur = k; b.textContent = v; b.onclick = () => { sekme = k; tablo(); }; $('sekme').append(b); }
const BILGI = $('nickS').textContent, nickD = () => { const v = $('nick').value.trim(); $('nickB').disabled = v.length < 2; $('nickB').hidden = v === SR.adim() && !!v; };
$('nick').oninput = (e) => { const v = SR.temiz(e.target.value); if (v !== e.target.value) e.target.value = v; nickD(); nickSoz(BILGI); };
$('adF').onsubmit = (e) => { e.preventDefault(); if ($('nick').value.trim().length < 2) return; nickKoy(); };
const NICK = { dolu: 'Bu nick alınmış. Başka bir tane dene.', yasak: 'Bu nick olmaz. Küfür ile anne, baba, bacı gibi kelimeler yasak.', kisa: 'Nick en az 2 harf olsun.' }, nickSoz = (t, kotu) => { const e = $('nickS'); e.textContent = t; e.className = kotu ? 'kotu' : ''; };
async function nickKoy() {
  $('nickB').disabled = true; let s; try { s = await SR.adKoy($('nick').value); } catch { nickD(); return nickSoz(siraYok(), true); }
  nickD(); if (s !== 'tamam') { nickSoz(NICK[s] || NICK.kisa, true); return $('nick').focus(); }
  $('nick').value = SR.adim(); nickD(); nickSoz('Kaydedildi.'); $('nick').blur(); tablo(); siraSon();
}
// Maç sonunda kaçıncı olduğunu söyler
let sonTur = ''; async function siraSon() {
  const e = $('siraS'), t = sonTur; if (!t) return; if (!SR.adim()) { e.textContent = 'Sıralamaya gir'; e.hidden = false; return; }
  try { await SR.yolla(enler()); const q = (await SR.oku(t, bugun())).find((v) => v.ben); if (t !== sonTur || !q) return; e.textContent = `${SR.TUR[t]}: ${say3(q.sira)}. sıradasın`; e.hidden = false; } catch { /* bağlantı yoksa puan sonraki açılışta gider */ }
}
setTimeout(() => SR.yolla(enler()).catch(() => {}), 4000);
const FILL = { uc: ucSayfa, calis: () => { $('calisL').replaceChildren(...Object.entries(TUR).map(([k, [, ad, t]]) => { const l = document.createElement('li'), b = document.createElement('button'), d = document.createElement('div'); for (const [n, v] of [['b', ad], ['small', t], ['small', rekor[k] ? `Rekorun ${say3(rekor[k])}` : 'Daha oynamadın']]) { const e = document.createElement(n); e.textContent = v; d.append(e); } b.append(d); b.onclick = () => { shut(); begin(k); }; l.append(b); return l; })); }, oda: () => { odaYaz(''); if (!$('odaI').hidden) $('odaNick').value = SR.temiz(opt.isim); }, sira: () => { $('nick').value = SR.adim(); nickD(); nickSoz(BILGI); if (mode === 'over' ? sonTur : mode !== 'menu' && !duo && mod !== 'link') sekme = mode === 'over' ? sonTur : SR.TUR[mod] ? mod : 'tek'; tablo(); }, shop, wear: wardrobe, yer: spots, duo: () => { for (const i of [0, 1]) $('ad' + i).value = opt.ad[i]; } };
// Oyun içindeki kupadan açılan sıralama oyunu durdurur, kapanınca oyun sürer
const shut = () => { if (!openId) return; const surer = shopBack === $('kupa'); if (openId === 'oda' && O.oda.faz !== 'mac' && O.oda.faz !== 'yok') O.cik(); $(openId).hidden = true; openId = null; fw = 0; for (const i of ['menu', 'over', 'pause']) $(i).inert = false; if (surer) { shopBack.blur(); setPause(false); } else shopBack?.focus({ preventScroll: true }); };
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { if (b.id === 'kupa') setPause(true); shopBack = b; openId = b.dataset.open; const p = $(openId); p.hidden = false; FILL[openId](); p.scrollTop = 0; for (const i of ['menu', 'over', 'pause']) $(i).inert = true; p.querySelector('[data-shut]').focus({ preventScroll: true }); };
for (const b of document.querySelectorAll('[data-shut]')) b.onclick = shut;
addEventListener('keydown', (e) => { if (e.key === 'Escape' && openId) shut(); else if ((e.key === 'Escape' || e.code === 'KeyP') && e.target.tagName !== 'INPUT') { if (paused) setPause(false); else setPause(true); } });
 $('mute').onclick = () => { mute = !mute; $('mute').textContent = mute ? 'Ses kapalı' : 'Ses açık'; ambient(); };

/* ---------- Kare ---------- */
const KUR = 14; let kurul = 0, savur = 0;
const CONTACT = 120, FROM = 90, RUN = .24, q = new THREE.Quaternion(), ax = new THREE.Vector3(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
// Kaleci. x: oyunun sağı, y: yukarı, z: vurana doğru. e: uçuşun oranı, keepL: uzandıktan sonra geçen süre.
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mixn = (a, b, t) => a + (b - a) * t, eu = new THREE.Euler(), kq = new THREE.Quaternion();
let keepR = 0;
const spineQ = new THREE.Quaternion();
function keep(dt, fly) {
  const k = S.k, v = dt > 0 ? (k.x - keepX) / dt : 0; keepX = k.x; stepD += (clamp(v, -3, 3) - stepD) * Math.min(1, dt * 9); stepP += Math.abs(stepD) * dt * 5.2;
  if (fly && k.lock) keepV = Math.min(1, Math.max(k.p, keepV + (S.done || S.hit ? dt * 1.8 * slow : 0)));
  const e = clamp(keepV / .74, 0, 1), P = keeper; if (e >= 1) keepL += dt * slow;
  // Top yaklaşırken dizler kırılır, kilitlenme anında gövde zaten yaylanmış olur
  const left = (L.D - .7 - S.z) / Math.max(4, S.vz), want = (mode === 'fly' || mode === 'replay') && !S.hit ? 1 - sm(.4, 1.05, left) : 0; keepR += (Math.max(want, k.lock && e < 1 ? 1 : 0) - keepR) * Math.min(1, dt * 9);
  const n = k.s < 0 ? -1 : 1, gs = P.g.scale.x, gb = P.g.scale.y, a = Math.abs(k.s) * L.reach / gs, big = a > .5 ? 1 : 0, tx = k.s * L.reach / gs, ty = k.ty / gb, N = n > 0 ? 'L' : 'R', Fa = n > 0 ? 'R' : 'L';
  P.loop('idle', time, { still: true }); const H = P.b.hips.position.y, br = Math.sin(time * 2.4);
  // Omurga: kaydın bükülmesi silinir, öne hafif bir kavis verilir
  const up = 1 - big, back = up * sm(.45, 1.1, keepL), reachU = sm(0, .9, e), low = up * sm(1.0, .45, ty) * reachU * (1 - back), curl = mixn(.13 + keepR * .05, .02, reachU * (1 - back)) + low * .2;
  for (const b of ['hips', 'shoulderL', 'shoulderR']) if (P.b[b]) P.b[b].quaternion.slerp(spineQ.identity(), .9);
  for (const b of ['spine', 'chest', 'upperChest']) if (P.b[b]) P.b[b].quaternion.slerp(spineQ.setFromEuler(eu.set(curl, 0, 0)), .92);
  // Bekleme: diz kırık, ağırlık ayak uçlarında
  const mv = Math.min(1, Math.abs(stepD) * .8), sg = stepD < 0 ? -1 : 1, s1 = Math.sin(stepP), s2 = Math.cos(stepP), hs = H - .11 - keepR * .10 + br * .008 + Math.abs(s1) * .018 * mv;
  // Uçuşun sonu: gövde ekseni topa bakar, kalça ellerden bir kol ve gövde boyu geride
  const psi0 = clamp(1.55 - .42 * ty, .72, 1.42), psi = mixn(psi0, Math.min(psi0, Math.asin(Math.min(1, (a + .15) / 1.1))), sm(.6, 1.1, ty)), hxE = tx - n * Math.sin(psi) * 1.10, hyE = Math.max(.34, ty - Math.cos(psi) * 1.10), A = sm(0, .34, e), B = clamp((e - .26) / .74, 0, 1), Bs = B * (1.35 - .35 * B);
  const fallT = .2 + Math.max(0, hyE - .3) * .26, f = clamp(keepL / fallT, 0, 1), land = big * f * f, sit = big * sm(fallT + .22, fallT + .85, keepL), slide = big * .34 * (1 - Math.exp(-keepL * 3.2));
  // Yakın toplar: ayakta karşılar, alçaksa çömelir, yüksekse parmak ucuna kalkar ya da sıçrar
  const hyU = mixn(mixn(H - .03, H - .43, sm(1.0, .4, ty)) + Math.max(0, ty - 1.72) * .75, hs, 1 - reachU * (1 - back)), hxU = tx * .72 * reachU;
  const hxD = mixn(n * .16 * A, hxE, Bs) + n * slide, hyD0 = mixn(hs - .10 * A, hyE, Bs) + Math.sin(B * Math.PI) * .07, hyD = mixn(mixn(hyD0, .165, land), .19, sit);
  const hx = mixn(hxU, hxD, big), hy = mixn(hyU, hyD, big), rollD = mixn(mixn(.20 * A, psi, Bs), 1.5, land), roll = mixn(up * k.s * .35 * reachU * (1 - back), mixn(rollD, .62, sit) * n, big);
  const pitch = mixn(mixn(.30 + keepR * .08, .05, reachU * (1 - back)) + low * .55, mixn((.30 + keepR * .08) * (1 - Bs), .12, sit), big);
  kq.setFromEuler(eu.set(pitch, 0, -roll, 'ZXY')); const hz = -.10 * (1 - big * Bs) - low * .12; P.hold(hx, hy, hz, kq);
  // Baş hep topta
  const bx = S.x - k.x - hx, hd = Math.max(1.2, L.D - .7 - S.z); P.face(clamp(Math.atan2(bx, hd), -.7, .7) * (1 - big * Bs * .7), mixn(-pitch * .5 - curl, -.12, big * Bs) + clamp((hy + .6 - S.y) / hd, -.5, .4) * (1 - big * Bs), .9);
  // Eksenler: d gövdenin ayak yönü, o gövdenin üstte kalan yanı
  const ar = Math.abs(roll), dx = -n * Math.sin(ar), dy = -Math.cos(ar), ox = -n * Math.cos(ar), oy = Math.sin(ar);
  const lf = (q, s) => [s * (.25 + .05 * keepR) + s1 * s * .09 * mv * sg + hxU * up, .088 + Math.max(0, q) * .065 * mv], home = { L: lf(s2, 1), R: lf(-s2, -1) }, rise = Math.max(0, hyU - H + .03) * up;
  // İten ayak yana basar, bacak düzleşene kadar yerde kalır, sonra gövdenin ardından süzülür. Üst bacak dizden kırık gelir.
  const go = big * sm(.50, .82, e), gf = big * sm(.22, .70, e), sN = n * (.27 + .14 * A * big), nD = [hxD + dx * .84 + ox * -.03, Math.max(.07, hyD + dy * .84 - .03), -.10], fD = [hxD + dx * .60 + ox * .16, Math.max(.16, hyD + dy * .60 + oy * .16), -.16], nS = [hxD - n * .52, .08, .16], fS = [hxD - n * .30, .09, .40];
  const nT = nD.map((q, i) => mixn(q, nS[i], sit)), fT = fD.map((q, i) => mixn(q, fS[i], sit));
  P.foot(N, mixn(mixn(home[N][0], sN, A * big), nT[0], go), mixn(home[N][1] + rise, nT[1], go), mixn(.02, nT[2], go), 1 - go * .8, go * .7 * (1 - sit) + rise * 1.2, n * .22 * (1 - go)); P.foot(Fa, mixn(home[Fa][0], fT[0], gf), mixn(home[Fa][1] + rise, fT[1], gf), mixn(.02, fT[2], gf), 1 - gf * .8 * (1 - sit), gf * .6 * (1 - sit) + rise * 1.2, -n * .22 * (1 - gf));
  // Eller: beklerken bel hizasında açık, uçuşta topun geleceği yerde yan yana
  const hu = sm(.04, .88, e) * (1 - back), lx = hxD + n * 1.02 * Math.sin(Math.max(.9, ar)), gx = mixn(tx, mixn(lx, hxD + n * .80, .35), land), gy = mixn(ty, .15, land);
  for (const [Q, s] of [['L', 1], ['R', -1]]) {
    const near = s === n, rx = hx * (1 - up * .3) + s * (.30 + .03 * br * .3), ry = hy + .24 + br * .008, side = near ? -1 : 1, cx = mixn(tx + s * .10, gx + ox * side * .09, big), cy = Math.max(.06, mixn(ty, gy + oy * side * .09, big)), arc = Math.sin(hu * Math.PI) * .10;
    let x = mixn(rx, cx, hu), y = mixn(ry, cy, hu), z = mixn(.36, mixn(.40, .16, big), hu) + arc; const w = sit;
    if (near) { x = mixn(x, hxD + n * .52, w); y = mixn(y, .06, w); z = mixn(z, .10, w); } else { x = mixn(x, hxD - n * .04, w); y = mixn(y, .46, w); z = mixn(z, .42, w); }
    P.hand(Q, x, y, z, mixn(s * .55, ox * side, big * hu * (1 - w)), mixn(-1, oy * side, big * hu * (1 - w)), mixn(-.35, .25, big * hu * (1 - w)));
  }
  P.g.position.set(X(k.x), 0, L.D - .7); P.g.rotation.y = Math.PI;
}
function people(dt) {
  const fly = mode === 'fly' || mode === 'result' || mode === 'replay', D0 = L.D;
  // Çizgi çekilirken ayağını geriye açar, bırakınca beklemeden vurur. savur: vuruştan sonra bacağın savrulma süresi
  kurul += ((mode === 'run' ? kurul : mode === 'aim' && (pen?.ok || keyed || hb) ? 1 : 0) - kurul) * Math.min(1, dt * 10); savur = mode === 'replay' ? S.t : fly ? savur + dt * Math.max(slow, .55) : 0;
  wall.forEach((p, i) => {
    const k = L.kids[i]; p.g.visible = !!k; if (!k) return; const air = fly ? SIM.kidY(k, S.t) : 0, t0 = .28 + k.ph * .5;
    p.loop(i % 2 ? 'idle' : 'idle2', time + i * 1.7, { still: true });
    if (fly && k.jump) { const f = 35 + (S.t - t0) * 60 * (22 / 26), w = clamp((f - 8) / 8, 0, 1) * clamp((96 - f) / 20, 0, 1); if (w > 0) p.pose('jump', f, { w, still: true }); }
    p.arms(.32, -1, .16, -.62, -.62, .42, .9).face(clamp(Math.atan2(-(S.x - k.x), k.z - S.z), -.8, .8) * (S.z < k.z ? 1 : 0), Math.sin(time * .7 + i * 2) * .04 - .02 - (S.z < k.z ? clamp((S.y - 1.3) * .2, -.1, .3) : 0)); p.at(X(k.x), air * .3, k.z, Math.PI);
  });
  keep(dt, fly);
  // Vuran
  { const kx = X(L.x0); if (cheer) celebrate(); else if (ko) koDur(); else { const bas = FROM + KUR * kurul; let f = bas + Math.sin(time * 2.1) * .7 * kurul; if (mode === 'run') f = bas + runT / kosu * (CONTACT - bas); else if (fly) f = CONTACT + savur * 60; kicker.pose('kick', f); if (!fly && runT < .1) { const h = kicker.b.hips.position.clone(), w1 = mode === 'run' ? 1 - runT / .1 : 1; kicker.loop('idle', time, { w: (mode === 'run' ? .86 * (1 - runT / .1) : .86) * (1 - kurul), still: true }); kicker.b.hips.position.x = h.x; kicker.b.hips.position.z = h.z; kicker.face(-.3 * (1 - kurul), .05 + .2 * kurul, w1); } { const e = kicker.g.scale.x, k = fly ? 1 : mixn(1 / e, 1, mode === 'run' ? Math.min(1, runT / kosu) : 0), h = kicker.b.hips.position; /* iri ya da ufak karakter de topun yanında aynı yerde bekler */ h.x *= k; h.z *= k; } if (solak()) kicker.mirror(); kicker.at(kx, 0, 0, yonS); } }
  // Satıcıyı köşede bekleyen müşteri
  { const o = things.find((q) => q.man), p = folk[1]; p.g.visible = !!o && mode !== 'over' && !anger; if (p.g.visible) { const s = Math.sign(o.b.stop), c = things.filter((q) => q.man).map((q) => SIM.cartAt(q.b, S.clock)).find((q) => Math.abs(q.x - o.b.stop) < 6 && Math.abs(q.z - SIM.LANE) < .1), near = c && c.stop ? 1 : 0; p.buy = (p.buy || 0) + (near - (p.buy || 0)) * Math.min(1, dt * 4); p.loop('idle', time + 3, { still: true }); p.hold(0, p.b.hips.position.y, 0, q.identity()); p.at(X(s * 4.15), W.town.visible ? .09 : 0, SIM.LANE + 2.05, Math.PI + (s > 0 ? 1 : -1) * .5); const yaw = c ? clamp(Math.atan2(X(c.x - s * 4.15), c.z - SIM.LANE - 2.05) - p.g.rotation.y, -7, 7) : 0; p.face(c ? clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -1, 1) : Math.sin(time * .4) * .5, 0, .9); if (p.buy > .05) p.hand('R', -.22, mixn(.9, 1.12 + Math.sin(time * 2) * .04, p.buy), mixn(.1, .45, p.buy), -1, -.6, 0); } }
  for (const t of things) {
    if (t.man) {
      const c = SIM.cartAt(t.b, S.clock), sn = Math.sin(c.a), cs = Math.cos(c.a), p = t.man; t.w = (t.w || 0) + ((c.go ? 1 : 0) - (t.w || 0)) * Math.min(1, dt * 6);
      t.g.position.set(X(c.x), 0, c.z); t.g.rotation.y = Math.atan2(-cs, -sn); t.g.wheels.forEach((o) => { o.rotation.z = -c.s / .3; });
      p.loop('idle', time, { still: true }).walk(c.s, t.w); if (c.stop && clipsA['simit-sat'] && time > (t.next || 6)) { t.next = time + 16; shout(t.b === L.boxes.find((o) => o.kind === 'cart') ? 'simit-sat' : 'misir-sat', '', 2); } const call = c.stop ? .5 + .5 * Math.sin(time * 3) : 0; p.face(c.stop ? Math.sin(time * .9) * .7 : 0, -.02, .9);
      p.hand('R', -.2, 1.0, .32, -1, -.8, -.4); if (c.stop) p.hand('L', .34, 1.3 + call * .28, .42, 1, -.6, -.2); else p.hand('L', .2, 1.0, .32, 1, -.8, -.4);
      p.at(X(c.x - sn * 1.3), 0, c.z - cs * 1.3, -c.a); if (t === things.find((o) => o.man)) { W.warm.position.set(X(c.x), 1.7, c.z); W.warm.intensity = 4; }
    }
    else if (t.h) { if (low && fr % 2) continue; const m = t.g.cloth, a = m.geometry.attributes.position, h = m.home, hit = S.hit === 'camasir' && Math.abs(S.z - t.h.z) < 1.2, H2 = (t.h.top - t.h.bot) / 2; for (let i = 0; i < a.count; i++) { const x = h[i * 3], y = h[i * 3 + 1], d = (H2 - y) / (2 * H2); let z = (Math.sin(x * 5.2 + t.h.z) * .035 + Math.sin(x * 11 + 1) * .012) * (.35 + d) + Math.sin(time * 1.7 + x * 1.6 + t.h.z) * .10 * d * d + Math.sin(time * 2.9 + x * 3.1) * .03 * d; const gs = L.wind ? SIM.gust(L, S.clock) * .25 : 0, sx = -gs * .16 * d * d, sy = Math.abs(gs) * .07 * d * d; if (gs) z += Math.sin(time * 9 + x * 4 + d * 3) * .13 * d; if (hit) z += .34 * Math.exp(-((x - X(S.x - t.h.x)) ** 2) * 4 - (y + t.h.bot + H2 - S.y) ** 2 * 4) * Math.exp(-(S.t - S.hitT) * 2); a.setXYZ(i, x + sx, y + sy - Math.cos(x * 5.2 + t.h.z) * .01, z); } a.needsUpdate = true; m.geometry.computeVertexNormals(); }
    else if (t.g.tail) { const on = S.hit === 'car' && fly && Math.sin(time * 22) > 0; t.g.tail.forEach((m) => { m.emissiveIntensity = on ? 9 : .9; }); }
  }
}
// İz, topun son .2 saniyesidir: uzunluğu kare hızına bağlı değildir, kameraya yaklaşınca da kalınlaşmaz
function fx(dt) {
  const n = 26, a = ribbon.geometry.attributes.position, c = ribbon.geometry.attributes.color;
  for (let i = 0; i < n; i++) { const p = trail[Math.max(0, trail.length - n + i)]; if (!p) { a.setXYZ(i * 2, 0, -9, 0); a.setXYZ(i * 2 + 1, 0, -9, 0); continue; } const o = trail[Math.max(0, trail.length - n + i - 1)], f = (i / n) ** 2 * Math.max(0, 1 - (S.t - p[4]) / .2), w = Math.min(R * .5, camera.position.distanceTo(ps.set(p[0], p[1], p[2])) * .009) * f; ax.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]).cross(ps.set(p[0] - camera.position.x, p[1] - camera.position.y, p[2] - camera.position.z)).normalize().multiplyScalar(w); a.setXYZ(i * 2, p[0] + ax.x, p[1] + ax.y, p[2] + ax.z); a.setXYZ(i * 2 + 1, p[0] - ax.x, p[1] - ax.y, p[2] - ax.z); const g = p[3] ? [.9, .42, .12] : [.16, .18, .22], e = i > n - 3 ? 0 : f * .7; for (const j of [0, 1]) c.setXYZ(i * 2 + j, g[0] * e, g[1] * e, g[2] * e); }
  a.needsUpdate = c.needsUpdate = true;
  bits = bits.filter((b) => { b.t -= dt; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .02) { b.y = .02; b.vx *= .6; b.vz *= .6; b.vy *= -.25; } else b.r += dt * 9; return b.t > 0; });
  const pa = sparks.geometry.attributes.position, pc = sparks.geometry.attributes.color; let i = 0, j = 0;
  for (const b of bits) if (b.glass) { if (j < 60) { q.setFromEuler(new THREE.Euler(b.r, b.r * .7, b.r * 1.3)); shards.setMatrixAt(j++, m4.compose(ps.set(b.x, b.y, b.z), q, sc.setScalar(b.s))); } } else if (i < 120) { pa.setXYZ(i, b.x, b.y, b.z); const f = Math.min(1, b.t * 2.5); pc.setXYZ(i++, b.c[0] * f, b.c[1] * f, b.c[2] * f); }
  sparks.geometry.setDrawRange(0, i); shards.count = j; pa.needsUpdate = pc.needsUpdate = shards.instanceMatrix.needsUpdate = true;
}
// Yol her karede, parmağın o anki yeriyle yeniden hesaplanır. Bölüm ilerledikçe kısalır.
function guide(ix, iy) {
  path.visible = tip.visible = false; if (kalede()) return; const early = mode === 'aim' || mode === 'run'; if (mode === 'aim' && !pen?.ok && !keyed && !hb) return; if (!early && (mode !== 'fly' || S.hit || S.done)) return;
  const s = early ? SIM.shot(L, clock, cur(), pre) : S, g = SIM.peek(s, early ? 0 : ix, early ? 0 : iy, early ? 40 : Math.max(9, 17 - L.n * .5)), bad = g.hit && g.hit !== 'kaleci';
  const hz = early ? pre.hiz : (s.hz || 0), Q = [[s.x, s.y, s.z], ...g.P, g.end], pos = path.geometry.attributes.position, m = Q.length - 1;
  for (let i = 0; i < YOL; i++) {
    // Noktaların arasından yumuşak eğri geçirilir
    const f = i / (YOL - 1) * m, j = Math.min(m - 1, Math.floor(f)), t = f - j, p0 = Q[Math.max(0, j - 1)], p1 = Q[j], p2 = Q[j + 1], p3 = Q[Math.min(m, j + 2)], cr = (k) => .5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
    const x = X(cr(0)), y = cr(1), z = cr(2), d = z - camera.position.z, w = (.045 + d * .0085) * (1 + .35 * Math.max(0, hz)); ax.set(X(p2[0] - p1[0]), p2[1] - p1[1], p2[2] - p1[2] + 1e-5).cross(ps.set(x - camera.position.x, y - camera.position.y, d)).normalize().multiplyScalar(w);
    pos.setXYZ(i * 2, x - ax.x, y - ax.y, z - ax.z); pos.setXYZ(i * 2 + 1, x + ax.x, y + ax.y, z + ax.z);
  }
  pos.needsUpdate = path.visible = true; const u = path.material.uniforms, k = (hz + 1) / 2; u.sert.value = k; u.kotu.value = bad ? 1 : 0; u.ak.value = time * (1.4 + 3 * k) % 1; u.renk.value.setRGB(1, 1, .96).lerp(col.setRGB(1.05, .82, .12), clamp(k * 1.7, 0, 1)).lerp(col.setRGB(1.15, .28, .05), clamp((k - .55) * 2.2, 0, 1));
  // Nişan alırken halka hep seçilen noktada durur; yol kapalıysa kızarır
  if (mode === 'aim') { tip.visible = true; if (L.wind && g.end[2] > L.D - 1) tip.position.set(X(g.end[0]), g.end[1], L.D - .25); else tip.position.set(X(pre.gx), pre.yer ? R + .15 : pre.gy, L.D - .25); tip.quaternion.copy(camera.quaternion); tip.scale.setScalar(1.15 + L.D * .015); tip.material.color.setRGB(...(bad ? [1.6, .12, .06] : $('vhalka').iyi && halka ? [.1, 1.5, .3] : [1.1, 1.1, 1.05])); tip.material.opacity = 1; }
  else if (g.goal) { tip.visible = true; tip.position.set(X(g.end[0]), g.end[1], g.end[2] - .2); tip.quaternion.copy(camera.quaternion); tip.scale.setScalar(.75 + (g.end[2] - camera.position.z) * .02); tip.material.color.setRGB(1.3, 1.25, 1.1); tip.material.opacity = 1; }
}
let sisir = 0;
// Ağ gerili bir kumaş gibi davranır: top değdiği yeri geriye iter, itme dalga olup kenarlara yayılır, kenarlar direklere bağlıdır
const AG = 22, AGY = 12, AW = AG + 1;
function ag(dt) {
  const g = W.nets[L.mek], n = g?.ag; if (!n) return; const on = S.done === 'gol' && (mode === 'result' || mode === 'replay'); if (!on) sisir = 0; if (!on && !n.dolu) return;
  const a = n.geometry.attributes.position, h = n.home; n.u ||= new Float32Array(a.count); n.v ||= new Float32Array(a.count); const { u, v } = n;
  if (!on) { u.fill(0); v.fill(0); n.dolu = false; } else {
    n.dolu = true; const sert = clamp((S.energy ?? .6) + .35, .6, 1.2), der = (L.mek === 'okul' ? .26 : .6) * sert, it = aimT < .24 ? sm(0, .09, aimT) : 0, x0 = X(S.end.x), y0 = S.y - 1.25, adim = Math.min(4, Math.max(1, Math.round(dt * 120))), st = Math.min(dt, .034) / adim, cx = (11 / (5.1 / AG)) ** 2, cy = (11 / (2.5 / AGY)) ** 2;
    for (let q = 0; q < adim; q++) {
      for (let r = 1; r < AGY; r++) for (let c = 1; c < AG; c++) { const i = r * AW + c; v[i] += ((u[i - 1] + u[i + 1] - 2 * u[i]) * cx * .12 + (u[i - AW] + u[i + AW] - 2 * u[i]) * cy * .12 - 30 * u[i] - 2.4 * v[i]) * st; }
      for (let r = 1; r < AGY; r++) for (let c = 1; c < AG; c++) { const i = r * AW + c; u[i] += v[i] * st; if (it) { const d = (h[i * 3] - x0) ** 2 + (h[i * 3 + 1] - y0) ** 2, t = der * it * (.72 * Math.exp(-d * 5) + .28 * Math.exp(-d * .9)) * Math.min(1, (2.55 - Math.abs(h[i * 3])) * 2.2); if (u[i] < t) { v[i] = Math.max(v[i], (t - u[i]) * 14); u[i] = t; } } }
    }
  }
  // İpler derine giden yere doğru çekilir: gözler topun çevresinde toplanır
  for (let r = 0; r <= AGY; r++) for (let c = 0; c <= AG; c++) { const i = r * AW + c, ic = r && r < AGY && c && c < AG; a.setXYZ(i, h[i * 3] + (ic ? clamp((u[i + 1] - u[i - 1]) * .55, -.2, .2) : 0), h[i * 3 + 1] + (ic ? clamp((u[i - AW] - u[i + AW]) * .55, -.2, .2) : 0), u[i]); } a.needsUpdate = true;
  // Üst ve yan ağlar aynı sarsıntıyla titrer
  const tt = on ? aimT : 9, k = on ? .07 * Math.exp(-tt * 2.6) * sm(.02, .12, tt) : 0; for (const q of g.yan) { const p = q.geometry.attributes.position, { width: en, height: boy } = q.geometry.parameters; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, k * (1 - (2 * x / en) ** 2) * (1 - (2 * y / boy) ** 2) * Math.sin(tt * 21 - (en > 3 ? Math.abs(x - X(S.end?.x || 0)) * 2.4 : y * 2))); } p.needsUpdate = true; }
}
// Ağlı kalede top içeri girer, ağa yaslanıp yere iner
function netted(dt) { sisir = Math.min(1, sisir + dt * 9); const deep = L.D + ({ hali: .45, semt: .8 }[L.mek] || .08) + .3 * Math.exp(-aimT * 7); S.z += (deep - S.z) * Math.min(1, dt * 12); if (S.z > deep - .12) { S.fall = (S.fall || 0) + dt * 7; S.y = Math.max(R, S.y - S.fall * dt); } }
// Cihaza uyum: kare yetişmezse önce çözünürlük, sonra yansıma kısılır. Yine yetişmezse oyun sabit 30 karede
// akar; eşit aralıklı 30 kare, 40 ile 60 arasında gidip gelen kareden daha akıcı görünür. Bulunan ayar saklanır.
const STEPS = [[1, 1], [.86, 1], [.74, 1], [.74, 0], [.62, 0]], BEST = low ? 1 : 0, P0 = { i: BEST, good: 0, bad: 0, wait: 8, up: 99, rest: 0, slow: 20 }; let top = 1, lock = false, due = false;
try { const k = localStorage.getItem('falso.kalite2'); if (k !== null) P0.i = clamp(+k || 0, BEST, 3); } catch { /* depolama kapalı */ }
// Her 45 karede bir bakar. Tek tük takılan kareler sayılmaz: onlar kısmakla geçmez, kısmak yalnız sürekli yavaşlığa yarar
const span = [];
function pace(raw) {
  if (span.push(raw) < 45) return; span.sort((a, b) => a - b); const a = span.slice(0, 36).reduce((s, v) => s + v, 0) / 36, min = span[0], p = P0, was = p.i, end = STEPS.length - 1; span.length = 0; p.up++;
  // 30 kareye kilit kalıcı değildir: bir süre sonra yeniden tam hız denenir
  if (lock) { if (++p.rest > p.slow) { lock = false; p.rest = 0; p.slow = Math.min(160, p.slow * 2); } return; }
  // Ekranın kendisi 30'a kilitliyse (pil tasarrufu) kısmak işe yaramaz
  if (min > .028) return;
  if (a > .0205) { p.good = 0; if (++p.bad >= 2) { p.bad = 0; if (p.up < 6) p.wait = Math.min(120, p.wait * 2); p.up = 99; if (p.i < end) p.i++; else if (a > .024) lock = true; } }
  else { p.bad = 0; if (a < .0176 && p.i > BEST && ++p.good >= p.wait) { p.i--; p.good = p.up = 0; } }
  if (p.i !== was) { due = true; try { localStorage.setItem('falso.kalite2', p.i); } catch { /* depolama kapalı */ } }
}
function tune() { ratio = Math.max(Math.min(1, top), top * STEPS[P0.i][0]); refl = STEPS[P0.i][1]; fw = 0; }
// Adrese ?olc eklenirse köşede kare hızı ve ayar yazar
let meter = null, worst = 0;
if (/[?&]olc/.test(location.search)) { const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:8px;bottom:8px;font:600 14px monospace;background:#000b;color:#fff;padding:4px 8px;border-radius:6px;pointer-events:none;z-index:9'; document.body.append(e); meter = (a) => { e.textContent = `${(1 / a).toFixed(0)} kare, en kötü ${(worst * 1000).toFixed(0)} ms, iş ${(work / 45 * 1000).toFixed(1)} ms, ayar ${P0.i}${lock ? ' sabit30' : ''}, ${cv.width}x${cv.height}, ses ${(lag() * 1000).toFixed(0)} ms, vuruşta ${(hitch * 1000).toFixed(0)} ms, doku ${gl.info.memory.textures}, söz ${!reads ? 'kapalı' : lastV > 5 ? 'çok geç' : (lastV * 1000).toFixed(0) + ' ms'}`; worst = work = 0; }; }
// Nefes kesen an: direk, köşe, kalecinin parmak ucu ya da kıl payı dışarı giden top. Kalan yol önden hesaplanır
let kil = null, kisik = 0, buz = 0;
function nefes(ix, iy) {
  const c = { ...S, ev: [], k: { ...S.k } }; for (let i = 0; i < 90 && !c.done && !c.hit; i++) SIM.step(c, ix, iy);
  if (c.direk || c.hit === 'direk') return true; if (c.done === 'gol') return c.gap < .045 || c.tgt || Math.abs(c.end.x) > 1.7 && c.end.y > 1.6; if (c.hit === 'kaleci') return Math.abs(c.k.s) > .9; return (c.hit === 'disari' || c.hit === 'tel') && Math.abs(c.x) < SIM.DOOR_W + .55 && c.y < SIM.DOOR_H + .55;
}
// Son vuruştan sonraki bir saniyede en uzun süren kare
let hitch = 0;
let work = 0;
let wide = 0, last = 0, slow = 1, fw = 0, fh = 0, fr = 0, sum = 0, cnt = 0, refl = 1;
const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
function roll(px, py, pz) { ax.set(X(S.x - px), S.y - py, S.z - pz); const d = ax.length(); if (d < 1e-5) return; { ax.set(ax.z * (1 - Math.min(.8, Math.abs(S.wx))), -S.wx * d * 2.2, -ax.x).normalize(); ballSpin.premultiply(q.setFromAxisAngle(ax, d * (2.4 + Math.abs(S.wx) * 2))); } trail.push([X(S.x), S.y, S.z, (Math.abs(S.wx) > .22 || combo > 2) && !S.hit, S.t]); if (combo > 2 && !S.hit && mode === 'fly' && !calm && fr % 2) spray(X(S.x), S.y, S.z, 1, .8, [1.6, .55, .12]); if (trail.length > 26) trail.shift(); }
// Top yere değer, içine girmez
function settle() {
  const b = ball.position; if (S.done !== 'gol' && S.hit !== 'cam') b.z = Math.min(b.z, S.arka ? L.D + 7.8 : Math.max(S.z, L.D - R)); b.y = Math.max(b.y, R + .004);
}
// Ekran karelerinin aralığı oynar; oyun zamanı ortalamayla akar, aradaki fark yavaşça kapanır. Böylece top hızlanıp yavaşlamaz
let beat = 1 / 60, owe = 0;
function flow(raw) { if (raw > .25) { owe = 0; return beat; } beat += (raw - beat) * .15; owe = clamp(owe + raw - beat, -.05, .12); const d = clamp(beat + owe * .2, .004, .1); owe -= d - beat; return d; }
function frame(now) {
  requestAnimationFrame(frame); if (paused && innerWidth === fw && innerHeight === fh) { last = now; return; } if (openId) { last = now; return; } if (lock && now - last < 28) return; const began = performance.now(); const raw = Math.max(0, (now - last) / 1000 || 0); last = now; const dt = paused ? 0 : flow(raw); time += dt; const slomo = anger && anger.t < .45 ? .35 : 1;
  if (raw < .2 && time > 3) { sum += raw; pace(raw); if (++cnt === 45) { meter?.(sum / cnt); sum = cnt = 0; } }
  let ix = input.x, iy = input.y; const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), ky = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0); if (kx || ky) { ix = kx; iy = ky; } if (duo?.oda) { ix = iy = 0; if (mode === 'aim' && izle() && !paused) rakipVur(); }
  if (due && (mode === 'menu' || mode === 'over')) { due = false; tune(); }
  if (mod === 'sure' && playing()) { const s0 = Math.ceil(kalan); kalan = Math.max(0, kalan - dt); const s = Math.ceil(kalan); if (s !== s0) { $('balls').textContent = saat(); $('balls').classList.toggle('az', s <= 10); if (s <= 10 && s) tone(1100, .06, .1, 'triangle'); } if (!kalan && mode === 'aim' && !pen) { tone(2350, .5, .14, 'triangle', 2200); bitti(); } }
  if (L.wet || L.wind) ambient();
  if (hb && mode !== 'aim') barKapa(); if (hb && !busy()) { hb.t += dt; hb.x = ibre(hb.t / hb.sn); const e = $('vbarI'); e.style.transform = `translateX(${hb.x * (e.parentElement.w / 2 - 4)}px)`; } halkaAkis(dt);
  koAkis(dt); gelAkis(dt); kaleYuru(dt); if (mode === 'aim' && !busy() && !izle() && !hb && !ko) {
    { const k = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0); if (k) yon = yonSinir(yon + k * dt * .6); }
    if (pen) { const v = read(); pre = v || { ...FREE }; pen.ok = !!v; $('bar').hidden = !v; }
    else { const k = (a, b) => (keys[a] ? 1 : 0) - (keys[b] ? 1 : 0), x = k('ArrowRight', 'ArrowLeft'), y = k('ArrowUp', 'ArrowDown'), c = k('KeyD', 'KeyA'), h = k('KeyW', 'KeyS'); if (x || y || c || h) { keyed = true; $('bar').hidden = false; pre.gx = clamp(pre.gx + x * dt * 2.2, -3.6, 3.6); pre.gy = clamp(pre.gy + y * dt * 1.8, R, 4.3); pre.a = clamp(pre.a - c * dt * 6, -10, 10); pre.hiz = clamp(pre.hiz + h * dt * 1.4, -1, 1); } }
  }
  yonS += ((mode === 'aim' || mode === 'run' ? yon : 0) - yonS) * Math.min(1, dt * (mode === 'fly' ? 4 : 14)); if (Math.abs(yonS) < 1e-4) yonS = 0;
  if (mode === 'aim' || mode === 'menu' || mode === 'over' || mode === 'run') { clock += dt; S.clock = clock; }
  if (mode === 'run') { runT += dt; if (runT >= kosu) { if (duo?.oda) clock = izle() ? duo.gel.clock : duo.saat; S = SIM.shot(L, clock, cur(), pre); if (duo?.oda) { slow = yavas(); S.dal = duo.ucus; S.k.x = duo.ucus ? duo.ucus.kx : yerK.x; } mode = 'fly'; kil = null; rec = { clock, pre: { ...pre }, in: [], nice: false }; burst(L.x0, .08, 0, Math.round(10 + pre.hiz * 8), 1.4 + pre.hiz, [.25, .22, .2]); if (!calm && pre.hiz > .5) shake = .07 * pre.hiz; } }
  else if (mode === 'fly') {
    const near = !S.hit && L.D - S.z < 5; if (near && kil === null) kil = mod !== 'sure' && !duo?.oda && nefes(ix, iy); const agir = kil && !S.done && (!S.hit || S.t - S.hitT < .07); const akis = mod === 'sure' ? 1 : L.tip === 'penalti' ? .62 : .86; slow += ((duo?.oda ? yavas() : agir ? .3 : akis * (near ? .8 : 1)) - slow) * Math.min(1, dt * (agir ? 22 : 12)); kisik += ((agir && !calm ? 1 : 0) - kisik) * Math.min(1, dt * 7); buz = Math.max(0, buz - dt); if (!buz && !bekler()) acc += dt * slow; const px = S.x, py = S.y, pz = S.z;
    while (acc >= SIM.STEP && !S.done) { rec.in.push([ix, iy]); SIM.step(S, ix, iy); acc -= SIM.STEP; clock += SIM.STEP; }
    roll(px, py, pz); events(); if (S.done) finish(); else foresee(ix, iy);
  } else if (mode === 'replay') {
    const left = (rec.in.length - rep.i) * SIM.STEP, px = S.x, py = S.y, pz = S.z; rep.t = (rep.t || 0) + dt; rep.v += ((left < .5 ? .26 : .8) - rep.v) * Math.min(1, dt * 9); slow = rep.v;
    if (!S.done) { acc += dt * slow; while (acc >= SIM.STEP && !S.done) { SIM.step(S, ...(rec.in[rep.i++] || [0, 0])); acc -= SIM.STEP; } roll(px, py, pz); events(); foresee(); }
    else { slow = .5; rep.hold += dt; aimT += dt * .5; if (W.netted) netted(dt * .6); else { S.z = Math.max(L.D - 2.4, S.z - dt * .9); S.y = Math.max(R, S.y - dt * 1.3); } if (trail.length) trail.shift(); if (rep.hold > .8) endReplay(); }
  } else slow = 1; if (mode !== 'fly') kisik = Math.max(0, kisik - dt * 2.5); bogla(mode === 'fly' && !!kil && slow < .5);
  if (mode === 'result') { resT += dt; aimT += dt; wait -= dt; if (S.done === 'gol') { if (W.netted) netted(dt); else { if (S.z > L.D - 2.4) S.z -= dt * 1.8; S.y = Math.max(R, S.y - dt * 2.6); } if (resT > SEV && rec.nice) replay(); else if (resT > SEV && !cheer) { cheer = true; cheerZ = -1.6; cam.set(X(L.x0) - .7, 1.2, 2.2); look.set(X(L.x0), 1, -1.6); } } if (trail.length) trail.shift(); if (wait <= 0 && sonucAl()) advance(); }
  door = Math.max(0, door - dt * 1.8); shake = Math.max(0, shake - dt * .3); W.door.position.z = .16 + Math.sin(time * 75) * .03 * door;
  const lvl = mode === 'aim' ? .08 + (pre.hiz + 1) * .46 : S.energy; if ($('fill').v !== lvl) { $('fill').v = lvl; $('fill').style.transform = `scaleX(${lvl})`; }
  const menu = mode === 'menu' || mode === 'over'; ball.position.set(X(S.x), Math.max(S.y, R), S.z); if (mode === 'aim' || mode === 'run' || menu) ball.position.set(X(L.x0), R, 0); if (gel && (mode === 'aim' || mode === 'run' || gel.gecti)) { ball.position.set(...gelYer()); ballSpin.premultiply(q.setFromAxisAngle(ax.set(1, 0, 0), -dt * 14)); } if (ko) { ball.position.set(...koTop()); ballSpin.premultiply(q.setFromAxisAngle(ax.set(1, 0, 0), -dt * 7)); } ball.quaternion.copy(ballSpin);
  // Yavaş çekimde kare ile fizik adımı arasında kalan yol
  if ((mode === 'fly' || mode === 'replay') && !S.done) ball.position.add(ax.set(X(S.vx), S.y > R + .01 ? S.vy : 0, S.vz).multiplyScalar(acc));
  settle(); ag(dt);
  if (S.hit === 'cam') { const g = S.t - S.hitT + (mode === 'result' ? resT : 0); ball.position.z = L.D + g * 5; ball.visible = g < .16; } else ball.visible = true;
  { const h = Math.max(0, ball.position.y - R); under.visible = ball.visible && h < 1.6 && ball.position.z < L.D; under.position.set(ball.position.x, .014, ball.position.z); under.scale.setScalar(R * (2.5 + h * 1.4)); under.material.opacity = .85 * (1 - h / 1.6) ** 2; }
  W.aim(L.target, S.clock + aimT, S.tgt ? aimT : 0); people(dt); kicker.g.visible = !menu; if (menu && !calm) { ballSpin.premultiply(q.setFromAxisAngle(ax.set(0, 1, 0), dt * .35)); } neighbours(dt); W.fall(dt * slomo);

  const w = innerWidth, h = innerHeight; if (fw !== w || fh !== h) { fw = w; fh = h; gl.setPixelRatio(ratio); gl.setSize(w, h, false); comp.size(Math.floor(w * ratio), Math.floor(h * ratio)); const k = Math.min(1, (low ? 440 : 640) / Math.max(w, h)); W.ref.setSize(Math.round(w * k), Math.round(h * k)); }
  const tall = w / h < .8; camera.aspect = w / h; camera.fov = mode === 'replay' ? (tall ? 60 : 44) : cheer ? (tall ? 58 : 40) : (wide = mode === 'aim' ? 0 : mode === 'run' ? wide : Math.min(1, wide + dt * 1.6), mixn(tall ? 52 : 42, tall ? 66 : 50, mode === 'menu' || mode === 'over' ? 1 : sm(0, 1, wide)) + Math.abs(yonS) * 30 - kisik * (tall ? 12 : 8));
  // Uzun ve dar telefonda yatay kadraj daralmasın diye görüş açısı büyür
  if (w / h < .513) camera.fov = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * .513 * h / w) * 180 / Math.PI; camera.updateProjectionMatrix();
  if (menu) { const a = calm ? 0 : Math.sin(time * .22), x = X(L.x0); ce.set(x + a * .5, .42, -2.3); cl.set(x + a * .12, tall ? -1.7 : -1.75, 8); } else if (cheer && gag) { const g = gag, x = gagX(); ce.set(x - .5 + resT * .1, g.y + .18, g.z + g.far * (tall ? 1.25 : 1)); cl.set(x, g.y - (tall ? .05 : 0), g.z); if (g.cut) { g.cut = false; cam.copy(ce); look.copy(cl); } } else if (cheer) { const far = act && act[3] || 0; ce.set(X(L.x0) - .7 + resT * .12, 1.15, cheerZ + 3.5 + far); cl.set(X(L.x0), tall ? .95 : 1.0, cheerZ); } else if (mode === 'replay') replayCam(); else if (anger) { const g = W.panes[S.win]; ce.set(X(g.x * (tall ? 0 : .3)), 2.3, L.D - (tall ? 12.6 : 8.8)); cl.set(X(g.x * (tall ? 0 : .1)), tall ? 2.6 : 2.9, L.D); } else if (mode === 'fly' || mode === 'result') {
    // Top giderken kale kadrajda kalır: kamera, kalenin eni sığacak kadar geride durur. Sonuçta ağa ya da kaleciye sokulur
    const u = sm(.1, .8, S.z / L.D), d = Math.max(7.6, 3.35 / (Math.tan(camera.fov * Math.PI / 360) * w / h)), son = mode === 'result' ? sm(-.25, .4, resT) : 0, gol = S.done === 'gol', ox = gol ? S.end.x * 1.05 : S.hit === 'kaleci' ? S.k.x + S.k.s * L.reach * .7 : clamp(S.x, -3, 3) * .5, yakin = son * (gol || S.hit === 'kaleci' ? .5 : .1);
    ce.set(X(clamp(mixn(S.x * .84, S.x * .22, u) * (1 - son) + (gol ? ox * .5 - (ox < 0 ? -1 : 1) * 2.7 : ox * .5) * son, .9 - L.half, L.half - .9)), mixn(2.1 + S.y * .4 * (1 - u * .6), gol ? 1.45 : 1.75, son), Math.max(-5, Math.min(S.z - 5, L.D - d)) + d * yakin); cl.set(X(mixn(mixn(S.x * .74, S.x * .2, u), ox * .8, son)), mixn(.75 + S.y * .42 * (1 - u * .5), 1.15, son), mixn(S.z + 3, L.D, Math.max(u, son)));
  } else { const z = Math.min(S.z, L.D - 3.4); ce.set(X(clamp(S.x * .84 + (mode === 'aim' || mode === 'run' ? solak() ? .3 + L.x0 * .35 : -.3 + Math.max(0, L.x0) * .35 : 0), .9 - L.half, L.half - .9)), (mode === 'aim' || mode === 'run' ? 2.55 : 2.1) + S.y * .4, z - (mode === 'aim' || mode === 'run' ? 6 : 5)); cl.set(X(S.x * (mode === 'aim' || mode === 'run' ? .86 : .74)), (mode === 'aim' || mode === 'run' ? .3 : .75) + S.y * .42, z + 8);
    // Dik ekranda kamera, oyuncu bütün görünecek kadar yana kayar; bakış da aynı kadar kayar ki kapı kadrajda kalsın
    if (tall && (mode === 'aim' || mode === 'run')) { const k = L.x0 < 0 && !solak() ? -.17 * L.x0 : .07 * L.x0; ce.x = clamp(ce.x + k, .9 - L.half, L.half - .9); cl.x += k; }
    // Seçilen açı: kamera topun çevresinde döner, bakış top ile kapının ortasında kalır
    if ((mode === 'aim' || mode === 'run') && yonS) { const sd = solak() ? -1 : 1, y = sd * yonS, pay = sd * (y > 0 ? .07 + (tall ? Math.max(0, -sd * L.x0) * .022 + Math.max(0, y - .2) * .45 : 0) : .03), bx = X(L.x0), sn = Math.sin(yonS), cs = Math.cos(yonS), ox = ce.x - bx, oz = ce.z; ce.x = clamp(bx + ox * cs + oz * sn, .55 - L.half, L.half - .55); ce.z = oz * cs - ox * sn; const ab = Math.atan2(bx - ce.x, -ce.z), ag = Math.atan2(-ce.x, L.D - ce.z), k = Math.min(1, Math.abs(yonS) / .12), a = mixn(Math.atan2(cl.x - ce.x, cl.z - ce.z), (ab + ag + pay) / 2, k), r = cl.z - ce.z; cl.x = ce.x + Math.sin(a) * r; cl.z = ce.z + Math.cos(a) * r; } }
  // Kaleci görünümü: kamera kapının arkasından bakar, yakın kesme düzlemi aradaki duvarı kaldırır
  { const g = kalede(); if (g) { ce.set(0, 3.2, L.D + 9); cl.set(0, 3.2, 0); cam.copy(ce); look.copy(cl); shake = 0; camera.near = 9.42; camera.fov = tall ? 58 : 40; if (w / h < .513) camera.fov = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * .513 * h / w) * 180 / Math.PI; camera.setViewOffset(w, h, 0, -h * (tall ? .112 : -.04), w, h); } else if (kaleG) { camera.near = .08; camera.clearViewOffset(); cam.copy(ce); look.copy(cl); } if (g !== kaleG) { kaleG = g; cerceve.visible = g; } if (g || camera.near !== kaleN) { kaleN = camera.near; camera.updateProjectionMatrix(); } if (g) { cerceve.position.z = L.D - .46; W.hedef(false); path.visible = tip.visible = false; } }
  const f = 1 - Math.exp(-dt * (anger ? 3.2 : mode === 'fly' ? 11 : don ? 16 : mode === 'result' && !cheer ? 8 : 5)); if (mode === 'replay') { cam.copy(ce); look.lerp(cl, 1 - Math.exp(-dt * 16)); } else { cam.lerp(ce, f); look.lerp(cl, f); } if (mode === 'fly' && !anger) cam.z = Math.max(cam.z, ce.z - 1.6);
  camera.position.copy(cam); camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; camera.lookAt(look); camera.updateMatrixWorld();
  const fz = clamp(cam.z + 9, -2, L.D - 4); W.key.position.set(9, 17, fz - 11); W.key.target.position.set(0, 0, fz); guide(ix, iy); fx(dt); W.weather(time, camera.position, L.wind && !menu ? L.wind : 0, L.D); draw(); if (meter) { worst = Math.max(worst, raw < 1 ? raw : 0); if (mode === 'run') hitch = runT < .05 ? raw : Math.max(hitch, raw); else if (mode === 'fly' && S.t < 1) hitch = Math.max(hitch, raw); work += (performance.now() - began) / 1000; }
}
// Su birikintisinde seçilmeyen küçük parçalar
let tiny = [], kaleG = false, kaleN = .08;
const cerceve = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: '#f4efe4' }); for (const [x, y, a, b] of [[-2.55, 1.27, .1, 2.54], [2.55, 1.27, .1, 2.54], [0, 2.55, 5.2, .1]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, .06), m); o.position.set(x, y, 0); cerceve.add(o); } const alt = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), new THREE.MeshBasicMaterial({ color: '#17151a' })); alt.position.set(0, -6, .02); alt.rotation.y = 0; cerceve.add(alt); cerceve.visible = false; }
function draw() {
  // Gölgeler sırayla, yansıma iki karede bir yenilenir. Telefonda bir kareye yalnız bir ek iş düşer ki kareler eşit sürsün
  fr++; const fly = mode === 'fly' || mode === 'replay'; casts.forEach((l, i) => { if (l.intensity > 0 && (low ? (i ? !fly && fr % 4 === 2 : fr % (fly ? 2 : 4) === 0) : i ? fr % 4 === i * 2 - 1 : fr % 2 === 0)) l.shadow.needsUpdate = true; });
  H.ready(gl, scene); const wet = W.road.visible && W.U.kPud.value > 0, drops = W.places[4].visible; if (refl && wet && fr % 2) {
    mirror.position.copy(camera.position); mirror.position.y *= -1; mirror.up.set(0, -1, 0); ps.set(look.x, -look.y, look.z); mirror.lookAt(ps); mirror.projectionMatrix.copy(camera.projectionMatrix); mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mirror.updateMatrixWorld(); mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert();
    W.U.mRef.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse); W.road.visible = W.spot.visible = W.places[4].visible = false; const off = [...tiny, path, tip].filter((o) => o.visible); for (const o of off) o.visible = false; gl.setRenderTarget(W.ref); gl.clear(); gl.render(scene, mirror); gl.setRenderTarget(null); for (const o of off) o.visible = true; W.road.visible = W.spot.visible = true; W.places[4].visible = drops;
  } W.U.kRef.value = wet ? refl : 0; comp.render(calm ? 0 : (fr % 60) * 1.7); H.rest(scene);
}

// Telefon belleği yetmeyip ekran kartı bağlantısını koparırsa sayfa bir kez hafif ayarla yeniden açılır
cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (window.yenileniyor) return; try { if (hafif) return fail('Telefonun belleği yetmedi. Açık sekmeleri kapatıp sayfayı yenile.'); sessionStorage.setItem('falso.hafif', '1'); location.reload(); } catch { fail('Ekran kartı durdu. Sayfayı yenile.'); } });
// Açılış hiçbir adımı sonsuza dek beklemez: süre dolunca ya da adım hata verince yoluna devam eder
const soon = (p, ms) => Promise.race([Promise.resolve(p).catch((e) => console.warn(e)), new Promise((f) => setTimeout(f, ms))]);
const iz = (s) => { $('info').textContent = s ? s[0].toLocaleUpperCase('tr') + s.slice(1) : ''; };
// Menü açıkken kalan işler: saçlar iner, öbür yerler önceden derlenip yüklenir. Yoksa ilk geçişte oyun donar
// Ekran kartına yüklenen resmin tarayıcıdaki kopyası silinir. iPhone'da bu kopyalar belleği doldurup oyunu gittikçe yavaşlatıyordu
let slimmed = false;
function slim() {
  const all = new Map(); scene.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const t of Object.values(m)) if (t?.isTexture && t.image && !t.isRenderTargetTexture) { if (!all.has(t.source)) all.set(t.source, new Set()); all.get(t.source).add(t); } });
  for (const [s, l] of all) { const d = s.data; if (!(d instanceof HTMLCanvasElement || d instanceof HTMLImageElement) || !d.width) continue; if (![...l].every((t) => { const p = gl.properties.get(t); return p.__webglTexture && p.__version === t.version; })) continue; s.data = { width: d.width, height: d.height }; if (d instanceof HTMLCanvasElement) d.width = d.height = 0; }
}
const nap = (ms) => new Promise((f) => setTimeout(f, ms));
async function heat() {
  const free = async () => { while (openId || pen || mode === 'run' || mode === 'fly' || mode === 'replay' || cheer) await nap(150); }, seen = new Set();
  H.moves().catch(() => { /* klip inmezse eski sevinçler oynar */ }); sozIndir().catch(() => { /* kayıt inmezse sözler yalnız yazıyla çıkar */ });
  indir().catch(() => { /* kayıt inmezse hesaplanan sesler çalar */ });
  for (const k of Object.keys(TARIF)) { await free(); try { kayit(k); } catch { /* çalarken yeniden denenir */ } await nap(20); }
  await nap(400); await H.hairs().then(() => { dress(); wall[1].mane('afro', '#1d191a'); wall[2].mane('kuyruk', '#2a2526'); gags.mother.mane('kisa', '#5a4a44'); wall[3].mane('yana', '#3a2a20'); folk[1].mane('gur', '#4a3022'); kal.key = null; kaleGiy(); }).catch(() => {});
  for (const k of [...HEPSI].sort((a) => a === W.now ? -1 : 0)) {
    await free(); await soon(visit(k, () => comp.compile()), 4000);
    // Dokular birer birer yüklenir; hepsi birden yüklenince ekran donar
    const list = []; visit(k, () => scene.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture && v.image && !v.isRenderTargetTexture && !seen.has(v)) { seen.add(v); list.push(v); } })); for (const v of list) { await free(); try { gl.initTexture(v); } catch { /* sonra yüklenir */ } await nap(10); }
    await free(); if (mode === 'menu') view(k); await nap(80);
  }
  // Engeller önceden kurulur, sonra sahnedeki her şey sırayla bir kez çizilir
  const stock = (k, make) => { if (!pool.car[k]) pool.car[k] = make(); return pool.car[k]; }, all = [];
  for (const h of [0, 1, 2, 3]) { await free(); all.push(stock(h + '-1', () => W.car(h))); await nap(30); }
  for (const k of ['sira', 'cop']) { await free(); all.push(stock(k + '-1', () => W[k]())); await nap(30); }
  scene.traverse((o) => { if (o.isLight) o.layers.enable(1); });
  for (const o of [...scene.children, ...all]) { if (o.isLight || o.isCamera) continue; await free(); single(o); comp.tour(o, casts); await nap(25); }
  if (low) { slim(); slimmed = true; }
}

/* ---------- Açılış ---------- */
showBest();
(async () => {
  const agir = setTimeout(() => iz('internet yavaş, dosyalar iniyor'), 8000);
  try {
    await Promise.all([H.load((k) => { $('fillLoad').style.transform = `scaleX(${k})`; }), soon(document.fonts?.load('800 40px "Saira Condensed"').catch(() => {}), 1500)]);
    await soon(window.surumIlk, 3500); if (window.yenileniyor) await nap(8000); kuruldu = false; clearTimeout(agir);
    iz('sahne kuruluyor');
    await new Promise((f) => setTimeout(f, 30)); build();
    // Bütün nesneler bir kez sahneye girer ki oyun sırasında derleme takılması olmasın
    L.boxes = [{ kind: 'car', x: 2.6, z: 14, w: 1.7, h: 1.35, l: 3.6, amp: 0, hue: 1 }, { kind: 'cart', w: 1.3, h: 1.9, l: .8 }, { kind: 'cart', w: 1.3, h: 1.9, l: .8 }]; L.sheets = [{ x: -2.6, z: 17, w: 3.4, bot: 1.7, top: 3.4, hue: 0 }];
    SIM.plan(L.boxes.slice(1), SIM.rng(3)); setLevel(); people(0); W.aim({ swing: 1, x: 0, top: 2.72, len: 1.35, amp: 0, w: 1, ph: 0 }, 0, 0); W.smash(3, 0, 0); abi.g.visible = true; for (const p of folk) p.g.visible = true; gags.all((o) => { o.visible = true; }); const odd = [W.sira(), W.cop()]; scene.add(...odd); for (const o of W.places) o.visible = true; iz('son hazırlık'); await soon(comp.compile(), 3000); scene.remove(...odd); W.now = ''; W.place('sokak'); W.places[5].visible = W.places[6].visible = false; gags.clear(); for (const p of folk) p.g.visible = false; W.sweep(); abi.g.visible = false; iz(''); kuruldu = true; $('load').hidden = true; setTimeout(() => cv.classList.add('on'), 120); $('play').hidden = false; $('ek').hidden = $('modlar').hidden = false; requestAnimationFrame(frame); heat();
  } catch (e) { console.error(e); return fail(window.WebGL2RenderingContext ? 'Oyun açılamadı. Sayfayı yenile. (' + String(e?.message || e).slice(0, 90) + ')' : 'Bu oyun WebGL 2 ister. Tarayıcını güncelle ya da başka bir tarayıcıda aç.'); }
})();
