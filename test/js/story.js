// Keşif görevleri (televizyon, gizli yerler, zincirleme yaramazlıklar), asansör ve bölüm sonu sahnesi.
(function () {
  const KG = window.KG = window.KG || {};
  const V = (x, y, z) => new BABYLON.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t), sat = t => KG.clamp(t, 0, 1);

  // ---------- Televizyon: kuş kanalı (kodla çizilir, yalnızca açıkken güncellenir) ----------
  KG.createTV = function (scene) {
    const W = 512, H = 288, tex = new BABYLON.DynamicTexture('t_tv', { width: W, height: H }, scene, true), c = tex.getContext();
    const m = new BABYLON.StandardMaterial('m_tv', scene); m.disableLighting = true; m.emissiveTexture = tex; m.diffuseColor = m.specularColor = BABYLON.Color3.Black();
    const p = BABYLON.MeshBuilder.CreatePlane('tvPicture', { width: 1.22, height: 0.66 }, scene);
    p.position.set(3.12, 1.06, 0.64); p.rotation.y = Math.PI / 2; p.material = m; p.isPickable = false; p.setEnabled(false);
    let on = false, t = 0, next = 0, song = 1, fly = -1, gone = 0;
    const bird = (x, y, s, col, belly, flap, dir) => {
      c.save(); c.translate(x, y); c.scale(s * dir, s);
      c.fillStyle = col; c.beginPath(); c.moveTo(-20, 0); c.lineTo(-44, 5 + flap * 5); c.lineTo(-22, 9); c.fill();
      c.beginPath(); c.ellipse(0, 0, 24, 17, -0.15, 0, 7); c.fill();
      c.fillStyle = belly; c.beginPath(); c.ellipse(5, 5, 16, 11, -0.1, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(18, -14, 12, 0, 7); c.fill();
      c.fillStyle = '#e8932e'; c.beginPath(); c.moveTo(28, -17); c.lineTo(39, -12); c.lineTo(28, -9); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.arc(21, -16, 2.6, 0, 7); c.fill();
      c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(-5, -2 - flap * 9, 16, 8 + Math.abs(flap) * 5, -0.5 - flap * 0.7, 0, 7); c.fill(); c.stroke();
      c.restore();
    };
    function draw() {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6fb4dc'); g.addColorStop(1, '#d7ebdc'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#7fae6c'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, 225 + 16 * Math.sin(x * 0.014 + 1)); c.lineTo(W, H); c.fill();
      c.strokeStyle = '#6b4a32'; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.moveTo(-10, 196); c.quadraticCurveTo(230, 172, 530, 206); c.stroke();
      c.fillStyle = '#5f9a4c'; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(30 + i * 43, 176 + 18 * Math.sin(i * 2.1) + 2 * Math.sin(t * 2 + i), 17, 7, i, 0, 7); c.fill(); }
      const hop = Math.floor(t / 1.6), hx = 210 + 70 * Math.sin(hop * 2.4), h = (t / 1.6) % 1, x0 = 210 + 70 * Math.sin((hop - 1) * 2.4), j = sat(h / 0.2);
      if (fly >= 0) { const f = t - fly; bird(hx + f * 260, 158 - f * 170, 1.35, '#3f7fc4', '#f2d9a8', Math.sin(t * 34), 1); }
      else if (gone <= 0) bird(x0 + (hx - x0) * j, 158 - Math.sin(j * Math.PI) * 26, 1.35, '#3f7fc4', '#f2d9a8', j < 1 ? Math.sin(t * 30) : 0, hx > x0 ? 1 : -1);
      const fx = (t * 70) % 760 - 100; bird(fx, 62 + 14 * Math.sin(t * 1.3), 0.7, '#c4503c', '#f0c9a0', Math.sin(t * 22), 1);
      tex.update(true);
    }
    draw(); // doku ilk kez dolmadan sahne hazır sayılmaz
    return {
      get on() { return on; },
      toggle() { on = !on; p.setEnabled(on); next = 0; song = 1.2; if (on) KG.Audio.click(); return on; },
      grab() { if (fly >= 0 || gone > 0) return false; fly = t; KG.Audio.chirp(); return true; }, // pati ekrana değdi: kuş kaçar
      update(dt, dist) { // dist: Sele'nin ekrana uzaklığı; kuş açıkken arada öter, uzaklaştıkça kısılır
        if (!on) return; t += dt;
        if ((song -= dt) <= 0) { song = 3.5 + Math.random() * 4; if (fly < 0 && gone <= 0 && dist < 6) KG.Audio.chirp(0.55 * (1 - dist / 6)); }
        if (fly >= 0 && t - fly > 1.4) { fly = -1; gone = 3; } if (gone > 0) gone -= dt;
        if ((next -= dt) <= 0) { next = 0.066; draw(); }
      },
    };
  };

  // ---------- Asansör: açılan kapı ve ışıklı kabin (asansör alanının sağ duvarında; boşluğu js/baked.js `corrShell`) ----------
  KG.liftAt = (x, y, z) => V(KG.CORR.lift + z, y, KG.CORR.L0 + 3.6 - x); // asansörün yerel noktası -> dünya
  KG.createLift = function (scene, world) {
    // Yerel eksenler: kapı düzlemi x = 3.6, kabin +x yönünde, kapının ortası z = 0; `root` hepsini yerine çevirir (KG.liftAt)
    const root = new BABYLON.TransformNode('lift', scene); root.position = KG.liftAt(0, 0, 0); root.rotation.y = Math.PI / 2;
    const X = 3.6, ZC = 0, Z0 = ZC - 0.5, Z1 = ZC + 0.5, XE = 4.75, H = 2.1, meshes = [];
    const mat = (n, w, h, draw) => {
      const m = new BABYLON.StandardMaterial('m_lift' + n, scene); m.disableLighting = true; m.diffuseColor = m.specularColor = BABYLON.Color3.Black();
      m.emissiveTexture = KG.canvasTex(scene, 't_lift' + n, w, h, draw); return m;
    };
    const steel = (a, b) => (c, w, h) => { // fırçalanmış çelik: yukarıdan aşağı koyulaşır
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const R = KG.rng(7); for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},.035)`; c.fillRect(R() * w, R() * h, 1, 1 + R() * 14); }
    };
    const door = mat('Door', 128, 256, steel('#85878a', '#66686b')), wall = mat('Wall', 128, 256, steel('#98938a', '#6d675e')), jamb = mat('Jamb', 8, 64, steel('#a39f97', '#837e75'));
    const floor = mat('Floor', 128, 128, (c, w, h) => { c.fillStyle = '#5a5148'; c.fillRect(0, 0, w, h); const R = KG.rng(3); for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '255,240,220' : '0,0,0'},.06)`; c.fillRect(R() * w, R() * h, 2, 2); } c.strokeStyle = '#746859'; c.lineWidth = 5; c.strokeRect(9, 9, w - 18, h - 18); });
    const ceil = mat('Ceil', 64, 64, (c, w, h) => { c.fillStyle = '#8d8980'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff8e8'; c.fillRect(14, 14, 36, 36); });
    const panel = mat('Panel', 64, 160, (c, w, h) => {
      c.fillStyle = '#3a3b3d'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.font = 'bold 17px sans-serif';
      ['4', '3', '2', '1', 'Z'].forEach((s, i) => { c.fillStyle = i === 4 ? '#ffd76a' : '#d8d8d6'; c.beginPath(); c.arc(w / 2, 20 + i * 30, 12, 0, 7); c.fill(); c.fillStyle = '#333'; c.fillText(s, w / 2, 26 + i * 30); });
    });
    const add = (m, mt) => { m.material = mt; m.isPickable = false; m.parent = root; meshes.push(m); return m; };
    const box = (n, x0, y0, z0, x1, y1, z1, mt) => { const m = BABYLON.MeshBuilder.CreateBox(n, { width: x1 - x0, height: y1 - y0, depth: z1 - z0 }, scene); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return add(m, mt); };
    box('liftSide', X + 0.04, 0, Z0 - 0.04, XE, H, Z0, wall); box('liftSide', X + 0.04, 0, Z1, XE, H, Z1 + 0.04, wall); box('liftBack', XE, 0, Z0 - 0.04, XE + 0.04, H, Z1 + 0.04, wall);
    box('liftFloor', X - 0.001, -0.04, Z0, XE, 0.004, Z1, floor); box('liftCeil', X + 0.04, H, Z0, XE, H + 0.04, Z1, ceil);
    box('liftJamb', 3.555, 0, Z0 - 0.006, X + 0.04, H, Z0 + 0.012, jamb); box('liftJamb', 3.555, 0, Z1 - 0.012, X + 0.04, H, Z1 + 0.006, jamb); box('liftJamb', 3.555, H - 0.012, Z0, X + 0.04, H + 0.006, Z1, jamb);
    box('liftRail', XE - 0.05, 0.86, Z0 + 0.1, XE - 0.025, 0.9, Z1 - 0.1, door); box('liftPanel', 3.95, 1.0, Z1 - 0.012, 4.13, 1.45, Z1, panel);
    const L = box('liftDoorL', X + 0.012, 0.004, Z0, X + 0.03, H - 0.01, ZC - 0.002, door), R = box('liftDoorR', X + 0.012, 0.004, ZC + 0.002, X + 0.03, H - 0.01, Z1, door), zl = L.position.z, zr = R.position.z;
    const seam = box('liftSeam', X + 0.031, 0, ZC - 0.006, X + 0.036, H, ZC + 0.006, jamb); // kapılar kapalıyken aradan ışık sızmasın
    box('liftSill', X - 0.05, 0, Z0, X + 0.04, 0.005, Z1, jamb);
    // Kapı üstündeki kat göstergesi
    const dt = new BABYLON.DynamicTexture('t_liftNo', { width: 128, height: 64 }, scene, true), dm = new BABYLON.StandardMaterial('m_liftNo', scene); dm.disableLighting = true; dm.emissiveTexture = dt; dm.diffuseColor = dm.specularColor = BABYLON.Color3.Black();
    const no = BABYLON.MeshBuilder.CreatePlane('liftNo', { width: 0.2, height: 0.1 }, scene); no.position.set(3.592, 2.28, ZC); no.rotation.y = Math.PI / 2; add(no, dm);
    let shown = '', open = 0, want = 0;
    function floorNo(s) { if (s === shown) return; shown = s; const c = dt.getContext(); c.fillStyle = '#17181a'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#ff9a3c'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.fillText(s, 64, 49); dt.update(true); }
    floorNo('4');
    const gate = world.liftGate, setGate = shut => { const i = world.segs.indexOf(gate); if (shut && i < 0) world.segs.push(gate); if (!shut && i >= 0) world.segs.splice(i, 1); };
    return {
      meshes, floorNo, get open() { return open; },
      set(o, now) { if (o !== want && !now) KG.Audio.slide(); want = o; if (now) open = o; },
      deep: p => p.x > 4.3 && p.z < KG.CORR.L0 - 0.35,
      update(dt2) {
        open += KG.clamp(want - open, -dt2 / 1.5, dt2 / 1.5); setGate(open < 0.85);
        const s = ease(open) * 0.485; L.position.z = zl - s; R.position.z = zr + s; seam.setEnabled(open < 0.02);
      },
    };
  };

  // ---------- Görevler ve sahneler ----------
  KG.STORY_TASKS = [
    { key: 'tv', text: 'Kumandaya pati at, televizyonu aç' },
    { key: 'tvbird', text: 'Televizyondaki kuşu yakala' },
    { key: 'bed', text: 'Gizli yer: radyatördeki pembe yatakta otur' },
    { key: 'stool', text: 'Gizli yer: taburenin altına saklan' },
    { key: 'sun', text: 'Gizli yer: şezlongda uzanıp güneşlen' },
    { key: 'knead', text: 'Mavi battaniyede hamur yoğur (4 pati)' },
    { key: 'ball', text: 'Oyun topunu mutfak halısına götür' },
    { key: 'slipper', text: 'Kapıdaki pembe terliği eve taşı' },
    { key: 'wet', text: "Su iç, hemen Başak'ın kucağına koş" },
    { key: 'chain', text: 'Yaramazlık serisi: 15 saniyede 3 eşya devir' },
  ];

  KG.createStory = function (o) {
    const { scene, world, apt, cat, basak, rig, tasks, completeTask, toast } = o, $ = id => document.getElementById(id);
    const tv = KG.createTV(scene), lift = KG.createLift(scene, world), P = n => apt.pushables.find(p => p.name === n), ball = P('Oyun topu'), slippers = [P('Pembe terlik'), P('Pembe terlik ')];
    const home = apt.pushables.map(p => ({ p, x: p.node.position.x, y: p.node.position.y, z: p.node.position.z, half: p.half, up: p.upright }));
    let T = 0, bedT = 0, stoolT = 0, kneads = 0, drankAt = -99, wasLap = false, falls = [], tidied = false;
    const ST = { t: 0, falls: 0, meows: 0 }; try { Object.assign(ST, JSON.parse(localStorage.getItem('kg.stats') || '{}')); } catch (_) { }
    let saveT = 0; const saveStats = () => { try { localStorage.setItem('kg.stats', JSON.stringify(ST)); } catch (_) { } };

    // Sahne: { t, len, shots: [[süre, başta(), kamera(u, t)]] }; oynarken oyuncu Sele'yi yönetemez
    let scn = null, pend = 0;
    const LV = KG.liftAt;
    const say = s => { $('cineText').textContent = s || ''; };
    const cam = (p, q, t) => { rig.cam.position.copyFrom(p); rig.cam.setTarget(q || t); };
    function play(shots, done) { scn = { i: -1, t: 0, shots, done }; document.body.classList.add('cine'); }
    function stopScene() { const d = scn.done; scn = null; say(''); document.body.classList.remove('cine'); if (d) d(); }
    const skip = () => { if (scn && scn.age > 0.8 && !scn.noSkip) scn.skip = true; };
    window.addEventListener('keydown', e => { if (!e.repeat) skip(); }); $('cine').addEventListener('pointerdown', skip);

    const allDone = () => tasks.every(t => t.done || t.key === 'lift');
    function addLiftTask() { if (!tasks.some(t => t.key === 'lift')) { tasks.push({ key: 'lift', text: 'Final: koridordaki asansöre bin', done: false }); o.renderTasks(); } }
    function openLift(now) { addLiftTask(); lift.set(1, now); }

    // Bütün görevler bitince: önce Başak, sonra koridorda açılan asansör
    function finale() {
      const H = () => { const n = scene.getTransformNodeByName('basakHead'); n.computeWorldMatrix(true); return n.getAbsolutePosition().clone(); };
      play([
        [4.6, () => { say('Başak: "Bugün evin altını üstüne getirdin Sele. Aferin sana!"'); basak.pet(0.1); },
          u => { const h = H(), a = 0.5 - 0.35 * ease(u); cam(V(h.x + 1.25 - 0.45 * u, h.y + 0.18, h.z + a), V(h.x, h.y + 0.02 - 0.05 * (1 - u), h.z)); }],
        [4.4, () => { say('Ding! Koridordan bir ses geldi…'); KG.Audio.ding(); openLift(); },
          u => cam(LV(2.0 + 0.25 * u, 0.75 + 0.1 * u, 1.25 - 0.35 * u), LV(3.6, 0.95, -0.05))],
        [2.6, () => { say('Asansör açık, seni bekliyor.'); cat.meowT = KG.Audio.meow() + 0.08; },
          u => { const s = Math.sin(cat.yaw), c = Math.cos(cat.yaw); cam(V(cat.pos.x + s * 0.75 + c * 0.25, cat.pos.y + 0.34, cat.pos.z + c * 0.75 - s * 0.25), V(cat.pos.x, cat.pos.y + 0.24, cat.pos.z)); }],
      ], () => { lift.set(1, true); addLiftTask(); rig.yaw = cat.yaw; toast('Yeni görev: koridordaki asansöre bin 🛗', 4); });
    }

    // Sele kabine girince: kapıya döner, kapı kapanır, kat göstergesi iner, bölüm sonu kartı çıkar
    function ride() {
      const x0 = cat.pos.x, z0 = cat.pos.z, yaw0 = cat.yaw, to = LV(4.2, 0, 0); cat.vx = cat.vz = 0;
      play([
        [2.2, () => say(''), u => { const k = ease(sat(u * 1.6)); cat.pos.x = x0 + (to.x - x0) * k; cat.pos.z = z0 + (to.z - z0) * k; cat.yaw = yaw0 + KG.angDiff(0, yaw0) * k; cam(LV(2.45, 0.6, 0.25 * (1 - u)), LV(4.1, 0.42, 0)); }],
        [2.4, () => { cat.meowT = KG.Audio.meow() + 0.08; say('Sele: Miyav!'); }, (u, t) => { if (t > 0.7) lift.set(0); cam(LV(2.45, 0.6 + 0.25 * u, 0), LV(4.1, 0.42 + 0.35 * u, 0)); }],
        [3.4, () => { say(''); KG.Audio.ding(); }, u => { lift.floorNo(['4', '3', '2', '1', 'Z'][Math.min(4, Math.floor(u * 5.5))]); cam(LV(2.45 - 0.2 * u, 0.85 + 0.7 * ease(sat(u * 1.6)), 0), LV(3.6, 0.77 + 1.35 * ease(sat(u * 1.6)), 0)); $('fade').style.opacity = sat((u - 0.7) / 0.3); }],
      ], endCard);
      scn.noSkip = true;
    }
    function endCard() {
      completeTask('lift', 'Sele aşağı iniyor'); saveStats(); KG.Audio.ding();
      const m = Math.max(1, Math.round(ST.t / 60)), n = tasks.length;
      $('endStats').replaceChildren(...[`Görevler: ${n}/${n}`, `Süre: ${m >= 60 ? Math.floor(m / 60) + ' sa ' : ''}${m % 60} dk`, `Düşen eşya: ${ST.falls}`, `Miyav: ${ST.meows}`].map(s => { const li = document.createElement('li'); li.textContent = s; return li; }));
      $('end').classList.remove('hidden'); ended = true;
    }
    let ended = false, sure = 0;
    $('endStay').addEventListener('click', () => {
      $('end').classList.add('hidden'); ended = false; $('fade').style.opacity = 0; lift.floorNo('4'); lift.set(1, true); lift.update(0);
      cat.pos.copyFrom(LV(2.75, 0, 0)); cat.yaw = 0; rig.yaw = 0; rig.target = null; cat.idle = 0;
    });
    $('endAgain').addEventListener('click', () => {
      const b = $('endAgain'); if (!sure) { sure = 1; b.textContent = 'Emin misin? Yine bas'; setTimeout(() => { sure = 0; b.textContent = 'Baştan başla'; }, 3500); return; }
      try { localStorage.removeItem('kg.done'); localStorage.removeItem('kg.stats'); } catch (_) { } location.reload();
    });

    // Sele koridorun ilerisindeyken Başak dağınıklığı toplar: seri görevi eşya bitince kilitlenmesin
    function tidy() {
      const down = home.filter(h => !h.p.noTask && Math.hypot(h.p.node.position.x - h.x, h.p.node.position.z - h.z) + Math.abs(h.p.node.position.y - h.y) > 0.25);
      if (down.length < 4) return false;
      for (const h of down) { const p = h.p; p.half = h.half; p.upright = h.up; p.vx = p.vy = p.vz = 0; p.tumble = p.knocked = p.pulled = false; p.pullT = 0; p.rollA = 0; p.yaw = 0; p.sleep = p.grounded = true; p.node.position.set(h.x, h.y, h.z); p.node.rotationQuaternion = BABYLON.Quaternion.Identity(); }
      return true;
    }

    // Kayıtta her şey tamamsa: bölüm bitmişse asansör açık bekler, bitmemişse final sahnesi oynar (ör. son kalan görev oyundan kaldırıldıysa)
    if (allDone()) { if ((o.saved || []).includes('lift')) { openLift(true); tasks.find(t => t.key === 'lift').done = true; o.renderTasks(); } else pend = 1.5; }
    return {
      tv, lift, stats: ST, play, get active() { return !!scn || ended; },
      finale() { pend = 2.6; },
      onMeow() { ST.meows++; },
      onDrink() { drankAt = T; },
      onFall(p) { // yere düşen ya da devrilen eşya
        ST.falls++; falls = falls.filter(f => T - f.t < 15 && f.p !== p); falls.push({ p, t: T });
        if (falls.length >= 3) completeTask('chain', 'Üç eşya, on beş saniye. Fırtına gibi geçtin 🌪️');
      },
      // Pati: true dönerse vuruş burada karşılandı
      onSwat(hit) {
        if (hit && hit.name === 'Kumanda') {
          const on = tv.toggle(); basak.startle(V(3.1, 1.06, 0.64));
          if (!(on && completeTask('tv', 'Televizyon açıldı. Başak: "Kumandaya kim bastı?" 📺'))) toast(on ? 'Televizyon açıldı 📺' : 'Televizyon kapandı', 1.8);
          return true;
        }
        if (hit) return false;
        if (tv.on && cat.pos.y > 0.5 && cat.pos.x > 2.6 && cat.pos.z > -0.1 && cat.pos.z < 1.4 && Math.sin(cat.yaw) > 0.3) {
          if (tv.grab() && !completeTask('tvbird', 'Hop! Kuş kaçtı ama az kalsındı 🐦')) toast('Kuş yine kaçtı 🐦', 1.6);
          return true;
        }
        if (cat.pos.y > 0.8 && cat.pos.y < 0.95 && cat.pos.x < -3.4 && cat.pos.x > -4.1 && cat.pos.z > 0.45 && cat.pos.z < 1.15) {
          KG.Audio.purr(1.2); if (++kneads >= 4 && completeTask('knead', 'Hamur kıvamında. Mırr… 🥐')) return true;
          toast(kneads < 4 ? `Hamur yoğuruyor… ${kneads}/4` : 'Mırr… 🥐', 1.2); return true;
        }
        return false;
      },
      update(dt, started, onLap) {
        T += dt; tv.update(dt, Math.hypot(cat.pos.x - 3.12, cat.pos.z - 0.64)); lift.update(dt);
        if (scn) {
          const s = scn; s.age = (s.age || 0) + dt; s.t += dt;
          if (s.i < 0 || s.t >= s.shots[s.i][0]) { if (s.i >= 0) s.shots[s.i][2](1, s.shots[s.i][0]); s.i++; s.t = 0; if (s.i >= s.shots.length) { stopScene(); return; } s.shots[s.i][1](); }
          if (s.skip) { stopScene(); return; }
        }
        if (!started || scn || ended) return;
        ST.t += dt; if ((saveT -= dt) < 0) { saveT = 10; saveStats(); }
        const p = cat.pos, still = cat.idle;
        bedT = p.x > 2.9 && p.z > 1.55 && p.z < 2.2 && Math.abs(p.y - 0.615) < 0.04 && still > 2.4; if (bedT) completeTask('bed', 'Altı sıcak, üstü pembe. En gizli köşe burası 💗');
        stoolT = p.y < 0.05 && [[1.15, 1.18], [1.42, -0.2]].some(q => Math.hypot(p.x - q[0], p.z - q[1]) < 0.17) ? stoolT + dt : 0; if (stoolT > 1.2) completeTask('stool', 'Kimse seni göremez. Kuyruğun hariç 🫣');
        if (still > 7 && Math.abs(p.y - 0.45) < 0.04 && p.x > 1.4 && p.x < 3 && p.z > 1.4 && p.z < 2.3) completeTask('sun', 'Güneş, şezlong, uyku. Hayat bu ☀️');
        const b = ball.node.position; if (b.y < 0.1 && b.x > -0.05 && b.x < 2.05 && b.z > -3.3 && b.z < -1.45) completeTask('ball', 'Gol! Top mutfak halısında ⚽');
        if (slippers.some(s => s.node.position.z > -3.9)) completeTask('slipper', 'Terlik içeride. Başak: "Öteki nerede?" 🥿');
        if (onLap && !wasLap && T - drankAt < 25 && completeTask('wet', 'Başak: "Ay, bıyıkların sırılsıklam!" 💦')) basak.startle(cat.pos); wasLap = onLap;
        if (p.z < -7.5 && !tidied && tidy()) tidied = true;
        if (tidied && p.z > -3.6) { tidied = false; toast('Başak: "Ortalığı topladım Sele, rica ederim." 🙃', 3); }
        if (pend > 0 && (pend -= dt) <= 0) { if (cat.grounded && !cat.jump) finale(); else pend = 0.2; }
        if (lift.open > 0.95 && lift.deep(p)) ride();
      },
      // Sahne kamerası; true dönerse takip kamerası çalışmaz
      camera() { if (!scn || scn.i < 0 || scn.i >= scn.shots.length) return ended; const s = scn.shots[scn.i]; s[2](sat(scn.t / s[0]), scn.t); return true; },
    };
  };
})();
