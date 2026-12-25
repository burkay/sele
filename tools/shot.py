import asyncio,sys,time,json
from playwright.async_api import async_playwright as P
# python3 shot.py URL BABYLON ÇIKTI_ÖNEKİ "x,y,z,tx,ty,tz" ...   (kamera, hedef) ; 'game' = oyun içi görünüm
async def main():
  url,bjs,out=sys.argv[1:4]
  async with P() as p:
    b=await p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    g=await b.new_page(viewport={"width":960,"height":540})
    seen=set()
    def log(m):
      k=m.text[:160]
      if m.type in('error','warning') and k not in seen and 'ReadPixels' not in k:seen.add(k);print(m.type,m.text[:400])
    g.on("console",log);g.on("pageerror",lambda e:print("PAGEERR",e))
    await g.route("https://cdn.*/**",lambda r:r.fulfill(path=bjs,content_type="text/javascript"))
    t=time.time();await g.goto(url)
    try:await g.wait_for_function("window.KG&&KG.game&&KG.game.scene.isReady()",timeout=150000)
    except Exception as e:print('hazır değil',await g.evaluate("document.getElementById('loading').textContent"));return
    print('hazır %.0fs'%(time.time()-t))
    await g.evaluate("()=>{document.getElementById('start').classList.add('hidden');KG.game.engine.stopRenderLoop()}")
    for i,v in enumerate(sys.argv[4:]):
      if v.startswith('js:'):await g.evaluate(v[3:]);continue
      c=[float(x) for x in v.split(',')]
      d=await g.evaluate("""c=>{const G=KG.game,k=G.rig.cam;k.position.set(c[0],c[1],c[2]);k.setTarget(new BABYLON.Vector3(c[3],c[4],c[5]));k.fov=c[6]||1;for(let i=0;i<3;i++)G.scene.render();return G.engine.getRenderingCanvas().toDataURL('image/png')}""",c)
      import base64;open(f'{out}{i}.png','wb').write(base64.b64decode(d.split(',')[1]))
    await b.close()
asyncio.run(main())
