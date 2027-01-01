// Şifreli oda: iki telefon Supabase'in canlı kanalında buluşur. Veritabanına hiçbir şey yazılmaz.
// Durum tabanlıdır: iki taraf da durumunu (hal) düzenli yollar, eksik kalan vuruş yeniden gönderilir;
// böylece kaybolan ileti ya da kısa kopma maçı bozmaz. Kuran başkandır (b), giren misafir (m).
import { temiz } from './sira.js';
const U = 'wss://slgfoifofjnuolabkvnm.supabase.co/realtime/v1/websocket?apikey=sb_publishable_lJZ_Ay0nmbZmmCt4VeyQhA_kDnIm4aD&vsn=1.0.0';
export const KOPUK = 6000, TERK = 30000;
// faz: yok, ara (kapı çalınıyor), lobi, mac, son
export const oda = { faz: 'yok', kod: '', rol: '', rakip: null, mac: 0, seed: 0, atis: [], bagli: false, sessiz: 0, sut: null, dal: null, yer: null, hazir: -1 };
// Atış iki adımdır: vuran şutu (sut) yollar, kaleci uçuşunu (dal) ve kesin sonucu (v) geri yollar
let sutum = null, sonSut = 0, hazirim = -1;
let w = null, id = '', karsi = '', ben = null, haber = () => {}, ref = 0, saat = 0, sonSes = 0, sonHal = 0, sonNabiz = 0, sonTik = 0, kuruldu = 0, gizli = 0, terk = 0;
const rasgele = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n, konu = () => 'realtime:oda-' + oda.kod;
export const dinle = (f) => { haber = f; };
const yaz = (event, payload, topic = konu()) => { if (w?.readyState === 1) w.send(JSON.stringify({ topic, event, payload, ref: String(++ref), join_ref: '1' })); };
const yolla = (event, payload) => { if (oda.bagli) yaz('broadcast', { type: 'broadcast', event, payload: { id, ...payload } }); };
const hal = (ek) => { sonHal = Date.now(); yolla('hal', { r: oda.rol, m: karsi, p: ben, mac: oda.mac, seed: oda.seed, n: oda.atis.length, hz: hazirim, terk, ...ek }); };
function bagla() {
  const s = w = new WebSocket(U); oda.bagli = false;
  s.onopen = () => { if (s === w) yaz('phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: false } }); };
  s.onmessage = (e) => {
    if (s !== w) return; let d; try { d = JSON.parse(e.data); } catch { return; }
    if (d.event === 'phx_reply' && !oda.bagli && d.topic === konu()) { if (d.payload?.status !== 'ok') return bitir('baglanti'); oda.bagli = true; hal(); return; }
    if (d.event === 'phx_error' || d.event === 'phx_close') return s.close();
    if (d.event === 'broadcast' && d.payload?.payload) try { al(d.payload.event, d.payload.payload); } catch (x) { console.error(x); }
  };
  s.onclose = () => { if (s !== w) return; oda.bagli = false; setTimeout(() => { if (s === w && oda.faz !== 'yok') bagla(); }, 1200); };
}
function bosalt() { const s = w; w = null; oda.bagli = false; if (s) setTimeout(() => s.close(), 200); }
function bitir(neden) { clearInterval(saat); bosalt(); oda.faz = 'yok'; oda.rakip = null; karsi = ''; haber('kapandi', neden); }
const tam = (v, enz) => Number.isInteger(v) && v >= 0 && v <= enz ? v : 0;
const kisi = (p) => ({ ad: temiz(String(p?.ad || '')).trim() || 'Rakip', ust: tam(p?.ust, 9), alt: tam(p?.alt, 9), ayak: tam(p?.ayak, 9), sac: tam(p?.sac, 9), renk: tam(p?.renk, 9), kar: tam(p?.kar, 9), top: String(p?.top || 'deri'), surum: String(p?.surum || '') });
function al(tur, m) {
  if (m.id === id || oda.faz === 'yok') return;
  if (tur === 'sut' || tur === 'dal') { if (m.id === karsi && m.mac === oda.mac && oda.faz === 'mac') { sonSes = Date.now(); if (oda[tur]?.k !== m.k) { oda[tur] = m; haber(tur); } } return; }
  if (tur === 'yer') { if (m.id === karsi && m.mac === oda.mac) oda.yer = m; return; }
  if (tur === 'hz') { if (m.id === karsi && m.mac === oda.mac && m.k > oda.hazir) { oda.hazir = m.k; haber('hazir'); } return; }
  if (tur === 'v') { if (m.id === karsi && m.mac === oda.mac && m.k === oda.atis.length && oda.faz === 'mac') { sonSes = Date.now(); oda.atis.push(m); haber('vurus'); } return; }
  if (oda.rol === 'b') {
    // Aynı şifreyle daha eski bir oda varsa yeni açılan başka şifre alır
    if (m.r === 'b') { if (!karsi && Date.now() - kuruldu < 2500) { bosalt(); oda.kod = yeniKod(); kuruldu = Date.now(); bagla(); haber('lobi'); } return; }
    if (!karsi && !m.cik && (oda.faz === 'lobi' || oda.faz === 'son')) { karsi = m.id; oda.rakip = kisi(m.p); sonSes = Date.now(); hal(); return haber('geldi'); }
  } else {
    if (m.r !== 'b' || karsi && m.id !== karsi) return;
    if (oda.faz === 'ara') { if (m.cik) return; if (m.m && m.m !== id) return bitir('dolu'); if (!m.m) return hal(); karsi = m.id; oda.rakip = kisi(m.p); oda.mac = m.mac; oda.faz = 'lobi'; haber('girdin'); }
  }
  if (m.id !== karsi) return; sonSes = Date.now(); oda.sessiz = 0;
  if (m.cik) return ayrildi(); if (oda.faz !== 'mac') oda.rakip = kisi(m.p);
  if (oda.rol === 'm' && m.mac > oda.mac) { oda.mac = m.mac; oda.seed = tam(m.seed, 1e6); sifir(); oda.faz = 'mac'; terk = 0; hal(); return haber('basla'); }
  if (m.mac !== oda.mac) return; if (Number.isInteger(m.hz) && m.hz > oda.hazir) { oda.hazir = m.hz; haber('hazir'); } if (m.terk === oda.mac && oda.faz === 'mac') { oda.faz = 'son'; return haber('kaybettin'); }
  for (let k = tam(m.n, 1e3); k < oda.atis.length; k++) if (oda.atis[k].id === id) yolla('v', oda.atis[k]);
}
function sifir() { oda.atis = []; oda.sut = oda.dal = oda.yer = sutum = null; oda.hazir = hazirim = -1; }
function ayrildi() { const f = oda.faz; if (oda.rol === 'b') { karsi = ''; oda.rakip = null; if (f !== 'mac') { oda.faz = 'lobi'; return haber('gitti'); } oda.faz = 'son'; return haber('kazandin', 'cikti'); } if (f === 'mac') { oda.faz = 'son'; haber('kazandin', 'cikti'); } bitir('baskan'); }
function tik() {
  const t = Date.now(), ara = t - sonTik; sonTik = t; if (document.hidden) gizli ||= t; else gizli = 0;
  // Telefon uyuduysa bağlantı ölmüştür: yeniden bağlanır, bu sürede rakip suçlu sayılmaz
  if (ara > 5000) { sonSes = t; const s = w; if (s && oda.faz !== 'yok') { bagla(); s.close(); } }
  if (t - sonNabiz > 20000) { sonNabiz = t; yaz('heartbeat', {}, 'phoenix'); }
  if (t - sonHal > 1400 && !(gizli && t - gizli > TERK)) hal();
  if (sutum && oda.atis.length <= sutum.k && t - sonSut > 700) { sonSut = t; yolla('sut', sutum); }
  oda.sessiz = karsi ? t - sonSes : 0;
  if (oda.faz === 'ara' && t - kuruldu > 9000) return bitir(oda.bagli ? 'bulunamadi' : 'baglanti');
  if (oda.faz === 'mac' && oda.sessiz > TERK) { oda.faz = 'son'; if (!oda.bagli) return bitir('koptun'); terk = oda.mac; hal(); return haber('kazandin', 'koptu'); }
  if ((oda.faz === 'lobi' || oda.faz === 'son') && karsi && oda.sessiz > 12000) { if (oda.rol === 'm') return bitir('baskan'); karsi = ''; oda.rakip = null; oda.faz = 'lobi'; return haber('gitti'); }
  haber('tik');
}
const yeniKod = () => String(1000 + rasgele(9000));
function kur(rol, kod, kim) { cik(); id = rasgele(4e9).toString(36) + rasgele(4e9).toString(36); ben = kim; karsi = ''; terk = 0; Object.assign(oda, { faz: rol === 'b' ? 'lobi' : 'ara', kod, rol, rakip: null, mac: 0, seed: 0, atis: [], sessiz: 0 }); kuruldu = sonTik = sonNabiz = Date.now(); sonHal = 0; bagla(); clearInterval(saat); saat = setInterval(tik, 500); }
export const ac = (kim) => kur('b', yeniKod(), kim);
export const gir = (kod, kim) => kur('m', kod, kim);
export const kimim = (kim) => { ben = kim; };
export function cik() { if (oda.faz === 'yok') return; hal({ cik: true }); clearInterval(saat); bosalt(); oda.faz = 'yok'; oda.rakip = null; karsi = ''; }
// Yalnız başkan başlatır. Her maçta ilk vuran değişir
export function baslat() { if (oda.rol !== 'b' || !karsi || oda.faz === 'mac') return false; oda.mac++; oda.seed = 1 + rasgele(1e6 - 1); sifir(); oda.faz = 'mac'; terk = 0; sonSes = Date.now(); hal(); haber('basla'); return true; }
export function vur(v) { const m = { id, mac: oda.mac, k: oda.atis.length, ...v }; oda.atis.push(m); yolla('v', m); }
export function sut(k, v) { sutum = { mac: oda.mac, k, ...v }; sonSut = Date.now(); yolla('sut', sutum); }
export const dal = (k, v) => yolla('dal', { mac: oda.mac, k, ...v });
// Kaleci çizgide yürürken bulunduğu yer
export const yer = (k, x) => yolla('yer', { mac: oda.mac, k, x });
// Sıradaki atış için sahada yerini aldı
export function hazir(k) { hazirim = k; yolla('hz', { mac: oda.mac, k }); }
export const macBitti = () => { if (oda.faz === 'mac') oda.faz = 'son'; };
addEventListener('pagehide', () => { if (oda.faz !== 'yok') hal({ cik: true }); });
