# Blender (bpy) ile: sahneyi kurar, kenarları yuvarlatır, ışığı hesaplayıp bake/ içine yazar.
#   python3 tools/bake.py geo          -> yalnızca geometri (bake/room.bin, bake/room.json, bake/room.blend)
#   python3 tools/bake.py bake [örnek] -> gökyüzü ışığı + güneşin sekmesi (bake/lm_sky.exr, lm_sun.exr, probe_*.exr)
#   python3 tools/bake.py pano         -> yansıma için 360 derece görüntü (bake/pano.hdr)
import bpy,bmesh,json,sys,os,math,time
import numpy as np
from mathutils import Matrix,Vector
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));B=R+'/bake/'
mode=sys.argv[1];LM=2048;H=2.7
for o in list(bpy.data.objects):bpy.data.objects.remove(o)   # başlangıç küpü ve ışığı
S=json.load(open(B+'scene.json'))
rng=np.random.default_rng(4)
UNBAKED={'m_glass','m_bottle','m_glasscl','m_water','m_oil','m_sheer','m_blind','m_mirror','m_bulb','m_xlight','m_xexit'}
EMIT={'m_xlight':2.0,'m_xexit':0.4}   # ışık veren parçalar (bina koridorunun tavan panelleri): gücü
EM=[]
SOFT={'seatL':(.045,.012),'seatR':(.045,.012),'sofaBase':(.02,0),'sofaBack':(.045,.006),'armL':(.045,.004),'chaiseCush':(.05,.012),'chaiseBase':(.02,0),
 'throwTop':(.011,0),'throwFront':(.007,0),'chaiseThrow':(.009,0),'chaiseThrowSide':(.008,0),'chairCush':(.026,.01),'blanketPile':(.035,.01),
 'ctBase':(.018,0),'ctHouse':(.02,0),'ctMid':(.015,0),'ctTopP':(.015,0)}
def lin(c): c=np.asarray(c,float);return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def w2(P): return np.stack([P[:,0],P[:,2],P[:,1]],1)          # Babylon (x,y,z) -> Blender (x,z,y)
def noise(P,f,seed):
    r=np.random.default_rng(seed);o=np.zeros(len(P))
    for k in range(6):
        d=r.normal(size=3);d/=np.linalg.norm(d);o+=np.sin(P@d*f*(1+.4*k)+r.uniform(0,6.28))/(1+.4*k)
    return o/3
def softbox(dim,r,puff,wr=.0016,seed=0):
    h=np.array(dim)/2;r=min(r,h.min()*.98);V=[];F=[]
    for ax in range(3):
        a,b=(ax+1)%3,(ax+2)%3
        def ticks(L):
            e=min(r,L);inner=np.linspace(-(L-e),L-e,max(2,int((2*(L-e))/.045)+1));return np.concatenate([-L+e*(1-np.cos(np.linspace(0,np.pi/2,4)[:-1]))*0+(-e+0)*0+np.linspace(0,e,4)[:-1],inner,L-np.linspace(0,e,4)[:-1][::-1]])
        ta,tb=ticks(h[a]),ticks(h[b])
        for s in(-1,1):
            o=len(V)
            for u in ta:
                for v in tb:
                    p=[0,0,0];p[ax]=s*h[ax];p[a]=u;p[b]=v;V.append(p)
            n=len(tb)
            for i in range(len(ta)-1):
                for j in range(n-1):
                    q=[o+i*n+j,o+(i+1)*n+j,o+(i+1)*n+j+1,o+i*n+j+1];F.append(q if s>0 else q[::-1])
    V=np.array(V);c=np.clip(V,-(h-r),h-r);d=V-c;l=np.linalg.norm(d,axis=1,keepdims=True);nn=d/np.maximum(l,1e-9);V=c+nn*r
    q=np.clip(1-(V/h)**2,0,1)
    if puff: 
        for ax in range(3):
            a,b=(ax+1)%3,(ax+2)%3;V[:,ax]+=np.sign(V[:,ax])*np.abs(nn[:,ax])*puff*np.sqrt(q[:,a]*q[:,b])
    V=V+nn*(noise(V,22,seed)*wr)[:,None]
    return V,F
def pillow(w,hh,t,seed):
    n=22;g=np.linspace(-1,1,n+1);V=[];F=[]
    for s in(1,-1):
        o=len(V)
        for u in g:
            for v in g:
                e=(1-u**4)*(1-v**4);z=t/2*e**.42 if e>0 else 0
                k=1-.07*(1-abs(v))*abs(u)**3;m=1-.07*(1-abs(u))*abs(v)**3
                V.append([u*w/2*k,v*hh/2*m,s*z])
        for i in range(n):
            for j in range(n):
                q=[o+i*(n+1)+j,o+(i+1)*(n+1)+j,o+(i+1)*(n+1)+j+1,o+i*(n+1)+j+1];F.append(q if s>0 else q[::-1])
    V=np.array(V);V[:,2]+=noise(V,16,seed)*.004*np.sign(V[:,2]);return V,F
def pleat(t0,t1,inset,amp,wl,y0,y1,seed):
    AX,AZ,RR=1.5,.895,2.305;L=(t1-t0)*(RR-inset);n=max(8,int(L/wl*10));m=14;V=[];F=[]
    for j in range(m+1):
        f=j/m
        for i in range(n+1):
            s=i/n*L;ph=s/wl*2*math.pi+.5*math.sin(s*9+seed)+.25*math.sin(f*3+s*5)
            a=amp*(.62+.38*(1-f))*(1+.25*math.sin(s*17+seed));r=RR-inset-a*math.sin(ph)-a*.25*math.sin(2*ph)
            t=t0+(t1-t0)*i/n;V.append([AX+r*math.cos(t),y0+(y1-y0)*f,AZ+r*math.sin(t)])
    for j in range(m):
        for i in range(n):
            k=j*(n+1)+i;F.append([k,k+1,k+n+2,k+n+1])
    return np.array(V),F
def pleatbox(d,amp,wl,seed):   # düz duvar önündeki perde: kutunun (en, boy) ölçüsünde pileli yüzey; yüzü odaya (-z) bakar
    L,hh=d[0],d[1];n=max(8,int(L/wl*10));m=14;V=[];F=[]
    for j in range(m+1):
        f=j/m
        for i in range(n+1):
            s=i/n*L;ph=s/wl*2*math.pi+.5*math.sin(s*9+seed)+.25*math.sin(f*3+s*5)
            a=amp*(.62+.38*(1-f))*(1+.25*math.sin(s*17+seed));V.append([s-L/2,-hh/2+hh*f,-a*math.sin(ph)-a*.25*math.sin(2*ph)])
    for j in range(m):
        for i in range(n):
            k=j*(n+1)+i;F.append([k,k+n+1,k+n+2,k+1])
    return np.array(V),F
objs=[]
def add(n,mat,V,F,smooth=True,uvmode='box',uv=None,cast=True,inward=None,weld=False,dim=None):
    me=bpy.data.meshes.new(n);me.from_pydata(w2(np.asarray(V)).tolist(),[],[f[::-1] for f in F]);me.update()   # y<->z el değiştirir: sıra ters
    o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o)
    o['mat']=mat;o['cast']=cast;o['uvmode']=uvmode;objs.append((o,uv,dim))
    if weld:
        bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bm.to_mesh(me);bm.free()
    for p in me.polygons:p.use_smooth=smooth
    return o
def cornice(t0,t1,inset,depth,y0,y1,n=40):
    AX,AZ,RR=1.5,.895,2.305;V=[];F=[];ro,ri=RR-inset,RR-inset-depth
    for i in range(n+1):
        t=t0+(t1-t0)*i/n
        for r,y in((ro,y0),(ri,y0),(ri,y0),(ri,y1)):V.append([AX+r*math.cos(t),y,AZ+r*math.sin(t)])
    for i in range(n):
        a=i*4;F+=[[a,a+4,a+5,a+1],[a+2,a+6,a+7,a+3]]
    for t,sg in((t0,1),(t1,-1)):                # açıkta kalan uçları kapat
        o=len(V);V+=[[AX+r*math.cos(t),y,AZ+r*math.sin(t)] for r,y in((ro,y0),(ri,y0),(ri,y1),(ro,y1))];F.append([o,o+1,o+2,o+3][::sg])
    return np.array(V),F
def build():
    done_dark=done_sheer=done_band=False;AX,AZ=1.5,.895;th0=math.atan2(2.2-AZ,3.4-AX);th1=math.pi-th0
    for k,s in enumerate(S['st']):
        n,mat=s['n'],s['mat'];W=np.array(s['w']).reshape(4,4)     # satır vektörü: p*W
        tr=lambda V:(np.c_[V,np.ones(len(V))]@W)[:,:3]
        if n=='band' and mat=='m_curtain':
            if not done_dark:
                done_dark=True
                add('curtR',mat,*pleat(th0+.005,th0+.27,.16,.034,.088,.015,2.4,1));add('curtL',mat,*pleat(th1-.28,th1-.005,.16,.034,.088,.015,2.4,5))
            continue
        if n=='band' and mat=='m_wall':
            if not done_band:
                done_band=True
                for ins,d,y in((0,.26,2.38),(.26,.24,2.52)):
                    V,F=cornice(th0,th1,ins,d,y,H);add('cornice',mat,V,F)
            continue
        if n=='band' and mat=='m_sheer':
            if not done_sheer:
                done_sheer=True
                add('sheerL',mat,*pleat(1.62,th1-.26,.11,.016,.062,.03,2.4,2),cast=False);add('sheerR',mat,*pleat(th0+.25,th0+.39,.11,.016,.062,.03,2.4,3),cast=False)
            continue
        if n in('curtain','sheer') and s['dim']:
            V,F=pleatbox(s['dim'],.034 if n=='curtain' else .016,.088 if n=='curtain' else .062,k);add(n,mat,tr(V),F,cast=(n=='curtain'));continue
        if n in('pillow1','pillow2','pillow3'):
            V,F=pillow(.42,.4,.17,k);a=-.3;c,sn=math.cos(a),math.sin(a);V=V@np.array([[1,0,0],[0,c,sn],[0,-sn,c]]);ry={'pillow1':.12,'pillow2':-.1,'pillow3':.22}[n]
            c,sn=math.cos(ry),math.sin(ry);V=V@np.array([[c,0,sn],[0,1,0],[-sn,0,c]]);V=np.stack([-V[:,2],V[:,1],V[:,0]],1);p=W[3,:3]+[.01,.035,0];add(n,mat,V+p,F,weld=True);continue   # kanepe +x'e bakar: (x,z)->(-z,x)
        if n in('backCushL','backCushR'):
            V,F=softbox((.95,.36,.2),.08,.025,.0025,k);a=-.1;c,sn=math.cos(a),math.sin(a);V=V@np.array([[1,0,0],[0,c,sn],[0,-sn,c]]);V=np.stack([-V[:,2],V[:,1],V[:,0]],1);add(n,mat,V+W[3,:3]+[.02,-.01,0],F,weld=True);continue
        if s['dim'] and n in SOFT:
            r,p=SOFT[n];V,F=softbox(s['dim'],r,p,.0022 if 'hrow' in n or 'lanket' in n else .0014,k);add(n,mat,tr(V),F,weld=True,dim=s['dim']);continue
        if s['dim']:
            d=np.array(s['dim']);h=d/2
            V=np.array([[x,y,z] for x in(-1,1) for y in(-1,1) for z in(-1,1)])*h
            F=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]
            o=add(n,mat,tr(V),F,False,uvmode='uvbox' if mat=='m_blind' else 'box',cast=s['cast'],dim=s['dim']);md=d.min();nob=n in('wall','roof','partition','soffit','glass','band','pier','corLintel','cornice','cwall','croof','doorLintel') or mat=='m_blind'
            if not nob and md>=.006:
                bw=min({'m_frame':.004,'m_oak':.0035,'m_kgrey':.0025,'m_kgrey2':.0025,'m_steel':.004,'m_card':.003,'m_paper':.002}.get(mat,.004),md*.3)
                if n in('rugCream','rugGrey'):bw=.0035
                if n in('fridge','microwave','speaker','coffeeMaker'):bw=.012
                if n=='radiator':bw=.02
                bm=bmesh.new();bm.from_mesh(o.data);bl_=bm.faces.layers.int.new('bev');rf=bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bw,segments=2 if md>.02 else 1,profile=.5,affect='EDGES')
                for f in rf['faces']:f[bl_]=1
                bm.to_mesh(o.data);bm.free()
                o.data.shade_smooth();o['wn']=1
            continue
        V=np.array(s['p']).reshape(-1,3);F=np.array(s['i']).reshape(-1,3);N=np.array(s['nr']).reshape(-1,3);uv=np.array(s['uv']).reshape(-1,2)
        g=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);sg=np.einsum('ij,ij->i',g,N[F].sum(1));G=[(f if q>0 else f[::-1]).tolist() for f,q in zip(F,sg)]
        keep=mat in('m_ppalm','m_pagave','m_psea','m_wicker')
        o=add(n,mat,tr(V),G,True,'keep' if keep else 'box',uv if keep else None,s['cast'],weld=not keep)
        o.data.validate();o['auto']=1
build()
# keskin kenarlar + ağırlıklı normaller
for o,uv,dim in objs:
    bpy.context.view_layer.objects.active=o
    if o.get('auto'): o.data.set_sharp_from_angle(angle=math.radians(38))
    if o.get('wn'):
        m=o.modifiers.new('w','WEIGHTED_NORMAL');m.keep_sharp=True;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.modifier_apply(modifier='w')
from matplotlib.path import Path
T0=math.atan2(2.2-.895,3.4-1.5);T1=math.pi-T0
# Oda sınırı (üstten, Babylon x,z): js/room.js'te duvar taşınırsa burası da güncellenmeli (dış yüzleri ayıklar)
IN=[Path([(-4.6,-4.0),(3.4,-4.0),(3.4,2.6),(-.4,2.6),(-.4,1.6),(-2.4,1.6),(-2.4,2.6),(-4.6,2.6)]),Path([(3.35,-2.05),(4.9,-2.05),(4.9,-1.15),(3.35,-1.15)]),Path([(2.0,-14.2),(3.6,-14.2),(3.6,-3.95),(2.0,-3.95)])]   # salon penceresi artık düz (z=2.6)
def inside(p): return 0<p[2]<H and any(q.contains_point((p[0],p[1])) for q in IN)
mats={}
def mat(name):
    if name in mats:return mats[name]
    m=bpy.data.materials.new(name);mats[name]=m;m.use_nodes=True;t=m.node_tree;t.nodes.clear();out=t.nodes.new('ShaderNodeOutputMaterial')
    c=S['mats'].get(name,[.8,.8,.8,1]);col=lin(c[:3])
    if name in('m_floor','m_oak'):col=lin([.80,.66,.50])
    if name=='m_curtain':col=lin([.24,.245,.26])
    col=np.clip(col,0,.86);d=t.nodes.new('ShaderNodeBsdfDiffuse');d.inputs[0].default_value=(*col,1);sh=d
    if name in('m_sheer','m_blind'):
        tr=t.nodes.new('ShaderNodeBsdfTransparent');tl=t.nodes.new('ShaderNodeBsdfTranslucent');tl.inputs[0].default_value=(.85,.85,.83,1);a=t.nodes.new('ShaderNodeMixShader');a.inputs[0].default_value=.5
        t.links.new(tr.outputs[0],a.inputs[1]);t.links.new(tl.outputs[0],a.inputs[2]);sh=a
    elif name in EMIT:
        sh=t.nodes.new('ShaderNodeEmission');sh.inputs[0].default_value=(1,.97,.92,1) if name=='m_xlight' else (.2,1,.5,1);sh.inputs[1].default_value=EMIT[name];EM.append(sh)
    elif name in UNBAKED: sh=t.nodes.new('ShaderNodeBsdfTransparent')   # cam, su, şişe: ışığı geçirir
    t.links.new(sh.outputs[0],out.inputs[0]);return m
def join(sel,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in sel:o.select_set(True)
    bpy.context.view_layer.objects.active=sel[0];bpy.ops.object.join();sel[0].name=name;return sel[0]
baked,un,hidden=[],[],0
for o,uv,dim in objs:
    me=o.data;l=me.uv_layers.new(name='uv1');name=o['mat'];nV=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',nV);nV=nV.reshape(-1,3)
    ext=nV.max(0)-nV.min(0);rot=False
    if o['uvmode']=='keep':
        for i,lp in enumerate(me.loops):l.data[i].uv=uv[lp.vertex_index]
    else:
        off=rng.uniform(0,1,2) if name=='m_oak' else (0,0);mn=nV.min(0)
        for p in me.polygons:
            a=int(np.argmax(np.abs(p.normal)));u,v=[(1,2),(0,2),(0,1)][a]
            if name=='m_oak' and ext[v]>ext[u]:u,v=v,u
            if name=='m_floor':u,v=1,0
            for li in p.loop_indices:
                c=nV[me.loops[li].vertex_index]
                l.data[li].uv=((c[u]-mn[u])/ext[u] if ext[u]>1e-6 else 0,(c[v]-mn[v])/ext[v] if ext[v]>1e-6 else 0) if o['uvmode']=='uvbox' else (c[u]+off[0],c[v]+off[1])
    me.materials.clear();me.materials.append(mat(name))
    at=me.attributes.new('cast','INT','FACE');at.data.foreach_set('value',[int(o['cast'])]*len(me.polygons))
    if 'bev' not in me.attributes:me.attributes.new('bev','INT','FACE')
    (un if name in UNBAKED else baked).append(o)
room=join(baked,'room');glass=join(un,'unbaked')
# Hiç görünmeyen dış yüzler: ışık dokusunda yer kaplamasın, yalnızca gölge düşürsün
me=room.data;out=[]
for p in me.polygons:
    c=p.center+p.normal*.012;wn=me.materials[p.material_index].name in('m_wall','m_walldim','m_ceil','m_frame','m_xwall','m_xceil')
    if wn and not inside(c):
        ok=False
        for vi in p.vertices:
            q=p.center.lerp(me.vertices[vi].co,.93)+p.normal*.012
            if inside(q):ok=True;break
        if not ok:out.append(p.index)
bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table();fs=[bm.faces[i] for i in out]
sh=bpy.data.objects.new('shadow',bpy.data.meshes.new('shadow'));bpy.context.scene.collection.objects.link(sh)
b2=bm.copy();b2.faces.ensure_lookup_table();ks=set(out);bmesh.ops.delete(b2,geom=[f for f in b2.faces if f.index not in ks],context='FACES');b2.to_mesh(sh.data)
for m in me.materials:sh.data.materials.append(m)
bmesh.ops.delete(bm,geom=fs,context='FACES');bm.to_mesh(me);bm.free();print('gizli yüz',len(out),'kalan',len(me.polygons))
# Işık dokusu UV'si
l2=me.uv_layers.new(name='uv2');me.uv_layers.active=l2;bpy.ops.object.select_all(action='DESELECT');room.select_set(True);bpy.context.view_layer.objects.active=room
bv=np.empty(len(me.polygons),'i4');me.attributes['bev'].data.foreach_get('value',bv);bv=bv>0
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='DESELECT');bpy.ops.object.mode_set(mode='OBJECT');me.polygons.foreach_set('select',~bv)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_mode(type='FACE');t=time.time()
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0,area_weight=0,correct_aspect=False,scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=2.2/LM,shape_method='AABB');bpy.ops.object.mode_set(mode='OBJECT');print('uv2 %.0fs'%(time.time()-t))
# İnce pah yüzleri ayrı ışık parçası almaz: komşu ana yüzün kenarındaki ışığı kullanır (yoksa kenarlarda beyaz/siyah noktalar olur)
l2=me.uv_layers['uv2'];vf={}
for p in me.polygons:
    if not bv[p.index]:
        for v in p.vertices:vf.setdefault(v,[]).append(p.index)
nb={}
for p in me.polygons:
    if bv[p.index]:
        for v in p.vertices:nb.setdefault(v,set()).update(p.vertices)
for p in me.polygons:
    if not bv[p.index]:continue
    cd=set(f for v in p.vertices for f in vf.get(v,()))
    if not cd:cd=set(f for v in p.vertices for w_ in nb[v] for f in vf.get(w_,()))
    if not cd:continue
    a=me.polygons[max(cd,key=lambda f:me.polygons[f].normal.dot(p.normal))];av=[me.loops[i] for i in a.loop_indices];cen=sum((l2.data[i].uv for i in a.loop_indices),Vector((0,0)))/len(a.loop_indices)
    for li in p.loop_indices:
        c=me.vertices[me.loops[li].vertex_index].co;j=min(a.loop_indices,key=lambda i:(me.vertices[me.loops[i].vertex_index].co-c).length_squared);q=l2.data[j].uv;dv=cen-q
        l2.data[li].uv=q+dv*min(1,.8/LM/max(dv.length,1e-6))
def export(o,lm):
    me=o.data;me.calc_loop_triangles();nl=len(me.loops);co=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    vi=np.empty(nl,'i4');me.loops.foreach_get('vertex_index',vi);nr=np.empty(nl*3,'f4');me.corner_normals.foreach_get('vector',nr);nr=nr.reshape(-1,3)
    g=lambda n:(lambda a:(me.uv_layers[n].data.foreach_get('uv',a),a.reshape(-1,2))[1])(np.empty(nl*2,'f4'))
    u1=g('uv1') if 'uv1' in me.uv_layers else np.zeros((nl,2),'f4');u2=g('uv2') if lm else np.zeros((nl,2),'f4')
    nt=len(me.loop_triangles);tl=np.empty(nt*3,'i4');me.loop_triangles.foreach_get('loops',tl);tl=tl.reshape(-1,3);tm=np.empty(nt,'i4');me.loop_triangles.foreach_get('material_index',tm)
    pi=np.empty(nt,'i4');me.loop_triangles.foreach_get('polygon_index',pi);ca=np.empty(len(me.polygons),'i4');me.attributes['cast'].data.foreach_get('value',ca);tc=ca[pi]
    out=[]
    for m in range(len(me.materials)):
        for c in(0,1):
            T=tl[(tm==m)&(tc==c)]
            if not len(T):continue
            ls=T.ravel();A=np.c_[co[vi[ls]],nr[ls],u1[ls],u2[ls]].astype('f4');K=np.c_[np.round(A[:,:3]*1e4),np.round(A[:,3:6]*200),np.round(A[:,6:8]*2e3),np.round(A[:,8:]*LM*8)].astype('i8')
            _,ix,iv=np.unique(K,axis=0,return_index=True,return_inverse=True);A=A[ix];iv=iv.reshape(-1,3)[:,::-1]
            out.append((me.materials[m].name,c,A[:,[0,2,1,3,5,4,6,7,8,9]],iv))
    return out
bl=bytearray();man=[]
def put(a,al=4):
    global bl
    while len(bl)%4:bl.append(0)
    o=len(bl);bl+=a.tobytes();return o
if mode=='geo':
    for part,o in(('room',room),('un',glass),('shadow',sh)):
        for name,c,A,I in export(o,part=='room'):
            mn=A[:,:3].min(0);mx=A[:,:3].max(0);P=np.round((A[:,:3]-mn)/np.maximum(mx-mn,1e-6)*65535).astype('u2')
            man.append(dict(part=part,mat=name,cast=c,nv=len(A),ni=I.size,min=mn.tolist(),max=mx.tolist(),p=put(P),n=put(np.round(np.clip(A[:,3:6],-1,1)*127).astype('i1')),u=put(A[:,6:8].astype('f4')) if part!='shadow' else -1,l=put(np.round(np.clip(A[:,8:],0,1)*65535).astype('u2')) if part=='room' else -1,i=put(I.astype('u4' if len(A)>65535 else 'u2'))))
    open(B+'room.bin','wb').write(bl);json.dump(man,open(B+'room.json','w'));print('room.bin',len(bl)//1024,'KB',sum(m['ni'] for m in man)//3,'üçgen',len(man),'parça')
# Başak: ışığı keser (kanepede temas gölgesi)
V=[];F=[];k=0
for s in S['bas']:
    v=np.array(s['p']).reshape(-1,3);W=np.array(s['w']).reshape(4,4);v=(np.c_[v,np.ones(len(v))]@W)[:,:3];V.append(v);F+=[[a+k for a in f] for f in np.array(s['i']).reshape(-1,3).tolist()];k+=len(v)
bm_=bpy.data.meshes.new('basak');bm_.from_pydata(w2(np.concatenate(V)).tolist(),[],F);bo=bpy.data.objects.new('basak',bm_);bpy.context.scene.collection.objects.link(bo)
m=bpy.data.materials.new('skin');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.45,.28,.2,1);bm_.materials.append(m)
# Işık
sc=bpy.context.scene;sc.render.engine='CYCLES';cy=sc.cycles;cy.device='CPU';cy.max_bounces=7;cy.diffuse_bounces=6;cy.transparent_max_bounces=12;cy.caustics_reflective=cy.caustics_refractive=False;cy.sample_clamp_indirect=4
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;nt=w.node_tree;bg=nt.nodes['Background'];tc=nt.nodes.new('ShaderNodeTexCoord');sp=nt.nodes.new('ShaderNodeSeparateXYZ');rp=nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(tc.outputs['Generated'],sp.inputs[0]);mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=-1;nt.links.new(sp.outputs[2],mr.inputs[0]);nt.links.new(mr.outputs[0],rp.inputs[0]);nt.links.new(rp.outputs[0],bg.inputs[0])
e=rp.color_ramp.elements;e[0].position=.40;e[0].color=(.34,.33,.30,1);e[1].position=1;e[1].color=(.72,.84,1.0,1);x=e.new(.52);x.color=(1.0,1.0,1.0,1)
sun=bpy.data.lights.new('sun','SUN');sun.energy=8;sun.angle=.03;sun.color=(1,.93,.82);so=bpy.data.objects.new('sun',sun);sc.collection.objects.link(so)
so.rotation_mode='QUATERNION';so.rotation_quaternion=Vector((-.3,-.78,-.55)).to_track_quat('-Z','Y')
for s in S['st']:                       # pencereler: ışık kapısı (portal), gürültüyü azaltır
    if s['n']=='glass':
        W=np.array(s['w']).reshape(4,4);c=W[3,:3];L=bpy.data.lights.new('portal','AREA');L.shape='RECTANGLE';L.size=s['dim'][0];L.size_y=s['dim'][1];L.cycles.is_portal=True
        po=bpy.data.objects.new('portal',L);sc.collection.objects.link(po);nn=np.array([W[2,0],W[2,2],0.]);cc=np.array([c[0],c[2],c[1]]);
        if not inside(cc+nn*.15):nn=-nn
        po.location=cc-nn*.03;po.rotation_mode='QUATERNION';po.rotation_quaternion=Vector(nn).to_track_quat('-Z','Y')
# Hareketli nesneler için ışık ölçüm noktaları (6 yöne bakan küçük kareler)
GX=np.arange(-4.4,4.81,.4);GZ=np.arange(-14.4,3.11,.4);GY=np.array([.18,.62,1.15]);PW=160
V=[];F=[];UV=[];q=0
D=[np.array(d,float) for d in((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1))]
for y in GY:
    for z in GZ:
        for x in GX:
            for d in D:
                a=np.roll(np.abs(d),1);b=np.cross(d,a);c=np.array([x,z,y])+d*.02;o=len(V)
                for s,t in((-1,-1),(1,-1),(1,1),(-1,1)):V.append((c+a*s*.012+b*t*.012).tolist())
                F.append([o,o+1,o+2,o+3]);i,j=q%PW,q//PW;UV+=[(i/PW,j/PW),((i+1)/PW,j/PW),((i+1)/PW,(j+1)/PW),(i/PW,(j+1)/PW)];q+=1
pm=bpy.data.meshes.new('probe');pm.from_pydata(V,[],F);ul=pm.uv_layers.new(name='uv2')
for i,u in enumerate(UV):ul.data[i].uv=u
po=bpy.data.objects.new('probe',pm);sc.collection.objects.link(po);pmt=bpy.data.materials.new('pm');pmt.use_nodes=True;pm.materials.append(pmt)
for a in('visible_diffuse','visible_glossy','visible_shadow','visible_transmission','visible_camera'):setattr(po,a,False)
json.dump(dict(x=GX.tolist(),y=GY.tolist(),z=GZ.tolist(),pw=PW,n=q),open(B+'probe.json','w'))
if mode=='geo':bpy.ops.wm.save_as_mainfile(filepath=B+'room.blend')
def bake(o,size,name,sm,**k):
    img=bpy.data.images.new(name,size,size,float_buffer=True,alpha=True);img.generated_color=(0,0,0,0)
    for m in o.data.materials:
        n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=img;m.node_tree.nodes.active=n
    o.data.uv_layers.active=o.data.uv_layers['uv2'];bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;cy.samples=sm;t=time.time()
    bpy.ops.object.bake(type='DIFFUSE',pass_filter=k['pf'],use_clear=True,margin=0);a=np.empty(size*size*4,'f4');img.pixels.foreach_get(a);np.save(B+name+'.npy',a.reshape(size,size,4)[::-1].astype('f2'));print(name,'%.0fs'%(time.time()-t),flush=True)
if mode=='bake':
    for p in me.polygons:
        if bv[p.index]:
            for li in p.loop_indices:l2.data[li].uv=(-1,-1)
    sm=int(sys.argv[2]) if len(sys.argv)>2 else 64;size=int(sys.argv[3]) if len(sys.argv)>3 else LM
    so.hide_render=True
    bake(room,size,'lm_sky',sm,pf={'DIRECT','INDIRECT'});bake(po,PW,'probe_sky',sm*6,pf={'DIRECT','INDIRECT'})
    so.hide_render=False;w.node_tree.nodes['Background'].inputs[1].default_value=0
    for e_ in EM:e_.inputs[1].default_value=0   # ikinci geçiş yalnızca güneşin sekmesi: paneller sayılmasın
    bake(room,size//2,'lm_sun',sm*3//2,pf={'INDIRECT'});bake(po,PW,'probe_sun',sm*6,pf={'INDIRECT'})
if mode in('pano','view'):
    cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co;sc.view_settings.view_transform='Standard'
    if mode=='pano':
        cam.type='PANO';cam.panorama_type='EQUIRECTANGULAR';co.location=(-.6,-.15,1.35);co.rotation_euler=(math.pi/2,0,0);sc.render.resolution_x,sc.render.resolution_y=1024,512;cy.samples=256
        sc.render.image_settings.file_format='HDR';sc.render.filepath=B+'pano.hdr'
    else:
        co.location=(.4,-2.6,.75);co.rotation_mode='QUATERNION';co.rotation_quaternion=Vector((.15,1,-.08)).to_track_quat('-Z','Y');cam.lens=20;sc.render.resolution_x,sc.render.resolution_y=960,540;cy.samples=48;sc.view_settings.exposure=1;sc.view_settings.view_transform='AgX';sc.render.filepath=B+'view.png'
    cy.use_denoising=True;t=time.time();bpy.ops.render.render(write_still=True);print('render %.0fs'%(time.time()-t))
