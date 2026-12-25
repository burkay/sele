# Dairenin parçalarını oyundan alıp Blender için bake/scene.json dosyasına yazar.
import asyncio,json,sys
from playwright.async_api import async_playwright as P
ROOT=sys.argv[1]; BJS=sys.argv[2]
HOOK="""window.KG=window.KG||{};KG.onStatics=function(st){window.__dump=st.map(s=>{const m=s.mesh;m.computeWorldMatrix(true);
 return {n:m.name,mat:m.material.name,cam:s.cam,cast:s.cast,dim:m._dim||null,w:Array.from(m.getWorldMatrix().toArray()),p:Array.from(m.getVerticesData('position')),nr:Array.from(m.getVerticesData('normal')),uv:Array.from(m.getVerticesData('uv')),i:Array.from(m.getIndices())}})}"""
async def main():
  async with P() as p:
    b=await p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    g=await b.new_page(viewport={"width":320,"height":180})
    await g.add_init_script(HOOK)
    await g.route("https://cdn.*/**",lambda r:r.fulfill(path=BJS,content_type="text/javascript"))
    await g.goto("http://127.0.0.1:8767/"); await g.wait_for_function("window.KG&&KG.game",timeout=120000)
    d=await g.evaluate("""()=>{KG.game.engine.stopRenderLoop();const M=KG.game.apt.mats,mats={};for(const k in M){const c=M[k].diffuseColor;mats[M[k].name]=[c.r,c.g,c.b,M[k].alpha]}
      const bas=KG.game.basak.meshes.map(m=>{m.computeWorldMatrix(true);return {n:m.name,w:Array.from(m.getWorldMatrix().toArray()),p:Array.from(m.getVerticesData('position')||[]),i:Array.from(m.getIndices()||[])}}).filter(m=>m.i.length);
      return {st:window.__dump,mats,bas}}""")
    json.dump(d,open(ROOT+'/bake/scene.json','w'))
    print(len(d['st']),'parça',sum(len(s['i'])//3 for s in d['st']),'üçgen; Başak',len(d['bas']),sum(len(s['i'])//3 for s in d['bas']))
    from collections import Counter
    c=Counter((s['n'],s['mat'],'box' if s['dim'] else 'mesh') for s in d['st']); print(c.most_common(400))
    await b.close()
asyncio.run(main())
