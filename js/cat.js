// Sele: ince yapılı dişi siyah kedi (kullanıcının kendi kedisi; fotoğraflarına göre).
// Tek parça pürüzsüz gövde (meshkit loft) + iskelet: omurga, boyun, eklemli bacaklar, kuyruk.
// Bacaklar ters kinematikle (KG.ik2) yere basar; pozlar (ayakta, yürüme, koşma, oturma, somun,
// havada, pati, su içme) üst düzey parametrelerin karışımıdır. Kafa ayrı yontulmuş parça:
// amber gözler (göz kapaklı), büyük kulaklar, burun, açılan çene, uzun beyaz bıyıklar.
(function () {
  const KG = window.KG = window.KG || {};
  const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
  const lerp = (a, b, t) => a + (b - a) * t;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const rot = (dy, dz, A) => [dy * Math.cos(A) - dz * Math.sin(A), dy * Math.sin(A) + dz * Math.cos(A)];

  // opts.shells: kürk katmanı sayısı (0 = yok). Katmanlar tüylü yüzeyi ve yumuşak dış hattı verir.
  KG.createCat = function (scene, opts) {
    opts = opts || {};
    const D = KG.draw, NSH = opts.shells || 0;
    // ---------- Malzemeler ----------
    const strandN = KG.normalTex(scene, 't_seleStrandN', 256, 256, D.furStrands, 1.6);
    strandN.uScale = 3; strandN.vScale = 2; strandN.level = 0.7;
    const gloss = (n, lv) => { const t = KG.canvasTex(scene, n, 256, 256, (c, w, h) => D.furGloss(c, w, h, lv)); t.uScale = 4; t.vScale = 3; return t; };
    const glossBase = gloss('t_seleGloss', 0.28), glossShell = gloss('t_seleGlossShell', 0.2);
    function furMat(name, tex) {
      const m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseTexture = tex; m.bumpTexture = strandN;
      m.specularTexture = glossBase; m.specularPower = 8; // geniş, yumuşak kürk parıltısı
      // Kenarlarda soluk parıltı: siyah kedi koyu zeminde düz siluete dönmesin
      m.emissiveColor = new BABYLON.Color3(0.012, 0.011, 0.012);
      m.emissiveFresnelParameters = new BABYLON.FresnelParameters();
      m.emissiveFresnelParameters.leftColor = new BABYLON.Color3(0.15, 0.14, 0.16);
      m.emissiveFresnelParameters.rightColor = BABYLON.Color3.Black();
      m.emissiveFresnelParameters.power = 2.4; m.emissiveFresnelParameters.bias = 0.03;
      m.maxSimultaneousLights = 5;
      return m;
    }
    function mat(n, hex, o) {
      o = o || {};
      const m = new BABYLON.StandardMaterial(n, scene);
      m.diffuseColor = BABYLON.Color3.FromHexString(hex);
      const s = o.spec != null ? o.spec : 0.04;
      m.specularColor = new BABYLON.Color3(s, s, s); m.specularPower = o.power || 32;
      if (o.emissive) m.emissiveColor = BABYLON.Color3.FromHexString(o.emissive);
      if (o.tex) m.diffuseTexture = o.tex;
      m.maxSimultaneousLights = 5;
      return m;
    }
    const fur = furMat('seleFur', KG.canvasTex(scene, 't_seleCoat', 512, 512, D.furCoat));
    const furHead = furMat('seleFurHead', KG.canvasTex(scene, 't_seleHead', 512, 512, D.furHead));
    // Kürk katmanı malzemeleri: aynı kürk + tel alfa dokusu; katman yükseldikçe daha az tel kalır (alphaCutOff),
    // dipler koyu, uçlar açık. Alfa testli (karıştırma yok): sıralama derdi olmaz, telefonda da ucuz.
    const shells = [];
    function shellMats(base, draw, name, seed) {
      const tex = KG.canvasTex(scene, 't_' + name + 'Shell', 512, 512, (c, w, h) => { draw(c, w, h); D.furAlpha(c, w, h, seed); }, { alpha: true });
      const list = [];
      for (let k = 1; k <= NSH; k++) {
        const f = k / NSH, m = base.clone(name + 'Shell' + k), c = 0.62 + 0.5 * f;
        m.diffuseTexture = tex; m.bumpTexture = null;
        m.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST; m.alphaCutOff = 0.2 + 0.72 * f;
        m.diffuseColor = new BABYLON.Color3(c, c, c);
        m.specularTexture = glossShell;
        list.push(m);
      }
      return list;
    }
    const lidM = mat('seleLid', '#0b0909', { spec: 0.12 });
    const pupilM = mat('selePupil', '#030202', { spec: 0.9, power: 200 });
    const lipM = mat('seleLip', '#060404', { spec: 0.1 });
    const noseM = mat('seleNose', '#1c1718', { spec: 0.5, power: 50 });
    const mouthM = mat('seleMouth', '#a55b66', { spec: 0.3 });
    const eyeM = mat('seleEye', '#ffffff', { tex: KG.canvasTex(scene, 't_seleEye', 128, 128, D.seleEye), spec: 0.9, power: 220, emissive: '#3c2e10' });
    const earInM = mat('seleEarIn', '#ffffff', { tex: KG.canvasTex(scene, 't_seleEarIn', 128, 128, D.earInner), spec: 0.06 });

    const root = new BABYLON.TransformNode('cat', scene);
    const meshes = [];

    // ---------- İskelet (duruş pozu: ayakta, +z'ye bakıyor) ----------
    // Her kemik aynı yerdeki bir TransformNode'a bağlı: pozu düğümlere yazarız, kafa parçaları da düğüme asılır.
    const skel = new BABYLON.Skeleton('seleSkel', 'seleSkel', scene);
    const J = {};
    function joint(name, parent, x, y, z) {
      const p = parent ? J[parent] : null, lx = x - (p ? p.x : 0), ly = y - (p ? p.y : 0), lz = z - (p ? p.z : 0);
      const bone = new BABYLON.Bone(name, skel, p ? p.bone : null, BABYLON.Matrix.Translation(lx, ly, lz));
      const node = new BABYLON.TransformNode('j_' + name, scene);
      node.parent = p ? p.node : root; node.position.set(lx, ly, lz);
      bone.linkTransformNode(node);
      return (J[name] = { bone, node, i: skel.bones.length - 1, x, y, z, lx, ly, lz });
    }
    joint('hips', null, 0, 0.215, -0.13);
    joint('sp1', 'hips', 0, 0.225, -0.03);
    joint('sp2', 'sp1', 0, 0.225, 0.07);
    joint('neck', 'sp2', 0, 0.25, 0.165);
    joint('head', 'neck', 0, 0.3, 0.215);
    const NT = 8, TL = 0.036;
    for (let k = 0; k < NT; k++) joint('t' + k, k ? 't' + (k - 1) : 'hips', 0, 0.235, -0.2 - TL * k);
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      joint('up' + n, 'sp2', 0.042 * s, 0.205, 0.135);
      joint('fore' + n, 'up' + n, 0.044 * s, 0.125, 0.105);
      joint('paw' + n, 'fore' + n, 0.042 * s, 0.035, 0.125);
      joint('thigh' + n, 'hips', 0.048 * s, 0.205, -0.135);
      joint('shin' + n, 'thigh' + n, 0.056 * s, 0.125, -0.09);
      joint('meta' + n, 'shin' + n, 0.05 * s, 0.062, -0.175);
      joint('toes' + n, 'meta' + n, 0.05 * s, 0.016, -0.155);
    }
    const LF1 = Math.hypot(0.08, 0.03), LF2 = Math.hypot(0.09, 0.02), aU0 = Math.atan2(-0.03, -0.08), aF0 = Math.atan2(0.02, -0.09);
    const LH1 = Math.hypot(0.08, 0.045), LH2 = Math.hypot(0.063, 0.085), aT0 = Math.atan2(0.045, -0.08), aS0 = Math.atan2(-0.085, -0.063);

    // ---------- Gövde (tek parça, kemiklere bağlı) ----------
    const B = new KG.MeshKit();
    const w1 = a => [[J[a].i, 1]], w2 = (a, b, t) => [[J[a].i, 1 - t], [J[b].i, t]];
    // Kesitler sağrıdan boyna: rx yan, ryT sırt, ryB karın yarıçapı; egg: sırtta dar, karında geniş
    B.loft([
      { p: [0, 0.218, -0.224], rx: 0.012, ry: 0.012, w: w1('hips') },
      { p: [0, 0.215, -0.208], rx: 0.038, ryT: 0.042, ryB: 0.048, w: w1('hips') },
      { p: [0, 0.212, -0.178], rx: 0.055, ryT: 0.056, ryB: 0.068, w: w1('hips') },
      { p: [0, 0.21, -0.135], rx: 0.062, ryT: 0.062, ryB: 0.076, egg: 0.1, w: w1('hips') },
      { p: [0, 0.212, -0.088], rx: 0.06, ryT: 0.06, ryB: 0.072, egg: 0.1, w: w2('hips', 'sp1', 0.45) },
      { p: [0, 0.216, -0.04], rx: 0.054, ryT: 0.057, ryB: 0.062, egg: 0.1, w: w1('sp1') },
      { p: [0, 0.216, 0.01], rx: 0.055, ryT: 0.057, ryB: 0.07, egg: 0.1, w: w2('sp1', 'sp2', 0.45) },
      { p: [0, 0.214, 0.06], rx: 0.058, ryT: 0.06, ryB: 0.082, egg: 0.12, w: w1('sp2') },
      { p: [0, 0.214, 0.105], rx: 0.058, ryT: 0.062, ryB: 0.086, egg: 0.12, w: w1('sp2') },
      { p: [0, 0.219, 0.145], rx: 0.054, ryT: 0.06, ryB: 0.08, egg: 0.1, w: w1('sp2') },
      { p: [0, 0.232, 0.176], rx: 0.05, ryT: 0.058, ryB: 0.07, w: w2('sp2', 'neck', 0.4) },
      { p: [0, 0.252, 0.196], rx: 0.047, ryT: 0.054, ryB: 0.056, w: w1('neck') },
      { p: [0, 0.275, 0.212], rx: 0.045, ryT: 0.05, ryB: 0.05, w: w2('neck', 'head', 0.5) },
      { p: [0, 0.297, 0.228], rx: 0.04, ry: 0.042, w: w1('head') },
      { p: [0, 0.308, 0.242], rx: 0.02, ry: 0.02, w: w1('head') },
    ].map((r, i) => ({ ...r, rx: r.rx * (i < 11 ? 1.25 : 1.14), ry: r.ry, ryT: r.ryT != null ? r.ryT * 1.1 : undefined, ryB: r.ryB != null ? r.ryB * 1.13 : undefined })), { seg: 24, sub: 2 }); // gövde dolgun, boyun biraz daha ince
    // Kuyruk: kalın tüylü, uca doğru hafif incelen, ucu yuvarlak
    const tr = [{ p: [0, 0.232, -0.185], rx: 0.018, ry: 0.018, w: w1('hips') }];
    for (let k = 0; k < NT; k++) {
      const z = -0.2 - TL * k, r = 0.021 - 0.0055 * k / NT;
      tr.push({ p: [0, 0.235, z], rx: r, ry: r, w: k ? w2('t' + (k - 1), 't' + k, 0.5) : w2('hips', 't0', 0.5) });
      tr.push({ p: [0, 0.235, z - TL / 2], rx: r - 0.0003, ry: r - 0.0003, w: w1('t' + k) });
    }
    tr.push({ p: [0, 0.235, -0.2 - TL * NT], rx: 0.011, ry: 0.011, w: w1('t' + (NT - 1)) });
    tr.push({ p: [0, 0.235, -0.2 - TL * NT - 0.01], rx: 0.006, ry: 0.006, w: w1('t' + (NT - 1)) });
    B.loft(tr, { seg: 12, v0: 0.6, v1: 0.05 });
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      const fx = 0.042 * s, hx = 0.05 * s;
      // Ön bacak: omuz - dirsek - bilek - pati
      B.loft([
        { p: [fx * 0.9, 0.243, 0.126], rx: 0.012, ry: 0.02, w: w1('sp2') },
        { p: [fx, 0.215, 0.132], rx: 0.027, ry: 0.04, w: w2('sp2', 'up' + n, 0.5) },
        { p: [fx, 0.18, 0.125], rx: 0.028, ry: 0.04, w: w1('up' + n) },
        { p: [fx, 0.15, 0.113], rx: 0.024, ry: 0.032, w: w2('up' + n, 'fore' + n, 0.15) },
        { p: [fx, 0.125, 0.105], rx: 0.02, ry: 0.026, w: w2('up' + n, 'fore' + n, 0.5) },
        { p: [fx, 0.095, 0.11], rx: 0.0175, ry: 0.021, w: w2('up' + n, 'fore' + n, 0.85) },
        { p: [fx, 0.062, 0.118], rx: 0.0155, ry: 0.018, w: w1('fore' + n) },
        { p: [fx, 0.036, 0.125], rx: 0.0155, ry: 0.0175, w: w2('fore' + n, 'paw' + n, 0.5) },
        { p: [fx, 0.02, 0.134], rx: 0.0195, ry: 0.019, w: w1('paw' + n) },
        { p: [fx, 0.014, 0.15], rx: 0.021, ry: 0.014, w: w1('paw' + n) },
        { p: [fx, 0.012, 0.164], rx: 0.013, ry: 0.009, w: w1('paw' + n) },
      ].map((r, i) => ({ ...r, rx: r.rx * (i < 5 ? 1.32 : 1.42), ry: r.ry * (i < 5 ? 1.22 : 1.36) })), { seg: 14, sub: 3, v0: 0.5, v1: 0.05 });
      // Arka bacak: kalça - diz - topuk - parmaklar
      B.loft([
        { p: [hx * 0.9, 0.242, -0.142], rx: 0.014, ry: 0.025, w: w1('hips') },
        { p: [hx, 0.21, -0.137], rx: 0.034, ry: 0.058, w: w2('hips', 'thigh' + n, 0.5) },
        { p: [hx * 1.05, 0.172, -0.118], rx: 0.034, ry: 0.056, w: w1('thigh' + n) },
        { p: [hx * 1.1, 0.146, -0.1], rx: 0.029, ry: 0.044, w: w2('thigh' + n, 'shin' + n, 0.18) },
        { p: [hx * 1.12, 0.125, -0.09], rx: 0.024, ry: 0.033, w: w2('thigh' + n, 'shin' + n, 0.5) },
        { p: [hx * 1.06, 0.1, -0.125], rx: 0.02, ry: 0.026, w: w2('thigh' + n, 'shin' + n, 0.82) },
        { p: [hx, 0.08, -0.152], rx: 0.017, ry: 0.021, w: w2('shin' + n, 'meta' + n, 0.15) },
        { p: [hx, 0.062, -0.175], rx: 0.0152, ry: 0.018, w: w2('shin' + n, 'meta' + n, 0.5) },
        { p: [hx, 0.04, -0.167], rx: 0.014, ry: 0.0155, w: w2('shin' + n, 'meta' + n, 0.85) },
        { p: [hx, 0.019, -0.157], rx: 0.0175, ry: 0.017, w: w2('meta' + n, 'toes' + n, 0.5) },
        { p: [hx, 0.013, -0.135], rx: 0.02, ry: 0.013, w: w1('toes' + n) },
        { p: [hx, 0.011, -0.117], rx: 0.012, ry: 0.008, w: w1('toes' + n) },
      ].map((r, i) => ({ ...r, rx: r.rx * (i < 5 ? 1.32 : 1.42), ry: r.ry * (i < 5 ? 1.22 : 1.36) })), { seg: 14, sub: 3, v0: 0.5, v1: 0.05 });
    }
    // Parmaklar: her patinin ucunda dört küçük yumru
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) for (const [cx, cz, bone] of [[0.042 * s, 0.163, 'paw' + n], [0.05 * s, -0.116, 'toes' + n]]) {
      for (let i = 0; i < 4; i++) {
        const ox = (i - 1.5) * 0.0132, oz = (i === 0 || i === 3) ? -0.007 : 0;
        B.blob(d => [cx + ox + d.x * 0.0083, 0.0115 + d.y * 0.0105, cz + oz + d.z * 0.014], { seg: 8, rows: 6, w: w1(bone), uv: [0, 0.05, 1, 0.4] });
      }
    }
    const body = B.build('seleBody', scene, { skeleton: skel, material: fur });
    body.parent = root; meshes.push(body);
    // Kürk katmanları: tüy boyu bölgeye göre değişir (kuyruk ve karın uzun, patilere doğru kısa);
    // teller geriye ve aşağıya yatık durur.
    const furLen = (x, y, z, ny, tailP) => {
      let L = tailP ? 0.012 : y < 0.13 ? lerp(0.0028, 0.0075, KG.clamp((y - 0.02) / 0.11, 0, 1)) : 0.0075;
      if (ny < -0.4 && y > 0.1 && !tailP) L *= 1.3;
      if (z > 0.15 && y > 0.2) L *= 1.15;
      return L;
    };
    const bodyShellM = NSH ? shellMats(fur, D.furCoat, 'seleCoat', 51) : [];
    for (let k = 1; k <= NSH; k++) {
      const f = k / NSH;
      const sh = B.shell('seleBodyFur' + k, scene, (x, y, z, nx, ny, nz) => {
        const tailP = z < -0.2 && y > 0.2 && Math.abs(x) < 0.03, leg = y < 0.13 && !tailP;
        const L = furLen(x, y, z, ny, tailP) * f, cy = leg ? -0.8 : tailP ? -0.1 : -0.35, cz = leg ? -0.2 : tailP ? -0.8 : -0.65;
        const dn = cy * ny + cz * nz, g = 0.6 * f;
        return [nx * L - nx * dn * L * g, ny * L + (cy - ny * dn) * L * g, nz * L + (cz - nz * dn) * L * g];
      }, { skeleton: skel, material: bodyShellM[k - 1] });
      sh.parent = root; shells.push(sh);
    }

    // ---------- Kafa ----------
    const headN = new BABYLON.TransformNode('seleHead', scene);
    headN.parent = J.head.node; headN.position.set(0, 0.02, 0.036);
    headN.scaling.setAll(1.1); // fotoğraflara göre kafa gövdeye oranla daha büyük
    const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
    const HA = 0.06, HB = 0.047, HC = 0.054;
    const bumps = [ // [yön, yükseklik (m), genişlik (rad)] — fotoğraflardaki yüz yapısına göre
      [[0, -0.4, 0.92], 0.015, 0.36],                                           // burun-ağız çıkıntısı (kısa ve geniş)
      [[0.3, -0.46, 0.84], 0.0085, 0.2], [[-0.3, -0.46, 0.84], 0.0085, 0.2],   // dolgun bıyık yastıkları
      [[0, -0.78, 0.63], 0.004, 0.25],                                          // çene
      [[0.95, -0.32, 0.25], 0.008, 0.5], [[-0.95, -0.32, 0.25], 0.008, 0.5],   // geniş yanaklar
      [[0.43, 0.1, 0.9], -0.0055, 0.2], [[-0.43, 0.1, 0.9], -0.0055, 0.2],     // göz çukurları
      [[0.42, 0.37, 0.83], 0.0035, 0.2], [[-0.42, 0.37, 0.83], 0.0035, 0.2],   // kaş çıkıntıları
      [[0, -0.05, 1], 0.004, 0.13],                                             // burun kemeri
      [[0, 0.5, 0.87], -0.0022, 0.16],                                          // alın ortasındaki hafif oluk
      [[0, 1, 0], -0.004, 0.5],                                                 // kulak arası düzlük
    ].map(b => [nrm(b[0]), b[1], b[2]]);
    function surf(d) {
      let r = 1 / Math.sqrt((d[0] / HA) ** 2 + (d[1] / HB) ** 2 + (d[2] / HC) ** 2);
      for (const b of bumps) {
        const ang = Math.acos(KG.clamp(d[0] * b[0][0] + d[1] * b[0][1] + d[2] * b[0][2], -1, 1));
        r += b[1] * Math.exp(-((ang / b[2]) ** 2));
      }
      return [d[0] * r, d[1] * r, d[2] * r];
    }
    const part = (build, name, material, parent) => {
      const k = new KG.MeshKit(); build(k);
      const m = k.build(name, scene, { material }); m.parent = parent; meshes.push(m); return m;
    };
    const kS = new KG.MeshKit();
    kS.blob(d => surf([d.x, d.y, d.z]), { seg: 44, rows: 26, axis: 'z' });
    const skull = kS.build('seleSkull', scene, { material: furHead });
    skull.parent = headN; meshes.push(skull);
    // r: [x, y, z yarıçapları, isteğe bağlı: aşağı doğru daralma]
    const ell = (name, pos, r, material, parent) => part(k => k.blob(d => [pos[0] + d.x * r[0] * (r[3] ? 1 + r[3] * d.y : 1), pos[1] + d.y * r[1], pos[2] + d.z * r[2]], { seg: 12, rows: 8 }), name, material, parent);
    // Burun (koyu deri, aşağı doğru daralan üçgen), alt çene ve dil
    const np = surf(nrm([0, -0.19, 0.98]));
    ell('seleNose', [0, np[1] + 0.001, np[2] - 0.0032], [0.0108, 0.0072, 0.0058, 0.5], noseM, headN);
    const jaw = new BABYLON.TransformNode('seleJaw', scene);
    jaw.parent = headN; jaw.position.set(0, -0.026, 0.008);
    ell('seleJawM', [0, -0.009, 0.03], [0.0205, 0.011, 0.025], furHead, jaw);
    ell('seleTongue', [0, -0.003, 0.03], [0.013, 0.006, 0.02], mouthM, jaw);
    // Köpek dişleri: ağız kapalıyken içeride, miyavlayınca görünür (alttakiler çeneyle iner)
    const toothM = mat('seleTooth', '#ece6d8', { spec: 0.3 });
    for (const s of [-1, 1]) {
      ell('seleToothLo', [0.0075 * s, 0.003, 0.047], [0.0016, 0.0042, 0.0016], toothM, jaw);
      ell('seleToothUp', [0.0085 * s, -0.031, 0.05], [0.0017, 0.0048, 0.0017], toothM, headN);
    }
    // Ağız çizgisi: burnun altından inen çizgi ve iki yana kıvrılan üst dudak (kedi yüzünü okunur kılar)
    const lipP = d => { const q = surf(nrm(d)); return V(q[0] * 1.03, q[1] * 1.03, q[2] * 1.03); };
    const lipTubes = [BABYLON.MeshBuilder.CreateTube('lip', { path: [lipP([0, -0.27, 0.96]), lipP([0, -0.4, 0.92])], radius: 0.0007, tessellation: 5 }, scene)];
    for (const s of [-1, 1]) lipTubes.push(BABYLON.MeshBuilder.CreateTube('lip', { path: [lipP([0, -0.4, 0.92]), lipP([0.1 * s, -0.47, 0.88]), lipP([0.22 * s, -0.5, 0.84]), lipP([0.32 * s, -0.47, 0.82])], radius: 0.0007, tessellation: 5 }, scene));
    const lips = BABYLON.Mesh.MergeMeshes(lipTubes, true, true);
    lips.material = lipM; lips.parent = headN; lips.isPickable = false; meshes.push(lips);

    // Gözler: amber küre kapağı + üst/alt göz kapağı (badem şekli iki kapağın arasında oluşur)
    const eyes = [], eyeC = [];
    for (const s of [-1, 1]) {
      const ed = nrm([0.43 * s, 0.1, 0.9]), ef = nrm([0.24 * s, 0.03, 0.96]), sp = surf(ed);
      const e = new BABYLON.TransformNode('seleEyeN', scene);
      e.parent = headN; e.position.set(sp[0] - ef[0] * 0.0082, sp[1] - ef[1] * 0.0082, sp[2] - ef[2] * 0.0082);
      e.rotation.set(-Math.asin(ef[1]), Math.atan2(ef[0], ef[2]), 0.3 * s);
      eyeC.push([e.position.x, e.position.y, e.position.z]);
      part(k => k.cap(0.0135, 1.2, { seg: 22, rows: 6 }), 'seleEyeball', eyeM, e);
      // Badem biçimli göz açıklığı: göz küresini saran koyu kapak, ortasında sivri köşeli delik.
      // Üst kapak daha basık (gerçek kedi gözünde üst kapak irisin üstünü keser).
      part(k => k.sheet((a, b) => {
        const ph = a * Math.PI * 2, c = Math.cos(ph), sn = Math.sin(ph), Rm = 0.0142, hh = sn > 0 ? 0.5 : 0.58;
        const r0 = 1 / Math.pow(Math.pow(Math.abs(c) / 0.82, 1.5) + Math.pow(Math.abs(sn) / hh, 1.5), 1 / 1.5);
        const rho = (r0 + (0.985 - r0) * b) * Rm, x = rho * c, y = rho * sn;
        return [x, y, Math.sqrt(Math.max(1e-10, Rm * Rm - x * x - y * y))];
      }, 32, 3, [0, 0, 1]), 'seleEyeMask', lidM, e);
      // Göz bebeği: ince yarıktan yuvarlağa beş şekil; ışığa ve heyecana göre biri gösterilir
      const pupils = [0.1, 0.22, 0.4, 0.62, 0.86].map(wf => {
        const hy = lerp(0.0066, 0.0058, wf), R2 = 0.01357 * 0.01357;
        const pm = part(k => k.sheet((a, b) => {
          const ph = a * Math.PI * 2, px = hy * wf * b * Math.cos(ph), py = hy * b * Math.sin(ph);
          return [px, py, Math.sqrt(R2 - px * px - py * py)];
        }, 18, 3, [0, 0, 1]), 'selePupil', pupilM, e);
        pm.setEnabled(false); return pm;
      });
      const up = new BABYLON.TransformNode('lidU', scene), lo = new BABYLON.TransformNode('lidL', scene);
      up.parent = e; lo.parent = e;
      part(k => k.cap(0.0149, Math.PI / 2, { axis: 'y', seg: 20, rows: 6 }), 'seleLidU', lidM, up);
      part(k => k.cap(0.0149, Math.PI / 2, { axis: 'y', seg: 20, rows: 6 }), 'seleLidL', lidM, lo);
      eyes.push({ up, lo, pupils });
    }
    // Kafa kürkü: gözlerin, burnun ve ağzın çevresinde çok kısa, yanaklarda uzun
    const headShellM = NSH ? shellMats(furHead, D.furHead, 'seleHead', 52) : [];
    const nosePos = [0, np[1], np[2]];
    for (let k = 1; k <= NSH; k++) {
      const f = k / NSH;
      const sh = kS.shell('seleHeadFur' + k, scene, (x, y, z, nx, ny, nz) => {
        let L = 0.0055;
        for (const c of eyeC) L *= lerp(0.08, 1, KG.clamp((Math.hypot(x - c[0], y - c[1], z - c[2]) - 0.018) / 0.02, 0, 1));
        L *= lerp(0.12, 1, KG.clamp((Math.hypot(x - nosePos[0], y - nosePos[1], z - nosePos[2]) - 0.012) / 0.025, 0, 1));
        if (z > 0.03 && y < -0.005) L *= 0.45;
        if (Math.abs(x) > 0.036 && y < 0.005 && z < 0.03) L *= 1.45;
        L *= f;
        const cy = -0.1, cz = -0.7, dn = cy * ny + cz * nz, g = 0.5 * f;
        return [nx * L - nx * dn * L * g, ny * L + (cy - ny * dn) * L * g, nz * L + (cz - nz * dn) * L * g];
      }, { material: headShellM[k - 1] });
      sh.parent = headN; shells.push(sh);
    }
    const setLids = open => { // 1 tam açık, 0 kapalı
      const tu = lerp(-0.75, 0.95, open), tl = lerp(-0.1, 0.85, open);
      for (const e of eyes) { e.up.rotation.x = -tu; e.lo.rotation.x = Math.PI + tl; }
    };
    setLids(1);

    // Kulaklar: büyük, tabanı geniş, ucu hafif yuvarlak, içe doğru çukur
    const ears = [];
    for (const s of [-1, 1]) {
      const e = new BABYLON.TransformNode('seleEar', scene);
      e.parent = headN; e.position.set(0.037 * s, 0.027, -0.006);
      e.rotation.set(-0.12, 0.4 * s, -0.5 * s);
      const pt = (a, b, off) => {
        const tt = -0.35 + 1.35 * b, x = (a - 0.5) * 2 * s, hw = 0.028 * (1 - Math.pow(Math.max(0, tt), 2.4)) * (tt < 0 ? 1 + tt * 1.6 : 1);
        const cup = 0.0095 * (1 - x * x) * (1 - 0.55 * Math.max(0, tt));
        return [x * hw, tt * 0.055, -cup + 0.006 * Math.max(0, tt) + off];
      };
      part(k => k.sheet((a, b) => pt(a, b, 0), 10, 10, [0, 0, -1]), 'seleEarOut', fur, e);
      part(k => k.sheet((a, b) => pt(a, b, 0.0007), 10, 10, [0, 0, 1]), 'seleEarIn', earInM, e);
      ears.push(e);
    }

    // Bıyıklar: yastıklardan 6'şar uzun beyaz kıl + göz üstünde 3'er
    const lines = [];
    for (const s of [-1, 1]) {
      const pd = surf(nrm([0.4 * s, -0.5, 0.77]));
      for (let k = 0; k < 9; k++) { // fotoğraflardaki gibi uzun, aşağı doğru kavisli
        const a = [pd[0] + (k % 3) * 0.0025 * s, pd[1] + (k - 4) * 0.0017, pd[2] - (k % 3) * 0.0025], f = (k - 4) / 4;
        const len = 0.08 + 0.02 * (1 - Math.abs(f));
        lines.push([V(a[0], a[1], a[2]), V(a[0] + s * len * 0.45, a[1] + f * 0.008 + 0.001, a[2] + 0.01),
          V(a[0] + s * len * 0.8, a[1] + f * 0.02 - 0.008, a[2] + 0.004), V(a[0] + s * len, a[1] + f * 0.028 - 0.02, a[2] - 0.006)]);
      }
      const bd = surf(nrm([0.36 * s, 0.42, 0.83]));
      for (let k = 0; k < 2; k++) lines.push([V(bd[0], bd[1], bd[2]), V(bd[0] + s * (0.008 + k * 0.005), bd[1] + 0.014, bd[2] + 0.01), V(bd[0] + s * (0.014 + k * 0.01), bd[1] + 0.026 - k * 0.003, bd[2] + 0.012)]);
    }
    const whiskM = mat('seleWhiskM', '#b9b4aa', { spec: 0.4, power: 40, emissive: '#2a2826' });
    const whisk = BABYLON.Mesh.MergeMeshes(lines.map(l => {
      const path = l.length > 2 ? BABYLON.Curve3.CreateCatmullRomSpline(l, 5, false).getPoints() : l, n = path.length - 1;
      return BABYLON.MeshBuilder.CreateTube('w', { path, tessellation: 3, cap: BABYLON.Mesh.NO_CAP, radiusFunction: i => 0.00032 * (1 - 0.8 * i / n) + 0.00005 }, scene);
    }), true, true);
    whisk.name = 'seleWhisk'; whisk.material = whiskM; whisk.parent = headN; whisk.isPickable = false; meshes.push(whisk);

    // Kürkte üstten gelen parıltı: yalnızca Sele'yi aydınlatan yumuşak ışık (pencere ışığı gibi mavimsi)
    const sheen = new BABYLON.HemisphericLight('seleSheen', new BABYLON.Vector3(0.25, 1, 0.45), scene);
    sheen.diffuse = new BABYLON.Color3(0.2, 0.21, 0.25); sheen.groundColor = BABYLON.Color3.Black();
    sheen.specular = new BABYLON.Color3(0.75, 0.78, 0.9); sheen.intensity = 1;
    sheen.includedOnlyMeshes = meshes.concat(shells);

    // ---------- Canlandırma ----------
    let phase = 0, t = 0, walkW = 0, sit = 0, lie = 0, air = 0, dk = 0, turn = 0, lastYaw = null;
    let blinkT = 2 + Math.random() * 3, blink = 0, lidNow = 1, earT = 3;
    let greetW = 0, strW = 0, rollW = 0, fallW = 0, bodyPitch = 0, tyS = 0, tyV = 0, tpS = 0, tpV = 0;
    let lickW = 0, lookW = 0, lookYaw = 0, lookPitch = 0, breathP = 0, pup = 0.25, pupI = -1;
    // Hareket fiziğinden gelenler: iniş yayı, yatış, patilerin altındaki zemin
    let lastL = 0, ldY = 0, ldV = 0, ldP = 0, ldQ = 0, lean = 0, steerS = 0;
    const gnd = [null, null, null, null], rel = [0, 0, 0, 0]; // FL, FR, HL, HR
    const legF = n => ({ up: J['up' + n].node, fore: J['fore' + n].node, paw: J['paw' + n].node, jf: J['fore' + n], jp: J['paw' + n] });
    const legH = n => ({ thigh: J['thigh' + n].node, shin: J['shin' + n].node, meta: J['meta' + n].node, toes: J['toes' + n].node });
    const FL = legF('L'), FR = legF('R'), HL = legH('L'), HR = legH('R');
    const tail = []; for (let k = 0; k < NT; k++) tail.push(J['t' + k].node);

    // Omuz S'den, pati hedefine (cy, cz): A = bağlı olduğu gövde parçasının eğimi
    // len: bacak uzama çarpanı (otururken ön bacaklar tam gerilir, omuz yükselir)
    function setFront(L, Sy, Sz, cy, cz, A, pawPitch, len) {
      L.fore.position.set(L.jf.lx, L.jf.ly * len, L.jf.lz * len); L.paw.position.set(L.jp.lx, L.jp.ly * len, L.jp.lz * len);
      const a = KG.ik2(Sy, Sz, cy + 0.035, cz - 0.02, LF1 * len, LF2 * len, false);
      const dU = wrap(a[0] - aU0), dF = wrap(a[1] - aF0);
      L.up.rotation.x = wrap(dU - A); L.fore.rotation.x = wrap(dF - dU); L.paw.rotation.x = wrap(pawPitch - dF);
    }
    // m: ayak tarağının (topuk-parmak arası) eğimi; otururken yere yatar (-1.16)
    function setHind(L, Hy, Hz, cy, cz, A, m, toePitch) {
      const mv = rot(-0.046, 0.02, m);
      const a = KG.ik2(Hy, Hz, cy + 0.016 - mv[0], cz - 0.015 - mv[1], LH1, LH2, true);
      const dT = wrap(a[0] - aT0), dS = wrap(a[1] - aS0);
      L.thigh.rotation.x = wrap(dT - A); L.shin.rotation.x = wrap(dS - dT); L.meta.rotation.x = wrap(m - dS); L.toes.rotation.x = wrap(toePitch - m);
    }

    // ---------- Sırtüstü yuvarlanma ----------
    // Kedi önce çöker, omzunun üstüne yana devrilir, kalça arkadan gelir; sonra sırtına yerleşir, ara ara kıvranır.
    // f / h: omuz ve kalçanın dönme açısı (0 ayakta, 1.57 yan, ~2.75 sırtüstü). İkisi ayrı yaylarla döner: gövde burulur.
    const roll = { on: false, s: 1, t: 0, x: 9, f: 0, h: 0, vf: 0, vh: 0, e: 0, w: 0, mode: 'back' };
    let rollShift = 0, lzW = 0;
    // "Yan oturuş" (ref/sele-yan-yatis.webp): önü dirseklerinin üstünde dik, kalça yana devrik, arka bacaklar yana uzanmış.
    // Sırtüstü yuvarlanmayla aynı düzeneği kullanır (mode: 'side'): omuz az (f), kalça tam yana (h) döner.
    const LZ = KG.LOUNGE = { f: 0.3, h: 1.5, up: 0.15, fore: -0.95, paw: 0.75, splay: 0.1, chest: 0.045, pn: -0.1 }; // chest: göğsün yerden yüksekliği, pn: baş eğimi
    const sideF = (a, b, c, z) => [lerp(a, LZ.up, lzW), lerp(b, LZ.fore, lzW), lerp(c, LZ.paw, lzW), 0, lerp(z, LZ.splay, lzW)];
    const smooth = (a, b, v) => { v = KG.clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
    function stepRoll(dt, hurry) {
      const R = roll; R.t += dt; R.x += dt;
      // Kıvranma: 4.4 sn'de bir, 1.9 sn süren dalga; arada yalnızca nefes ve küçük kıpırtılar
      const c = (R.t - 2.3) % 4.4; R.e = R.on && R.t > 2.3 && c < 1.9 ? Math.pow(Math.sin(Math.PI * c / 1.9), 2) : 0;
      R.w = Math.sin(c * 6.6);
      const at = d => { const u = R.t - d; return u < 0.38 ? 0 : u < 1.0 ? 1.5 : 2.72; };
      let tf, th;
      if (R.on && R.mode === 'side') { R.e = 0; tf = LZ.f + 0.03 * Math.sin(R.t * 0.7); th = R.t < 0.25 ? 0.2 : LZ.h; }
      else if (R.on) { tf = at(0) + R.e * 0.42 * R.w; th = at(0.17) - R.e * 0.34 * Math.sin(c * 6.6 - 0.8); }
      else if (hurry) tf = th = 0;
      else { tf = R.x < 0.42 && R.f > 1.2 ? 1.4 : 0; th = R.x < 0.55 && R.h > 1.2 ? 1.4 : 0; } // önce yana, sonra ayağa
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, K = hurry ? 190 : 46, C = hurry ? 27 : 9.6;
      for (let i = 0; i < n; i++) {
        R.vf += ((tf - R.f) * K - R.vf * C) * h; R.f += R.vf * h; R.vh += ((th - R.h) * K - R.vh * C) * h; R.h += R.vh * h;
        if (R.f < 0) { R.f = 0; R.vf = 0; } if (R.h < 0) { R.h = 0; R.vh = 0; }
      }
    }
    // Küçük ileri kinematik: gövde halkaları yere değecek yüksekliği ve eğimi bulmak için
    const mT = new BABYLON.Matrix(), qT = new BABYLON.Quaternion(), one = BABYLON.Vector3.One(), MX = {};
    for (const n of ['hips', 'sp1', 'sp2', 'neck', 'head', 't0', 't1', 't2', 't3', 't4', 't5', 't6', 't7']) MX[n] = new BABYLON.Matrix();
    function fk(n, parent) {
      const d = J[n].node; BABYLON.Quaternion.RotationYawPitchRollToRef(d.rotation.y, d.rotation.x, d.rotation.z, qT);
      BABYLON.Matrix.ComposeToRef(one, qT, d.position, mT); if (parent) mT.multiplyToRef(MX[parent], MX[n]); else MX[n].copyFrom(mT);
    }
    const ring = (rx, rt, rb, z, y) => { const a = []; for (let i = 0; i < 14; i++) { const t = i / 14 * Math.PI * 2, sy = Math.sin(t); a.push([Math.cos(t) * rx, y + sy * (sy > 0 ? rt : rb), z]); } return a; };
    const RG = { // [kemik, kemiğe göre halka noktaları] (gövde kesitlerinden)
      hip: ['hips', ring(0.079, 0.07, 0.086, 0, -0.005).concat(ring(0.068, 0.061, 0.076, -0.045, -0.003))], chest: ['sp2', ring(0.074, 0.067, 0.096, 0.03, -0.011).concat(ring(0.068, 0.064, 0.088, 0.07, -0.006))],
      mid: ['sp1', ring(0.069, 0.063, 0.074, 0, -0.009)], head: ['head', ring(0.052, 0.056, 0.03, 0.03, 0.02).concat(ring(0.04, 0.03, 0.035, 0.075, 0.012), ring(0.05, 0.05, 0.03, 0, 0.02))],
    };
    const low = g => { const m = MX[g[0]].m; let v = 1e9; for (const p of g[1]) { const y = p[0] * m[1] + p[1] * m[5] + p[2] * m[9] + m[13]; if (y < v) v = y; } return v; };
    function limb(L, sgn, side, back, f, fore) { // side: yan yatış, back: sırtüstü açıları; f: sırtüstülük
      const w = rollW, a = fore ? ['up', 'fore', 'paw'] : ['thigh', 'shin', 'meta', 'toes'];
      a.forEach((n, i) => { const nd = L[n]; nd.rotation.x = lerp(nd.rotation.x, lerp(side[i], back[i], f), w); if (i === 0) { nd.rotation.y = lerp(nd.rotation.y, 0, w); nd.rotation.z = sgn * lerp(side[4], back[4], f) * w; } });
    }
    const LP = [new BABYLON.Matrix(), new BABYLON.Matrix(), new BABYLON.Matrix(), new BABYLON.Matrix()], fixV = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
    // Bacağın zemine en çok giren noktasının derinliği (0 = değmiyor)
    function legPen(ch, par, fore) {
      let P = MX[par], pen = -1;
      for (let i = 0; i < ch.length; i++) {
        const d = ch[i]; BABYLON.Quaternion.RotationYawPitchRollToRef(d.rotation.y, d.rotation.x, d.rotation.z, qT); BABYLON.Matrix.ComposeToRef(one, qT, d.position, mT);
        mT.multiplyToRef(P, LP[i]); P = LP[i]; const m = P.m; if (i) pen = Math.max(pen, (i === 1 ? 0.03 : 0.022) - m[13]);
        if (i === ch.length - 1) { const z = fore ? 0.042 : 0.04; pen = Math.max(pen, 0.014 - (m[13] + z * m[9] - 0.016 * m[5])); }
      }
      return Math.max(0, pen + flr);
    }
    function footFix(L, par, idx, dt) {
      const fore = !!L.fore, ch = fore ? [L.up, L.fore, L.paw] : [L.thigh, L.shin, L.meta, L.toes], mv = [[ch[0].rotation, 'x'], [ch[0].rotation, 'z'], [ch[1].rotation, 'x']], F = fixV[idx], b0 = mv.map(m => m[0][m[1]]);
      // önceki karenin düzeltmesinden başla (titremesin), yavaşça bırak
      mv.forEach((m, i) => { F[i] *= Math.exp(-4 * dt); m[0][m[1]] = b0[i] + F[i]; });
      for (let it = 0; it < 7; it++) {
        const p0 = legPen(ch, par, fore); if (p0 < 0.001) break;
        const g = mv.map(m => { m[0][m[1]] += 0.03; const v = (legPen(ch, par, fore) - p0) / 0.03; m[0][m[1]] -= 0.03; return v; });
        const g2 = g[0] * g[0] + g[1] * g[1] + g[2] * g[2] + 2e-4; let st = Math.min(p0, 0.05) / g2;
        mv.forEach((m, i) => { m[0][m[1]] += KG.clamp(-g[i] * st, -0.35, 0.35); });
      }
      mv.forEach((m, i) => { F[i] = KG.clamp(m[0][m[1]] - b0[i], -1.8, 1.8) * smooth(0, 0.05, rollW); m[0][m[1]] = b0[i] + F[i]; });
    }
    let dt_ = 0.016, flr = 0; // flr: altındaki yüzeyin (halı) köke göre yüksekliği
    function poseRoll(aH, a1, a2, hipY, hipZ) {
      const R = roll, s = R.s, w = rollW, e = R.e, bk = smooth(1.6, 2.6, R.f), bh = smooth(1.6, 2.6, R.h), br = Math.sin(breathP), slow = Math.sin(t * 0.8);
      const H = J.hips.node, A = J.sp1.node, B = J.sp2.node, N = J.neck.node, D = J.head.node;
      const f = R.f * s, h = R.h * s, m = (f + h) / 2;
      // Omurga: yan yatarken hafif, sırtüstü belirgin "C" kıvrımı (yer düzleminde), kıvranırken sağa sola
      const cv = (0.1 + 0.17 * bk) * s + e * 0.24 * R.w * s + 0.02 * slow, q = (n, pitch, yaw, ang) => { const c = Math.cos(ang), k = Math.sin(ang); n.rotation.x = lerp(n.rotation.x, pitch * c + yaw * k, w); n.rotation.y = lerp(n.rotation.y, -pitch * k + yaw * c, w); };
      H.rotation.z = lerp(H.rotation.z, 0, w) + h; H.rotation.y = lerp(H.rotation.y, -cv * 0.9, w);
      q(A, 0.05 * bk, cv, h); q(B, 0.03, cv, m); A.rotation.z = B.rotation.z = (f - h) / 2;
      // Baş: yanağı yerde; gövdeden az döner, yüzü yana bakar
      const hd = (R.f < 1.35 ? R.f : 1.35 + (R.f - 1.35) * 0.3) * s, dz = hd - f;
      N.rotation.z = lerp(N.rotation.z, 0, w) + dz * 0.5; D.rotation.z = lerp(D.rotation.z, 0, w) + dz * 0.5;
      H.position.x = -0.068 * m; H.position.z = hipZ; rollShift = H.position.x;
      // Yere oturt: kalça ve göğüs halkalarının ikisi de zemine değsin
      let y = hipY, pa = lerp(aH, 0, w), pn = 0; const clear = Math.max(0, hipY - 0.09) * (1 - smooth(0, 0.9, w)), on = smooth(0.02, 0.35, w);
      for (let i = 0; i < 4; i++) {
        H.position.y = y; H.rotation.x = pa; fk('hips'); fk('sp1', 'hips'); fk('sp2', 'sp1');
        const lh = Math.min(low(RG.hip), low(RG.mid) + 0.004), lc = low(RG.chest) - LZ.chest * lzW; y += (flr + 0.004 + clear - lh); pa += KG.clamp((lc - lh) / 0.24, -0.3, 0.3) * on;
      }
      H.position.y = y; H.rotation.x = pa; fk('hips'); fk('sp1', 'hips'); fk('sp2', 'sp1');
      const yawN = cv * 0.9 + s * 0.12 * bk;
      const nx = N.rotation.x, ny = N.rotation.y, dx = D.rotation.x, dy = D.rotation.y;
      const lift = (1 - smooth(0.9, 1.5, R.f)) * 0.14 + 0.05 * smooth(0.5, 1, e); // devrilirken baş en son yere iner, kıvranırken hafif kalkar
      for (let i = 0; i < 5; i++) {
        N.rotation.x = nx; N.rotation.y = ny; D.rotation.x = dx; D.rotation.y = dy; q(N, pn * 0.6, yawN * 0.6, f); q(D, pn * 0.4, yawN * 0.4, f + dz * 0.5);
        fk('neck', 'sp2'); fk('head', 'neck'); pn = KG.clamp(pn + (low(RG.head) - 0.004 - flr - lift) / 0.12, -1.1, 1.1);
      }
      if (lzW > 0.001) { // yan oturuşta baş yere inmez: dik durur, hafif yukarı bakar
        pn = lerp(pn, LZ.pn, lzW); N.rotation.x = nx; N.rotation.y = ny; D.rotation.x = dx; D.rotation.y = dy;
        q(N, pn * 0.6, yawN * 0.6 * (1 - lzW), f); q(D, pn * 0.4, yawN * 0.4 * (1 - lzW), f + dz * 0.5); fk('neck', 'sp2'); fk('head', 'neck');
      }
      // Bacaklar: yanda gevşek uzanır; sırtüstüyken ön patiler göğüste bilekten bükülü, arka bacaklar açık ve asimetrik
      const kn = 0.1 * Math.sin(t * 1.1), pd = e * 0.4 * R.w, st2 = smooth(5.2, 5.9, R.t % 9) * (1 - smooth(6.7, 7.4, R.t % 9)); // ara sıra bir patisini uzatır
      const up = s > 0 ? FR : FL, dn = s > 0 ? FL : FR, hu = s > 0 ? HR : HL, hd2 = s > 0 ? HL : HR;
      limb(up, s, sideF(-0.3, -0.5, 0.6, 0.02), [lerp(0.3, -0.5, st2) + pd, lerp(-1.75, -0.45, st2) - kn, lerp(1.35, 0.5, st2) + kn, 0, 0.3], bk, true);
      limb(dn, -s, sideF(-0.55, -0.35, 0.5, -0.05), [0.1 - pd, -1.5 + kn, 1.5 - kn, 0, 0.42], bk, true);
      limb(hu, s, [-0.1, 0.15, 0.1, 0.35, 0.05], [-0.5 + pd * 0.8 + 0.05 * slow, 0.8, 0.05, 0.5, 0.75], bh, false);
      limb(hd2, -s, [-0.45, 0.35, 0.05, 0.3, -0.05], [0.12 - pd * 0.7, 0.25, 0.15, 0.55, 0.95], bh, false);
      // Yere giren bacak: eklemler, en az oynamayla bütün noktaları zeminin üstüne çıkaracak kadar bükülür
      footFix(FL, 'sp2', 0, dt_); footFix(FR, 'sp2', 1, dt_); footFix(HL, 'hips', 2, dt_); footFix(HR, 'hips', 3, dt_);
      // Kuyruk: yere serilir, ucu ağır ağır oynar
      let ty = MX.hips.m[13] + tail[0].position.y * MX.hips.m[5] + tail[0].position.z * MX.hips.m[9], th = pa;
      for (let i = 0; i < NT; i++) { // her boğum, bir sonraki yere inecek kadar eğilir
        const u = i / (NT - 1), sw = 0.09 * s + (0.05 + 0.22 * u * u) * Math.sin(t * 1.5 - i * 0.45) * (0.55 + 0.6 * e);
        const want = KG.clamp((flr + 0.026 - 0.008 * u - ty) / (TL * 2.2), -0.75, 0.75), nt = th + KG.clamp(want - th, -0.55, 0.55);
        q(tail[i], nt - th, i ? sw : -cv * 0.5, h); th = nt; ty += TL * Math.sin(th);
      }
      A.scaling.x = 1 + 0.035 * br; // sırtüstü karın nefesi daha belirgin
    }

    // Kuyruk yastığa ya da mobilyaya girecekse bütünüyle boş tarafa kıvrılır, gerekirse kalkar.
    // solid(x, y, z, r): dünya noktasındaki r yarıçaplı kürenin girme derinliği (main.js)
    const TW = [0.55, 0.4, 0.32, 0.26, 0.2, 0.16, 0.12, 0.1], TY = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6], TP = [0, 0.3, 0.6, 1, 1.4], tb0 = TW.map(() => [0, 0]);
    let tbY = 0, tbP = 0, tbVY = 0, tbVP = 0, tgY = 0, tgP = 0, tbT = 0;
    function tailBend(y, p) {
      const a = roll.h * roll.s * rollW, c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < NT; i++) { tail[i].rotation.x = tb0[i][0] + TW[i] * (p * c + y * s); tail[i].rotation.y = tb0[i][1] + TW[i] * (y * c - p * s); }
    }
    function tailPen(solid) {
      const cy = Math.cos(root.rotation.y), sy = Math.sin(root.rotation.y); let v = 0; fk('hips');
      for (let i = 0; i < NT; i++) {
        fk('t' + i, i ? 't' + (i - 1) : 'hips'); const m = MX['t' + i].m;
        for (const l of [0.5, 1]) {
          const z0 = -TL * l, x = m[8] * z0 + m[12], y = m[9] * z0 + m[13], z = m[10] * z0 + m[14];
          v += solid(root.position.x + x * cy + z * sy, root.position.y + y, root.position.z - x * sy + z * cy, 0.024);
        }
      }
      return v;
    }
    function tailClear(dt, solid) {
      for (let i = 0; i < NT; i++) { tb0[i][0] = tail[i].rotation.x; tb0[i][1] = tail[i].rotation.y; }
      if ((tbT -= dt) <= 0) { // saniyede 8 kez yön seçer, aradaki karelerde yumuşak gider
        tbT = 0.125; let best = 1e9, by = 0, bp = 0; tailBend(0, 0);
        const free = tailPen(solid) < 1e-3; if (free) { tgY = tgP = 0; }
        else for (const y of TY) for (const p of TP) {
          tailBend(y, p); const c = tailPen(solid) * 12 + Math.abs(y) * 0.05 + p * 0.09 + (Math.abs(y - tgY) + Math.abs(p - tgP)) * 0.03;
          if (c < best) { best = c; by = y; bp = p; }
        }
        if (!free) { tgY = by; tgP = bp; }
      }
      const h = Math.min(dt, 0.033); // sönümlü yay: ani savrulma olmaz
      tbVY += ((tgY - tbY) * 49 - tbVY * 14) * h; tbY += tbVY * h; tbVP += ((tgP - tbP) * 49 - tbVP * 14) * h; tbP += tbVP * h; tailBend(tbY, tbP);
    }

    function update(dt, st) {
      t += dt;
      const k = r => Math.min(1, dt * r);
      const spd = Math.max(st.speed, Math.abs(st.w || 0) * 0.13); // yerinde dönerken de adım atar
      const moving = spd > 0.06;
      const cw = st.climb > 0 ? Math.min(1, st.climb * 1.7) : 0, cr = st.crouch || 0; // tırmanma, çömelme
      walkW += ((moving ? 1 : 0) - walkW) * k(8);
      air += ((st.airborne ? 1 : 0) - air) * k(12);
      sit += ((st.idle > 2.2 ? 1 : 0) - sit) * k(3.5);
      lie += ((st.idle > 9 ? 1 : 0) - lie) * k(1.6); // uzun süre beklerse "somun" gibi yatar
      dk += ((st.drinkT > 0 ? 1 : 0) - dk) * k(6);
      // Uzun beklemede döngü: gerinme -> sırtüstü yuvarlanma -> somun. Başak sevince de sırtüstü döner (st.happy).
      const cyc = st.idle > 13 ? (st.idle - 13) % 18 : -1, still = !moving && !st.airborne;
      strW += ((still && cyc >= 0 && cyc < 2.6 ? 1 : 0) - strW) * k(3);
      // Devrilme isteği: boş zemin varsa o yana (yoksa ve iki yan da doluysa yatmaya devam eder)
      // Sıra: 8.5-12.6 sn yan oturuş; sonra 18 sn'lik döngülerde gerinme, ardından bir sırtüstü bir yan oturuş
      const nCyc = cyc >= 0 ? Math.floor((st.idle - 13) / 18) : -1, mid = cyc > 3.2 && cyc < 11.5;
      const wantBack = still && (st.happy || (mid && nCyc % 2 === 0));
      const wantSide = still && !wantBack && ((st.idle > 8.5 && st.idle < 12.6) || (mid && nCyc % 2 === 1));
      const wantRoll = wantBack || wantSide, wantMode = wantBack ? 'back' : 'side';
      if (wantRoll && !roll.on && Math.abs(roll.f) + Math.abs(roll.h) < 0.05) {
        const first = Math.random() < 0.5 ? 1 : -1, sd = [first, -first].find(d => !st.free || st.free(-d));
        if (sd) { roll.on = true; roll.s = sd; roll.t = 0; roll.mode = wantMode; }
      }
      if (roll.on && (!wantRoll || roll.mode !== wantMode)) { roll.on = false; roll.x = 0; }
      lzW += ((roll.mode === 'side' ? 1 : 0) - lzW) * k(4);
      stepRoll(dt, st.speed > 0.06 || st.airborne);
      rollW += ((roll.on || roll.f > 0.3 || roll.h > 0.3 ? 1 : 0) - rollW) * k(st.speed > 0.06 || st.airborne ? 12 : 5);
      if (rollW < 0.002) rollW = 0;
      const up2 = 1 - strW;
      const wSit = sit * (1 - lie) * up2, wLie = lie * up2, wStand = 1 - wSit - wLie, down = wSit + wLie;
      const mD = st.meowDur || 0.8, mw = st.meowT > 0 ? Math.sin(Math.PI * Math.min(1, (mD - st.meowT) / mD)) : 0;
      // Pati: enine süpürme (kediler eşyayı yukarıdan vurmaz, yandan süpürür). Eşya hangi yandaysa o pati.
      // swS: ilerleme 0..1; sw: poza giriş/çıkış; swQ: +1 pati dışarıda (kurulma) .. -1 karşı tarafta (süpürme sonu)
      const SWD = 0.42, swS = st.swatT > 0 ? KG.clamp(1 - st.swatT / SWD, 0, 1) : 0, swSide = st.swatSide || 1;
      const sw = st.swatT > 0 ? Math.min(1, swS / 0.14) * Math.min(1, (1 - swS) / 0.22) : 0;
      const swQ = swS < 0.24 ? swS / 0.24 : swS < 0.62 ? 1 - 2 * (swS - 0.24) / 0.38 : -1 + (swS - 0.62) / 0.38;
      const run = KG.clamp((st.speed - 2.0) / 0.9, 0, 1), trot = KG.clamp((st.speed - 1.35) / 0.5, 0, 1);
      // Pati yalama: otururken bir süre sonra sağ ön patisini kaldırıp yalar
      lickW += (((st.idle > 4.5 && st.idle < 8.2) ? 1 : 0) - lickW) * k(4);
      const lick = lickW * wSit;
      // Bakış: yakındaki bir şeye (eşya, Başak) kafasını çevirir. st.look dünya koordinatında nokta.
      let ty = 0, tp = 0;
      if (st.look && !st.airborne && lick < 0.3 && rollW < 0.3) {
        const cs = Math.cos(root.rotation.y), sn = Math.sin(root.rotation.y);
        const dx = st.look.x - root.position.x, dz = st.look.z - root.position.z;
        const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs - 0.22, ly = st.look.y - root.position.y - (0.32 + 0.05 * wSit - 0.13 * wLie);
        ty = KG.clamp(Math.atan2(lx, Math.max(lz, 0.02)), -1.1, 1.1); tp = KG.clamp(-Math.atan2(ly, Math.hypot(lx, lz)), -0.5, 0.7);
        if (lz < -0.25) { ty = 0; tp = 0; } // arkasında kalana dönüp bakmaz
      }
      lookW += (((ty || tp) ? 1 : 0) - lookW) * k(4);
      lookYaw += (ty - lookYaw) * k(5); lookPitch += (tp - lookPitch) * k(5);
      if (lastYaw === null) lastYaw = root.rotation.y;
      turn += (KG.clamp(KG.angDiff(root.rotation.y, lastYaw) / Math.max(dt, 1e-3), -6, 6) - turn) * k(6);
      lastYaw = root.rotation.y;

      // Adım döngüsü: yavaşken dört vuruşlu yürüyüş, normalde çapraz tırıs, koşarken dörtnal
      // Adım uzunluğu hıza göre; adım sıklığı = hız / adım uzunluğu: yere basan pati kaymaz
      const strideLen = lerp(0.34 + 0.1 * Math.min(spd, 1.6), 1.0, run), freq = spd / strideLen;
      const duty = lerp(lerp(0.64, 0.5, trot), 0.36, run);
      if (moving) phase = (phase + dt * freq) % 1;
      const half = Math.min(lerp(0.13, 0.15, run), strideLen * duty / 2), liftH = lerp(0.028, 0.065, run);
      const foot = off => { // [ileri-geri, yükseklik, pati bükülmesi, basma oranı]
        const p = (phase + off) % 1;
        if (p < duty) { const u = p / duty; return [half * (1 - 2 * u), 0, u > 0.8 ? (u - 0.8) * 2.2 : 0, Math.sin(Math.PI * u)]; }
        const sw2 = (p - duty) / (1 - duty), e = sw2 * sw2 * (3 - 2 * sw2);
        return [half * (-1 + 2 * e), Math.sin(Math.PI * Math.pow(sw2, 0.8)) * liftH, Math.sin(Math.PI * sw2) * (1.1 - 1.7 * sw2), 0];
      };
      // Yürüyüş (dört vuruş): arka sol, ön sol, arka sağ, ön sağ. Tırıs: çaprazlar birlikte. Dörtnal: arkalar, sonra önler.
      const fHL = foot(0), fFL = foot(lerp(lerp(0.25, 0.5, trot), 0.5, run)), fHR = foot(lerp(0.5, 0.1, run)), fFR = foot(lerp(lerp(0.75, 1, trot), 0.6, run));
      const g2 = Math.sin(phase * 2 * Math.PI), c2 = Math.cos(phase * 2 * Math.PI), gal = run * walkW, amb = walkW * (1 - run) * wStand;

      // Gövde pozu: kalça yüksekliği ve omurga eğimleri
      let hipY = wStand * (0.215 - 0.008 * amb - 0.004 * amb * Math.cos(phase * 4 * Math.PI) + gal * 0.012 * g2) + wSit * 0.092 + wLie * 0.087;
      const hipZ = -0.13 + wSit * 0.04 + wLie * 0.01;
      let aH = wStand * (gal * 0.1 * g2 + dk * 0.13) + wSit * -0.45 + wLie * -0.03;
      let a1 = wStand * (gal * -0.14 * g2) + wSit * -0.27 + wLie * 0.02;
      let a2 = wStand * (gal * -0.07 * g2 + dk * 0.05) + wSit * -0.1 + wLie * 0.02;
      // Gerinme: sağrı havada, göğüs yere yakın, ön patiler ileri uzanır
      hipY += strW * 0.02; aH += strW * 0.55; a1 += strW * 0.18; a2 += strW * 0.1;
      // Otururken omurga kamburlaşıp kısalır, ön bacaklar tam gerilir: sırt dikleşir
      const sq = 1 - 0.12 * wSit, legLen = 1.15; // ön bacak kemikleri %15 uzun: ayakta dirsek hafif bükük durur, adım daha uzağa basabilir
      J.sp1.node.position.z = J.sp1.lz * sq; J.sp2.node.position.z = J.sp2.lz * sq;
      // Her pati kendi altındaki zemini ölçer (halı kenarı, basamak, mobilya kenarı); gövde ön/arka farkına göre eğilir
      const wG = (wStand + wSit + wLie) * (1 - air);
      {
        const cs = Math.cos(root.rotation.y), sn = Math.sin(root.rotation.y), ry = root.position.y, fs = [fFL, fFR, fHL, fHR];
        for (let i = 0; i < 4; i++) {
          const px = (i % 2 ? 1 : -1) * Math.abs(i < 2 ? J.upR.x : J.thighR.x), pz = (i < 2 ? 0.147 : -0.14) + fs[i][0] * walkW * wStand;
          let g = st.ground ? st.ground(root.position.x + px * cs + pz * sn, root.position.z - px * sn + pz * cs) : ry;
          const base = ry - (st.stepOff || 0);
          if (g < base - 0.075) g = base - 0.012; // altı boşluk: pati kenarda kalır
          if (gnd[i] === null || air > 0.5) gnd[i] = g; else gnd[i] += (g - gnd[i]) * k(22);
          rel[i] = KG.clamp(gnd[i] - ry, -0.13, 0.13) * wG;
        }
        const fa = (rel[0] + rel[1]) / 2, ha = (rel[2] + rel[3]) / 2;
        hipY += ha * wStand; aH -= Math.atan((fa - ha) / 0.287) * wStand;
      }
      // İniş: gövde patilerin üstünde yaylanır, önce önler sonra arkalar yüklenir
      const Ln = st.land || 0;
      if (Ln > lastL + 0.05) { ldV -= 1.25 * Ln; ldQ += 3.4 * Ln; } lastL = Ln;
      { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; // yay küçük adımlarla: düşük fps'de patlamaz
        for (let i = 0; i < n; i++) { ldV += (-ldY * 300 - ldV * 24) * h; ldY += ldV * h; ldQ += (-ldP * 170 - ldQ * 17) * h; ldP += ldQ * h; } }
      hipY += KG.clamp(ldY, -0.075, 0.015) * wG - 0.062 * cr; aH += KG.clamp(ldP, -0.1, 0.3) * wG - 0.1 * cr; a1 += 0.1 * cr;
      // Hızlanırken arkaya yüklenir, frende öne yatar
      aH += KG.clamp(-(st.acc || 0) * 0.01, -0.1, 0.13) * wStand * (1 - air);
      // Zıplama: çıkarken gövde yukarı bakar ve uzanır, inerken öne eğilir, ön patiler yere uzanır
      const vy = st.vy || 0, vh = st.vh || 0;
      fallW += ((vy < -0.3 ? 1 : 0) - fallW) * k(7);
      bodyPitch += (KG.clamp(-Math.atan2(vy, Math.max(vh, 1.2)), -0.75, 0.75) * air - bodyPitch) * k(9);
      aH = lerp(aH, -0.05, air) + bodyPitch; a1 = lerp(a1, lerp(0.1, -0.12, fallW), air); a2 = lerp(a2, lerp(0.08, -0.1, fallW), air); hipY = lerp(hipY, 0.215, air);
      // Kenara tutunma: gövde dikleşir, ön patiler kenarda, sonra kendini yukarı çeker
      aH = lerp(aH, -1.02, cw); a1 = lerp(a1, -0.12, cw); a2 = lerp(a2, -0.05, cw);
      let ledY = 0, ledZ = 0;
      if (cw > 0 && st.ledge) { const lx = st.ledge.x - root.position.x, lz = st.ledge.z - root.position.z; ledY = st.ledge.y - root.position.y; ledZ = lx * Math.sin(root.rotation.y) + lz * Math.cos(root.rotation.y); }
      const A1 = aH + a1, A2 = A1 + a2;
      const p1 = rot(J.sp1.ly, J.sp1.lz * sq, aH), P1y = hipY + p1[0], P1z = hipZ + p1[1];
      const p2 = rot(J.sp2.ly, J.sp2.lz * sq, A1), P2y = P1y + p2[0], P2z = P1z + p2[1];
      const sh = rot(J.upL.ly, J.upL.lz, A2), Sy = P2y + sh[0], Sz = P2z + sh[1];
      const hj = rot(J.thighL.ly, J.thighL.lz, aH), Hy = hipY + hj[0], Hz = hipZ + hj[1];
      J.hips.node.position.set(-0.005 * amb * c2, hipY, hipZ); // yürürken basan tarafa hafif kayar
      J.hips.node.rotation.x = aH; J.sp1.node.rotation.x = a1; J.sp2.node.rotation.x = a2;
      J.hips.node.rotation.z = 0.03 * amb * g2; // yürürken kalça hafif yalpalar
      // Dönüş baştan başlar: önce kafa, sonra omuz, sonra kalça. Koşarken dönüşün içine yatar.
      steerS += (KG.clamp(st.steer || 0, -1.2, 1.2) - steerS) * k(14);
      lean += (-KG.clamp(Math.atan((st.w || 0) * st.speed / 9.8) * 0.75, -0.34, 0.34) * (1 - air) - lean) * k(10); root.rotation.z = lean;
      J.sp1.node.rotation.y = steerS * 0.13 * (1 - down); J.sp2.node.rotation.y = steerS * 0.2 * (1 - down) - 0.09 * amb * g2 + swQ * 0.1 * sw * swSide; // patiyle birlikte omuzlar da döner
      J.hips.node.rotation.y = 0.05 * amb * g2; // kalça ve omuzlar ters yönde döner (kedi yürüyüşündeki kıvrılma)
      // Nefes: göğüs kafesi hafifçe genişleyip daralır (hareket edince hızlanır)
      breathP += dt * (2 + 3 * walkW);
      J.sp1.node.scaling.x = 1 + 0.02 * Math.sin(breathP);

      // Pati hedefleri (kök uzayında y, z): pozların karışımı
      const front = (f, sgn) => { // sgn: +1 sağ pati, -1 sol pati
        let y = wStand * f[1] * walkW, z = wStand * (0.147 + f[0] * walkW) + wSit * Sz + wLie * (Sz + 0.045);
        z = lerp(z, Sz + 0.13, strW);
        y = lerp(y, Sy - lerp(0.075, 0.16, fallW), air); z = lerp(z, Sz + lerp(0.14, 0.07, fallW), air);
        if (sgn > 0) { y = lerp(y, Sy - 0.035 + 0.008 * Math.sin(t * 9), lick); z = lerp(z, Sz + 0.075, lick); }
        // Süpüren pati yüzeyin hemen üstünde, öne uzanmış durur; yana savrulma omuzdan gelir (aşağıda)
        y += rel[sgn > 0 ? 1 : 0];
        if (cw > 0) { y = lerp(y, ledY + 0.004, cw); z = lerp(z, ledZ + 0.025 + 0.012 * sgn, cw); }
        const swH = sgn === swSide ? sw : 0;
        y = lerp(y, 0.06 + 0.02 * Math.abs(swQ), swH); z = lerp(z, Sz + 0.14, swH);
        return [y, z, wStand * f[2] * walkW * 0.7 + air * 0.35 - (sgn > 0 ? lick * 0.9 : 0) - swH * 0.3];
      };
      const hind = (f, sgn) => {
        let y = wStand * f[1] * walkW, z = wStand * (-0.14 + f[0] * walkW) + wSit * (Hz + 0.085) + wLie * (Hz + 0.075);
        y = lerp(y, Hy - lerp(0.07, 0.12, fallW), air); z = lerp(z, Hz - lerp(0.18, 0.02, fallW), air);
        y += rel[sgn > 0 ? 3 : 2];
        if (cw > 0) { const kick = Math.sin(t * 26 + (sgn > 0 ? Math.PI : 0)); y = lerp(y, Hy - 0.12 + 0.035 * kick, cw); z = lerp(z, Hz + 0.03 + 0.03 * kick, cw); } // arka patiler iter
        const m = lerp((wSit + wLie) * -1.16 + wStand * f[2] * walkW * 0.25, lerp(0.6, -0.1, fallW), air);
        return [y, z, m, wStand * f[2] * walkW * 0.6 + air * 0.5];
      };
      const tFL = front(fFL, -1), tFR = front(fFR, 1), tHL = hind(fHL, -1), tHR = hind(fHR, 1);
      // Basan bacağın kürek kemiği yükselir (kedilerin omuzlarındaki inip kalkma)
      const riseL = 0.009 * amb * fFL[3], riseR = 0.009 * amb * fFR[3];
      FL.up.position.y = J.upL.ly + riseL; FR.up.position.y = J.upR.ly + riseR;
      setFront(FL, Sy + riseL, Sz, tFL[0], tFL[1], A2, tFL[2], legLen); setFront(FR, Sy + riseR, Sz, tFR[0], tFR[1], A2, tFR[2], legLen);
      // Süpürme: uzanmış bacak omuzdan yana savrulur: önce dışa açılır, sonra hızla karşı tarafa geçer
      FL.up.rotation.y = swSide < 0 ? -swQ * 0.8 * sw : 0; FR.up.rotation.y = swSide > 0 ? swQ * 0.8 * sw : 0;
      setHind(HL, Hy, Hz, tHL[0], tHL[1], aH, tHL[2], tHL[3]); setHind(HR, Hy, Hz, tHR[0], tHR[1], aH, tHR[2], tHR[3]);
      const splay = 0.42 * wSit + 0.3 * wLie; // otururken dizler dışa açılır, kalça armut gibi genişler
      HL.thigh.rotation.y = -splay; HR.thigh.rotation.y = splay;
      FL.up.rotation.z = FR.up.rotation.z = HL.thigh.rotation.z = HR.thigh.rotation.z = 0;

      // Boyun ve kafa: gövde eğilse de kafa dengede kalır
      const wander = (Math.sin(t * 0.6) * 0.3 * wSit + Math.sin(t * 0.35) * 0.22 * wLie) * (1 - lookW) * (1 - lick) * (1 - rollW);
      const look = wander + lookYaw + 0.3 * lick + KG.clamp(steerS * 0.55, -0.6, 0.6) * (1 - down) * (1 - air);
      const lickBob = lick * (0.5 + 0.07 * Math.sin(t * 9));
      J.neck.node.rotation.x = -A2 * 0.4 + 0.2 * walkW * (1 - air) + dk * 0.55 - mw * 0.18 + wLie * -0.12 - air * 0.1 + lookPitch * 0.4 + lickBob * 0.9;
      J.head.node.rotation.x = -A2 * 0.6 - 0.14 * walkW * (1 - air) + dk * 0.5 - mw * 0.22 + wLie * 0.1 + lookPitch * 0.6 + lickBob;
      J.neck.node.rotation.y = look * 0.5 + 0.04 * amb * g2; J.head.node.rotation.y = look * 0.5 + Math.sin(t * 1.7) * 0.04;
      J.head.node.rotation.z = Math.sin(t * 0.4) * 0.07 * wSit * (1 - lick) - 0.25 * lick;
      J.neck.node.rotation.z = 0;
      jaw.rotation.x = 0.5 * mw + lick * (0.22 + 0.1 * Math.sin(t * 9)); // miyavlarken ve yalarken ağız açılır
      // Göz bebekleri: gün ışığında ince yarık; zıplarken, koşarken, bir şeye odaklanınca büyür
      const exc = Math.max(air, sw, mw, run * walkW, lookW * 0.45, rollW * 0.6);
      pup += (KG.clamp(0.2 + 0.75 * exc - 0.1 * wLie, 0, 1) - pup) * k(4);
      const pi = Math.round(pup * 4);
      if (pi !== pupI) { pupI = pi; for (const e of eyes) e.pupils.forEach((m, i) => m.setEnabled(i === pi)); }

      // Göz kırpma; yatarken gözler yarı kapalı (uykulu)
      blinkT -= dt;
      if (blinkT <= 0) { blink = 0.13; blinkT = 2.5 + Math.random() * 4; }
      if (blink > 0) blink -= dt;
      lidNow += ((blink > 0 ? 0 : 1 - Math.max(0.5 * wLie * (1 - lzW), 0.42 * rollW * (1 - 0.8 * lzW))) - lidNow) * k(28); setLids(lidNow);
      // Kulak seğirmesi
      earT -= dt;
      const tw = earT < 0 && earT > -0.14 ? 0.3 : 0;
      if (earT < -0.14) earT = 2 + Math.random() * 5;
      ears[0].rotation.x = -0.12 - 0.12 * mw; ears[1].rotation.x = -0.12 - 0.12 * mw - tw;

      // Kuyruk: yürürken havada, otururken gövdenin yanına kıvrılır
      // Kuyruk yay gibi: dönüşlerde ve zıplamada gövdenin gerisinde kalır, sonra salınarak yetişir
      const sdt = Math.min(dt, 0.033);
      tyV += ((KG.clamp(-turn * 0.16, -0.7, 0.7) - tyS) * 60 - tyV * 7) * sdt; tyS += tyV * sdt;
      tpV += ((KG.clamp(vy * 0.1, -0.5, 0.5) - tpS) * 70 - tpV * 8) * sdt; tpS += tpV * sdt;
      greetW += ((st.greet && !moving ? 1 : 0) - greetW) * k(2.5);
      const gr = greetW * wStand * (1 - air);
      for (let i = 0; i < NT; i++) {
        const nd = tail[i], f = i / (NT - 1);
        nd.rotation.x = i === 0
          ? lerp(lerp(0.3, 1.0, walkW * (1 - 0.5 * run)), 0.25, air) * wStand + 0.1 * wSit - 0.2 * wLie + 0.55 * strW + 0.75 * gr
          : lerp(lerp(-0.1, f < 0.6 ? 0.02 : -0.3, walkW), 0.03, air) * wStand + 0.02 * down - tpS * (0.1 + 0.25 * f) + gr * (f > 0.7 ? -0.42 : 0.1);
        nd.rotation.y = Math.sin(t * 2.1 - i * 0.6) * 0.14 * wStand * (1 - 0.5 * walkW) + (i > 0 ? 0.36 : 0.2) * down + tyS * (0.08 + 0.3 * f) + gr * Math.sin(t * 1.3 - i * 0.7) * 0.16;
      }
      dt_ = dt; flr = st.ground ? KG.clamp(st.ground(root.position.x, root.position.z) - root.position.y, -0.02, 0.05) : 0;
      if (rollW > 0) poseRoll(aH, a1, a2, hipY, hipZ); else rollShift = 0;
      if (st.solid) tailClear(dt, st.solid);
      st.dbg && st.dbg({ Sy, Sz, Hy, Hz, tFL, tHL, ledY, ledZ, hipY, aH });
    }

    return {
      root, meshes, shells, update, J, roll, get shift() { return rollShift; },
      setFur(on) { for (const s of shells) s.setEnabled(!!on); },
      setVisibility(v) { for (const m of meshes) m.visibility = v; for (const s of shells) s.visibility = v; },
    };
  };
})();
