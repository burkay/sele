# Test alanı: test/ klasörü oyunun tam kopyasıdır, https://burkay.github.io/sele/test/ adresinde açılır.
#   python3 tools/test.py hazirla   canlı dosyaları test/ içine kopyalar (test/ içindeki bekleyen değişiklikler silinir)
#   python3 tools/test.py yayinla   test/ içindekini canlıya (depo köküne) kopyalar; yalnızca Burkay onaylayınca
# İki kopya arasındaki tek fark aşağıdaki ayrı ayrı yazılmış başlık, etiket ve kayıt parçalarıdır.
import os,re,shutil,subprocess,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));T=os.path.join(R,'test')
PARCA=('index.html','manifest.webmanifest','css','js','tex','audio','icons')
EK='''<!-- TEST -->
<meta name="robots" content="noindex">
<script>
  // Test sayfası canlı oyunla aynı tarayıcı kaydını paylaşır: anahtarların başına "test." koy, ilerleme karışmasın
  ['getItem', 'setItem', 'removeItem'].forEach(function (f) {
    var o = Storage.prototype[f];
    Storage.prototype[f] = function (k) { arguments[0] = 'test.' + k; return o.apply(this, arguments); };
  });
  document.addEventListener('DOMContentLoaded', function () {
    var d = document.createElement('div'), s = document.querySelector('script[src*="main.js"]');
    d.id = 'testTag'; d.textContent = 'TEST v' + s.src.split('v=')[1];
    d.style.cssText = 'position:fixed;left:50%;top:max(6px,env(safe-area-inset-top));transform:translateX(-50%);z-index:999;pointer-events:none;background:#e0762c;color:#fff;font:700 12px/1 system-ui,sans-serif;padding:5px 9px;border-radius:9px';
    document.body.appendChild(d);
  });
</script>
<!-- /TEST -->
'''
def oku(p): return open(p,encoding='utf-8',newline='').read()
def yaz(p,s): open(p,'w',encoding='utf-8',newline='').write(s)
def degis(s,a,b):
    if s.count(a)!=1: sys.exit('Beklenen parça tam bir kez bulunamadı: '+a)
    return s.replace(a,b)
FARK=(('index.html','<title>Sele</title>','<title>Sele TEST</title>'),
      ('index.html','web-app-title" content="Sele"','web-app-title" content="Sele TEST"'),
      ('manifest.webmanifest','"name": "Sele"','"name": "Sele TEST"'),
      ('manifest.webmanifest','"short_name": "Sele"','"short_name": "Sele TEST"'))
def kopyala(a,b):
    for p in PARCA:
        x,y=os.path.join(a,p),os.path.join(b,p)
        if os.path.isdir(x):
            # offline.js yalnızca dosyaya çift tıklayınca gerekir, test kopyasında yok
            koru=os.path.join(y,'offline.js');eski=open(koru,'rb').read() if b==R and os.path.exists(koru) else None
            shutil.rmtree(y,ignore_errors=True);shutil.copytree(x,y,ignore=shutil.ignore_patterns('offline.js'))
            if eski: open(koru,'wb').write(eski)
        else: os.makedirs(b,exist_ok=True);shutil.copyfile(x,y)
def hazirla():
    kopyala(R,T)
    for f,a,b in FARK: p=os.path.join(T,f);yaz(p,degis(oku(p),a,b))
    p=os.path.join(T,'index.html');yaz(p,degis(oku(p),'<link rel="stylesheet"',EK+'<link rel="stylesheet"'))
def yayinla():
    i=oku(os.path.join(T,'index.html'));m=oku(os.path.join(T,'manifest.webmanifest'))
    s,n=re.subn(r'<!-- TEST -->.*?<!-- /TEST -->\n','',i,flags=re.S)
    if n!=1: sys.exit('test/index.html içinde TEST bölümü bulunamadı')
    c={'index.html':s,'manifest.webmanifest':m}
    for f,a,b in FARK: c[f]=degis(c[f],b,a)
    kopyala(T,R)
    for f in c: yaz(os.path.join(R,f),c[f])
    subprocess.run([sys.executable,os.path.join(R,'tools/offline.py')],check=True)
if __name__=='__main__':
    k={'hazirla':hazirla,'yayinla':yayinla}.get(sys.argv[1] if len(sys.argv)>1 else '')
    if not k: sys.exit('Kullanım: python3 tools/test.py hazirla | yayinla')
    k();print('Tamam:',sys.argv[1])
