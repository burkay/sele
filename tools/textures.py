# Taranmış CC0 dokulardan (Poly Haven / ambientCG) oyunun malzemelerini hazırlar -> tex/
import numpy as np,cv2,sys,os
from PIL import Image
FIT,ENV,OUT=sys.argv[1],sys.argv[2],os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/tex/'
rd=lambda p:np.asarray(Image.open(p).convert('RGB')).astype('f4')/255
rng=np.random.default_rng(7);sv=lambda n,a,q=88:Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1')).save(OUT+n,quality=q,method=6)
N=2048;S=2.4                                   # 2.4 m'lik parke karosu
oak=cv2.resize(rd(FIT+'floor.oak_0.webp'),(1024,1024),interpolation=cv2.INTER_CUBIC);oakr=cv2.resize(rd(FIT+'floor.oak_2.webp'),(1024,1024))[...,1]
W=ENV+'Wood027_2K-JPG/Wood027_2K_';gr=rd(W+'Color.jpg').mean(2);gn=rd(W+'Normal.jpg');grr=rd(W+'Roughness.jpg')[...,0]
lo=cv2.GaussianBlur(gr,(0,0),40);gr=gr/lo                                  # yalnızca damar ayrıntısı
ol=oak.mean(2);ol=ol/cv2.GaussianBlur(ol,(0,0),160);oc=oak/oak.mean(2,keepdims=True)
col=np.zeros((N,N,3),'f4');hgt=np.ones((N,N),'f4');rgh=np.zeros((N,N),'f4');nx=np.zeros((N,N),'f4');ny=np.zeros((N,N),'f4')
rows=16;rh=N//rows;base=np.array([.815,.665,.495])
def crop(a,h,w):                                # rastgele konum, aynalama
    H,Wd=a.shape[:2];return a
for r in range(rows):
    x=int(rng.integers(0,N));end=x+N
    cuts=[x];
    while cuts[-1]<end-500:cuts.append(cuts[-1]+int(rng.integers(900,1500)))
    cuts=[c for c in cuts if c<end-400]+[end]
    for a,b in zip(cuts,cuts[1:]):
        L=b-a;xs=(np.arange(a,b))%N;ys=np.arange(r*rh,(r+1)*rh)
        oy=int(rng.integers(0,1024-rh));ox=int(rng.integers(0,1024));fl=1 if rng.random()<.5 else -1
        ix=(ox+fl*np.arange(L)*.62).astype(int)%1024;iy=oy+np.arange(rh)
        gy=int(rng.integers(0,2048-rh));gx=(int(rng.integers(0,2048))+np.arange(L))%2048
        P=oc[np.ix_(iy,ix)]*(ol[np.ix_(iy,ix)][...,None]**.85)*(gr[np.ix_(gy+np.arange(rh),gx)][...,None]**.30)
        tone=base*(1+rng.normal(0,.045))*np.array([1,1+rng.normal(0,.008),1+rng.normal(0,.022)])
        c=P/P.mean((0,1))*tone
        col[np.ix_(ys,xs)]=c;rgh[np.ix_(ys,xs)]=.40+.35*(oakr[np.ix_(iy,ix)]-oakr.mean())+.25*(grr[np.ix_(gy+np.arange(rh),gx)]-grr.mean())+rng.normal(0,.02)
        q=gn[np.ix_(gy+np.arange(rh),gx)];nx[np.ix_(ys,xs)]=(q[...,0]*2-1)*.55;ny[np.ix_(ys,xs)]=(q[...,1]*2-1)*.55
        for k in range(-2,3):                   # uç ek yeri
            hgt[r*rh:(r+1)*rh,(a+k)%N]*=[.75,.3,.1,.3,.75][k+2]
    for k in range(-2,3):hgt[(r*rh+k)%N,:]*=[.75,.3,.1,.3,.75][k+2]
g=cv2.GaussianBlur(np.tile(hgt,(3,3)),(0,0),1.0)[N:2*N,N:2*N];col*=(.42+.58*g)[...,None];rgh+=(1-g)*.3
dx=np.roll(g,-1,1)-np.roll(g,1,1);dy=np.roll(g,-1,0)-np.roll(g,1,0);nx-=dx*1.1;ny+=dy*1.1
n=np.dstack([nx,ny,np.ones_like(nx)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
sv('floor_c.webp',col,86);sv('floor_n.webp',n*.5+.5,84)
def orm(n_,r,size,q=82):sv(n_,cv2.resize(np.dstack([np.ones_like(r),np.clip(r,.04,1),np.zeros_like(r)]),(size,size),interpolation=cv2.INTER_AREA),q)
orm('floor_r.webp',rgh,1024)
# Meşe tezgâh/dolap: tek parça damar
ix=(np.arange(1024));P=oc*(ol[...,None])*(cv2.resize(gr,(1024,1024))[...,None]**.35);sv('oak_c.webp',P/P.mean((0,1))*np.array([.80,.64,.46]),86);sv('oak_n.webp',cv2.resize(gn,(1024,1024))*[1,1,1],82);orm('oak_r.webp',np.clip(.46+.4*(oakr-oakr.mean()),.2,.9),512)
# Kumaşlar: rengi oyundan gelir, dokudan yalnızca ton farkı + kabartma
def fab(src,out,gain,size=512,ns=1):
    a=rd(FIT+src+'_0.webp').mean(2);a=a/cv2.GaussianBlur(a,(0,0),60,borderType=cv2.BORDER_WRAP if False else cv2.BORDER_REFLECT);a=np.clip(1+(a-1)*gain,0,1.6)
    a=cv2.resize(a,(size,size),interpolation=cv2.INTER_CUBIC);sv(out+'_c.webp',np.dstack([a*.8]*3),86)
    m=rd(FIT+src+'_1.webp')*2-1;m[...,:2]*=ns;m/=np.linalg.norm(m,axis=2,keepdims=True);sv(out+'_n.webp',cv2.resize(m,(size,size),interpolation=cv2.INTER_CUBIC)*.5+.5,86)
fab('fabric.linen','linen',1.3,ns=1.6);fab('floor.carpet-wool','carpet',1.0,ns=1.5);fab('fabric.velvet','velvet',1.0,ns=1.2)
bn=rd(FIT+'fabric.boucle_1.webp')*2-1;bn[...,:2]*=1.5;bn/=np.linalg.norm(bn,axis=2,keepdims=True);sv('boucle_n.webp',cv2.resize(bn,(512,512),interpolation=cv2.INTER_CUBIC)*.5+.5,86)
h=-(bn[...,0]+bn[...,1]);h=cv2.resize(h,(512,512));sv('boucle_c.webp',np.dstack([np.clip(.8+.35*h,0,1)]*3),86)
pn=rd(FIT+'wall.plaster-white_1.webp');sv('plaster_n.webp',pn,86)
print({f:os.path.getsize(OUT+f)//1024 for f in sorted(os.listdir(OUT))})
Image.open(OUT+'floor_c.webp').resize((1024,1024)).save('/tmp/tx/floor.png')
