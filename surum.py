"""Sürüm damgası: kod ya da model değişince çalıştırılır (python3 surum.py), sonra commit edilir.
Kodun özetini surum.txt'ye ve index.html'e yazar. Açık sayfalar surum.txt'ye bakıp kendini yeniler;
modüllerin adresine de eklendiği için yeni sayfa eski dosyayla karışmaz."""
import glob, hashlib, re

s = open('index.html', encoding='utf8').read()
eski = re.search(r'<meta name="surum" content="(\w+)">', s).group(1)
bos = s.replace(eski, 'SURUM')
# Modellerin adresi kendi özetini taşır: yalnız model değişince yeniden iner
bos = re.sub(r'(assets/\w+\.glb)\?v=\w+', lambda m: m[1] + '?v=' + hashlib.sha256(open(m[1], 'rb').read()).hexdigest()[:9], bos)
h = hashlib.sha256(bos.encode())
for f in sorted(glob.glob('*.js')):
    h.update(open(f, 'rb').read())
for f in sorted(glob.glob('assets/*') + glob.glob('ses/*')):
    h.update(open(f, 'rb').read())
yeni = 's' + h.hexdigest()[:9]
open('index.html', 'w', encoding='utf8').write(bos.replace('SURUM', yeni))
open('surum.txt', 'w').write(yeni + '\n')
print(eski, '->', yeni)
