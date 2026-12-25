# Hesaplanan ışığı temizler (OIDN), kenarları doldurur, sıkıştırıp tex/ içine yazar.
#   python3 tools/encode.py [gökyüzü çarpanı] [güneş sekmesi çarpanı]
import numpy as np,json,os,cv2,sys,shutil
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));B=R+'/bake/';T=R+'/tex/'
SKY,SUN=(float(sys.argv[i]) if len(sys.argv)>i else 1. for i in(1,2))
def fill(a,n=16):                              # boş pikselleri komşularla doldur
    c=a[...,:3].astype('f4').copy();m=(a[...,3]>0).astype('f4');c*=m[...,None]
    for _ in range(n):
        s=cv2.blur(c,(3,3));w=cv2.blur(m,(3,3));new=(m==0)&(w>1e-3);c[new]=(s/np.maximum(w,1e-6)[...,None])[new];m[new]=1
    return np.nan_to_num(c)
def clean(n):
    import pyoidn
    c=fill(np.load(B+n+'.npy').astype('f4'));return pyoidn.denoise(np.ascontiguousarray(c),filter_type=pyoidn.OIDN_FILTER_TYPE_RT_LIGHTMAP)
a=clean('lm_sky');b=clean('lm_sun')
if b.shape!=a.shape:b=cv2.resize(b,a.shape[1::-1],interpolation=cv2.INTER_LINEAR)
c=np.maximum(a*SKY+b*SUN,0);sc=float(np.percentile(c,99.7));e=np.sqrt(np.clip(c/sc,0,1))
e=e+(np.random.default_rng(1).random(e.shape)-.5)/255*.8   # bantlaşmayı önler
Image.fromarray((np.clip(e,0,1)*255+.5).astype('u1')).save(T+'lm.webp',quality=92,method=6)
# ölçüm noktaları: Blender ekseni (x,z,y) -> Babylon
P=json.load(open(B+'probe.json'));nx,ny,nz=len(P['x']),len(P['y']),len(P['z'])
q=np.load(B+'probe_sky.npy').astype('f4')*SKY+np.load(B+'probe_sun.npy').astype('f4')*SUN;q=q[::-1].reshape(-1,4)[:P['n'],:3].reshape(ny,nz,nx,6,3)
q=q[:,:,:,[0,1,4,5,2,3]]                       # +x,-x,(+y),(-y),(+z),(-z)
lum=q.mean((3,4));ok=lum>.012                  # mobilya/duvar içindeki noktalar: komşudan
for _ in range(12):
    if ok.all():break
    new=ok.copy();qq=q.copy()
    for i in np.argwhere(~ok):
        s=[q[tuple(j)] for d in((0,0,1),(0,0,-1),(0,1,0),(0,-1,0),(1,0,0),(-1,0,0)) for j in[i+d] if (j>=0).all() and (j<ok.shape).all() and ok[tuple(j)]]
        if s:qq[tuple(i)]=np.mean(s,0);new[tuple(i)]=True
    q,ok=qq,new
ps=float(q.max());open(T+'probe.bin','wb').write((np.sqrt(np.clip(q/ps,0,1))*255+.5).astype('u1').tobytes())
shutil.copy(B+'room.bin',T+'room.bin')
old=json.load(open(T+'room.json')) if os.path.exists(T+'room.json') else {}
json.dump(dict(lmScale=sc,envRot=old.get('envRot',0),probe=dict(x=P['x'],y=P['y'],z=P['z'],scale=ps),parts=json.load(open(B+'room.json'))),open(T+'room.json','w'))
print('lm ölçek %.3f, ort %.3f, ölçüm maks %.3f, geçerli %.2f'%(sc,c.mean(),ps,(lum>.012).mean()),os.path.getsize(T+'lm.webp')//1024,'KB')
