// Puan sıralaması. Sunucuya yalnız takma ad, puan ve bu tarayıcıda üretilen rastgele bir numara gider.
// Numara aynı kişinin puanı iki kez görünmesin diyedir; oyuncu ad yazmadan hiçbir şey gönderilmez.
// Anahtar herkese açık türdendir: tablolar kapalıdır, yalnız sunucu/kurulum.sql içindeki iki işlev çağrılır.
const U = 'https://slgfoifofjnuolabkvnm.supabase.co/rest/v1/rpc/', K = 'sb_publishable_lJZ_Ay0nmbZmmCt4VeyQhA_kDnIm4aD', YER = 'falso.sira';
let ben = { id: '', ad: '', gitti: {} };
try { ben = { ...ben, ...JSON.parse(localStorage.getItem(YER) || '{}') }; } catch { /* depolama kapalı */ }
const sakla = () => { try { localStorage.setItem(YER, JSON.stringify(ben)); } catch { /* depolama kapalı */ } };
const kimlik = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return [...b].map((v) => v.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); };
async function cagir(ad, veri) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch(U + ad, { method: 'POST', headers: { apikey: K, 'content-type': 'application/json' }, body: JSON.stringify(veri), signal: c.signal, referrerPolicy: 'no-referrer' }); if (!r.ok) { const e = Error('sunucu ' + r.status); e.kod = r.status; e.neden = (await r.json().catch(() => ({}))).message || ''; throw e; } return r.status === 204 ? null : await r.json(); } finally { clearTimeout(t); }
}
// Liste adları menüdeki oyunlarla aynıdır; ACIK hangi oyunun sayıldığını söyler
export const TUR = { tek: 'Normal oyun', gun: 'Günün maçı', sure: '2 dakika' };
export const ACIK = { tek: 'Oyna düğmesi: 3 hakla, bitene kadar. En iyi puanlar.', gun: 'Herkese aynı 10 atış. Liste her gün sıfırlanır.', sure: 'Süreye karşı: 2 dakikada en çok puan.' };
export const temiz = (s) => s.replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜâîûêÂÎÛÊ ._-]/g, '').replace(/^\s+/, '').replace(/\s{2,}/g, ' ').slice(0, 14);
export const adim = () => ben.ad;
// Nick'i sunucudan alır. Yanıt: tamam, dolu (başkasında), yasak (küfür, aile kelimesi) ya da kisa
export async function adKoy(ad) {
  const v = temiz(ad).trim(); if (!ben.id) { ben.id = kimlik(); sakla(); }
  const s = await cagir('ad_al', { p_kimlik: ben.id, p_ad: v }).catch((e) => { if (e.kod === 404) return 'tamam'; throw e; }); // 404: sunucuda işlev henüz kurulmamış
  if (s === 'tamam') { ben.ad = v; sakla(); } return s;
}
let kuyruk = Promise.resolve();
// Daha gitmemiş en iyi puanları yollar. en: { gun: [gün, puan], sure: [0, puan], tek: [0, puan] }
export function yolla(en) {
  return kuyruk = kuyruk.catch(() => {}).then(async () => {
    if (!ben.ad) return;
    for (const [tur, [gun, puan]] of Object.entries(en)) { const iz = gun + ':' + puan; if (!puan || ben.gitti[tur] === iz) continue; try { await cagir('puan_yaz', { p_kimlik: ben.id, p_ad: ben.ad, p_tur: tur, p_gun: gun, p_puan: puan }); } catch (e) { if (/^ad /.test(e.neden)) { ben.ad = ''; sakla(); return; } if (e.kod !== 400) throw e; } ben.gitti[tur] = iz; sakla(); }
  });
}
export const oku = (tur, gun) => cagir('siralama', { p_kimlik: ben.id || null, p_tur: tur, p_gun: gun });
