// Daire: salon + mutfak tezgâhı + pencere önü köşe (1. foto), gri mutfak + giriş + koridor ağzı (2. foto).
// Birimler metre. x: sağa (TV duvarı +x), z: ileri (yuvarlak cumba penceresi +z), y: yukarı.
// Kamera başlangıçta odanın arkasından (z = -3) pencereye doğru bakar.
(function () {
  const KG = window.KG = window.KG || {};
  const H = 2.7;        // tavan yüksekliği
  const WIN_TOP = 2.3;  // pencere üst kasası

  KG.buildApartment = function (scene, world) {
    const D = KG.draw;
    const tex = (n, w, h, f, o) => KG.canvasTex(scene, n, w, h, f, o);
    const T = {
      wood: tex('t_wood', 1024, 1024, D.wood),
      fabric: tex('t_fabric', 256, 256, D.fabric),
      knit: tex('t_knit', 256, 256, D.knit),
      folds: tex('t_folds', 256, 16, D.folds),
      zebra: tex('t_zebra', 16, 256, D.zebra, { alpha: true }),
      view: tex('t_view', 2048, 1024, D.view),
      viewFloor: tex('t_viewFloor', 1024, 1024, D.viewFloor),
      palm: tex('t_palm', 256, 384, D.palm),
      agave: tex('t_agave', 256, 320, D.agave),
      sea: tex('t_sea', 256, 320, D.sea),
      wicker: tex('t_wicker', 256, 256, D.wicker),
    };
    T.fabric.uScale = T.fabric.vScale = 3;
    T.knitRug = tex('t_knitRug', 256, 256, D.knit);
    T.knitRug.uScale = 9; T.knitRug.vScale = 12;

    function mat(name, hex, o) {
      o = o || {};
      const m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = BABYLON.Color3.FromHexString(hex);
      const s = o.spec != null ? o.spec : 0.03;
      m.specularColor = new BABYLON.Color3(s, s, s);
      m.specularPower = o.power || 32;
      if (o.tex) m.diffuseTexture = o.tex;
      if (o.alpha != null) m.alpha = o.alpha;
      if (o.emissive) m.emissiveColor = BABYLON.Color3.FromHexString(o.emissive);
      if (o.twoSided) m.backFaceCulling = false;
      if (o.alphaTex) m.useAlphaFromDiffuseTexture = true;
      m.maxSimultaneousLights = 4;
      return m;
    }
    const M = {
      wall: mat('m_wall', '#ece6dc'),
      ceil: mat('m_ceil', '#f3f0ea', { twoSided: true }),
      floor: mat('m_floor', '#ffffff', { tex: T.wood, spec: 0.12, power: 48, twoSided: true }),
      frame: mat('m_frame', '#f5f5f2', { spec: 0.15 }),
      glass: mat('m_glass', '#cfe0e6', { alpha: 0.1, spec: 0.7, power: 128 }),
      curtain: mat('m_curtain', '#46474c', { tex: T.folds }),
      sheer: mat('m_sheer', '#ffffff', { tex: T.folds, alpha: 0.5, twoSided: true, emissive: '#3a3a3a' }),
      blind: mat('m_blind', '#ffffff', { tex: T.zebra, twoSided: true, alphaTex: true }),
      sofa: mat('m_sofa', '#d8d4cd', { tex: T.fabric }),
      chaise: mat('m_chaise', '#6c6d72', { tex: T.fabric }),
      throwW: mat('m_throw', '#f1ede4', { tex: T.knit }),
      knitG: mat('m_knitg', '#dfe2cc', { tex: T.knit }),
      black: mat('m_black', '#1e1e20', { spec: 0.2 }),
      black2: mat('m_black2', '#1e1e20', { spec: 0.2, twoSided: true }),
      metal: mat('m_metal', '#9a9a9a', { spec: 0.6, power: 64 }),
      oak: mat('m_oak', '#ffffff', { tex: T.wood, spec: 0.1 }),
      cabinet: mat('m_cab', '#ebe9e3', { spec: 0.06 }),
      cabinet2: mat('m_cab2', '#dedbd4'),
      sbGrey: mat('m_sbgrey', '#56595e', { spec: 0.08 }),
      screen: mat('m_screen', '#0c0c0e', { spec: 0.6, power: 96 }),
      speaker: mat('m_spk', '#f4f4f2', { spec: 0.12 }),
      woofer: mat('m_woof', '#2b2b2d'),
      sisal: mat('m_sisal', '#cdb27f', { tex: T.fabric }),
      plush: mat('m_plush', '#dccab0', { tex: T.fabric }),
      pink: mat('m_pink', '#f0a5c0', { tex: T.fabric }),
      cardboard: mat('m_card', '#c7a274'),
      rugCream: mat('m_rugc', '#ece6da', { tex: T.knitRug }),
      rugGrey: mat('m_rugg', '#9c9c99', { tex: T.knitRug }),
      plant: mat('m_plant', '#3f7a3c', { spec: 0.15 }),
      plant2: mat('m_plant2', '#5c9a4a', { spec: 0.15 }),
      potWhite: mat('m_pot', '#f1efe9'),
      terracotta: mat('m_terra', '#b86f4c'),
      flower: mat('m_flower', '#e86a8a'),
      blueKnit: mat('m_blue', '#7d93b5', { tex: T.knit }),
      roseGold: mat('m_rose', '#d9a89a', { spec: 0.5, power: 64 }),
      water: mat('m_water', '#8fc3dc', { spec: 0.8, power: 96, alpha: 0.85 }),
      door: mat('m_door', '#f3f2ee', { spec: 0.05 }),
      paper: mat('m_paper', '#f7f7f5'),
      red: mat('m_red', '#d23a2f', { spec: 0.3 }),
      xWall: mat('m_xwall', '#c8bba6'), xCarpet: mat('m_xcarpet', '#a79e90'), xCeil: mat('m_xceil', '#efece6'), xSkirt: mat('m_xskirt', '#8f9296'),
      xDoor: mat('m_xdoor', '#d9d2c4', { spec: 0.1 }), xWhite: mat('m_xwhite', '#ece9e2'), xMarble: mat('m_xmarble', '#8d8a84', { spec: 0.4 }),
      xSteel: mat('m_xsteel', '#b9bcc0', { spec: 0.6 }), xRed: mat('m_xred', '#c5281c', { spec: 0.3 }), xMat: mat('m_xmat', '#5b4a3c'),
      xLight: mat('m_xlight', '#ffffff', { emissive: '#fff4dc' }), xExit: mat('m_xexit', '#1f9d55', { emissive: '#1c8f4e' }),
      skin: mat('m_skin', '#f1c9a5'),
      bulb: mat('m_bulb', '#fff6dc', { emissive: '#fff0c8' }),
      radiator: mat('m_rad', '#f6f6f4', { spec: 0.2 }),
      printPalm: mat('m_ppalm', '#ffffff', { tex: T.palm }),
      printAgave: mat('m_pagave', '#ffffff', { tex: T.agave }),
      printSea: mat('m_psea', '#ffffff', { tex: T.sea }),
      wicker: mat('m_wicker', '#ffffff', { tex: T.wicker }),
      bottle: mat('m_bottle', '#cfe6f3', { alpha: 0.55, spec: 0.8, power: 96 }),
      blueCap: mat('m_cap', '#2156b8', { spec: 0.3 }),
      mug: mat('m_mug', '#f3efe7', { spec: 0.3 }),
      // 2. foto: gri parlak mutfak, beyaz tezgâh, mavi cam panel, inox
      kGrey: mat('m_kgrey', '#c4bfb6', { spec: 0.55, power: 80 }),
      kGrey2: mat('m_kgrey2', '#bbb6ad', { spec: 0.55, power: 80 }),
      kTop: mat('m_ktop', '#f2f2f0', { spec: 0.35, power: 64 }),
      splash: mat('m_splash', '#7f9fad', { spec: 0.9, power: 128 }),
      steel: mat('m_steel', '#c3c6c9', { spec: 0.8, power: 96 }),
      hob: mat('m_hob', '#141517', { spec: 0.9, power: 128 }),
      doorGrey: mat('m_doorg', '#a9a8a4', { spec: 0.1 }),
      jamb: mat('m_jamb', '#a5a9ad', { spec: 0.1 }),
      wallDim: mat('m_walldim', '#a9a49c'),
      mirror: mat('m_mirror', '#59636a', { spec: 0.9, power: 128 }),
      orange: mat('m_orange', '#f08a1c', { spec: 0.25 }),
      slipper: mat('m_slipper', '#f2a43a'),
      oil: mat('m_oil', '#d9a521', { alpha: 0.75, spec: 0.8, power: 96 }),
      glassCl: mat('m_glasscl', '#e4eef2', { alpha: 0.35, spec: 0.9, power: 128 }),
      redBottle: mat('m_redb', '#c8232c', { spec: 0.45, power: 64 }),
      magnet1: mat('m_mag1', '#d8453a'), magnet2: mat('m_mag2', '#3a6fd8'), magnet3: mat('m_mag3', '#f2c230'),
      woodBowl: mat('m_bowl', '#b98a52', { spec: 0.15 }),
    };

    // ---------- yardımcılar ----------
    const statics = [];
    function reg(m, o) {
      o = o || {};
      m.isPickable = !!o.cam;
      if (o.cam) m.metadata = { camBlock: true };
      statics.push({ mesh: m, cam: !!o.cam, cast: o.cast !== false });
      return m;
    }
    // min/max köşeleriyle eksen hizalı kutu. collide:true ise çarpışma kutusu da ekler.
    const dbgBoxes = [];
    function box(n, x0, y0, z0, x1, y1, z1, mt, o) {
      o = o || {};
      dbgBoxes.push([n, x0, y0, z0, x1, y1, z1, mt.name]);
      const m = BABYLON.MeshBuilder.CreateBox(n, { width: x1 - x0, height: y1 - y0, depth: z1 - z0 }, scene);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      m._dim = [x1 - x0, y1 - y0, z1 - z0];
      m.material = mt;
      if (o.collide) world.addBox(x0, y0, z0, x1, y1, z1, { jump: o.jump !== false, name: n });
      return reg(m, o);
    }
    // Köşeleri yuvarlak dikdörtgen prizma (üstü kapalı, yan yüzleri yumuşak): yuvarlak hatlı küçük eşyalar için.
    // Normaller elle verilir; tools/bake.py yüz yönünü normallere göre düzeltir.
    function rrect(n, cx, y0, cz, w, d, h, r, mt, o) {
      const pts = [], N = 6, pos = [], nrm = [], idx = [];
      [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach((c, k) => {
        for (let i = 0; i <= N; i++) { const a = (k + i / N) * Math.PI / 2; pts.push([c[0] * (w / 2 - r) + r * Math.cos(a), c[1] * (d / 2 - r) + r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
      });
      const P = pts.length;
      pts.forEach(p => { pos.push(p[0], 0, p[1], p[0], h, p[1]); nrm.push(p[2], 0, p[3], p[2], 0, p[3]); });
      for (let i = 0; i < P; i++) { const a = 2 * i, b = 2 * ((i + 1) % P); idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const t0 = pos.length / 3; pts.forEach(p => { pos.push(p[0], h, p[1]); nrm.push(0, 1, 0); }); pos.push(0, h, 0); nrm.push(0, 1, 0);
      for (let i = 0; i < P; i++) idx.push(t0 + P, t0 + i, t0 + (i + 1) % P);
      const m = new BABYLON.Mesh(n, scene), vd = new BABYLON.VertexData();
      vd.positions = pos; vd.indices = idx; vd.normals = nrm; vd.uvs = new Array(pos.length / 3 * 2).fill(0); vd.applyToMesh(m);
      m.position.set(cx, y0, cz); m.material = mt;
      return reg(m, o);
    }
    function col(x0, y0, z0, x1, y1, z1, jump, n) { world.addBox(x0, y0, z0, x1, y1, z1, { jump: jump !== false, name: n || '' }); }
    function cyl(n, x, y0, z, d, h, mt, o) {
      o = o || {};
      const dt = o.dt != null ? o.dt : d, db = o.db != null ? o.db : d;
      const m = BABYLON.MeshBuilder.CreateCylinder(n, { diameterTop: dt, diameterBottom: db, height: h, tessellation: o.tess || 20, cap: o.cap != null ? o.cap : BABYLON.Mesh.CAP_ALL }, scene);
      m.position.set(x, y0 + h / 2, z);
      m.material = mt;
      if (o.collide) { const r = Math.max(dt, db) / 2; world.addBox(x - r, y0, z - r, x + r, y0 + h, z + r, { jump: o.jump !== false, name: n }); }
      return reg(m, o);
    }
    function ell(n, x, y, z, sx, sy, sz, mt, o) {
      o = o || {};
      const m = BABYLON.MeshBuilder.CreateSphere(n, { diameter: 1, segments: o.seg || 10 }, scene);
      m.position.set(x, y, z); m.scaling.set(sx, sy, sz); m.material = mt;
      return reg(m, o);
    }
    function plane(n, w, h, x, y, z, rotY, mt, o) {
      const m = BABYLON.MeshBuilder.CreatePlane(n, { width: w, height: h }, scene);
      m.position.set(x, y, z); m.rotation.y = rotY; m.material = mt;
      return reg(m, o);
    }
    function disc(n, r, x, y, z, rotY, mt, o) {
      const m = BABYLON.MeshBuilder.CreateDisc(n, { radius: r, tessellation: 32 }, scene);
      m.position.set(x, y, z); m.rotation.y = rotY; m.material = mt;
      return reg(m, o);
    }
    function along(ax, az, bx, bz) {
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      return { L, ux: dx / L, uz: dz / L, nx: -dz / L, nz: dx / L, rot: -Math.atan2(dz, dx) };
    }
    function obox(n, cx, cz, y0, y1, len, depth, rot, mt, o) {
      const m = BABYLON.MeshBuilder.CreateBox(n, { width: len, height: y1 - y0, depth }, scene);
      m.position.set(cx, (y0 + y1) / 2, cz); m.rotation.y = rot; m.material = mt; m._dim = [len, y1 - y0, depth];
      return reg(m, o);
    }
    // Düz bir zemin/tavan çokgeni (dışbükey parçalar)
    function polyMesh(name, polys, y, down, mt, uvS) {
      const pos = [], nrm = [], uv = [], idx = [];
      polys.forEach(pts => {
        const base = pos.length / 3;
        pts.forEach(p => { pos.push(p[0], y, p[1]); nrm.push(0, down ? -1 : 1, 0); uv.push(p[1] / uvS, p[0] / uvS); });
        for (let i = 1; i < pts.length - 1; i++) idx.push(base, base + i, base + i + 1);
      });
      const m = new BABYLON.Mesh(name, scene), vd = new BABYLON.VertexData();
      vd.positions = pos; vd.normals = nrm; vd.uvs = uv; vd.indices = idx; vd.applyToMesh(m);
      m.material = mt;
      return m;
    }

    const CAM = { cam: true }; // kamerayı durduran büyük mobilyalar

    // ---------- duvarlar ----------
    function wallBox(ax, az, bx, bz, y0, y1, th, mt) {
      const g = along(ax, az, bx, bz);
      return obox('wall', (ax + bx) / 2 - g.nx * th / 2, (az + bz) / 2 - g.nz * th / 2, y0, y1, g.L, th, g.rot, mt || M.wall, { cam: true });
    }
    function windowPiece(ax, az, bx, bz, o) {
      o = o || {};
      const g = along(ax, az, bx, bz), cx = (ax + bx) / 2, cz = (az + bz) / 2;
      obox('glass', cx, cz, 0.05, WIN_TOP - 0.05, g.L, 0.012, g.rot, M.glass, { cam: true, cast: false });
      obox('wf', cx, cz, 0, 0.06, g.L, 0.12, g.rot, M.frame);
      obox('wf', cx, cz, WIN_TOP - 0.06, WIN_TOP, g.L, 0.12, g.rot, M.frame);
      obox('wf', cx, cz, 0.76, 0.81, g.L, 0.08, g.rot, M.frame);
      const mull = (f, w) => { if (w) obox('wm', ax + (bx - ax) * f, az + (bz - az) * f, 0, WIN_TOP, w, 0.12, g.rot, M.frame); };
      mull(0, o.mA == null ? 0.07 : o.mA); mull(1, o.mB == null ? 0.07 : o.mB);
      (o.inner || []).forEach(f => mull(f, 0.05));
      wallBox(ax, az, bx, bz, WIN_TOP, H, 0.2);
    }
    // Duvar çizgisi: çarpışma parçası + görsel duvar, isteğe bağlı pencereler [f0, f1, ayarlar]
    // Yön kuralı: içerisi çizginin solunda kalır (sol normal = (-dz, dx)).
    function wallLine(ax, az, bx, bz, wins, mt) {
      world.addSeg(ax, az, bx, bz);
      const P = f => [ax + (bx - ax) * f, az + (bz - az) * f];
      let cur = 0;
      (wins || []).forEach(w => {
        if (w[0] > cur) { const a = P(cur), b = P(w[0]); wallBox(a[0], a[1], b[0], b[1], 0, H, 0.2); }
        const a = P(w[0]), b = P(w[1]); windowPiece(a[0], a[1], b[0], b[1], w[2]);
        cur = w[1];
      });
      if (cur < 1) { const a = P(cur), b = P(1); wallBox(a[0], a[1], b[0], b[1], 0, H, 0.2, mt); }
    }

    // Salonun pencere duvarı düz: z = 2.6, x -0.4..3.4. Yalnızca asma tavan kademeli.
    const ZW = 2.6;

    // zemin ve tavan
    const polys = [
      [[-4.6, -4.0], [3.4, -4.0], [3.4, 1.6], [-4.6, 1.6]],
      [[-4.6, 1.6], [-2.4, 1.6], [-2.4, 2.6], [-4.6, 2.6]],
      [[-0.4, 1.6], [3.4, 1.6], [3.4, ZW], [-0.4, ZW]],
      [[4.9, -2.05], [4.9, -1.15], [3.4, -1.15], [3.4, -2.05]], // koridor ağzı (yatak odalarına): sağ duvarda
    ];
    reg(polyMesh('floor', polys, 0, false, M.floor, 1.44), { cast: false });
    reg(polyMesh('ceiling', polys, H, true, M.ceil, 1), { cam: true });
    // Çatı levhası (içeriden görünmez, yalnızca gölge düşürür): tavanla duvar üstlerinin birleştiği
    // kılcal aralıktan güneş sızıp duvarlarda ince beyaz çizgiler oluşturuyordu.
    box('roof', -5.3, H + 0.02, -5.5, 5.4, H + 0.3, 3.7, M.wall);

    // Yerleşim:
    //   arka duvar (z = -4, cumbanın karşısı): sağ uçta giriş kapısı, kolon, mutfak (fırın kapıya yakın), kolon, buzdolabı
    //   sağ duvar (x = 3.4), arkadan pencereye: aynalı dolap, anahtarlar, koridor ağzı (z -2.05..-1.15 açık), termostat, TV ünitesi
    wallLine(-4.6, -4.0, 2.35, -4.0);   // giriş kapısı (x 2.35..3.25) açık: Sele bina koridoruna çıkabilir
    wallLine(3.25, -4.0, 3.4, -4.0);
    box('doorLintel', 2.35, 2.15, -4.2, 3.25, H, -4.0, M.wall, { cam: true });
    wallLine(3.4, -4.0, 3.4, -2.05);
    wallLine(3.4, -1.15, 3.4, ZW);
    // Koridor yan duvarları sağ duvarın kalınlığının (0.2) arkasından başlar: uçları o duvarla aynı düzlemde
    // üst üste binerse iki yüzey titreşir (z-fighting). Çarpışma çizgileri yine 3.4'ten başlar.
    world.addSeg(3.4, -2.05, 4.9, -2.05); wallBox(3.6, -2.05, 4.9, -2.05, 0, H, 0.2, M.wallDim);
    wallLine(4.9, -2.05, 4.9, -1.15, null, M.wallDim);
    world.addSeg(4.9, -1.15, 3.4, -1.15); wallBox(4.9, -1.15, 3.6, -1.15, 0, H, 0.2, M.wallDim);
    // İki pencere, arada beyaz kolon (1. foto): sağda geniş tek cam, solda iki kanatlı
    wallLine(3.4, ZW, -0.4, ZW, [[0.0263, 0.408, {}], [0.513, 0.934, { inner: [0.5] }]]);
    // Tezgâhın arkasındaki tablolu duvar çıkıntısı
    world.addSeg(-0.4, ZW, -0.4, 1.6); world.addSeg(-0.4, 1.6, -2.4, 1.6); world.addSeg(-2.4, 1.6, -2.4, 2.6);
    box('partition', -2.4, 0, 1.6, -0.4, H, 2.62, M.wall, { cam: true });
    // Mutfak köşesi pencereleri (stor perdeli) ve kolon
    wallLine(-2.4, 2.6, -4.6, 2.6, [[0.068, 0.727, { inner: [0.5] }]]);
    wallLine(-4.6, 2.6, -4.6, -4.0, [[0.099, 0.909, { inner: [0.25, 0.5, 0.75] }]]); // sol duvar: boydan boya pencere
    cyl('column', -4.3, 0, 2.3, 0.5, H, M.wall, { cam: true });
    col(-4.55, 0, 2.05, -4.05, H, 2.55, false, 'column');

    // Pencere önü asma tavan (iki kademe) ve perdeler. 'curtain' ve 'sheer' kutularını tools/bake.py pileli perdeye çevirir.
    box('cornice', -0.4, 2.38, 2.34, 3.4, H, 2.598, M.wall, { cam: true });
    box('cornice', -0.4, 2.52, 2.1, 3.4, H, 2.34, M.wall, { cam: true });
    box('curtain', -0.38, 0.02, 2.45, 0.08, 2.36, 2.52, M.curtain);            // sol koyu perde
    box('curtain', 2.95, 0.02, 2.45, 3.38, 2.36, 2.52, M.curtain);             // sağ koyu perde
    box('sheer', 0.08, 0.03, 2.48, 1.4, 2.36, 2.495, M.sheer, { cast: false }); // tül (sol pencere)
    box('sheer', 2.55, 0.03, 2.48, 2.95, 2.36, 2.495, M.sheer, { cast: false });

    // Stor perdeler (yarıya kadar inik)
    box('blind1', -4.0, 1.0, 2.5, -2.55, 2.27, 2.515, M.blind, { cast: false });
    box('blindBar1', -4.0, 0.98, 2.49, -2.55, 1.01, 2.52, M.frame);
    box('blind2', -4.515, 1.0, -3.4, -4.5, 2.27, 1.95, M.blind, { cast: false });
    box('blindBar2', -4.52, 0.98, -3.4, -4.49, 1.01, 1.95, M.frame);

    // Kalorifer (pencerenin solunda, dikey)
    box('radiator', -0.4, 0.3, 1.8, -0.32, 1.75, 2.05, M.radiator);

    // ---------- Giriş: gri dış kapı arka duvarın sağ ucunda (içeri girince sağda aynalı dolap, solda mutfak) ----------
    box('door', 3.28, 0, -3.96, 3.32, 2.15, -3.08, M.doorGrey, { collide: true, jump: false }); // içeri, dolabın önüne doğru açık (menteşe dolap tarafında)
    box('doorTrimL', 2.28, 0, -4.0, 2.35, 2.22, -3.97, M.jamb);
    box('doorTrimR', 3.25, 0, -4.0, 3.32, 2.22, -3.97, M.jamb);
    box('doorTrimT', 2.28, 2.15, -4.0, 3.32, 2.22, -3.97, M.jamb);
    box('handle', 3.24, 1.0, -3.24, 3.28, 1.02, -3.14, M.metal);
    box('lockPlate', 3.275, 0.92, -3.21, 3.28, 1.1, -3.17, M.metal);
    disc('peephole', 0.012, 3.278, 1.52, -3.52, Math.PI / 2, M.black, { cast: false });
    // Aynalı sürgülü dolap (iki kanat): sağ duvarda, giriş kapısının hemen yanında; kapı aynada yansır.
    // Yüksek kalitede gerçek yansıma (main.js), düşükte koyu parlak.
    box('wardFrame', 3.37, 0, -3.95, 3.4, 2.4, -2.45, M.jamb);
    const mirror = plane('mirror', 1.42, 2.3, 3.366, 1.19, -3.2, Math.PI / 2, M.mirror, { cast: false });
    box('wardSeam', 3.355, 0.04, -3.215, 3.37, 2.36, -3.185, M.jamb);
    box('wardRail', 3.34, 0, -3.95, 3.37, 0.04, -2.45, M.jamb);
    // Anahtar paneli (dolap ile koridor kapısı arası) ve termostat (koridor kapısı ile TV arası)
    box('switch', 3.39, 0.95, -2.32, 3.4, 1.4, -2.24, M.frame);
    box('thermo', 3.385, 1.4, -0.74, 3.4, 1.52, -0.62, M.frame);
    // Koridor ağzı: gri kasa, içeri açılmış kapı, sonunda kapalı kapı (ileride yatak odaları)
    box('corTrimL', 3.35, 0, -2.12, 3.42, 2.17, -2.035, M.jamb);
    box('corTrimR', 3.35, 0, -1.165, 3.42, 2.17, -1.08, M.jamb);
    box('corTrimT', 3.35, 2.085, -2.12, 3.42, 2.17, -1.08, M.jamb);
    box('corDoorOpen', 3.45, 0, -2.04, 4.25, 2.165, -2.0, M.doorGrey, { collide: true, jump: false }); // üstü lentoya kadar: aradan ışık çizgisi sızmasın
    box('corDoorEnd', 4.86, 0, -1.9, 4.895, 2.05, -1.3, M.door);
    box('corDoorEndH', 4.83, 0.98, -1.43, 4.86, 1.0, -1.35, M.metal);
    box('corLintel', 3.4, 2.17, -2.05, 3.6, H, -1.15, M.wall, { cam: true });
    // Yerde: turuncu terlikler (dolap ile koridor kapısı arası), fener (koridor kapısı ile TV arası)
    ell('slipperL', 3.1, 0.02, -2.32, 0.27, 0.04, 0.11, M.slipper);
    ell('slipperR', 3.08, 0.02, -2.17, 0.27, 0.04, 0.11, M.slipper);
    box('lanternBase', 3.14, 0, -0.5, 3.32, 0.03, -0.32, M.black);
    box('lanternBody', 3.16, 0.03, -0.48, 3.3, 0.36, -0.34, M.glass);
    box('lanternTop', 3.12, 0.36, -0.52, 3.34, 0.4, -0.3, M.black);
    col(3.14, 0, -0.5, 3.32, 0.4, -0.32, false, 'lantern');

    // ---------- Bina koridoru: daire kapısının dışı ----------
    // Kapıdan -z'ye uzanan 1.6 m genişliğinde, 13 m uzunluğunda koridor; solda asansör alanı (plan: js/baked.js `KG.CORR`). Bütün parçalar m_x* malzemeli ve gölge
    // düşürmez (cast: false): güneşin gölge haritası daireyle sınırlı kalır, koridoru tavan panelleri aydınlatır (bake.py).
    {
      const X0 = 2.0, X1 = 3.6, K = KG.CORR, Z0 = K.end, Z1 = -4.2, CH = 2.5, OZ0 = -14.2, FX = K.LX + 1.6, N = { cast: false }, NC = { cast: false, cam: true };
      reg(polyMesh('corrFloor', [[[X0, Z0], [X1, Z0], [X1, -4.0], [X0, -4.0]], [[X1, K.L0], [K.LX, K.L0], [K.LX, K.L1], [X1, K.L1]], [[K.LX, K.F0], [FX, K.F0], [FX, K.F1], [K.LX, K.F1]]], 0, false, M.xCarpet, 1), N);
      world.addSeg(X0, Z1, X0, Z0); world.addSeg(X0, Z0, X1, Z0);
      // Sol duvar (+x), asansör alanı ve açılan asansörün kabini (görüntüsü js/story.js). Kapı kapalıyken `liftGate` çizgisi yolu keser.
      const A0 = K.lift - 0.5, A1 = K.lift + 0.5, AZ = K.L0 - 1.15;
      [[X1, Z0], [X1, K.L0], [A0, K.L0], [A0, AZ], [A1, AZ], [A1, K.L0], [K.LX, K.L0], [K.LX, K.F0], [FX, K.F0], [FX, K.F1], [K.LX, K.F1], [K.LX, K.L1], [X1, K.L1], [X1, Z1]].forEach((p, i, l) => { if (i) world.addSeg(...l[i - 1], ...p); });
      world.addSeg(A0, K.L0, A1, K.L0); world.liftGate = world.segs[world.segs.length - 1];
      // Daire duvarının koridor yüzü ve kapı aralığının yanakları (çizgiler tek yönlü: içerisi solda kalır).
      // Bunlar olmazsa Sele koridordan dönerken duvarın kalınlığına girebiliyor.
      world.addSeg(2.35, Z1, X0, Z1); world.addSeg(X1, Z1, 3.25, Z1);
      world.addSeg(2.35, -4.0, 2.35, Z1); world.addSeg(3.25, Z1, 3.25, -4.0);
      box('cwall', X0 - 0.2, 0, Z0 - 0.2, X0, CH, Z1, M.xWall, NC);
      box('cwall', X1, 0, Z0 - 0.2, X1 + 0.2, CH, K.L0, M.xWall, NC); box('cwall', X1, 0, K.L1, X1 + 0.2, CH, Z1, M.xWall, NC);
      box('cwall', X1 + 0.2, 0, K.L0 - 0.2, K.LX, CH, K.L0, M.xWall, NC); box('cwall', X1 + 0.2, 0, K.L1, K.LX, CH, K.L1 + 0.2, M.xWall, NC); 
      // Asansör alanının öbür ucundaki koridor
      box('cwall', K.LX - 0.2, 0, K.F0 - 0.2, K.LX, CH, K.L0 - 0.2, M.xWall, NC); box('cwall', K.LX - 0.2, 0, K.L1 + 0.2, K.LX, CH, K.F1 + 0.2, M.xWall, NC); box('cwall', FX, 0, K.F0 - 0.2, FX + 0.2, CH, K.F1 + 0.2, M.xWall, NC);
      box('cwall', K.LX, 0, K.F0 - 0.2, FX, CH, K.F0, M.xWall, NC); box('cwall', K.LX, 0, K.F1, FX, CH, K.F1 + 0.2, M.xWall, NC); box('croof', K.LX, CH, K.F0 - 0.2, FX + 0.2, CH + 0.2, K.F1 + 0.2, M.xCeil, NC);
      box('croof', X1 + 0.2, CH, K.L0 - 0.2, K.LX, CH + 0.2, K.L1 + 0.2, M.xCeil, NC);
      box('cwall', X0, 0, Z0 - 0.2, X1, CH, Z0, M.xWall, NC);
      box('croof', X0 - 0.2, CH, Z0 - 0.2, X1 + 0.2, CH + 0.2, Z1, M.xCeil, NC);
      box('cskirt', X0, 0, Z0, X0 + 0.012, 0.09, Z1, M.xSkirt, N);
      box('cskirt', X1 - 0.012, 0, Z0, X1, 0.09, K.L0, M.xSkirt, N); box('cskirt', X1 - 0.012, 0, K.L1, X1, 0.09, Z1, M.xSkirt, N);
      box('cskirt', X0 + 0.012, 0, Z0, X1 - 0.012, 0.09, Z0 + 0.012, M.xSkirt, N);
      // Daire kapısının koridor yüzü: beyaz kasa, paspas
      box('cDoorJamb', 2.27, 0, Z1 - 0.03, 2.35, 2.23, Z1, M.xWhite, N);
      box('cDoorJamb', 3.25, 0, Z1 - 0.03, 3.33, 2.23, Z1, M.xWhite, N);
      box('cDoorJamb', 2.27, 2.15, Z1 - 0.03, 3.33, 2.23, Z1, M.xWhite, N);
      box('doormat', 2.4, 0, -4.85, 3.2, 0.012, -4.3, M.xMat, N); world.addRug(2.4, -4.85, 3.2, -4.3, 0.012);
      // Tavan: aydınlatma panelleri ve çıkış tabelası
      [-5.6, -8.0, -10.4, -12.8].forEach(z => box('cLight', 2.5, CH - 0.012, z - 0.3, 3.1, CH, z + 0.3, M.xLight, N));
      box('exitSign', 2.6, CH - 0.15, -5.02, 3.0, CH - 0.03, -4.99, M.xExit, N);
      // Kapıdan çıkınca sol duvar (+x): elektrik odası, yangın alarmı, yangın merdiveni kapısı. Görünen hâlleri js/corridor.js içinde;
      // buradan sonraki kutular hazır ışığın hesaplandığı eski yerleşimdir (js/baked.js `DROP` bir kısmını siler, komşu kapısını `NDOOR` kaydırır).
      box('fireBtn', X1 - 0.03, 1.25, -4.95, X1, 1.37, -4.83, M.xRed, N);
      box('liftSill', X1 - 0.3, 0, -6.6, X1, 0.006, -5.4, M.xMarble, N);
      box('liftFrame', X1 - 0.04, 0, -6.6, X1, 2.2, -5.4, M.xWhite, N);
      box('liftDoor', X1 - 0.055, 0.02, -6.5, X1 - 0.04, 2.1, -6.02, M.xSteel, N);
      box('liftDoor', X1 - 0.055, 0.02, -5.98, X1 - 0.04, 2.1, -5.5, M.xSteel, N);
      box('liftBtn', X1 - 0.02, 1.05, -5.3, X1, 1.2, -5.22, M.xSteel, N);
      box('nDoorFrame', X1 - 0.03, 0, -9.72, X1, 2.2, -8.58, M.xWhite, N);
      box('nDoor', X1 - 0.045, 0, -9.65, X1 - 0.03, 2.12, -8.65, M.xDoor, N);
      box('nDoorH', X1 - 0.09, 1.0, -8.82, X1 - 0.045, 1.02, -8.72, M.xSteel, N);
      // Sol duvar (-x): diyafon, komşu kapısı
      box('intercom', X0, 1.3, -5.32, X0 + 0.03, 1.56, -5.2, M.xWhite, N);
      box('nDoorFrame', X0, 0, -11.72, X0 + 0.03, 2.2, -10.58, M.xWhite, N);
      box('nDoor', X0 + 0.03, 0, -11.65, X0 + 0.045, 2.12, -10.65, M.xDoor, N);
      box('nDoorH', X0 + 0.045, 1.0, -11.58, X0 + 0.09, 1.02, -11.48, M.xSteel, N);
      // Eski koridorun sonundaki kapı (artık çizilmez)
      box('nDoorFrame', 2.28, 0, OZ0, 3.32, 2.2, OZ0 + 0.03, M.xWhite, N);
      box('nDoor', 2.35, 0, OZ0 + 0.03, 3.25, 2.12, OZ0 + 0.045, M.xDoor, N);
      box('nDoorH', 3.05, 1.0, OZ0 + 0.045, 3.15, 1.02, OZ0 + 0.09, M.xSteel, N);
    }

    // ---------- Mutfak: arka duvarda, giriş kapısının solunda; iki beyaz kolon arasında bir girinti ----------
    // Parçaların ölçüleri eski yerleşimden (sol duvar boyunca) kaldı; aşağıdaki yardımcılar onları 90° çevirip
    // arka duvara oturtur: eski z (duvar boyunca) -> yeni x = KO.cx - z, eski x (derinlik) -> yeni z = x + KO.cz.
    const KO = { cx: -1.05, cz: 0.6 };
    const kx = z => KO.cx - z, kz = x => x + KO.cz;
    const kbox = (n, x0, y0, z0, x1, y1, z1, mt, o) => box(n, kx(z1), y0, kz(x0), kx(z0), y1, kz(x1), mt, o);
    const kcyl = (n, x, y0, z, d, h, mt, o) => cyl(n, kx(z), y0, kz(x), d, h, mt, o);
    const kell = (n, x, y, z, sx, sy, sz, mt, o) => ell(n, kx(z), y, kz(x), sz, sy, sx, mt, o);
    const kcol = (x0, y0, z0, x1, y1, z1, jump, n) => col(kx(z1), y0, kz(x0), kx(z0), y1, kz(x1), jump, n);
    // Beyaz kolonlar: kapı ile mutfak arası, mutfak ile buzdolabı arası
    box('pier', 2.1, 0, -4.0, 2.27, H, -3.36, M.wall, { cam: true });
    col(2.1, 0, -4.0, 2.27, H, -3.36, false, 'pier');
    box('pier', -0.06, 0, -4.0, 0.1, H, -3.36, M.wall, { cam: true });
    col(-0.06, 0, -4.0, 0.1, H, -3.36, false, 'pier');
    // Alt dolaplar + beyaz tezgâh
    kbox('kPlinth', -4.55, 0, -3.15, -4.05, 0.1, -1.15, M.sbGrey);
    kbox('kBody', -4.6, 0.1, -3.15, -4.02, 0.88, -1.15, M.kGrey, CAM);
    kbox('kTop', -4.62, 0.88, -3.15, -3.98, 0.92, -1.15, M.kTop, CAM);
    kcol(-4.62, 0, -3.15, -3.98, 0.92, -1.15, true, 'kitchen');
    // Ankastre fırın (inox çerçeve, siyah cam, tutamak, havlu)
    kbox('ovenFrame', -4.02, 0.12, -3.1, -3.995, 0.84, -2.55, M.steel);
    kbox('ovenGlass', -3.996, 0.2, -3.04, -3.99, 0.62, -2.61, M.hob);
    kbox('ovenPanel', -3.996, 0.67, -3.06, -3.99, 0.8, -2.59, M.hob);
    kbox('ovenHandle', -3.985, 0.63, -3.05, -3.965, 0.65, -2.6, M.steel);
    kbox('towel', -3.97, 0.38, -2.98, -3.955, 0.64, -2.8, M.paper);
    [-2.98, -2.67].forEach(z => { kcyl('knob', -3.985, 0.72, z, 0.035, 0.02, M.steel, { tess: 10 }).rotation.x = Math.PI / 2; });
    // Bulaşık makinesi ve evye dolabı kapakları
    kbox('dwPanel', -4.02, 0.12, -2.53, -3.99, 0.86, -1.97, M.kGrey2);
    kbox('sinkPanel', -4.02, 0.12, -1.95, -3.99, 0.86, -1.17, M.kGrey2);
    // Ocak ve üstündeki çaydanlık
    kbox('hob', -4.5, 0.92, -3.05, -4.06, 0.926, -2.5, M.hob);
    kcyl('kettle2', -4.3, 0.926, -2.84, 0.2, 0.17, M.steel, { dt: 0.12, collide: true, jump: false });
    kcyl('kettleLid', -4.3, 1.096, -2.84, 0.06, 0.03, M.black);
    kbox('kettleHandle', -4.31, 1.11, -2.92, -4.29, 1.16, -2.76, M.black);
    // Köşede kaşıklık
    kcyl('uHolder', -4.5, 0.92, -3.06, 0.1, 0.16, M.woodBowl, { collide: true, jump: false });
    for (let i = 0; i < 5; i++) kcyl('utensil', -4.52 + (i % 3) * 0.02, 1.0, -3.08 + (i % 2) * 0.03, 0.012, 0.26, i % 2 ? M.black : M.steel, { tess: 6 });
    // Meyve kâsesi (portakallar), French press, kavanoz
    kcyl('bowl', -4.32, 0.92, -2.3, 0.26, 0.07, M.woodBowl, { db: 0.14, collide: true, jump: false });
    [[-4.36, -2.33], [-4.27, -2.27], [-4.31, -2.24]].forEach(p => kell('orange', p[0], 1.0, p[1], 0.07, 0.07, 0.07, M.orange));
    kcyl('press', -4.48, 0.92, -2.05, 0.09, 0.2, M.glassCl, { collide: true, jump: false });
    kcyl('pressLid', -4.48, 1.12, -2.05, 0.095, 0.02, M.steel);
    kcyl('jar1', -4.5, 0.92, -1.92, 0.08, 0.14, M.glassCl);
    // Evye ve kuğu boyunlu batarya
    kbox('sink', -4.48, 0.921, -1.85, -4.12, 0.925, -1.38, M.steel);
    kbox('sinkIn', -4.45, 0.923, -1.82, -4.15, 0.927, -1.41, M.screen);
    kcyl('faucetStem', -4.53, 0.92, -1.62, 0.035, 0.38, M.steel, { collide: true, jump: false });
    kcyl('faucetArm', -4.43, 1.28, -1.62, 0.03, 0.2, M.steel).rotation.x = Math.PI / 2;
    kcyl('faucetSpout', -4.34, 1.2, -1.62, 0.028, 0.1, M.steel);
    kcyl('soap', -4.53, 0.92, -1.3, 0.06, 0.15, M.cardboard, { collide: true, jump: false });
    // Mavi cam panel, priz, üst dolaplar
    kbox('splash', -4.6, 0.92, -3.15, -4.585, 1.6, -1.15, M.splash, { cast: false });
    kbox('socket', -4.585, 1.3, -2.45, -4.58, 1.38, -2.3, M.frame);
    kbox('uppers', -4.6, 1.6, -3.15, -4.27, 2.62, -1.15, M.kGrey, CAM);
    kbox('soffit', -4.6, 2.62, -3.15, -4.2, H, -1.15, M.wall);
    [-2.48, -1.82].forEach(z => kbox('upSeam', -4.272, 1.6, z - 0.006, -4.268, 2.62, z + 0.006, M.jamb));
    // Buzdolabı (inox, alt dondurucu, mıknatıslar): mutfaktan bir kolonla ayrılır. Üstü zıplanabilir.
    KO.cx = -1.21;
    kbox('fridge', -4.6, 0, -1.15, -3.92, 1.85, -0.45, M.steel, { cam: true });
    kbox('fridgeSeam', -3.92, 1.1, -1.14, -3.915, 1.115, -0.46, M.black);
    kbox('fridgeH1', -3.915, 1.2, -1.08, -3.895, 1.65, -1.05, M.steel);
    kbox('fridgeH2', -3.915, 0.7, -1.08, -3.895, 1.0, -1.05, M.steel);
    [[1.55, -0.6, 'magnet1'], [1.45, -0.75, 'magnet2'], [1.32, -0.62, 'magnet3'], [1.7, -0.85, 'magnet3'], [1.25, -0.9, 'magnet1'],
     [1.62, -0.72, 'paper'], [1.38, -0.88, 'paper'], [0.85, -0.7, 'magnet2']]
      .forEach(m => kbox('magnet', -3.918, m[0], m[1] - 0.03, -3.912, m[0] + 0.06, m[1] + 0.03, M[m[2]], { cast: false }));
    kcol(-4.6, 0, -1.15, -3.92, 1.85, -0.45, true, 'fridge');

    // Buzdolabı ile raf arasındaki arka duvarda tablolar: büyük deniz tablosu, altında üç küçük pano
    box('printBack2', -2.32, 1.27, -4.0, -1.48, 1.97, -3.985, M.cabinet);
    plane('printSea2', 0.8, 0.66, -1.9, 1.62, -3.983, Math.PI, M.printSea, { cast: false });
    [-2.22, -1.92, -1.62].forEach(cx => box('printSmall', cx - 0.13, 0.84, -4.0, cx + 0.13, 1.18, -3.988, M.paper));

    // ---------- Mutfağın ötesi: arka duvarda açık ahşap raf ünitesi (4x2 göz), yanında mama makinesi ----------
    {
      const x0 = -4.45, x1 = -2.98, z0 = -4.0, z1 = -3.61, t = 0.035, hh = 0.77;
      box('shelfBack', x0, 0, z0, x1, hh, z0 + 0.012, M.oak);
      box('shelfTop', x0, hh - t, z0, x1, hh, z1, M.oak, CAM);
      box('shelfBot', x0, 0, z0, x1, t, z1, M.oak);
      box('shelfMid', x0 + t, hh / 2 - 0.008, z0, x1 - t, hh / 2 + 0.008, z1, M.oak);
      for (let i = 0; i <= 4; i++) { const x = x0 + (x1 - x0 - t) * i / 4; box('shelfDiv', x, t, z0, x + t, hh - t, z1, M.oak); }
      // iki gözde beyaz çekmece kutusu, üstte çerçeve ve şişeler
      box('shelfDrawer', x0 + 0.05, 0.42, z1 - 0.03, x0 + 0.36, 0.72, z1 - 0.012, M.cabinet);
      box('shelfDrawer', x0 + 0.41, 0.05, z1 - 0.03, x0 + 0.72, 0.36, z1 - 0.012, M.cabinet);
      box('shelfFrame', x0 + 0.1, hh, z0 + 0.1, x0 + 0.3, hh + 0.2, z0 + 0.12, M.cabinet);
      cyl('shelfBottle', x0 + 0.5, hh, z0 + 0.16, 0.07, 0.24, M.glassCl, { cast: false });
      cyl('shelfBottle', x0 + 0.62, hh, z0 + 0.12, 0.06, 0.2, M.black);
      col(x0, 0, z0, x1, hh, z1, true, 'shelf');
      // otomatik mama makinesi ve kabı
      cyl('feeder', -2.7, 0, -3.8, 0.2, 0.34, M.black, { dt: 0.17, collide: true, jump: false });
      cyl('feederBowl', -2.62, 0, -3.6, 0.15, 0.04, M.steel, { db: 0.12 });
    }

    // ---------- Kanepe (açık gri): TV'ye bakar; sırtı tezgâh tarafında, kolu mutfak tarafında ----------
    // Ölçüler eski yerleşimden (cumbanın önünde, mutfağa bakan) kaldı; yardımcılar 90° çevirir:
    // eski z -> yeni x = SO.cx - z, eski x -> yeni z = x + SO.cz. Başak da aynı dönüşümle taşınır (human.js).
    const SO = KG.SOFA = { cx: 1.6, cz: -0.26 };
    const sbox = (n, x0, y0, z0, x1, y1, z1, mt, o) => box(n, SO.cx - z1, y0, x0 + SO.cz, SO.cx - z0, y1, x1 + SO.cz, mt, o);
    const scyl = (n, x, y0, z, d, h, mt, o) => cyl(n, SO.cx - z, y0, x + SO.cz, d, h, mt, o);
    const sell = (n, x, y, z, sx, sy, sz, mt, o) => ell(n, SO.cx - z, y, x + SO.cz, sz, sy, sx, mt, o);
    const scol = (x0, y0, z0, x1, y1, z1, jump, n) => col(SO.cx - z1, y0, x0 + SO.cz, SO.cx - z0, y1, x1 + SO.cz, jump, n);
    sbox('sofaBase', -0.1, 0.1, 1.1, 1.9, 0.32, 1.97, M.sofa, CAM);
    sbox('seatL', -0.08, 0.3, 1.12, 0.92, 0.46, 1.74, M.sofa);
    sbox('seatR', 0.94, 0.3, 1.12, 1.88, 0.46, 1.74, M.sofa);
    sbox('sofaBack', -0.1, 0.32, 1.74, 1.9, 0.66, 1.97, M.sofa, CAM);
    sbox('armL', -0.24, 0.1, 1.1, -0.1, 0.6, 1.97, M.sofa, CAM);
    sell('backCushL', 0.42, 0.66, 1.85, 0.96, 0.3, 0.2, M.sofa);
    sell('backCushR', 1.42, 0.66, 1.85, 0.96, 0.3, 0.2, M.sofa);
    sell('pillow1', 0.28, 0.6, 1.66, 0.38, 0.32, 0.13, M.sofa);
    sell('pillow2', 1.05, 0.6, 1.66, 0.38, 0.32, 0.13, M.sofa);
    sell('pillow3', 1.6, 0.58, 1.62, 0.34, 0.3, 0.13, M.sofa);
    // Kuyruk ve kalça yastıkların içine girmesin (main.js, cat.js); dönüşler tools/bake.py ile aynı
    const pillows = [[0.28, 0.6, 1.66, 0.12], [1.05, 0.6, 1.66, -0.1], [1.6, 0.58, 1.62, 0.22]].map(p => new KG.Pillow(SO.cx - p[2] + 0.01, p[1] + 0.035, p[0] + SO.cz, p[3]));
    sbox('throwTop', -0.1, 0.46, 1.1, 0.86, 0.485, 1.74, M.throwW);
    sbox('throwFront', -0.1, 0.12, 1.085, 0.86, 0.485, 1.1, M.throwW);
    // Laptop sağ minderin ucunda (sol tarafta Başak yatıyor)
    sbox('laptop', 1.5, 0.46, 1.195, 1.82, 0.472, 1.415, M.roseGold);
    const lid = sbox('laptopLid', 1.5, 0.469, 1.435, 1.82, 0.677, 1.443, M.roseGold); lid.rotation.z = 0.25; // menteşeden arkaya yatık, yastığa değmez
    [[-0.05, 1.15], [1.85, 1.15], [-0.05, 1.92], [1.85, 1.92]].forEach(p => scyl('sofaLeg', p[0], 0, p[1], 0.025, 0.1, M.metal));
    scol(-0.24, 0, 1.1, 1.9, 0.47, 1.74, true, 'sofaSeat');
    scol(-0.24, 0, 1.74, 1.9, 0.82, 1.97, true, 'sofaBack');
    scol(-0.24, 0, 1.1, -0.1, 0.6, 1.74, false, 'sofaArm');

    // Koyu gri şezlong: artık ayrı, cumbanın önünde (üstünde örgü örtü)
    box('chaiseBase', 1.45, 0.1, 1.45, 2.97, 0.3, 2.23, M.chaise, CAM);
    box('chaiseCush', 1.45, 0.3, 1.45, 2.97, 0.43, 2.23, M.chaise);
    box('chaiseThrow', 1.9, 0.43, 1.43, 2.7, 0.45, 2.25, M.knitG);
    box('chaiseThrowSide', 1.9, 0.2, 1.43, 2.7, 0.45, 1.45, M.knitG);
    [[1.5, 1.5], [2.92, 1.5], [1.5, 2.18], [2.92, 2.18]].forEach(p => cyl('chaiseLeg', p[0], 0, p[1], 0.025, 0.1, M.metal));
    col(1.45, 0, 1.45, 2.97, 0.45, 2.23, true, 'chaise');

    // Sehpa (siyah metal, alt raflı): kanepe ile TV arasında
    box('ctTop', 1.05, 0.42, 0.3, 1.6, 0.45, 0.8, M.black);
    box('ctShelf', 1.07, 0.13, 0.32, 1.58, 0.15, 0.78, M.black);
    [[1.06, 0.31], [1.59, 0.31], [1.06, 0.79], [1.59, 0.79]].forEach(p => box('ctLeg', p[0] - 0.01, 0, p[1] - 0.01, p[0] + 0.01, 0.42, p[1] + 0.01, M.black));
    col(1.05, 0.42, 0.3, 1.6, 0.45, 0.8, true, 'coffeeTable');
    col(1.05, 0, 0.3, 1.6, 0.15, 0.8, false, 'coffeeShelf');

    // Halılar
    box('rugCream', 0.6, 0, -0.5, 2.9, 0.008, 1.35, M.rugCream, { cast: false });
    box('rugGrey', 0.0, 0, -3.25, 2.0, 0.008, -1.5, M.rugGrey, { cast: false }); // mutfağın önünde

    world.addRug(0.6, -0.5, 2.9, 1.35, 0.008); world.addRug(0.0, -3.25, 2.0, -1.5, 0.008); // tutunma ve pati yüksekliği

    // İki ahşap tabure
    [[1.15, 1.18], [1.42, -0.2]].forEach(q => {
      cyl('stoolTop', q[0], 0.42, q[1], 0.36, 0.03, M.oak, { collide: true });
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; cyl('stoolLeg', q[0] + Math.cos(a) * 0.12, 0, q[1] + Math.sin(a) * 0.12, 0.03, 0.42, M.oak); }
    });

    // ---------- Kedi ağacı: TV ünitesi ile koridor kapısı arasında ----------
    box('ctBase', 2.6, 0, -1.09, 3.12, 0.05, -0.57, M.plush, { collide: true });
    box('ctHouse', 2.76, 0.05, -1.06, 3.12, 0.44, -0.7, M.plush, { collide: true, cam: true });
    disc('ctHole', 0.08, 2.755, 0.24, -0.88, Math.PI / 2, M.black);
    cyl('ctPost1', 2.94, 0.44, -0.88, 0.1, 0.92, M.sisal);
    cyl('ctPost2', 2.72, 0.05, -0.67, 0.1, 0.78, M.sisal);
    box('ctMid', 2.54, 0.83, -0.82, 2.9, 0.87, -0.5, M.plush, { collide: true });
    box('ctTopP', 2.76, 1.36, -1.06, 3.12, 1.4, -0.7, M.plush, { collide: true });
    // İpli top: sallanır (main.js'te KG.Pendulum). Hareketli olduğu için birleştirilen statik parçalara girmez.
    const toyPivot = new BABYLON.TransformNode('ctToy', scene); toyPivot.position.set(2.8, 1.36, -0.77);
    const tStr = BABYLON.MeshBuilder.CreateCylinder('ctString', { diameter: 0.006, height: 0.24, tessellation: 6 }, scene);
    tStr.parent = toyPivot; tStr.position.y = -0.12; tStr.material = M.black; tStr.isPickable = false;
    const tBall = BABYLON.MeshBuilder.CreateSphere('ctBall', { diameter: 0.06, segments: 10 }, scene);
    tBall.parent = toyPivot; tBall.position.y = -0.26; tBall.material = M.pink; tBall.isPickable = false;

    // TV ünitesinin pencere tarafı: boy panel radyatör ve üstüne asılı kedi yatağı:
    // önü yuvarlak pembe peluş taban, iki yanında radyatörün üstüne takılan pati oymalı ahşap kollar. Önünde oyuncak sepeti.
    box('radiator', 3.31, 0.1, 1.56, 3.4, 0.92, 2.16, M.radiator, { collide: true, jump: false });
    rrect('radBed', 3.135, 0.56, 1.86, 0.35, 0.56, 0.055, 0.16, M.pink);
    col(2.96, 0.56, 1.58, 3.31, 0.615, 2.14, true, 'radBed');
    [[1.565, 1.585, 0], [2.135, 2.155, Math.PI]].forEach(q => {
      box('radBedArm', 3.0, 0.5, q[0], 3.33, 0.92, q[1], M.oak);
      box('radBedHook', 3.3, 0.9, q[0], 3.41, 0.93, q[1], M.oak);
      const zf = q[2] ? q[1] + 0.002 : q[0] - 0.002; // pati oyması: kolun dış yüzünde
      disc('radPaw', 0.036, 3.165, 0.73, zf, q[2], M.cabinet, { cast: false });
      [[-0.04, 0.052], [0, 0.068], [0.04, 0.052]].forEach(t => disc('radPaw', 0.014, 3.165 + t[0], 0.73 + t[1], zf, q[2], M.cabinet, { cast: false }));
    });
    box('toyBasket', 3.04, 0, 1.6, 3.28, 0.2, 1.86, M.cardboard, { collide: true });

    // ---------- TV ünitesi: sağ duvarda, radyatör ile kedi ağacı arasında (beton grisi, üç kapak, üstü de gri) ----------
    box('sbBody', 2.95, 0.02, -0.22, 3.4, 0.6, 1.5, M.sbGrey, CAM);
    box('sbPlinth', 2.97, 0, -0.2, 3.4, 0.02, 1.48, M.black);
    for (let i = 0; i < 3; i++) { const z0 = -0.22 + i * 1.72 / 3; box('sbDoor', 2.935, 0.06, z0 + 0.008, 2.952, 0.56, z0 + 1.72 / 3 - 0.008, M.sbGrey); }
    col(2.935, 0, -0.22, 3.4, 0.6, 1.5, true, 'tvUnit');
    col(2.935, 0.5, 0.02, 3.1, 0.6, 1.26, true, 'tvUnitFront'); // televizyonun önüne atlanabilsin (geniş kutunun hedefi ekrana çok yakın kalıyordu)
    box('tvStand', 3.1, 0.6, 0.44, 3.32, 0.615, 0.84, M.black);
    box('tvNeck', 3.2, 0.615, 0.6, 3.24, 0.72, 0.68, M.black);
    box('tvPanel', 3.13, 0.7, 0.0, 3.19, 1.42, 1.28, M.black, { collide: true, jump: false });
    plane('tvScreen', 1.25, 0.69, 3.128, 1.06, 0.64, Math.PI / 2, M.screen, { cast: false });
    [[1.28, 1.48], [-0.2, 0.0]].forEach(z => {
      box('speaker', 3.02, 0.6, z[0], 3.24, 0.9, z[1], M.speaker, { collide: true });
      const zc = (z[0] + z[1]) / 2;
      disc('woofer', 0.055, 3.017, 0.71, zc, Math.PI / 2, M.woofer, { cast: false });
      disc('tweeter', 0.02, 3.017, 0.83, zc, Math.PI / 2, M.woofer, { cast: false });
    });
    box('router', 3.1, 0.6, 0.95, 3.3, 0.63, 1.2, M.black);

    // ---------- Mutfak tezgâhı (beyaz kapaklar, meşe tezgâh) ----------
    box('counter', -2.35, 0.06, 0.98, -0.65, 0.9, 1.6, M.cabinet, CAM);
    box('plinth', -2.33, 0, 1.0, -0.67, 0.06, 1.58, M.cabinet2);
    box('worktop', -2.38, 0.9, 0.95, -0.62, 0.93, 1.6, M.oak, CAM);
    for (let i = 0; i < 3; i++) {
      const x0 = -2.33 + i * 0.553 + 0.008;
      box('cabDoor', x0, 0.1, 0.965, x0 + 0.537, 0.87, 0.98, M.cabinet);
      box('cabPanel', x0 + 0.06, 0.17, 0.958, x0 + 0.477, 0.8, 0.965, M.cabinet2);
    }
    col(-2.38, 0, 0.95, -0.62, 0.93, 1.6, true, 'counter');
    box('microwave', -2.32, 0.93, 1.14, -1.86, 1.2, 1.52, M.black, { collide: true, cam: true });
    box('mwDoor', -2.28, 0.96, 1.135, -1.98, 1.17, 1.14, M.screen);
    box('coffeeMaker', -1.66, 0.93, 1.3, -1.48, 1.27, 1.52, M.black, { collide: true, jump: false });
    cyl('carafe', -1.57, 0.95, 1.26, 0.1, 0.12, M.screen);
    cyl('kettle', -0.82, 0.93, 1.42, 0.15, 0.2, M.black, { collide: true, jump: false });
    box('papers', -1.45, 0.93, 1.0, -1.2, 0.945, 1.2, M.paper);
    box('smallBox', -1.95, 0.93, 0.99, -1.7, 0.99, 1.11, M.paper);

    // Tablolar ve hasır tabak (tezgâh arkasındaki duvar, z = 1.6)
    box('canvasPalm', -2.06, 1.41, 1.572, -1.49, 2.28, 1.6, M.frame);
    plane('printPalm', 0.55, 0.85, -1.775, 1.845, 1.571, 0, M.printPalm, { cast: false });
    box('canvasAgave', -1.12, 1.76, 1.572, -0.78, 2.18, 1.6, M.frame);
    plane('printAgave', 0.32, 0.4, -0.95, 1.97, 1.571, 0, M.printAgave, { cast: false });
    box('canvasSea', -1.1, 1.3, 1.572, -0.8, 1.66, 1.6, M.frame);
    plane('printSea', 0.28, 0.34, -0.95, 1.48, 1.571, 0, M.printSea, { cast: false });
    disc('wickerPlate', 0.17, -2.1, 1.32, 1.585, 0, M.wicker, { cast: false });

    // Sarkıt lamba ve ray spotlar
    cyl('pendCord', -3.3, 2.1, 0.85, 0.008, 0.6, M.black, { cast: false });
    cyl('pendShade', -3.3, 1.86, 0.85, 0.34, 0.26, M.black2, { dt: 0.1, db: 0.34, cap: BABYLON.Mesh.NO_CAP });
    ell('bulb', -3.3, 1.9, 0.85, 0.08, 0.08, 0.08, M.bulb, { cast: false });
    box('track', 1.2, 2.665, -0.36, 2.8, 2.7, -0.32, M.black);
    [1.5, 2.0, 2.5].forEach((x, i) => {
      cyl('spotStem', x, 2.58, -0.34, 0.015, 0.09, M.black, { cast: false });
      const s = cyl('spot', x, 2.46, -0.34, 0.075, 0.14, M.black);
      s.rotation.z = -0.5 + i * 0.25; s.rotation.x = 0.35;
    });

    // ---------- Mutfak köşesi: çekmeceli katlanır masa, bitkiler ----------
    box('drawerBody', -3.75, 0, 0.55, -3.25, 0.72, 1.05, M.oak, CAM);
    box('drawerGap1', -3.74, 0.24, 0.545, -3.26, 0.25, 0.55, M.black);
    box('drawerGap2', -3.74, 0.48, 0.545, -3.26, 0.49, 0.55, M.black);
    box('nookTop', -4.05, 0.72, 0.5, -2.95, 0.75, 1.1, M.cabinet);
    box('nookLegL', -4.04, 0, 0.78, -4.0, 0.72, 0.82, M.cabinet);
    box('nookLegR', -3.0, 0, 0.78, -2.96, 0.72, 0.82, M.cabinet);
    col(-3.75, 0, 0.55, -3.25, 0.72, 1.05, true, 'drawers');
    col(-4.05, 0.72, 0.5, -2.95, 0.75, 1.1, true, 'nookTable');
    box('blanketPile', -3.95, 0.75, 0.6, -3.5, 0.84, 1.0, M.blueKnit);
    ell('blanketTop', -3.72, 0.84, 0.8, 0.45, 0.08, 0.4, M.blueKnit);
    col(-3.95, 0.75, 0.6, -3.5, 0.87, 1.0, true, 'blanket');
    cyl('pot1', -3.15, 0.75, 0.85, 0.16, 0.14, M.potWhite, { collide: true, jump: false });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, l = ell('leaf', -3.15 + Math.cos(a) * 0.08, 1.0 + (i % 3) * 0.05, 0.85 + Math.sin(a) * 0.08, 0.07, 0.2, 0.025, i % 2 ? M.plant : M.plant2);
      l.rotation.y = -a; l.rotation.z = 0.5;
    }
    cyl('pot2', -3.0, 0.75, 0.6, 0.12, 0.1, M.terracotta);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      ell('gerLeaf', -3.0 + Math.cos(a) * 0.05, 0.89, 0.6 + Math.sin(a) * 0.05, 0.08, 0.03, 0.08, M.plant2);
      ell('gerFlower', -3.0 + Math.cos(a + 0.5) * 0.04, 0.95 + (i % 2) * 0.03, 0.6 + Math.sin(a + 0.5) * 0.04, 0.035, 0.035, 0.035, M.flower);
    }

    // Kedi su çeşmesi (tezgâhın önünde, yerde): Paslanmaz çelik, köşeleri yuvarlak hazne,
    // üstünde su dolu tepsi, bir uçtan ortaya kıvrılan çelik musluk ve akan su.
    {
      const fx = -2.65, fz = 0.55;
      rrect('fountain', fx, 0, fz, 0.27, 0.2, 0.082, 0.07, M.steel);
      rrect('fRim', fx, 0.082, fz, 0.286, 0.216, 0.007, 0.078, M.steel);
      rrect('fWater', fx, 0.089, fz, 0.236, 0.166, 0.004, 0.058, M.water, { cast: false });
      box('fSlot', fx - 0.07, 0.093, fz - 0.03, fx - 0.062, 0.096, fz + 0.03, M.screen, { cast: false });
      cyl('fBase', fx + 0.085, 0.089, fz, 0.036, 0.012, M.glassCl, { cast: false });
      const sp = [];
      for (let i = 0; i <= 14; i++) { // dik çıkıp ortaya doğru kıvrılan boru
        const t = i / 14, a = Math.max(0, t - 0.35) / 0.65 * Math.PI * 0.9;
        sp.push(new BABYLON.Vector3(fx + 0.085 - 0.034 * (1 - Math.cos(a)), 0.089 + Math.min(t, 0.35) * 0.16 + 0.034 * Math.sin(a), fz));
      }
      const spout = BABYLON.MeshBuilder.CreateTube('fSpout', { path: sp, radius: 0.0075, tessellation: 10, cap: BABYLON.Mesh.CAP_ALL }, scene);
      spout.material = M.steel; reg(spout, {});
      const tip = sp[sp.length - 1];
      cyl('fStream', tip.x - 0.004, 0.091, fz, 0.007, tip.y - 0.093, M.water, { cast: false, tess: 8 });
      col(fx - 0.145, 0, fz - 0.11, fx + 0.145, 0.095, fz + 0.11, false, 'fountain');
    }

    // ---------- Manzara: dairenin etrafında büyük bir silindir ----------
    // Şehir js/city.js içinde çizilir; silindirin ölçüleri KG.SKY'da, altını bir disk kapatır (camdan aşağı bakınca)
    const K = KG.SKY, rows = [[K.Y0, 0], [K.YM, K.VK], [K.Y1, 1]];
    const sky = BABYLON.MeshBuilder.CreateRibbon('view', { sideOrientation: BABYLON.Mesh.DOUBLESIDE, updatable: false,
      pathArray: rows.map(q => Array.from({ length: 65 }, (_, i) => new BABYLON.Vector3(Math.cos(i / 32 * Math.PI) * K.R, q[0], -Math.sin(i / 32 * Math.PI) * K.R))),
      uvs: rows.flatMap(q => Array.from({ length: 65 }, (_, i) => new BABYLON.Vector2(i / 32, q[1]))) }, scene);
    const under = BABYLON.MeshBuilder.CreateGround('viewFloor', { width: K.R * 2, height: K.R * 2 }, scene); under.position.y = K.Y0;
    // Dışarısı içeriden çok daha parlak: hafif patlasın
    for (const [m, t] of [[sky, T.view], [under, T.viewFloor]]) {
      const sm = new BABYLON.PBRMaterial('m_view', scene);
      sm.unlit = true; t.gammaSpace = true; sm.albedoTexture = t; sm.albedoColor = new BABYLON.Color3(1, 1, 1).scale(KG.LOOK ? KG.LOOK.view : 1);
      m.material = sm; m.isPickable = false; m.freezeWorldMatrix();
    }

    // ---------- Devrilebilen eşyalar ----------
    const pushables = [];
    const C = (n, d, h, y, mt, o) => {
      o = o || {};
      const m = BABYLON.MeshBuilder.CreateCylinder(n, { diameterTop: o.dt != null ? o.dt : d, diameterBottom: o.db != null ? o.db : d, height: h, tessellation: o.tess || 14 }, scene);
      m.position.y = y; m.material = mt; return m;
    };
    const Bx = (n, w, h, d, y, mt) => { const m = BABYLON.MeshBuilder.CreateBox(n, { width: w, height: h, depth: d }, scene); m.position.y = y; m.material = mt; return m; };
    const Sp = (n, d, x, y, z, mt) => { const m = BABYLON.MeshBuilder.CreateSphere(n, { diameter: d, segments: 8 }, scene); m.position.set(x, y, z); m.material = mt; return m; };
    function pushable(name, kind, x, y0, z, dims, build) {
      const node = new BABYLON.TransformNode('p_' + name, scene), half = dims.h / 2;
      node.position.set(x, y0 + half, z);
      const meshes = build();
      meshes.forEach(m => { m.parent = node; m.isPickable = false; });
      pushables.push({
        name, kind, node, meshes, r: dims.r, half, lieHalf: dims.lie != null ? dims.lie : dims.r,
        vx: 0, vy: 0, vz: 0, grounded: true, sleep: true, upright: kind === 'cyl', counted: false,
        spin: 0, knocked: false, fallTop: y0, clink: !!dims.clink, homeY: y0,
        mass: dims.mass || 1, bounce: dims.bounce, noTask: !!dims.noTask,
        task: dims.task || 'Yere düşür: ' + name, msg: dims.msg || `Tak! ${name} yerde.`, floorItem: y0 < 0.01
      });
    }
    pushable('Su şişesi', 'cyl', 1.43, 0.45, 0.63, { r: 0.036, h: 0.27, clink: true }, () => [
      C('bBody', 0.07, 0.2, -0.035, M.bottle), C('bLabel', 0.072, 0.05, -0.02, M.blueCap),
      C('bNeck', 0.03, 0.04, 0.085, M.bottle, { db: 0.07 }), C('bCap', 0.032, 0.025, 0.12, M.blueCap)]);
    pushable('Kumanda', 'box', 1.2, 0.45, 0.47, { r: 0.085, h: 0.02 }, () => [
      Bx('remote', 0.045, 0.02, 0.17, 0, M.black), Bx('remoteBtn', 0.02, 0.004, 0.02, 0.011, M.red)]);
    pushable('Telefon', 'box', 1.35, 0.45, 0.71, { r: 0.08, h: 0.009 }, () => [
      Bx('phone', 0.075, 0.009, 0.15, 0, M.black), Bx('phoneScr', 0.068, 0.002, 0.14, 0.005, M.screen)]);
    pushable('Kupa', 'cyl', -1.2, 0.93, 1.22, { r: 0.045, h: 0.1, clink: true }, () => {
      const handle = BABYLON.MeshBuilder.CreateTorus('mugHandle', { diameter: 0.05, thickness: 0.01, tessellation: 12 }, scene);
      handle.rotation.x = Math.PI / 2; handle.position.x = 0.048; handle.material = M.mug;
      return [C('mug', 0.09, 0.1, 0, M.mug), handle];
    });
    pushable('Kâğıt havlu', 'roll', -1.0, 0.93, 1.15, { r: 0.11, h: 0.12 }, () => {
      const roll = C('towel', 0.12, 0.22, 0, M.paper, { tess: 18 }); roll.rotation.z = Math.PI / 2;
      const core = C('towelCore', 0.04, 0.222, 0, M.cardboard); core.rotation.z = Math.PI / 2;
      return [roll, core];
    });
    pushable('Kamera', 'cyl', -1.38, 0.93, 1.45, { r: 0.04, h: 0.11 }, () => [
      C('camBase', 0.07, 0.04, -0.035, M.mug), Sp('camHead', 0.075, 0, 0.018, 0, M.mug), Sp('camLens', 0.03, 0, 0.02, -0.03, M.black)]);
    // "Kuru Sele" figürü: iri kafalı, kocaman gözlü
    // minik siyah kedi oyuncağı; göğsünde beyaz tutam. Marka ya da kutu yok, yalnızca figür.
    {
      const figGold = mat('m_figgold', '#dba320', { spec: 0.5, power: 48 }), figEar = mat('m_figear', '#6a4a4a'), figBlk = mat('m_figblk', '#2e2c2e', { spec: 0.35, power: 24 });
      const E = (n, sx, sy, sz, x, y, z, mt) => { const m = BABYLON.MeshBuilder.CreateSphere(n, { diameter: 1, segments: 10 }, scene); m.scaling.set(sx, sy, sz); m.position.set(x, y, z); m.material = mt; return m; };
      const K = (n, d0, d1, h, x, y, z, rx, mt) => { const m = BABYLON.MeshBuilder.CreateCylinder(n, { diameterTop: d0, diameterBottom: d1, height: h, tessellation: 10 }, scene); m.position.set(x, y, z); m.rotation.x = rx; m.material = mt; return m; };
      pushable('Kuru Sele figürü', 'cyl', 3.0, 0.6, 0.18, { r: 0.042, h: 0.12, msg: 'Tak! Minik Sele yerde. Benzerlik şaşırtıcı 🐈‍⬛' }, () => {
        const P = [E('figBody', 0.058, 0.05, 0.085, 0, -0.022, -0.02, figBlk), E('figHead', 0.08, 0.072, 0.074, 0, 0.012, 0.036, figBlk),
          E('figTuft', 0.016, 0.022, 0.01, 0, -0.03, 0.045, M.cabinet), E('figNose', 0.008, 0.006, 0.006, 0, 0.0, 0.073, M.screen),
          K('figTail', 0.012, 0.016, 0.07, 0, 0.018, -0.068, -0.35, figBlk)];
        for (const sg of [-1, 1]) {
          P.push(K('figEar', 0, 0.03, 0.034, 0.024 * sg, 0.055, 0.03, 0, figBlk), K('figEarIn', 0, 0.018, 0.024, 0.024 * sg, 0.052, 0.036, 0, figEar));
          P.push(E('figEyeRing', 0.03, 0.03, 0.012, 0.019 * sg, 0.014, 0.064, figGold), E('figEye', 0.024, 0.024, 0.014, 0.019 * sg, 0.014, 0.068, M.screen));
          P.push(K('figLegF', 0.016, 0.02, 0.034, 0.02 * sg, -0.043, 0.02, 0, figBlk), K('figLegB', 0.016, 0.02, 0.034, 0.022 * sg, -0.043, -0.045, 0, figBlk));
        }
        return P;
      });
    }

    // Kapı önündeki ayakkabılar (bina koridoru): patiyle sürüklenir, görev sayılmaz
    {
      const E = (n, sx, sy, sz, x, y, z, mt) => { const m = BABYLON.MeshBuilder.CreateSphere(n, { diameter: 1, segments: 8 }, scene); m.scaling.set(sx, sy, sz); m.position.set(x, y, z); m.material = mt; return m; };
      [['Pembe terlik', 2.55, -4.5, M.pink, 0.3], ['Pembe terlik ', 2.7, -4.48, M.pink, 0.1], ['Spor ayakkabı', 3.0, -4.52, M.cabinet, -0.2], ['Spor ayakkabı ', 3.12, -4.5, M.cabinet, 0.15]].forEach(q => {
        pushable(q[0], 'box', q[1], 0.012, q[2], { r: 0.1, h: 0.07, noTask: true, bounce: 0.2 }, () => {
          const P = [E('shoeSole', 0.1, 0.03, 0.26, 0, -0.02, 0, M.xWhite), E('shoeTop', 0.095, 0.06, 0.17, 0, 0.005, 0.035, q[3])];
          P.forEach(m => { m.rotation.y = q[4]; }); return P;
        });
      });
    }

    // Mutfak ve giriş (2. foto)
    pushable('Zeytinyağı', 'cyl', 1.98, 0.92, -3.76, { r: 0.035, h: 0.24, clink: true }, () => [
      C('oilBody', 0.065, 0.18, -0.03, M.oil), C('oilNeck', 0.025, 0.05, 0.085, M.oil, { db: 0.06 }), C('oilCap', 0.028, 0.02, 0.11, M.black)]);
    pushable('Portakal', 'ball', 1.13, 0.92, -3.52, { r: 0.037, h: 0.074, bounce: 0.35 }, () => [Sp('orangeP', 0.074, 0, 0, 0, M.orange), Sp('orangeStem', 0.012, 0, 0.036, 0, M.plant)]);
    pushable('Su bardağı', 'cyl', 0.93, 0.92, -3.6, { r: 0.035, h: 0.1, clink: true }, () => [C('tumbler', 0.07, 0.1, 0, M.glassCl, { db: 0.06 })]);
    pushable('Şarap kadehi', 'cyl', 0.25, 0.92, -3.6, { r: 0.04, h: 0.2, clink: true }, () => [
      C('wgFoot', 0.065, 0.006, -0.097, M.glassCl), C('wgStem', 0.008, 0.09, -0.05, M.glassCl), C('wgBowl', 0.08, 0.1, 0.05, M.glassCl, { db: 0.05 })]);
    pushable('Kırmızı matara', 'cyl', 3.27, 0, -1.3, { r: 0.04, h: 0.26, clink: true, task: 'Devir: Kırmızı matara', msg: 'Tangır! Matara devrildi.' }, () => [
      C('rbBody', 0.08, 0.2, -0.03, M.redBottle), C('rbNeck', 0.04, 0.04, 0.09, M.redBottle, { db: 0.075 }), C('rbCap', 0.042, 0.025, 0.12, M.steel)]);
    pushable('Su bidonu', 'cyl', -0.59, 0, -3.12, { r: 0.09, h: 0.34, mass: 4, bounce: 0.1, task: 'Devir: Su bidonu', msg: 'Güm! Su bidonu devrildi.' }, () => [
      C('jugBody', 0.18, 0.27, -0.035, M.bottle), C('jugLabel', 0.182, 0.07, -0.05, M.blueCap), C('jugNeck', 0.05, 0.05, 0.12, M.bottle, { db: 0.12 }),
      C('jugCap', 0.055, 0.025, 0.155, M.orange)]);

    // Oyun topu: yerde, vurunca yuvarlanır ve seker (görev değil, oyuncak)
    pushable('Oyun topu', 'ball', 2.45, 0, 0.1, { r: 0.035, h: 0.07, bounce: 0.6, noTask: true }, () => [
      Sp('toyBall', 0.07, 0, 0, 0, M.pink), Sp('toyDot', 0.022, 0.027, 0.012, 0, M.blueCap), Sp('toyDot', 0.022, -0.02, -0.018, 0.016, M.blueCap), Sp('toyDot', 0.022, 0, 0.014, -0.028, M.blueCap)]);

    // ---------- Statik parçaları malzemeye göre birleştir (daha az çizim çağrısı) ----------
    if (KG.onStatics) KG.onStatics(statics); // tools/export: Blender'a aktarmak için (oyunda kullanılmaz)
    const groups = new Map();
    statics.forEach(s => {
      const key = s.mesh.material.uniqueId + '|' + (s.cam ? 1 : 0) + '|' + (s.cast ? 1 : 0);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    });
    const merged = [];
    groups.forEach(list => {
      const mesh = list.length === 1 ? list[0].mesh : BABYLON.Mesh.MergeMeshes(list.map(s => s.mesh), true, true);
      mesh.isPickable = list[0].cam;
      mesh.metadata = list[0].cam ? { camBlock: true } : null;
      mesh.freezeWorldMatrix();
      merged.push({ mesh, cast: list[0].cast });
    });

    // Blender'da hesaplanmış ışık ve malzemeler (js/baked.js)
    const bk = KG.baked ? KG.applyBaked(scene, M, merged) : null;

    return { pillows, baked: bk, boxes: dbgBoxes, mats: M, toy: { pivot: toyPivot, len: 0.26, meshes: [tStr, tBall] }, statics: bk ? bk.statics : merged, pushables, fountain: { x: -2.65, z: 0.55 }, sky, mirror: { mesh: mirror, mat: M.mirror, x: 3.366, z0: -3.91, z1: -2.49 } };
  };
})();
