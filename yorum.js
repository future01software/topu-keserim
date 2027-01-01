// Maçı dükkânın önünden anlatan berber ile çırağı. Ses yok, sözler altta yazı olarak çıkar.
// B: berber, C: çırak, A: arkadaş, T: teyze, S: saha spikeri, D: balkondaki dede. Bir satır tek söz ya da karşılıklı iki söz olabilir.
export const KIM = { B: 'Berber', C: 'Çırak', A: 'Arkadaş', T: 'Teyze', S: 'Spiker', D: 'Dede' };
// Spiker yalnız semt sahasında, dede yalnız evlerin olduğu yerlerde konuşur
const YERI = { S: ['semt'], D: ['sokak', 'yagmur', 'okul'] };
const SOZ = {
  basla: ['C:Mahalle derbisi başlıyor!', 'B:Mahalle derbisi başlıyor!', 'B:Tıraşı yarım bıraktım, maça çıktım. Hadi bakalım!', ['B:Mahalle derbisi başlıyor!', 'C:Usta, içerideki adamın yüzü köpüklü kaldı.'], 'C:Usta sandalyeleri dizdim, çekirdek de tamam!', ['B:Bugün bu çocukta bir hâl var.', 'C:Annesi evden zor çıkarmış usta.'], 'D:Evladım, bizim zamanımızda top bezdendi!'],
  sure: ['B:İki dakikan var, saçın yanı bile alınmaz!', 'C:Usta kronometreyi açtım, koş koş!'],
  onluk: ['B:On atış, tek defter. Hesabı ben tutuyorum!', ['B:Aynı atışlar herkese, bahane yok.', 'C:Yazdım usta, kalem bende.']],
  baraj: ['B:Baraj değil, bayram namazı safı!', ['B:Bunlar omuz omuza vermiş.', 'C:Birinin dişi ağrıyor herhâlde, yüzünü tutuyor.'], 'C:Usta ortadaki dün bizde saçını kazıttı, üşüyor.', 'B:Hepsinin aklı evdeki yemekte!'],
  uzak: ['B:Oradan mı? Postayla yolla daha iyi!', 'C:Usta kale görünmüyor, gözlüğü getireyim mi?', ['B:Bu mesafeden ben selam bile vermem.', 'C:Sen kapıdan da vermiyorsun usta.']],
  yakin: ['B:Bunu kaçıranın saçını üç numaraya vururum!', 'C:Usta buradan ben de atarım, vallahi atarım!', 'B:Burnunun dibinde kale, üfle girsin.'],
  yan: ['B:Köşe başından vuracak, tıraş gibi ince iş!', 'C:Usta buradan kalenin yarısı görünüyor, öbür yarısı nerede?'],
  ruzgar: ['B:Poyraz bastırdı, fönü kapatın!', 'C:Usta tabela uçtu, dükkânın adı kalmadı!'],
  lastik: ['B:Lastiğin içinden geçiren bir ay bedava tıraş!', 'C:Usta o bizim kamyonetin lastiği değil mi?'],
  altin: ['B:Top altın! Bileziği bozduran kim?', 'C:Usta bu girerse dükkânın kirası çıkar!'],
  abi: ['B:Abi geçti kaleye. Çocuğun hatırını sormayın.', ['C:Usta abi gelmiş!', 'B:Sus, ona ense tıraşı bedava.']],
  son: ['B:Son hak! Usturayı bıraktım, elim titriyor.', ['B:Bu da kaçarsa herkes evine.', 'C:Ben gözümü kapadım usta, sen söylersin.']],
  bekle: ['B:Evladım sakalım uzadı, vur artık!', 'C:Usta bu topa dua mı okuyor?', ['B:Neyi bekliyor bu?', 'C:Otobüsü herhâlde usta.'], 'B:Sıradaki müşteri bile senden sabırsız.', 'D:Vur artık evladım, çayım soğudu.'],
  hazir: ['C:Bütün sokak perdenin arkasında.', 'B:Gerildi, baktı, burnunu çekti. Geliyor!', 'C:Usta nefesimi tuttum, çabuk vursun!', 'B:Bütün sokak perdenin arkasında.', ['B:Sence nereye atar?', 'C:Bizim vitrine atmasın da usta.'], 'S:Topun başına geçiyor, tribünler ayakta!', 'D:Vur artık evladım, çayım soğudu.'],
  laf: [['B:Bu ayağı ben keşfettim.', 'C:Usta geçen ay ona kaleye geç diyordun.'], ['C:Usta müşteri bekliyor.', 'B:Beklesin, saç kaçmıyor ya.'], 'B:Ben de topçuydum, sonra göbek çıktı.', ['B:Futbol akıl işidir.', 'C:Usta sen dün anahtarı buzdolabında buldun.'], 'C:Usta gol olursa zam istiyorum!', 'D:Evladım, bizim zamanımızda top bezdendi!'],
  okul: ['B:Okul bahçesi! Benim karne de burada kırıldı.', 'C:Usta zil çalarsa bunlar topu bırakıp kaçar.'],
  yagmur: ['B:Yağmur başladı, saçlar bozulacak ama maç durmaz!', 'C:Usta havluları içeri alayım mı?'],
  hali: ['B:Halı saha tuttuk, parayı kim verdi bilmiyoruz.', 'C:Usta projektörde kelin parlıyor!'],
  seride: ['B:Ayağı alıştı, tutana aşk olsun!', 'C:Usta bu çocuğu tarayalım, televizyona çıkacak!'],
  gol: ['B:Kaleci nerede, topu arıyor herhâlde!', 'C:Kaleci nerede, topu arıyor herhâlde!', 'B:Gol! Jiletten keskin!', 'C:Girdi usta, girdi! Havluyu fırlattım!', ['B:Nasıl vurdu ama!', 'C:Usta sen o an kapıya bakıyordun.'], 'B:Kaleciye bir kolonya tutun, kendine gelsin!', 'C:Usta sesim gitti, gol diyemiyorum!', ['C:Kaleci nerede usta?', 'B:Topu arıyor evladım, elleme.'], 'B:Bunu görüp de alkışlamayanın kulağını keserim!', 'D:Ben bu golü terlikle atardım.', 'D:Aferin evladım, tam benim gençliğim!'],
  kose: ['B:Nasıl vurdu ama, top köşeye perde gibi oturdu!', 'C:Nasıl vurdu ama, top köşeye perde gibi oturdu!', 'B:Köşeye perde gibi astı!', 'C:Usta orada örümcek ağı vardı, temizlendi!', 'B:Milim milim taradı, köşeye yatırdı!'],
  altindan: ['B:Barajın altından geçti, paçalarını bile ıslatmadı!', 'C:Usta top paspasın altına saklanan anahtar gibi geçti!', 'B:Barajın altı kiralıkmış, top taşındı!'],
  direkgol: ['B:Direğe selam verip içeri girdi!', 'C:Usta direk pas verdi, gördün mü?', 'B:Direk bile gol istedi!'],
  sert: ['B:Bu top değil, kombi patlaması!', 'C:Usta vitrin titredi, taraklar düştü!', 'D:Yavaş vurun, o duvar benden yaşlı!'],
  hedef: ['B:On ikiden vurdu, düğünde balonları buna patlattırın!', 'C:Usta tam ortasına, cetvelle çizsen olmaz!', 'C:Usta hedefi vurdu, bize de bir oyuncak düşer mi?'],
  can: ['B:Bir hak geri geldi, bunu da müesseseden say!', 'C:Usta veresiye defterinden bir hak sildim!'],
  parmak: ['B:Kalecinin tırnağına değdi, manikür de bizden!', 'C:Usta eldiveni bir beden büyük olsa tutardı!'],
  seri: ['B:Yine attı! Çırak, kalecinin sandalyesini hazırla, ağlayacak.', 'C:Usta kaç oldu, parmağım yetmiyor!', 'B:Dur durak bilmiyor, cumartesi kuyruğu gibi!', 'C:Usta kaleciye mendil götüreyim mi?'],
  kaleci: ['B:Kaleci aldı! Bebek gibi de sarıldı.', 'C:Usta kaleci bugün kahvaltı etmiş belli!', ['B:Nasıl çıkardı onu?', 'C:Dün akşam bizim kapıda çalıştı usta.'], 'B:Kalecinin kucağına bıraktın, bir de bayram şekeri ver!', 'B:Kaleci topu aldı, fişini de kesti!', 'C:Usta kaleci topu eve götürüyor!', ['C:Usta kaleci nasıl bildi orayı?', 'B:Sen vurmadan gözünle söyledin evladım.'], 'B:Bugün kalecinin eli uzun, kolu kısa kazak giymiş!', 'C:Usta top eldivene yapıştı, sökemiyor!', 'S:Kaleci kurtardı, alkışlar kaleciye!'],
  barajda: ['B:Barajdan döndü, çocuğun fırçası bozuldu!', 'C:Usta ortadakinin göğsünde topun izi çıktı!', 'B:Et duvarı bu, matkapla girilmez!', ['C:Barajı görmedi mi usta?', 'B:Perçemi gözüne girmiş, gelsin alalım.'], 'C:Usta baraj topu yedi, doymadı!', 'B:Barajdakiler sigortalı değil evladım, yavaş!'],
  direk: ['B:Direk! Az kaldı aynayı kırıyordum!', 'C:Usta direk hâlâ çınlıyor, komşu kapıyı açtı!', 'B:Bir tarak dişi kadar içeride olsa goldü!'],
  dis: ['B:Kale burada evladım, o taraf manav!', 'C:Usta top gitti, beni yollama, çok uzağa gitti!', ['B:Nereye attı onu?', 'C:Arka mahalleye usta, oralılar sevindi.'], 'B:Ayağına ayar lazım, vidası gevşemiş!', 'C:Usta top taksiye bindi, gidiyor!', 'B:O top bu gece yıldızlara karıştı!', 'S:Top dışarıda, tribünden bir ah sesi!', 'D:Edebiyatta buna hüsran denir evladım.', 'D:Yavaş vurun, o duvar benden yaşlı!'],
  kil: ['B:Kıl payı! Kıldan ben anlarım, bu tam öyle!', 'C:Usta girdi sandım, boşuna sevindim!', 'B:Topla kale arasına bir saç teli girdi!', 'C:Usta kale azıcık şişman olsa girecekti!'],
  cam: ['B:Cam gitti! Ben görmedim, dükkândaydım.', ['C:Usta kaçalım mı?', 'B:Kaçma evladım, süpür.']],
  engel: ['B:Kaleden önce uğrayacak yeri varmış!', 'C:Usta orada olduğunu bir tek o görmedi!'],
  camasir: ['B:Çarşaf topu kaptı, mandal bile düşmedi!', 'C:Usta teyze camdan bakıyor, eğil eğil!'],
  yavas: ['B:Top yolda durdu, dinleniyor herhâlde.', 'C:Usta ben süpürgeyle daha hızlı iterim!', 'C:Usta topu salyangoz geçti!'],
  yine: ['B:Yine olmadı. Otur, bir tıraş ol, kafan dağılsın.', 'C:Usta buna bir şey söyleme, kulakları kızardı.', ['C:Usta bu iş olacak mı?', 'B:Olur evladım. Saç da bir günde uzamıyor.'], 'D:Edebiyatta buna hüsran denir evladım.'],
  // Gol, penaltı, 3 Şut, semt sahası ve oyun sonu
  golu: ['B:Goool! Goool! Dükkânın camları titredi!', 'C:Goool! Usta gol, usta gool!', 'A:Gooool! Ağları yırttın be!', 'S:Gooool! Gol, gol, gol!', 'D:Gözlüğümü getirin, tarih yazılıyor!'],
  semt: ['B:Semt sahasına geldik, çim görmüş berber gibi oldum!', 'C:Usta burası çok büyük, ben kayboldum!', 'T:Sahaya gidin demiştim, şükür gitmişsiniz!', 'S:Semt sahasına hoş geldiniz sayın seyirciler!'],
  penalti: ['B:Penaltı! Kaleciyle baş başa, arada bir ben fazlayım.', 'C:Usta penaltı! Bakamıyorum, parmak aramdan bakıyorum!', 'C:Usta kaleci bir sağa bir sola, başım döndü!', 'B:On bir metre. Benim dükkân bile daha uzun!'],
  penkacti: ['B:Penaltı kaçar mı evladım? Ben olsam ben de kaçırırdım, belli etmezdim.', 'A:Penaltıyı bana bırakacaktın!'],
  frikik: ['B:Frikik! Baraj kuruldu, herkes önünü tutsun!', 'C:Baraja beni de koyacaklardı usta, önlüğümü bahane ettim.'],
  uc: ['B:Üç şut, dört kişi, tek kupa. Kupa dediğim de çay bardağı!', 'S:Üç şutluk büyük yarışma başlıyor!'],
  uzatma: ['B:Uzatmaya kaldı! Kaçıran eve, atan berbere!', 'C:Berabere usta! Çekirdek bitti, maç bitmedi!', 'S:Eşitlik bozulmadı, penaltılara gidiyoruz!'],
  uzkacti: ['A:Uzatmada kaçırılır mı be kardeşim?'],
  kazandi: ['B:Kazandı! Koltuğa oturtun, bugünkü tıraş benden!', 'C:Kazandık usta! Ben de oynamış sayılırım, değil mi?', 'A:Kupa bizim, gazozlar sizden!', 'S:Ve kupanın sahibi belli oldu!'],
  kaybetti: ['B:Kaybettin ama saçın güzel, ona bak.', 'C:Kaybettik usta. Dükkânı ben süpürürüm, üzülme.'],
  rekor: ['B:Yeni rekor! Aynanın kenarına yazıyorum!', 'C:Rekor kırdı usta! Süpürgeyle tören yapayım mı?'],
  bitti: ['B:Bugünlük bu kadar, kepenkleri indiriyorum.'],
  uctu: ['B:Kaleci uçtu, pelerini eksik!', 'C:Usta kaleci yere yattı, kalkmıyor, yastık ister mi?', 'A:Kaleci uçtu ama top daha hızlıydı!', 'D:Bu kaleci, emekli maaşından bile yavaş!'],
  erken: ['B:Erken vurdun evladım, daha köpük sürmedim!'],
  gec: ['B:Geç kaldın, top bayrama gitti!'],
  sevinc: ['B:Bu nasıl sevinç? Ense kökümde soğuk ter!', 'C:Usta ne yapıyor bu? Dans mı, kramp mı?'],
  geliyor: ['C:Top yuvarlanıyor, geliyor, geliyor! Vur, vur!'],
  bosa: ['C:Usta topa değil havaya vurdu, hava da boş çıktı!'],
  file: ['C:Filenin sesini duydun mu usta? Saç kesilir gibi geldi!'],
  sira: ['A:Sıra bende, iyi izle de öğren!'],
  semtgol: ['A:Semt sahası bizden sorulur!'],
  ucte: ['A:Üçte üç yaptın, helal olsun sana!'],
  aksam: ['T:Hava karardı, hâlâ mı top?'],
  ter: ['T:Terli terli su içmeyin, karışmam bak!'],
  borek: ['T:Kazanan gelsin, börek çıktı fırından!'],
  bozuldu: ['B:Güzel gidiyordu, makas kaydı!', 'C:Usta ben uğur getiriyordum, tuvalete gittim diye oldu!'],
};
// Hangi söz ne zaman söylendi. Sayaç her söz istendiğinde ilerler, kimse konuşmasa da; böylece sözler zamanla yeniden açılır.
// Telefonda saklanır ki oyun yeniden açılınca da aynı sözlerle başlamasın
let an = { n: 0, s: {} }; try { const a = JSON.parse(localStorage.getItem('falso.sozler')); if (a && a.n >= 0 && a.s && typeof a.s === 'object') an = a; } catch { /* depolama kapalı */ }
const ad = (s) => [s].flat().map((t) => t.replace(/^[BCATSD]:/, '')).join('|');
export const anlat = (s) => { an.s[ad(s)] = ++an.n; try { localStorage.setItem('falso.sozler', JSON.stringify(an)); } catch { /* depolama kapalı */ } };
// Söz son n istekte söylenmediyse doğru
export const taze = (s, n) => { const k = an.s[ad(s)]; return k === undefined || an.n - k >= n; };
// Listeden son n istekte söylenmemiş birini seçer ve hatırlar; hepsi yeni söylendiyse null döner, yani susulur
export function secim(l, n, f = (q) => q) { an.n++; const t = l.filter((q) => taze(f(q), n)); if (!t.length) return null; const q = t[Math.floor(Math.random() * t.length)]; anlat(f(q)); return q; }
// Uygun ilk durumdan, son kırk beş istekte söylenmemiş bir satır seçer. kisa: yalnız tek söz. sesli(kim, söz): kaydı var mı; kaydı olanlar öne alınır
export function soz(durumlar, kisa = false, sesli = () => false, yer = 'sokak') {
  an.n++; for (const k of durumlar) {
    const l = (SOZ[k] || []).filter((s) => (YERI[s[0]]?.includes(yer) ?? true) && taze(s, 45) && !(kisa && Array.isArray(s))); if (!l.length) continue;
    const k2 = l.filter((s) => [s].flat().some((t) => sesli(KIM[t[0]], t.slice(2)))), h = k2.length && Math.random() < .6 ? k2 : l, s = h[Math.floor(Math.random() * h.length)]; anlat(s); return [s].flat().map((t) => [KIM[t[0]], t.slice(2)]);
  } return null;
}
