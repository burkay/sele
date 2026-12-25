# index.html çift tıklanınca (file://) da çalışsın: tarayıcı orada fetch'e izin vermez.
# tex/ ve audio/ dosyalarını js/offline.js içine gömer. tex/ ya da audio/ değişince yeniden çalıştır.
import base64,os,json
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
T={'.webp':'image/webp','.mp3':'audio/mpeg','.json':'application/json','.bin':'application/octet-stream'};d={}
for k in('tex','audio'):
    for f in sorted(os.listdir(R+k)):
        d[k+'/'+f]='data:%s;base64,%s'%(T[os.path.splitext(f)[1]],base64.b64encode(open(R+k+'/'+f,'rb').read()).decode())
open(R+'js/offline.js','w').write('window.KG_FILES='+json.dumps(d)+';\n');print(len(d),'dosya',os.path.getsize(R+'js/offline.js')//1024,'KB')
