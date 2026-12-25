// Oyunu ayağa kaldırır: motor, ışıklar, kalite ayarı, oyun döngüsü, arayüz.
window.KG.start = function () {
  const KG = window.KG;
  const $ = id => document.getElementById(id);
  let canvas = $('game');
  const isTouch = matchMedia('(pointer: coarse)').matches;
  if (isTouch) document.body.classList.add('touch');

  // WebGL açılamazsa daha hafif ayarlarla yeniden dener (başarısız tuval yeniden kullanılmaz); hiç açılmazsa KG.noWebGL
  let engine = null;
  for (const [aa, opt] of [[true, { stencil: true, powerPreference: 'high-performance' }], [false, { stencil: true, powerPreference: 'default' }], [false, { powerPreference: 'low-power', disableWebGL2Support: true }]]) {
    try { engine = new BABYLON.Engine(canvas, aa, opt, false); break; }
    catch (e) { console.warn('WebGL denemesi:', e.message); const c = canvas.cloneNode(false); canvas.replaceWith(c); canvas = c; }
  }
  if (!engine) { const e = new Error('WebGL açılamadı'); e.webgl = true; throw e; }
  // Sayfa kapanırken ekran kartı belleği hemen bırakılsın; geri tuşuyla dönülürse oyun baştan yüklenir
  window.addEventListener('pagehide', () => { engine.stopRenderLoop(); const x = engine._gl && engine._gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); });
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  const scene = new BABYLON.Scene(engine);
  scene.clearColor = new BABYLON.Color4(0.81, 0.835, 0.85, 1);
  scene.skipPointerMovePicking = true;
  const ipc = scene.imageProcessingConfiguration;
  ipc.toneMappingEnabled = true;
  ipc.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
  ipc.exposure = 1.45; ipc.contrast = 1.1;
  ipc.vignetteEnabled = true; ipc.vignetteWeight = 0.9; ipc.vignetteStretch = 0.3;

  const world = new KG.World();
  const apt = KG.buildApartment(scene, world);
  KG.createCorridor(scene); // bina koridorunun kapıları, alarmı ve tavanı

  // ---------- Işıklar: bulutlu gün ışığı ----------
  // Dairenin gökyüzü ışığı ve ışık sekmeleri Blender'da hesaplandı (tex/lm.webp). Burada yalnızca güneş (gölgeli)
  // ve hareketli nesnelerin ortam ışığı var; o da bulundukları yere göre değişir (KG.setAmbient).
  function ambientFor(name, meshes) {
    const l = new BABYLON.HemisphericLight(name, new BABYLON.Vector3(0, 1, 0), scene);
    l.specular = new BABYLON.Color3(0.08, 0.08, 0.08); l.includedOnlyMeshes = meshes; return l;
  }
  const sun = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-0.3, -0.55, -0.78), scene);
  sun.position = new BABYLON.Vector3(4, 7, 9); sun.intensity = 0.9;
  sun.diffuse = new BABYLON.Color3(1, 0.93, 0.82); sun.specular = new BABYLON.Color3(0.3, 0.3, 0.3);
  sun.autoCalcShadowZBounds = true;

  // ---------- Kedi: Sele ----------
  const catVis = KG.createCat(scene, { shells: isTouch ? 6 : 10 }); // kürk katmanı: telefonda daha az
  const cat = new KG.CatController(world, 0.45, -1.3);
  cat.yaw = 0.25;

  const blobMat = new BABYLON.StandardMaterial('m_blob', scene);
  blobMat.diffuseTexture = KG.canvasTex(scene, 't_blob', 64, 64, KG.draw.blob, { alpha: true });
  blobMat.useAlphaFromDiffuseTexture = true; blobMat.disableLighting = true; blobMat.emissiveColor = BABYLON.Color3.Black();
  blobMat.zOffset = -2;
  const blob = BABYLON.MeshBuilder.CreateGround('blob', { width: 0.58, height: 0.8 }, scene);
  blob.material = blobMat; blob.isPickable = false;

  // Zıplama hedefi halkası
  const marker = BABYLON.MeshBuilder.CreateTorus('marker', { diameter: 0.24, thickness: 0.018, tessellation: 32 }, scene);
  const mm = new BABYLON.StandardMaterial('m_marker', scene);
  mm.emissiveColor = new BABYLON.Color3(1, 0.93, 0.6); mm.disableLighting = true; mm.alpha = 0.85;
  marker.material = mm; marker.isPickable = false; marker.setEnabled(false);

  const rig = new KG.FollowCam(scene);
  rig.yaw = cat.yaw;
  const input = KG.createInput(canvas);

  // ---------- Gölgeler (yalnızca yüksek kalitede) ----------
  const sg = new BABYLON.ShadowGenerator(isTouch ? 1024 : 2048, sun);
  sg.usePercentageCloserFiltering = true;
  sg.filteringQuality = BABYLON.ShadowGenerator.QUALITY_MEDIUM;
  sg.bias = 0.0015; sg.normalBias = 0.015; sg.setDarkness(0);
  if (!isTouch) sg.filteringQuality = BABYLON.ShadowGenerator.QUALITY_HIGH; // (yumuşayan gölge modu tavandan güneş sızdırıyordu)
  const sunStopM = new BABYLON.StandardMaterial('m_sunStop', scene); sunStopM.disableLighting = true;
  apt.statics.forEach(s => { s.mesh.receiveShadows = true; if (s.cast) sg.addShadowCaster(s.mesh, false); });
  // İç koridorun dışına ışık engeli: gölge haritasının kenar payı yüzünden duvar diplerinden güneş sızıp beyaz çizgi oluyordu
  for (const [x0, x1, z0, z1] of [[3.7, 5.3, -1.13, -0.95], [4.92, 5.3, -2.3, -0.95]]) {
    const b = BABYLON.MeshBuilder.CreateBox('sunStop', { width: x1 - x0, height: 2.9, depth: z1 - z0 }, scene);
    b.position.set((x0 + x1) / 2, 1.3, (z0 + z1) / 2); b.isPickable = false; b.freezeWorldMatrix(); sg.addShadowCaster(b, false);
    b.material = sunStopM;
  }
  const castStatic = sg.getShadowMap().renderList.slice();
  catVis.meshes.forEach(m => { sg.addShadowCaster(m, false); m.receiveShadows = true; });
  catVis.shells.forEach(m => { m.receiveShadows = true; }); // tüy katmanları gölge düşürmez, yalnızca alır
  // Başak: kanepede (human.js)
  const basak = KG.createBasak(scene, world);
  basak.meshes.forEach(m => { sg.addShadowCaster(m, false); m.receiveShadows = true; });
  apt.pushables.forEach(p => p.meshes.forEach(m => { sg.addShadowCaster(m, false); m.receiveShadows = true; }));
  apt.toy.meshes.forEach(m => sg.addShadowCaster(m, false));
  const toy = new KG.Pendulum(apt.toy.pivot, apt.toy.len); // kedi ağacındaki ipli top

  const castAll = sg.getShadowMap().renderList.slice();
  // Bina koridorunun parçaları (m_x*) ve oradaki ayakkabılar güneş ışığı almaz
  const sunOff = scene.meshes.filter(m => m.material && /^m_x/.test(m.material.name))
    .concat(apt.pushables.filter(p => p.node.position.z < -4.2).flatMap(p => p.meshes));
  const catLit = catVis.meshes.concat(catVis.shells); let wasOutside = false;
  sun.excludedMeshes = sunOff;

  // ---------- Hareketli nesnelerin ortam ışığı ----------
  const catAmb = ambientFor('ambCat', catVis.meshes.concat(catVis.shells));
  const basakAmb = ambientFor('ambBasak', basak.meshes.slice());
  KG.setAmbient(basakAmb, basak.center.x + 0.35, 0.75, basak.center.z, 0.9);
  // Sele'deki gibi: ışık almayan taraf koyu, ışığın geldiği yönden hafif parıltı (tende hacim okunsun)
  basakAmb.groundColor.scaleInPlace(0.55); basakAmb.specular.set(basakAmb.diffuse.r * 0.35, basakAmb.diffuse.g * 0.35, basakAmb.diffuse.b * 0.35);
  // Eşyalar bulundukları bölgeye göre gruplanır (her bölge için bir ışık)
  const zones = new Map();
  apt.pushables.forEach(p => {
    const n = p.node.position, k = Math.round(n.x / 1.6) + '|' + Math.round(n.z / 1.6);
    if (!zones.has(k)) zones.set(k, { x: n.x, y: n.y, z: n.z, m: [] }); zones.get(k).m.push(...p.meshes);
  });
  zones.forEach((v, k) => KG.setAmbient(ambientFor('amb' + k, v.m), v.x, v.y + 0.1, v.z, 1));
  KG.setAmbient(ambientFor('ambToy', apt.toy.meshes.slice()), 2.6, 1.1, -0.77, 1);
  KG.setAmbient(ambientFor('ambPlain', apt.baked.plain.slice()), 0.5, 1.1, 0.4, 1);
  const refl = KG.bakedEnv;
  M_reflect(apt.mats);
  function M_reflect(M) { // cam ve sıvılar odayı yansıtır
    for (const m of [M.glassCl, M.bottle, M.water, M.oil]) {
      m.reflectionTexture = refl; m.reflectionFresnelParameters = new BABYLON.FresnelParameters();
      m.reflectionFresnelParameters.leftColor = new BABYLON.Color3(0.9, 0.9, 0.9); m.reflectionFresnelParameters.rightColor = new BABYLON.Color3(0.08, 0.08, 0.08); m.reflectionFresnelParameters.power = 2.5;
    }
  }

  // ---------- Kalite ----------
  // Varsayılan her cihazda "Yüksek" (gölge + bloom + FXAA). Oyuncunun seçimi hatırlanır.
  // Telefonda kare hızı düşerse efektler kapanmaz; onun yerine çözünürlük kademeli düşürülür (aşağıda).
  let saved = null; try { saved = localStorage.getItem('kg.quality'); } catch (_) { }
  let high = saved ? saved === 'high' : true, pipeline = null, ssao = null;
  const dpr = window.devicePixelRatio || 1;
  // Çok büyük ekranda (4K, 5K) toplam 5 milyon pikselle sınırlı: her tam ekran katman pikselle birlikte büyür, ekran kartı belleği taşmasın
  const maxRes = () => Math.max(1, Math.min(dpr, high ? 2 : 1.5, Math.sqrt(5e6 / Math.max(1, innerWidth * innerHeight))));
  let resMax = maxRes(), res = resMax; // render çözünürlüğü = CSS piksel × res
  function applyRes() { engine.setHardwareScalingLevel(1 / res); }
  // Ayna: yüksek kalitede gerçek yansıma (yalnızca kedi yakındayken güncellenir), düşükte koyu parlak yüzey.
  let mirrorTex = null, mirrorLive = -1;
  function setupMirror() {
    const mr = apt.mirror;
    if (high && !mirrorTex) {
      mirrorTex = new BABYLON.MirrorTexture('mirrorTex', isTouch ? 512 : 1024, scene, true);
      mirrorTex.mirrorPlane = BABYLON.Plane.FromPositionAndNormal(new BABYLON.Vector3(mr.x, 0, 0), new BABYLON.Vector3(1, 0, 0));
      const keep = ['m_floor', 'm_wall', 'm_walldim', 'm_ceil', 'm_rugg', 'm_kgrey', 'm_kgrey2', 'm_ktop', 'm_steel', 'm_doorg', 'm_jamb', 'm_sbgrey', 'm_door', 'm_frame'];
      mirrorTex.renderList = apt.statics.filter(s => keep.includes(s.mesh.material && s.mesh.material.name)).map(s => s.mesh)
        .concat(catVis.meshes, apt.pushables.flatMap(p => p.meshes));
      mirrorTex.level = 0.9;
      mr.mat.diffuseColor = new BABYLON.Color3(0.05, 0.06, 0.065);
    }
    mr.mat.reflectionTexture = high ? mirrorTex : null;
    if (!high) mr.mat.diffuseColor = BABYLON.Color3.FromHexString('#59636a');
    mirrorLive = -1;
  }
  function updateMirror() {
    if (!mirrorTex || !high) return;
    const near = Math.hypot(cat.pos.x - apt.mirror.x, cat.pos.z - (apt.mirror.z0 + apt.mirror.z1) / 2) < 4.5 ? 1 : 0;
    if (near !== mirrorLive) { mirrorLive = near; mirrorTex.refreshRate = near ? 1 : 0; }
  }
  function applyQuality() {
    resMax = maxRes(); res = resMax; applyRes();
    // Düşük kalitede güneş gölgesi bir kez hesaplanıp dondurulur (yalnızca daire); yüksekte her karede
    const smap = sg.getShadowMap(); smap.renderList = high ? castAll : castStatic; smap.refreshRate = high ? 1 : 0;
    catVis.setFur(high); // tüy katmanları yalnızca yüksek kalitede
    setupMirror();
    // Köşelerde ve eşya diplerinde yumuşak gölge (ortam kapatması). Yalnızca PC'de ve yüksek kalitede.
    if (high && !isTouch && !ssao && BABYLON.SSAO2RenderingPipeline && BABYLON.SSAO2RenderingPipeline.IsSupported) {
      if (pipeline) { pipeline.dispose(); pipeline = null; } // sıra önemli: önce gölge, sonra parlama/kenar yumuşatma
      ssao = new BABYLON.SSAO2RenderingPipeline('ssao', scene, { ssaoRatio: 0.5, blurRatio: 1 }, [rig.cam]);
      ssao.radius = 0.8; ssao.totalStrength = 0.55; ssao.base = 0.12; ssao.samples = 12; ssao.maxZ = 30; ssao.expensiveBlur = true;
    } else if (!high && ssao) { ssao.dispose(); ssao = null; }
    if (high && !pipeline) {
      pipeline = new BABYLON.DefaultRenderingPipeline('pp', true, scene, [rig.cam]);
      if (!isTouch && !ssao) pipeline.samples = 4; // ssao varken sahne ön geçişe çizilir: MSAA görüntüyü değiştirmez, 150 MB'a varan bellek yer
      pipeline.fxaaEnabled = true;
      pipeline.bloomEnabled = true; pipeline.bloomThreshold = 0.82; pipeline.bloomWeight = 0.25;
      pipeline.bloomKernel = isTouch ? 24 : 48; pipeline.bloomScale = 0.5;
      pipeline.imageProcessingEnabled = true;
    } else if (!high && pipeline) { pipeline.dispose(); pipeline = null; }
    $('btnQuality').textContent = 'Kalite: ' + (high ? 'Yüksek' : 'Düşük');
  }
  applyQuality();
  $('btnQuality').addEventListener('click', () => { high = !high; try { localStorage.setItem('kg.quality', high ? 'high' : 'low'); } catch (_) { } applyQuality(); });

  // ---------- Arayüz ----------
  let toastT = 0;
  function toast(msg, sec) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); toastT = sec || 2; }
  // ---------- Görevler ----------
  // Her eşya bir görev + birkaç keşif görevi. Görev hapına basınca kalan/tamamlanan listesi açılır.
  const tasks = apt.pushables.filter(p => !p.noTask).map(p => ({ key: p, text: p.task, done: false }))
    .concat([
      { key: 'drink', text: 'Çeşmeden su iç', done: false },
      { key: 'tree', text: 'Kedi ağacının tepesine çık', done: false },
      { key: 'toy', text: 'Kedi ağacındaki topa vur', done: false },
      { key: 'mirror', text: 'Aynada kendine bak', done: false },
      { key: 'basakMeow', text: "Başak'a miyavla", done: false },
      { key: 'pet', text: 'Başak seni sevsin (yanında pati)', done: false },
      { key: 'lap', text: "Başak'ın kucağına çık", done: false },
      { key: 'out', text: 'Kapıdan bina koridoruna çık', done: false },
      { key: 'corridorEnd', text: 'Koridorun sonuna kadar yürü', done: false },
    ], KG.STORY_TASKS.map(t => ({ ...t, done: false })));
  let story = null, savedKeys = [];
  // İlerleme tarayıcıda saklanır (kg.done). Eşya görevinin anahtarı eşyanın adı; eşyalar yenilemede yerine döner, görev tamam kalır.
  const saveKey = t => typeof t.key === 'string' ? t.key : 'esya:' + t.key.name;
  try {
    const old = savedKeys = JSON.parse(localStorage.getItem('kg.done') || '[]');
    for (const t of tasks) if (old.includes(saveKey(t))) { t.done = true; if (typeof t.key !== 'string') t.key.counted = true; }
  } catch (_) { }
  function saveTasks() { try { localStorage.setItem('kg.done', JSON.stringify(tasks.filter(t => t.done).map(saveKey))); } catch (_) { } }
  function renderTasks() {
    const n = tasks.filter(t => t.done).length;
    $('objCount').textContent = `${n}/${tasks.length}`;
    const li = t => { const e = document.createElement('li'); e.textContent = t.text; return e; };
    $('taskTodo').replaceChildren(...tasks.filter(t => !t.done).map(li));
    $('taskDone').replaceChildren(...tasks.filter(t => t.done).map(li));
  }
  // Görev tamamlanınca true döner (ilk seferde)
  function completeTask(key, msg) {
    const t = tasks.find(x => x.key === key);
    if (!t || t.done) return false;
    t.done = true; renderTasks(); saveTasks();
    const n = tasks.filter(x => x.done).length;
    toast(`${msg} (${n}/${tasks.length})`, 2.6);
    if (n === tasks.length && key !== 'lift') story.finale(); // js/story.js
    return true;
  }
  renderTasks();
  if (tasks.some(t => t.done)) $('btnStart').textContent = 'Devam et';
  // Baştan başla: yanlışlıkla silinmesin diye iki kez basılır
  let sureT = 0;
  $('btnRestart').addEventListener('click', () => {
    const b = $('btnRestart');
    if (b.classList.contains('sure')) { try { localStorage.removeItem('kg.done'); localStorage.removeItem('kg.stats'); } catch (_) { } location.reload(); return; }
    b.classList.add('sure'); b.textContent = 'Emin misin? Yine bas';
    clearTimeout(sureT); sureT = setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Baştan başla'; }, 3500);
  });
  $('objective').addEventListener('click', () => {
    const open = $('tasks').classList.toggle('hidden') === false;
    $('objWrap').classList.toggle('open', open);
  });
  // Liste açıkken başka bir yere dokununca kapansın (joystick alanını kapatmasın)
  document.addEventListener('pointerdown', e => {
    if (!$('objWrap').contains(e.target)) { $('tasks').classList.add('hidden'); $('objWrap').classList.remove('open'); }
  }, true);

  let toyCool = 0;
  function onHit(a, b, v) { if (a.clink || b.clink) KG.Audio.clink(Math.min(0.6, v * 0.25)); else KG.Audio.thud(Math.min(0.5, v * 0.2)); }
  // Başak'ın tepkisi: sesin geldiği yere bakar, şaşırır, sonra Sele'ye döner. Üst üste gelirse söylenir.
  const SAY = { clink: ['Aaa! O neydi?', 'Kırılmadı inşallah!', 'Seleee! Dikkat et!'], soft: ['Hih! Ne düştü?', 'Seleee!', 'Yine ne buldun sen?'], many: ['Yine mi Sele? 😂', 'Evi başıma yıkacaksın!', 'Tamam, anladım, ilgi istiyorsun 😹'] };
  let falls = [], sayN = 0, sayT = 0;
  function basakReact(p) { // söylediği söz (söylemezse boş)
    const now = performance.now() / 1000; if (p.node.position.z < -4.1) return ''; // bina koridorundan duymaz
    falls = falls.filter(x => now - x < 40); falls.push(now); const many = falls.length >= 3;
    basak.startle(p.node.position, many);
    if (now < sayT) return ''; sayT = now + 3;
    const L = many ? SAY.many : p.clink ? SAY.clink : SAY.soft; return `Başak: "${L[sayN++ % L.length]}"`;
  }
  function onLand(p, fall, g) {
    if (p.floorItem) fall = Math.max(fall, 0.35); // yerdeki eşya devrilince de ses çıksın
    if (fall > 0.08) { if (p.clink) KG.Audio.clink(Math.min(1, fall)); else KG.Audio.thud(Math.min(1, fall * 0.8)); }
    if (g < 0.02 && fall > 0.25 && !p.noTask) story.onFall(p);
    const say = g < 0.02 && fall > 0.25 && !(p.noTask && p.kind === 'ball') ? basakReact(p) : '';
    const first = g < 0.02 && !p.counted; if (first) p.counted = true;
    if (!(first && completeTask(p, (say ? say + '  ' : '') + p.msg)) && say) toast(say, 2);
  }

  // Ses aç/kapat: seçim hatırlanır
  function setMuted(m) { KG.Audio.setMuted(m); $('btnMute').textContent = m ? '🔇' : '🔊'; $('btnMute').setAttribute('aria-label', m ? 'Sesi aç' : 'Sesi kapat'); }
  let mute0 = false; try { mute0 = localStorage.getItem('kg.mute') === '1'; } catch (_) { }
  setMuted(mute0);
  $('btnMute').addEventListener('click', () => { setMuted(!KG.Audio.muted); try { localStorage.setItem('kg.mute', KG.Audio.muted ? '1' : '0'); } catch (_) { } });

  function tryFullscreen() {
    const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!rq || document.fullscreenElement) return;
    try {
      const r = rq.call(el, { navigationUI: 'hide' });
      if (r && r.then) r.then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); }).catch(() => { });
    } catch (_) { }
  }
  $('btnFull').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else tryFullscreen();
  });
  // iPhone Safari'de sayfa tam ekran yapılamaz; tek yol ana ekrana ekleyip simgeden açmak (manifest: fullscreen).
  const standalone = navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  const canFull = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  const isIOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (standalone) $('btnFull').style.display = 'none';
  else if (!canFull && isIOS && /github\.io$|^localhost$/.test(location.hostname)) { // ana ekrana ekleme yalnızca asıl sitede işe yarar
    document.body.classList.add('ios-browser');
    $('btnFull').addEventListener('click', () => $('iosFull').classList.remove('hidden'));
    $('iosFullClose').addEventListener('click', () => $('iosFull').classList.add('hidden'));
  } else if (!canFull) $('btnFull').style.display = 'none';

  // Kuyruğun girebileceği engeller: kanepe yastıkları ve Sele'nin bastığı yüzeyden yüksek kutular
  const inSolid = (x, y, z, r) => {
    let v = 0; for (const p of apt.pillows) v = Math.max(v, p.pen(x, y, z, r));
    for (const b of world.boxes) if (b.maxY > cat.pos.y + 0.03 && y - r < b.maxY && y + r > b.minY && x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ)
      v = Math.max(v, Math.min(b.maxY - y, y - b.minY, x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z) + r);
    return v;
  };
  // Kanepede kalça ve omuz yastığa gömülmesin: Sele yavaşça öne kayar
  function pillowPush(dt) {
    if (!cat.grounded || cat.jump || cat.pos.y < 0.4 || cat.pos.y > 0.75) return;
    const s = Math.sin(cat.yaw), c = Math.cos(cat.yaw);
    for (const p of apt.pillows) for (const l of [-0.17, -0.06, 0.09]) {
      const v = p.pen(cat.pos.x + s * l, cat.pos.y + 0.12, cat.pos.z + c * l, 0.07); if (v < 1e-3) continue;
      const m = Math.min(v, dt * 0.6), x = cat.pos.x + p.n[0] * m, z = cat.pos.z + p.n[2] * m;
      if (Math.abs(world.groundAt(x, z, 0.03, cat.pos.y, 0.03) - cat.pos.y) < 0.03) { cat.pos.x = x; cat.pos.z = z; }
    }
  }
  const catSpine = ['hips', 'sp1', 'sp2', 'neck', 'head', 'thighL', 'shinL', 'thighR', 'shinR', 'upL', 'foreL', 'upR', 'foreR'].map(n => catVis.J[n].node); // Başak'ın eli bu çizgiyi izler
  let started = false;
  $('btnStart').addEventListener('click', () => {
    started = true;
    $('start').classList.add('hidden');
    KG.Audio.init(); KG.Audio.resume();
    if (isTouch) tryFullscreen();
    toast('Hadi Sele, evi keşfet! Masadaki eşyaları yere düşür 😼', 3);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) KG.Audio.resume(); });

  story = KG.createStory({ scene, world, apt, cat, basak, rig, tasks, completeTask, toast, renderTasks, saved: savedKeys });

  // ---------- Oyun döngüsü ----------
  let fpsT = 0, resT = 0, resN = 0, mirrorT = 0, lapT = 0, warm = 0, happyT = 0;
  const lastCat = cat.pos.clone();
  let meowDur = 0.8, swatSide = 1, swatWait = 0;
  const nearBasak = r => Math.hypot(cat.pos.x - basak.center.x, cat.pos.z - basak.center.z) < r + 0.35 && cat.pos.y > -0.01 && cat.pos.y < 0.8
    && Math.abs(cat.pos.x - basak.center.x) < r;
  engine.runRenderLoop(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
    input.poll();
    if (!started || story.active) { input.mx = input.my = 0; input.jump = input.swat = input.meow = false; }

    cat.update(dt, input, rig.yaw);
    pillowPush(dt);
    for (const e of cat.events) {
      if (e === 'meow') {
        story.onMeow();
        // Başak'ın yanında selamlama ("mrrp"), başka yerde rastgele normal / kısa / uzun miyav
        const near = nearBasak(1.4), dur = KG.Audio.meow(near && Math.random() < 0.7 ? 'trill' : undefined);
        cat.meowT = dur + 0.08; meowDur = dur + 0.08;
        if (near) { basak.pet(1); if (!completeTask('basakMeow', 'Başak: "Efendim Selişko?" 😊')) toast('Başak: "Efendim Selişko?" 😊', 2); }
        else toast('Sele: Miyav!', 1);
      }
      else if (e === 'jump') KG.Audio.swish();
      else if (e === 'land' || e === 'grab') KG.Audio.pat();
      else if (e === 'swat') { swatSide = KG.swatSide(cat, apt.pushables); swatWait = 0.15; } // pati önce kurulur, sonra değer
    }
    // Patinin eşyaya değdiği an (süpürmenin ortası): eşya o zaman fırlar
    if (swatWait > 0 && (swatWait -= dt) <= 0) {
        const hit = KG.catSwat(cat, apt.pushables, world, swatSide);
        const tb = toy.ball;
        if (hit) KG.Audio.swish();
        if (story.onSwat(hit) || hit) { /* televizyon, battaniye ya da eşya */ }
        else if (Math.hypot(tb.x - cat.pos.x, tb.z - cat.pos.z) < 0.5 && tb.y > cat.pos.y - 0.05 && tb.y < cat.pos.y + 0.6) {
          toy.hit(Math.sin(cat.yaw), Math.cos(cat.yaw), 1.5); KG.Audio.swish(); toyCool = 0.4;
          if (!completeTask('toy', 'Pat! Top sallanıyor 🧶')) toast('Pat!', 1);
        }
        else if (nearBasak(0.95)) { // Başak'ın yanında pati: sevilir, mırlar
          basak.pet(2.4); KG.Audio.purr(2.2); happyT = 6.5; // sevilince sırtüstü döner
          if (!completeTask('pet', 'Başak seni sevdi 💕 Mırr…')) toast('Başak seni sevdi 💕 Mırr…', 2);
        }
        else if (cat.pos.y < 0.05 && Math.hypot(cat.pos.x - apt.fountain.x, cat.pos.z - apt.fountain.z) < 0.45) {
          cat.startDrink(); story.onDrink(); KG.Audio.lap(); if (!completeTask('drink', 'Lık lık… su içtin 💧')) toast('Lık lık… su içtin 💧', 2);
        }
          }
    if (cat.grounded && !cat.jump && cat.pos.y > 1.3 && cat.pos.y < 1.6) completeTask('tree', 'Zirvedesin! Evi tepeden izliyorsun 🐾');
    // Bina koridoru: güneş orada yok (gölge haritası daireyle sınırlı), Sele dışarıdayken güneş ışığından çıkarılır
    const outside = cat.pos.z < -4.15;
    if (outside !== wasOutside) { wasOutside = outside; sun.excludedMeshes = outside ? sunOff.concat(catLit) : sunOff; }
    if (cat.pos.z < -4.7) completeTask('out', 'Sele dışarıda! Koridor baştan sona senin 🐾');
    if (cat.pos.z < -15.2) completeTask('corridorEnd', 'Koridorun sonu. Komşunun kapısından yemek kokusu geliyor 🚪');
    // Ayna: önünde durup aynaya bakınca (yaklaşık 1 sn)
    const mr = apt.mirror, facingMirror = Math.sin(cat.yaw) > 0.6;
    if (cat.pos.y < 0.1 && cat.pos.x > mr.x - 1.1 && cat.pos.z > mr.z0 && cat.pos.z < mr.z1 && facingMirror && cat.speed < 0.4) mirrorT += dt; else mirrorT = 0;
    if (mirrorT > 1) completeTask('mirror', 'Aynadaki bu güzel kedi de kim? 🪞');
    updateMirror();
    // Başak'ın kucağı: bacaklarının üstünde ~1 sn durunca
    const L = basak.lap, onLap = cat.grounded && !cat.jump && cat.pos.y > L.y0 && cat.pos.y < L.y1 && cat.pos.x > L.x0 && cat.pos.x < L.x1 && cat.pos.z > L.z0 && cat.pos.z < L.z1;
    lapT = onLap ? lapT + dt : 0;
    if (lapT > 1 && completeTask('lap', "Mırr… Başak'ın kucağı evin en sıcak yeri 💕")) { basak.pet(3); KG.Audio.purr(3); }
    if (onLap && lapT > 1) basak.pet(0.2);
    story.update(dt, started, onLap);
    basak.update(dt, cat, catSpine);
    KG.catPush(cat, apt.pushables);
    KG.updatePushables(world, apt.pushables, dt, onLand, onHit);
    // İpli top: Sele değince itilir, sonra kendi kendine sallanır
    toy.update(dt); toyCool -= dt;
    { const tb = toy.ball, dx = tb.x - cat.pos.x, dz = tb.z - cat.pos.z, d = Math.hypot(dx, dz);
      if (toyCool <= 0 && d < 0.17 && d > 1e-3 && tb.y > cat.pos.y - 0.03 && tb.y < cat.pos.y + 0.4) { toy.hit(dx / d, dz / d, 0.5 + cat.speed * 0.5); toyCool = 0.35; } }

    catVis.root.position.copyFrom(cat.pos); catVis.root.position.y += cat.stepOff; // basamakta gövde yumuşak yükselir
    catVis.root.rotation.y = cat.yaw;
    KG.setAmbient(catAmb, cat.pos.x, cat.pos.y + 0.15, cat.pos.z, 2.4);
    // Siyah kürkte biçimi dağınık ışık değil parıltı gösterir: ışığın geldiği yönden (çoğunlukla pencere) geniş bir
    // kürk parıltısı ver, ışık almayan tarafı koyulaştır. Yoksa Sele aydınlık odada düz bir siluete döner.
    catAmb.groundColor.scaleInPlace(0.4);
    const sp = v => Math.min(1.05, v * 1.1); // tavan lambasının hemen altında (bina koridoru) kürk gri-parlak olmasın
    catAmb.specular.set(sp(catAmb.diffuse.r), sp(catAmb.diffuse.g), sp(catAmb.diffuse.b));
    // Sele'nin bakacağı şey: yakındaki düşürülmemiş eşya, yoksa yakınsa Başak
    let look = null, lookD = 1.3;
    for (const p of apt.pushables) {
      if (p.counted) continue;
      const n = p.node.position, d = Math.hypot(n.x - cat.pos.x, n.z - cat.pos.z);
      if (d < lookD && Math.abs(n.y - cat.pos.y) < 1) { lookD = d; look = n; }
    }
    if (!look && Math.hypot(basak.head.x - cat.pos.x, basak.head.z - cat.pos.z) < 2.2) look = basak.head;
    if (happyT > 0) happyT -= dt;
    // Zıplama pozu için dikey ve yatay hız (konum farkından: hazır yaylı zıplamada da doğru çıkar)
    const cvy = (cat.pos.y - lastCat.y) / Math.max(dt, 1e-3), cvh = Math.hypot(cat.pos.x - lastCat.x, cat.pos.z - lastCat.z) / Math.max(dt, 1e-3);
    lastCat.copyFrom(cat.pos);
    catVis.update(dt, {
      look, happy: happyT > 0, greet: nearBasak(1.6), vy: cvy, vh: cvh, meowDur, swatSide,
      speed: cat.speed, airborne: !!cat.jump || !cat.grounded, idle: cat.idle,
      swatT: cat.swatT, meowT: cat.meowT, drinkT: cat.drinkT, land: cat.land,
      crouch: cat.crouch, climb: cat.climb, ledge: cat.ledge, acc: cat.acc, steer: cat.steer, w: cat.w, stepOff: cat.stepOff,
      ground: (x, z) => world.pawAt(x, z, cat.pos.y, 0.13), dbg: KG.catDbg, solid: inSolid,
      // Sele'nin yanında (sd: +1 sağ, -1 sol) devrilecek düz ve boş yer var mı?
      free: sd => { for (const d of [0.12, 0.27]) for (const f of [-0.18, 0, 0.2]) {
        const x = cat.pos.x + Math.cos(cat.yaw) * sd * d + Math.sin(cat.yaw) * f, z = cat.pos.z - Math.sin(cat.yaw) * sd * d + Math.cos(cat.yaw) * f, q = { x, z };
        if (Math.abs(world.groundAt(x, z, 0.03, cat.pos.y, 0.03) - cat.pos.y) > 0.02 || world.pushOut(q, 0.05, cat.pos.y, 0.2, 0.03)) return false;
      } return true; }
    });

    const gy = world.groundAt(cat.pos.x, cat.pos.z, 0.05, cat.pos.y + 0.01, 0);
    const hgt = cat.pos.y - gy, sc = Math.max(0.4, 1 - hgt * 0.5);
    const bs = catVis.shift || 0; // devrilince gövde yana kayar, gölge de onunla gelir
    blob.position.set(cat.pos.x + Math.cos(cat.yaw) * bs, Math.max(gy, world.pawAt(cat.pos.x, cat.pos.z, gy, 0.02)) + 0.004, cat.pos.z - Math.sin(cat.yaw) * bs);
    blob.scaling.set(sc, 1, sc); blob.rotation.y = cat.yaw;
    blobMat.alpha = Math.max(0.25, 1 - hgt * 0.6);

    const t = cat.target;
    if (t && started && !cat.jump && !story.active) {
      marker.setEnabled(true);
      marker.position.set(t.x, t.y + (Math.abs(t.y - 0.82) < 0.001 ? 0.045 : 0.012), t.z); // kanepe sırtının minderi çarpışma kutusundan 3.5 cm yüksek, halka içinde kalmasın
      const pulse = 1 + 0.12 * Math.sin(performance.now() * 0.008);
      marker.scaling.set(pulse, 1, pulse);
    } else marker.setEnabled(false);
    $('btnJump').classList.toggle('ready', !!(t && started));

    if (!story.camera()) rig.update(dt, cat, input);
    // Kamera kediye çok yaklaşınca kedi yarı saydam olsun, önü görünsün
    const vis = story.active ? 1 : KG.clamp((rig.cur - 0.22) / 0.2, 0.3, 1);
    if (vis !== catVis.vis) { catVis.vis = vis; catVis.setVisibility(vis); }
    input.consume();
    scene.render();

    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
    fpsT -= dt;
    if (fpsT <= 0) { fpsT = 0.5; { const f = engine.getFps(); $('fps').textContent = (isFinite(f) ? f.toFixed(0) : '–') + ' fps'; } }
    // Dinamik çözünürlük: 2 sn ortalama < 27 fps ise çözünürlüğü düşür, > 52 ise geri yükselt
    if (started && (warm += dt) > 4) { // ilk saniyelerdeki derleme takılması çözünürlüğü düşürmesin
      resT += dt; resN++;
      if (resT >= 2) {
        const avg = resN / resT; resT = 0; resN = 0;
        if (avg < 27 && res > 1) { res = Math.max(1, res - 0.25); applyRes(); }
        else if (avg > 52 && res < resMax) { res = Math.min(resMax, res + 0.25); applyRes(); }
      }
    }
  });

  window.addEventListener('resize', () => { resMax = maxRes(); if (res > resMax) { res = resMax; applyRes(); } engine.resize(); });
  scene.executeWhenReady(() => $('loading').classList.add('hidden'));

  // Test ve hata ayıklama için
  KG.game = { engine, scene, world, apt, cat, catVis, rig, input, tasks, basak, story, completeTask, setQuality: h => { high = h; applyQuality(); }, getRes: () => res };
};

// Önce ışık, geometri ve dokular yüklenir, sonra oyun başlar.
(function () {
  const el = document.getElementById('loading');
  window.KG.loadBaked(p => { el.textContent = 'Yükleniyor… %' + Math.round(p * 100); })
    .then(() => { el.textContent = 'Hazırlanıyor…'; return new Promise(r => setTimeout(r, 30)); })
    .then(() => window.KG.start())
    .catch(e => {
      console.error(e); el.classList.remove('hidden');
      if (!e.webgl) { el.textContent = 'Hata: ' + e.message; return; }
      el.style.whiteSpace = 'pre-line'; el.style.lineHeight = '1.6';
      el.textContent = 'Tarayıcı 3B grafiği (WebGL) açamadı.\n\n1. Tarayıcıyı tamamen kapatıp yeniden aç.\n2. Tarayıcı ayarlarında "donanım/grafik hızlandırma" açık olsun.\n3. Olmazsa başka bir tarayıcıyla dene.';
    });
})();
