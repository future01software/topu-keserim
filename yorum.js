// Maçı dükkânın önünden anlatan berber ile çırağı. Ses yok, sözler altta yazı olarak çıkar.
// B: berber, C: çırak. Bir satır tek söz ya da karşılıklı iki söz olabilir.
export const KIM = { B: 'Berber', C: 'Çırak' };
const SOZ = {
  basla: ['C:Mahalle derbisi başlıyor!', 'B:Mahalle derbisi başlıyor!', 'B:Tıraşı yarım bıraktım, maça çıktım. Hadi bakalım!', ['B:Mahalle derbisi başlıyor!', 'C:Usta, içerideki adamın yüzü köpüklü kaldı.'], 'C:Usta sandalyeleri dizdim, çekirdek de tamam!', ['B:Bugün bu çocukta bir hâl var.', 'C:Annesi evden zor çıkarmış usta.']],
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
  bekle: ['B:Evladım sakalım uzadı, vur artık!', 'C:Usta bu topa dua mı okuyor?', ['B:Neyi bekliyor bu?', 'C:Otobüsü herhâlde usta.'], 'B:Sıradaki müşteri bile senden sabırsız.'],
  hazir: ['C:Bütün sokak perdenin arkasında.', 'B:Gerildi, baktı, burnunu çekti. Geliyor!', 'C:Usta nefesimi tuttum, çabuk vursun!', 'B:Bütün sokak perdenin arkasında.', ['B:Sence nereye atar?', 'C:Bizim vitrine atmasın da usta.']],
  laf: [['B:Bu ayağı ben keşfettim.', 'C:Usta geçen ay ona kaleye geç diyordun.'], ['C:Usta müşteri bekliyor.', 'B:Beklesin, saç kaçmıyor ya.'], 'B:Ben de topçuydum, sonra göbek çıktı.', ['B:Futbol akıl işidir.', 'C:Usta sen dün anahtarı buzdolabında buldun.'], 'C:Usta gol olursa zam istiyorum!'],
  okul: ['B:Okul bahçesi! Benim karne de burada kırıldı.', 'C:Usta zil çalarsa bunlar topu bırakıp kaçar.'],
  yagmur: ['B:Yağmur başladı, saçlar bozulacak ama maç durmaz!', 'C:Usta havluları içeri alayım mı?'],
  hali: ['B:Halı saha tuttuk, parayı kim verdi bilmiyoruz.', 'C:Usta projektörde kelin parlıyor!'],
  seride: ['B:Ayağı alıştı, tutana aşk olsun!', 'C:Usta bu çocuğu tarayalım, televizyona çıkacak!'],
  gol: ['B:Kaleci nerede, topu arıyor herhâlde!', 'C:Kaleci nerede, topu arıyor herhâlde!', 'B:Gol! Jiletten keskin!', 'C:Girdi usta, girdi! Havluyu fırlattım!', ['B:Nasıl vurdu ama!', 'C:Usta sen o an kapıya bakıyordun.'], 'B:Kaleciye bir kolonya tutun, kendine gelsin!', 'C:Usta sesim gitti, gol diyemiyorum!', ['C:Kaleci nerede usta?', 'B:Topu arıyor evladım, elleme.'], 'B:Bunu görüp de alkışlamayanın kulağını keserim!'],
  kose: ['B:Nasıl vurdu ama, top köşeye perde gibi oturdu!', 'C:Nasıl vurdu ama, top köşeye perde gibi oturdu!', 'B:Köşeye perde gibi astı!', 'C:Usta orada örümcek ağı vardı, temizlendi!', 'B:Milim milim taradı, köşeye yatırdı!'],
  altindan: ['B:Barajın altından geçti, paçalarını bile ıslatmadı!', 'C:Usta top paspasın altına saklanan anahtar gibi geçti!'],
  direkgol: ['B:Direğe selam verip içeri girdi!', 'C:Usta direk pas verdi, gördün mü?'],
  sert: ['B:Bu top değil, kombi patlaması!', 'C:Usta vitrin titredi, taraklar düştü!'],
  hedef: ['B:On ikiden vurdu, düğünde balonları buna patlattırın!', 'C:Usta tam ortasına, cetvelle çizsen olmaz!'],
  can: ['B:Bir hak geri geldi, bunu da müesseseden say!', 'C:Usta veresiye defterinden bir hak sildim!'],
  parmak: ['B:Kalecinin tırnağına değdi, manikür de bizden!', 'C:Usta eldiveni bir beden büyük olsa tutardı!'],
  seri: ['B:Yine attı! Çırak, kalecinin sandalyesini hazırla, ağlayacak.', 'C:Usta kaç oldu, parmağım yetmiyor!', 'B:Dur durak bilmiyor, cumartesi kuyruğu gibi!'],
  kaleci: ['B:Kaleci aldı! Bebek gibi de sarıldı.', 'C:Usta kaleci bugün kahvaltı etmiş belli!', ['B:Nasıl çıkardı onu?', 'C:Dün akşam bizim kapıda çalıştı usta.'], 'B:Kalecinin kucağına bıraktın, bir de bayram şekeri ver!'],
  barajda: ['B:Barajdan döndü, çocuğun fırçası bozuldu!', 'C:Usta ortadakinin göğsünde topun izi çıktı!', 'B:Et duvarı bu, matkapla girilmez!', ['C:Barajı görmedi mi usta?', 'B:Perçemi gözüne girmiş, gelsin alalım.']],
  direk: ['B:Direk! Az kaldı aynayı kırıyordum!', 'C:Usta direk hâlâ çınlıyor, komşu kapıyı açtı!', 'B:Bir tarak dişi kadar içeride olsa goldü!'],
  dis: ['B:Kale burada evladım, o taraf manav!', 'C:Usta top gitti, beni yollama, çok uzağa gitti!', ['B:Nereye attı onu?', 'C:Arka mahalleye usta, oralılar sevindi.'], 'B:Ayağına ayar lazım, vidası gevşemiş!', 'C:Usta top taksiye bindi, gidiyor!'],
  kil: ['B:Kıl payı! Kıldan ben anlarım, bu tam öyle!', 'C:Usta girdi sandım, boşuna sevindim!'],
  cam: ['B:Cam gitti! Ben görmedim, dükkândaydım.', ['C:Usta kaçalım mı?', 'B:Kaçma evladım, süpür.']],
  engel: ['B:Kaleden önce uğrayacak yeri varmış!', 'C:Usta orada olduğunu bir tek o görmedi!'],
  camasir: ['B:Çarşaf topu kaptı, mandal bile düşmedi!', 'C:Usta teyze camdan bakıyor, eğil eğil!'],
  yavas: ['B:Top yolda durdu, dinleniyor herhâlde.', 'C:Usta ben süpürgeyle daha hızlı iterim!'],
  yine: ['B:Yine olmadı. Otur, bir tıraş ol, kafan dağılsın.', 'C:Usta buna bir şey söyleme, kulakları kızardı.', ['C:Usta bu iş olacak mı?', 'B:Olur evladım. Saç da bir günde uzamıyor.']],
  bozuldu: ['B:Güzel gidiyordu, makas kaydı!', 'C:Usta ben uğur getiriyordum, tuvalete gittim diye oldu!'],
};
const son = [];
// Uygun ilk durumdan, son otuz sözde geçmemiş bir satır seçer. kisa: yalnız tek söz. sesli(kim, söz): kaydı var mı; kaydı olanlar öne alınır
export function soz(durumlar, kisa = false, sesli = () => false) {
  for (const k of durumlar) {
    const l = (SOZ[k] || []).filter((s) => !son.includes(s) && !(kisa && Array.isArray(s))); if (!l.length) continue;
    const k2 = l.filter((s) => [s].flat().some((t) => sesli(KIM[t[0]], t.slice(2)))), h = k2.length && Math.random() < .6 ? k2 : l, s = h[Math.floor(Math.random() * h.length)]; son.push(s); if (son.length > 30) son.shift(); return [s].flat().map((t) => [KIM[t[0]], t.slice(2)]);
  } return null;
}
