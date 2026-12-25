// Başak: kanepedeki karakter. Kanepede sol kola ve yastığa yaslanmış,
// bacakları uzatılmış, sağ elinde roze şarap, TV izliyor. Stilize ama pürüzsüz model (meshkit):
// tek parça gövde (atlet ve şort dokuyla boyanır), kol ve bacaklar, yontulmuş kafa, küt saç, gözlük.
// Sele yaklaşınca başını ona çevirir, göz kırpar, patiyle dokununca sol eliyle onu sever.
// Stilize kalsın; görünüş değişikliklerini kullanıcıya sor.
(function () {
  const KG = window.KG = window.KG || {};
  const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  KG.createBasak = function (scene, world) {
    const D = KG.draw, C3 = BABYLON.Color3;
    // ---------- Malzemeler ----------
    function skinMat(name, tex) {
      const m = new BABYLON.StandardMaterial(name, scene);
      // Hazır ışıklı odada ten kendinden ışıklı durmasın: rengi doku üstünden sıcak tona çekilir (dokusuz kol ve bacakta aynı sonuç: #f1b896), ışığı ortam verir (main.js, basakAmb)
      if (tex) { m.diffuseTexture = tex; m.diffuseColor = new C3(0.98, 0.85, 0.75); } else m.diffuseColor = C3.FromHexString('#f1b896');
      m.specularColor = new C3(0.22, 0.2, 0.19); m.specularPower = 20;
      m.emissiveColor = new C3(0.035, 0.022, 0.018);
      m.emissiveFresnelParameters = new BABYLON.FresnelParameters();
      m.emissiveFresnelParameters.leftColor = new C3(0.1, 0.05, 0.04); m.emissiveFresnelParameters.rightColor = C3.Black();
      m.emissiveFresnelParameters.power = 2.2;
      return m;
    }
    function mat(n, hex, o) {
      o = o || {};
      const m = new BABYLON.StandardMaterial(n, scene);
      m.diffuseColor = C3.FromHexString(hex);
      const s = o.spec != null ? o.spec : 0.05;
      m.specularColor = new C3(s, s, s); m.specularPower = o.power || 32;
      if (o.alpha != null) m.alpha = o.alpha;
      if (o.emissive) m.emissiveColor = C3.FromHexString(o.emissive);
      if (o.tex) m.diffuseTexture = o.tex;
      if (o.twoSided) m.backFaceCulling = false;
      return m;
    }
    const hairN = KG.normalTex(scene, 't_hairN', 256, 256, D.furStrands, 1.8);
    hairN.uScale = 4; hairN.vScale = 2; hairN.level = 0.7;
    const M = {
      skin: skinMat('h_skin'),
      torso: skinMat('h_torso', KG.canvasTex(scene, 't_basakTorso', 512, 512, D.basakTorso)),
      face: skinMat('h_face', KG.canvasTex(scene, 't_basakFace', 1024, 512, D.basakFace)),
      shorts: mat('h_shorts', '#232327'),
      hair: mat('h_hair', '#ffffff', { tex: KG.canvasTex(scene, 't_hair', 256, 256, D.hairDark), spec: 0.3, power: 28 }),
      eye: mat('h_eye', '#ffffff', { tex: KG.canvasTex(scene, 't_humanEye', 128, 128, D.humanEye), spec: 0.8, power: 200, emissive: '#2a2624' }),
      lash: mat('h_lash', '#1a100c'),
      frame: mat('h_frame', '#e9cdbd', { spec: 0.9, power: 90, alpha: 0.8, emissive: '#1f1714' }),
      pearl: mat('h_pearl', '#f3ede4', { spec: 0.9, power: 90, emissive: '#3a3632' }),
      lens: mat('h_lens', '#e6eef2', { alpha: 0.07, spec: 1, power: 160, twoSided: true, emissive: '#aeb6ba' }),
      gold: mat('h_gold', '#d8b45a', { spec: 0.8, power: 64 }),
      glass: mat('h_glass', '#e4eef2', { alpha: 0.28, spec: 0.9, power: 128, twoSided: true }),
      wine: mat('h_wine', '#eda380', { alpha: 0.8, spec: 0.5, emissive: '#3a2014' }),
      pillow: mat('h_pillow', '#ffffff', { tex: KG.canvasTex(scene, 't_weave', 128, 128, D.weave) }),
    };
    M.hair.bumpTexture = hairN;
    M.pillow.diffuseTexture.uScale = 6; M.pillow.diffuseTexture.vScale = 6; M.pillow.diffuseColor = new C3(0.86, 0.84, 0.8);

    const meshes = [];
    const build = (fn, name, material, parent) => {
      const k = new KG.MeshKit(); fn(k);
      const m = k.build(name, scene, { material });
      if (parent) m.parent = parent;
      meshes.push(m); return m;
    };
    const node = (name, parent, p) => { const n = new BABYLON.TransformNode(name, scene); if (parent) n.parent = parent; n.position.set(p[0], p[1], p[2]); return n; };

    // ---------- Gövde ----------
    // Kalça Pv'de; omurga S yönünde (dikeyden ~53° geriye yatık), F göğsün baktığı yön.
    const Pv = [0.33, 0.575, 1.42], Sx = -0.8, Sy = 0.6, Fx = 0.6, Fy = 0.8;
    const T = (s, f, z) => [Pv[0] + Sx * s + Fx * (f || 0), Pv[1] + Sy * s + Fy * (f || 0), Pv[2] + (z || 0)];
    const S0 = -0.07, S1 = 0.62, tv = s => (s - S0) / (S1 - S0);
    const nb = T(0.52);
    // [omurga boyunca s, yarı genişlik, ön yarıçap, arka yarıçap]
    const trRaw = [[-0.07, 0.09, 0.05, 0.05], [-0.02, 0.165, 0.09, 0.095], [0.05, 0.175, 0.1, 0.1], [0.13, 0.155, 0.095, 0.09], [0.21, 0.135, 0.088, 0.082],
      [0.29, 0.145, 0.1, 0.085], [0.355, 0.15, 0.122, 0.088], [0.41, 0.155, 0.1, 0.086], [0.455, 0.172, 0.086, 0.085], [0.49, 0.112, 0.066, 0.068], [0.52, 0.061, 0.055, 0.057]];
    const tr = trRaw.map(r => ({ p: T(r[0]), rx: r[1], ryT: r[2], ryB: r[3], v: tv(r[0]) }));
    tr.push({ p: [nb[0] - 0.008, nb[1] + 0.035, nb[2]], rx: 0.053, ry: 0.052, v: tv(0.57) });
    tr.push({ p: [nb[0] - 0.02, nb[1] + 0.075, nb[2]], rx: 0.05, ry: 0.05, v: 1 });
    build(k => k.loft(tr, { seg: 28, sub: 3, side: [0, 0, 1], u0: 0.5, u1: 1.5 }), 'basakTorso', M.torso);

    // Bacaklar: kanepe boyunca uzanmış, bilekler üst üste; ayak parmakları yukarı bakıyor
    const hipX = Pv[0] + 0.03;
    const legs = [
      { hip: [hipX, 0.575, 1.335], knee: [hipX + 0.42, 0.57, 1.34], ank: [hipX + 0.82, 0.556, 1.415], toe: [0.2, 0.95, 0.24] },
      { hip: [hipX, 0.575, 1.505], knee: [hipX + 0.43, 0.552, 1.5], ank: [hipX + 0.83, 0.496, 1.4], toe: [0.26, 0.94, -0.22] },
    ];
    for (const L of legs) {
      const th = [[-0.12, 0.06], [0, 0.088], [0.3, 0.086], [0.6, 0.076], [0.88, 0.062]];
      const rings = th.map(e => ({ p: mix(L.hip, L.knee, e[0]), rx: e[1], ry: e[1] * 0.92 }));
      rings.push({ p: L.knee, rx: 0.056, ry: 0.054 });
      [[0.14, 0.053], [0.34, 0.058], [0.6, 0.05], [0.85, 0.038], [1, 0.034]].forEach(e => rings.push({ p: mix(L.knee, L.ank, e[0]), rx: e[1], ry: e[1] }));
      build(k => k.loft(rings, { seg: 16, sub: 3, side: [0, 0, 1] }), 'basakLeg', M.skin);
      build(k => k.loft([[-0.14, 0.06], [0, 0.093], [0.16, 0.092], [0.27, 0.09]].map(e => ({ p: mix(L.hip, L.knee, e[0]), rx: e[1], ry: e[1] * 0.93 })), { seg: 16, sub: 2, side: [0, 0, 1], capEnd: false }), 'basakShortLeg', M.shorts);
      const f = nrm(L.toe), at = d => add(L.ank, [f[0] * d, f[1] * d, f[2] * d]);
      build(k => k.loft([{ p: at(-0.04), rx: 0.026, ry: 0.028 }, { p: at(0), rx: 0.032, ry: 0.036 }, { p: at(0.055), rx: 0.035, ry: 0.03 },
        { p: at(0.115), rx: 0.042, ry: 0.022 }, { p: at(0.165), rx: 0.04, ry: 0.016 }, { p: at(0.195), rx: 0.022, ry: 0.01 }], { seg: 12, sub: 2, side: [0, 0, 1] }), 'basakFoot', M.skin);
    }

    // Sırtını dayadığı yastık
    const pc = T(0.33, -0.175);
    build(k => k.blob(d => [pc[0] + Sx * d.y * 0.27 + Fx * d.z * 0.09, pc[1] + Sy * d.y * 0.27 + Fy * d.z * 0.09, pc[2] + d.x * 0.29], { seg: 16, rows: 10 }), 'basakPillow', M.pillow);

    // Kolyeler: göğüs yüzeyine yatan iki ince zincir (kısa olanın ucunda küçük altın boncuk, uzun olanda yassı madalyon)
    const chestF = (sv, z) => { // gövde yüzeyinin F yönündeki yüksekliği (halkalar arası doğrusal)
      let i = 0; while (i < trRaw.length - 2 && trRaw[i + 1][0] < sv) i++;
      const a = trRaw[i], b = trRaw[i + 1], t = KG.clamp((sv - a[0]) / (b[0] - a[0]), 0, 1);
      const hw = a[1] + (b[1] - a[1]) * t, rf = a[2] + (b[2] - a[2]) * t;
      return rf * Math.sqrt(Math.max(0, 1 - (z / hw) ** 2));
    };
    const necklace = (name, sTop, zTop, drop, rad) => {
      const path = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 14 - 1, z = zTop * Math.sin(t * Math.PI / 2), sv = sTop - drop * Math.cos(t * Math.PI / 2), q = T(sv, chestF(sv, z) + rad + 0.003, z);
        path.push(V(q[0], q[1], q[2]));
      }
      const m = BABYLON.MeshBuilder.CreateTube(name, { path, radius: rad, tessellation: 6 }, scene);
      m.material = M.gold; m.isPickable = false; meshes.push(m);
      return T(sTop - drop - 0.006, chestF(sTop - drop - 0.006, 0) + 0.005, 0);
    };
    const sp = necklace('basakChain', 0.505, 0.058, 0.075, 0.0013);
    build(k => k.blob(d => { // beş kollu yassı yıldız: göğüs düzleminde (S ve z), F yönünde ince
      const r = 0.0035 + 0.0075 * Math.pow(0.5 + 0.5 * Math.cos(5 * Math.atan2(d.z, d.x)), 2.2), a = d.x * r, b = d.z * r, t = d.y * 0.0016;
      return [sp[0] + Sx * a + Fx * t, sp[1] + Sy * a + Fy * t, sp[2] + b];
    }, { seg: 40, rows: 8 }), 'basakStar', M.gold);
    const sp2 = necklace('basakChain2', 0.505, 0.066, 0.125, 0.0011);
    build(k => k.blob(d => [sp2[0] + Fx * d.y * 0.002 + Sx * d.x * 0.008, sp2[1] + Fy * d.y * 0.002 + Sy * d.x * 0.008, sp2[2] + d.z * 0.008], { seg: 10, rows: 6 }), 'basakStar', M.gold);


    // ---------- Kollar ----------
    const armRings = (a, b, list) => list.map(e => ({ p: mix(a, b, e[0]), rx: e[1], ry: e[1] }));
    const UP = [[-0.12, 0.046], [0, 0.06], [0.3, 0.051], [0.7, 0.044], [1, 0.038]], FORE = [[0, 0.036], [0.2, 0.038], [0.6, 0.031], [1, 0.025]];
    // El: yerel +z parmak yönü, +y elin sırtı. Elin sırtına bakınca başparmak sol elde +x, sağ elde -x tarafında (sgn: sol 1, sağ -1). curl: parmakların kıvrımı.
    function hand(k, curl, sgn) {
      k.blob(d => [d.x * 0.04, d.y * 0.014, 0.045 + d.z * 0.05], { seg: 12, rows: 8 });
      const fx = [-0.027, -0.009, 0.009, 0.027], fl = [0.058, 0.07, 0.074, 0.064];
      for (let i = 0; i < 4; i++) {
        const L = fl[i] / 3, x = fx[i] * sgn; let y = 0, z = 0.088, a = curl * 0.6;
        const rings = [{ p: [x, 0, z - 0.012], rx: 0.0085, ry: 0.0085 }];
        for (let j = 0; j < 3; j++) { y -= Math.sin(a) * L; z += Math.cos(a) * L; rings.push({ p: [x, y, z], rx: 0.008 - j * 0.0008, ry: 0.008 - j * 0.0008 }); a += curl; }
        k.loft(rings, { seg: 8, sub: 2 });
      }
      const tx = 0.036 * sgn;
      k.loft([{ p: [tx * 0.8, -0.004, 0.03], rx: 0.011, ry: 0.011 }, { p: [tx * 1.35, -0.01 - curl * 0.012, 0.062], rx: 0.0095, ry: 0.0095 },
        { p: [tx * (1.5 - curl * 0.5), -0.016 - curl * 0.03, 0.092], rx: 0.008, ry: 0.008 }], { seg: 8, sub: 2 });
    }
    // Ön kol + el tek parça olur ve dirsek düğümüne bağlanır (sevme hareketi dirsekten)
    function forearm(name, E, W, fdir, dorsal, curl, sgn) {
      const el = node(name, null, E);
      const fa = build(k => k.loft(armRings(E, W, FORE), { seg: 12, sub: 2 }), name + 'Fore', M.skin);
      const hm = build(k => hand(k, curl, sgn), name + 'Hand', M.skin);
      const z = V(fdir[0], fdir[1], fdir[2]).normalize();
      let y = V(dorsal[0], dorsal[1], dorsal[2]); y = y.subtract(z.scale(BABYLON.Vector3.Dot(y, z))).normalize();
      hm.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(BABYLON.Vector3.Cross(y, z), y, z);
      hm.position.set(W[0], W[1], W[2]);
      meshes.splice(meshes.indexOf(fa), 1); meshes.splice(meshes.indexOf(hm), 1);
      const m = BABYLON.Mesh.MergeMeshes([fa, hm], true, true);
      m.material = M.skin; m.isPickable = false; m.setParent(el); meshes.push(m);
      return el;
    }
    const Rs = T(0.44, 0.004, -0.176), Ls = T(0.44, 0.004, 0.176);
    const Re = add(Rs, [0.06, -0.26, -0.05]), Rw = add(Re, [0.183, 0.146, -0.061]);
    const Le = add(Ls, [0.153, -0.229, 0.031]), Lw = [Pv[0] + 0.05, 0.69, 1.5];
    // Omuz gövdenin içinden başlar, kola kıvrılarak döner (yoksa kolun ucu top gibi durur)
    build(k => k.loft([{ p: add(Rs, [0, 0.004, 0.1]), rx: 0.048, ry: 0.048 }, { p: add(Rs, [0, 0.004, 0.045]), rx: 0.055, ry: 0.055 }, { p: add(Rs, [0.004, -0.004, 0.004]), rx: 0.056, ry: 0.056 },
      ...armRings(Rs, Re, [[0.18, 0.053], ...UP.slice(2)])], { seg: 16, sub: 3 }), 'basakArmR', M.skin);
    const rf = nrm([0.85, 0.35, -0.25]);
    const rEl = forearm('basakRE', Re, Rw, rf, [0, -0.5, -0.86], 1.0, -1);
    // Sol kol omuzdan avuca tek parça ve kemikli (dirsekte, bilekte ek yeri görünmesin), parmaklar ayrı düğümlerde.
    // Düğümler: omuz (lSh), dirsek (lEl), ön kolun bileğe yakın ucu (lTw: elin dönüşü ön kol boyunca dağılır), bilek (lHd)
    const basis = (dir, up) => { // +z = dir, +y = up'a en yakın dik yön
      const z = dir.normalizeToNew(), y = up.subtract(z.scale(BABYLON.Vector3.Dot(up, z))).normalize();
      return BABYLON.Quaternion.RotationQuaternionFromAxis(BABYLON.Vector3.Cross(y, z), y, z);
    };
    const handRest = basis(V(0.95, -0.05, -0.3), V(0, 1, 0));
    const armN = node('basakArmN', null, [0, 0, 0]), lSh = node('basakLS', armN, Ls), lEl = node('basakLE', armN, Le), lTw = node('basakLT', armN, Le), lHd = node('basakLHand', armN, Lw), lTo = node('basakLTo', armN, Ls), fingers = [];
    lHd.rotationQuaternion = handRest.clone(); lTo.rotationQuaternion = basis(V(0.1, -0.25, 1), V(0, 1, 0)); // omuzun gövdede kalan ucu
    const armSk = new BABYLON.Skeleton('basakArmSk', 'basakArmSk', scene);
    const AL1 = BABYLON.Vector3.Distance(V(...Ls), V(...Le)), AL2 = BABYLON.Vector3.Distance(V(...Le), V(...Lw));
    // Mesh düz uzanmış kol olarak kurulur (yerel +z boyunca), pozu düğümler verir: bükülü kurulursa dirsekte katlanır
    [[lSh, 0], [lEl, AL1], [lTw, AL1], [lHd, AL1 + AL2], [lTo, 0]].forEach(([n, z]) => { new BABYLON.Bone(n.name, armSk, null, BABYLON.Matrix.Translation(0, 0, z)).linkTransformNode(n); });
    {
      const rings = [
        ...[[-0.36, 0.048, 1], [-0.17, 0.055, 0.92], [0, 0.056, 0.5], [0.18, 0.053, 0.1]].map(([t, q, e]) => ({ p: [0, 0, AL1 * t], rx: q, ry: q, w: [[0, 1 - e], [4, e]] })),
        ...[[0.4, 0.049, 0], [0.7, 0.044, 0], [0.88, 0.04, 0.12]].map(([t, q, e]) => ({ p: [0, 0, AL1 * t], rx: q, ry: q, w: [[0, 1 - e], [1, e]] })),
        { p: [0, 0, AL1], rx: 0.0375, ry: 0.0375, w: [[0, 0.5], [1, 0.5]] },
        ...[[0.14, 0.0375, 0.12, 0], [0.3, 0.0365, 0, 0.2], [0.6, 0.031, 0, 0.65], [0.85, 0.0255, 0, 1]].map(([t, q, u, tw]) => ({ p: [0, 0, AL1 + AL2 * t], rx: q, ry: q, w: [[0, u], [1, (1 - u) * (1 - tw)], [2, (1 - u) * tw]] })),
        { p: [0, 0, AL1 + AL2], rx: 0.0245, ry: 0.021, w: [[2, 0.5], [3, 0.5]] },
        ...[[0.022, 0.028, 0.0175], [0.045, 0.036, 0.0145], [0.07, 0.038, 0.0125], [0.088, 0.037, 0.0105], [0.097, 0.033, 0.0065], [0.1, 0.018, 0.002]].map(([z, a, b]) => ({ p: [0, 0, AL1 + AL2 + z], rx: a, ry: b, w: [[3, 1]] })),
      ];
      const k = new KG.MeshKit(); k.loft(rings, { seg: 16, sub: 3, side: [1, 0, 0] });
      const m = k.build('basakArmL', scene, { material: M.skin, skeleton: armSk }); m.parent = armN; meshes.push(m);
    }
    const finger = (o, rings) => { // o: parmak kökü (el koordinatı); rings köke göre
      const n = node('basakLFinger', lHd, o), e = rings[rings.length - 1], b = rings[rings.length - 2], l = Math.hypot(e.p[0] - b.p[0], e.p[1] - b.p[1], e.p[2] - b.p[2]);
      const tip = (d, q) => ({ p: [0, 1, 2].map(i => e.p[i] + (e.p[i] - b.p[i]) / l * e.rx * d), rx: e.rx * q, ry: e.rx * q }); // yuvarlak parmak ucu
      build(k => k.loft([...rings, tip(0.5, 0.86), tip(0.85, 0.52), tip(1, 0.1)], { seg: 10, sub: 2 }), 'basakLFingerM', M.skin, n);
      fingers.push({ n, o, open: fingers.length < 4 ? -0.45 : -0.15, pts: rings.filter(q => q.p[2] > 0.005 && q.ry > 0.005).map(q => ({ p: q.p, r: q.ry })) });
    };
    [[-0.027, 0.058], [-0.009, 0.07], [0.009, 0.074], [0.027, 0.064]].forEach(([x, len]) => {
      const L = len / 3, rings = [{ p: [0, -0.005, -0.012], rx: 0.004, ry: 0.004 }, { p: [0, -0.0015, -0.005], rx: 0.0078, ry: 0.0072 }, { p: [0, -0.0005, 0.003], rx: 0.0086, ry: 0.0083 }]; let y = 0, z = 0, a = 0.17;
      for (let j = 0; j < 3; j++) { y -= Math.sin(a) * L; z += Math.cos(a) * L; rings.push({ p: [0, y, z], rx: 0.008 - j * 0.0008, ry: 0.008 - j * 0.0008 }); a += 0.28; }
      finger([x, 0, 0.088], rings);
    });
    finger([0.029, -0.004, 0.03], [{ p: [-0.014, 0.001, -0.022], rx: 0.006, ry: 0.006 }, { p: [0, 0, 0], rx: 0.011, ry: 0.011 }, { p: [0.02, -0.009, 0.032], rx: 0.0095, ry: 0.0095 }, { p: [0.02, -0.02, 0.062], rx: 0.008, ry: 0.008 }]);

    // İnci bileklik: kadehi tutan bilekte
    {
      const c = mix(Re, Rw, 0.88), ax = V(Rw[0] - Re[0], Rw[1] - Re[1], Rw[2] - Re[2]).normalize();
      const e1 = BABYLON.Vector3.Cross(ax, V(0, 1, 0)).normalize(), e2 = BABYLON.Vector3.Cross(ax, e1), beads = [];
      for (let i = 0; i < 15; i++) {
        const an = i / 15 * Math.PI * 2, b = BABYLON.MeshBuilder.CreateSphere('bead', { diameter: i % 5 ? 0.0085 : 0.007, segments: 6 }, scene);
        b.position.set(c[0] + (e1.x * Math.cos(an) + e2.x * Math.sin(an)) * 0.031, c[1] + (e1.y * Math.cos(an) + e2.y * Math.sin(an)) * 0.031, c[2] + (e1.z * Math.cos(an) + e2.z * Math.sin(an)) * 0.031);
        beads.push(b);
      }
      const br = BABYLON.Mesh.MergeMeshes(beads, true, true);
      br.name = 'basakBracelet'; br.material = M.pearl; br.isPickable = false; br.setParent(rEl); meshes.push(br);
    }

    // Şarap kadehi (roze): sağ elin içinde, dik durur
    // Sap avucun önünden, parmaklarla başparmağın arasından geçer; gövdesi başparmağın üstünde kalır
    const gz = V(...rf), gy = V(0, -0.5, -0.86); gy.subtractInPlace(gz.scale(BABYLON.Vector3.Dot(gy, gz))).normalize();
    const gp = [0, 1, 2].map(i => Rw[i] + [gz.x, gz.y, gz.z][i] * 0.082 - [gy.x, gy.y, gy.z][i] * 0.026); gp[1] -= 0.062; // ayağı elin altında kalsın
    const lathe = (name, pts, material) => {
      const m = BABYLON.MeshBuilder.CreateLathe(name, { shape: pts.map(p => V(p[0], p[1], 0)), tessellation: 22, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
      m.position.set(gp[0], gp[1], gp[2]); m.material = material; m.isPickable = false; m.setParent(rEl); meshes.push(m); return m;
    };
    lathe('basakGlass', [[0.034, 0], [0.033, 0.003], [0.006, 0.008], [0.004, 0.02], [0.004, 0.102], [0.012, 0.112], [0.036, 0.137], [0.044, 0.172], [0.041, 0.207], [0.034, 0.232]], M.glass);
    lathe('basakWine', [[0, 0.114], [0.011, 0.114], [0.034, 0.137], [0.04, 0.155], [0, 0.155]], M.wine);

    // ---------- Kafa (boyun üstündeki düğümde; yerel +z yüzün baktığı yön, +x onun sağı) ----------
    const Np = [nb[0] - 0.02, nb[1] + 0.066, nb[2]];
    const head = node('basakHead', null, Np);
    head.scaling.setAll(1.14);
    const HC = [0, 0.08, 0.014], HA = 0.073, HB = 0.1, HCz = 0.09;
    const hb = [ // yumuşak hatlı, yuvarlak çeneli yüz
      [[0, -0.12, 1], 0.017, 0.11], [[0, 0.08, 1], 0.0075, 0.1],                   // burun ucu ve kemeri
      [[0.36, 0.1, 0.93], -0.006, 0.15], [[-0.36, 0.1, 0.93], -0.006, 0.15],     // göz çukurları
      [[0.55, -0.16, 0.8], 0.005, 0.26], [[-0.55, -0.16, 0.8], 0.005, 0.26],       // dolgun yanaklar
      [[0.36, 0.3, 0.9], 0.002, 0.16], [[-0.36, 0.3, 0.9], 0.002, 0.16],         // kaş kemeri
      [[0, -0.46, 0.89], 0.006, 0.13],                                             // dudaklar
      [[0, -0.86, 0.5], 0.0075, 0.24],                                               // yuvarlak çene
    ].map(b => [nrm(b[0]), b[1], b[2]]);
    function hsurf(d) {
      const a = HA * (d[1] < 0 ? 1 - 0.25 * Math.pow(-d[1], 1.5) : 1), c = HCz * (d[2] > 0 ? 0.95 : 1);
      let r = 1 / Math.sqrt((d[0] / a) ** 2 + (d[1] / HB) ** 2 + (d[2] / c) ** 2);
      for (const b of hb) {
        const ang = Math.acos(KG.clamp(d[0] * b[0][0] + d[1] * b[0][1] + d[2] * b[0][2], -1, 1));
        r += b[1] * Math.exp(-((ang / b[2]) ** 2));
      }
      return [HC[0] + d[0] * r, HC[1] + d[1] * r, HC[2] + d[2] * r];
    }
    build(k => k.blob(d => hsurf([d.x, d.y, d.z]), { seg: 40, rows: 26 }), 'basakSkull', M.face, head);

    // --- Saç: koyu kahve, uzun ve dalgalı; ortadan ayrık, alın açık. Üç parça:
    //   1) taban kep, 2) kafayla dönen tutamlar (ayrımdan şakaklara, yüzün iki yanından boyuna),
    //   3) gövdeye sabit uzun uçlar: omuzdan göğse dökülen lüleler + yastığa yayılan saç (aşağıda; kafa dönünce gövdeye girmesin diye ayrı)
    const hairR = d => 1 / Math.sqrt((d[0] / 0.083) ** 2 + (d[1] / 0.117) ** 2 + (d[2] / 0.101) ** 2);
    const hp = (d, kf) => { const r = hairR(d) * kf; return [HC[0] + d[0] * r, HC[1] + 0.004 + d[1] * r, HC[2] - 0.004 + d[2] * r]; };
    build(k => k.blob(d => {
      const r = hairR([d.x, d.y, d.z]);
      let x = d.x * r, y = d.y * r, z = d.z * r;
      if (d.y < 0) { const side = sm(0.4, -0.15, d.z); y *= 1 + 0.36 * side; x *= 1 + 0.1 * side * -d.y; z *= 1 + 0.08 * side * -d.y; }
      // yüz açıklığı: alın çizgisi yüksek; geçiş dik (kenarı temiz olsun)
      const phi = Math.atan2(Math.abs(d.x), d.z), phi0 = 0.95 + 0.35 * sm(-0.05, -0.5, d.y);
      const cut = sm(phi0 + 0.05, phi0 - 0.05, phi) * sm(0.72, 0.64, d.y);
      const kk = 1 - 0.34 * cut;
      return [HC[0] + x * kk, HC[1] + 0.004 + y * kk, HC[2] - 0.004 + z * kk];
    }, { seg: 56, rows: 36 }), 'basakHair', M.hair, head);
    // tutam: yüzeye yatık şerit. pts: [[yön, yükseklik çarpanı], ...] ya da [[x, y, z]] (kafa-yerel açık konum)
    const strand = (name, pts, w, side, th, tap) => build(k => k.loft(pts.map((p, i) => {
      const f = i / (pts.length - 1);
      return { p: p.length === 1 ? p[0] : hp(nrm(p[0]), p[1]), rx: w * (1 - (tap || 0.5) * f * f), ry: (th || 0.0055) * (1 - (tap ? 0.75 : 0.4) * f) };
    }), { seg: 8, sub: 3, side }), name, M.hair);
    const lock = (pts, w, side, th) => strand('basakLock', pts, w, side, th);
    const R = KG.rng(77), jit = (a, m) => a + (R() - 0.5) * (m || 0.06);
    // ayrım (hafif solda) -> şakak -> yüzün yanı -> boyun; dalgalı
    const part = -0.05;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const u = i / 3, wv = (R() - 0.5) * 0.012;
      lock([[[part + s * 0.04, 0.95, 0.25 + 0.1 * u], 0.99], [[part * 0.6 + s * (0.3 + 0.12 * u), 0.8, 0.56 - 0.12 * u], 1.06],
        [[s * jit(0.68 + 0.1 * u), 0.55 - 0.05 * u, 0.58 - 0.2 * u], 1.09], [[s * (0.9 + 0.03 * u), 0.2, jit(0.44 - 0.25 * u)], 1.1],
        [[s * 0.95, -0.25, jit(0.36 - 0.25 * u)], 1.13],
        [[s * (0.095 + wv), -0.002, 0.04 - 0.03 * u]], [[s * (0.09 - wv), -0.034, 0.046 - 0.03 * u + wv]]], 0.021, [s > 0 ? 0.3 : -0.3, 0.2, 1]);
    }
    // yanlardan arkaya: kulak arkasından boyna inen lüleler
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const az = 1.25 + i * 0.3, cx = Math.sin(az) * s, cz = Math.cos(az);
      lock([[[cx * 0.75, 0.62, cz * 0.75], 1.03], [[jit(cx), 0.2, cz], 1.08], [[jit(cx), -0.3, jit(cz)], 1.12],
        [[jit(cx * 0.95), -0.75, jit(cz * 0.95 + 0.05)], 1.32], [[cx * 0.8, -0.95, cz * 0.8 + 0.08], 1.46]], 0.025, [cz, 0, -cx]);
    }
    // tepede hacim veren birkaç dağınık tutam
    for (let i = 0; i < 5; i++) {
      const a = R() * 6.28, b = 0.2 + R() * 0.3;
      lock([[[Math.cos(a) * b * 0.3, 0.95, Math.sin(a) * b * 0.3], 0.99], [[Math.cos(a) * b, 0.85, Math.sin(a) * b], 1.05], [[Math.cos(a) * (b + 0.35), 0.62, Math.sin(a) * (b + 0.35)], 1.045]], 0.016, [-Math.sin(a), 0, Math.cos(a)]);
    }
    // alna düşen ince teller (saç çizgisinden kaşlara doğru, tene yakın)
    for (const [x0, dx] of [[-0.3, -0.13], [-0.14, -0.11], [0.2, 0.14]]) {
      lock([[[x0, 0.8, 0.58], 0.96], [[jit(x0 + dx, 0.04), 0.66, 0.74], 0.915], [[jit(x0 + dx * 2.3, 0.05), 0.5, 0.8], 0.91]], 0.0032, [1, 0, 0], 0.002);
    }

    // --- Gözler: göz küresi + badem biçimli ten rengi kapak + üst kirpik çizgisi; kırpma için ayrı kapaklar
    const eyes = [];
    let glassZ = 0, eyeY = 0;
    for (const s of [-1, 1]) {
      const ed = nrm([0.37 * s, 0.08, 0.92]), ef = nrm([0.1 * s, 0, 1]), p = hsurf(ed);
      const e = node('basakEye', head, [p[0] - ef[0] * 0.0088, p[1] - ef[1] * 0.0088, p[2] - ef[2] * 0.0088]);
      e.rotation.y = Math.atan2(ef[0], ef[2]); e.rotation.z = 0.07 * s;
      glassZ = p[2] + 0.018; eyeY = p[1];
      build(k => k.cap(0.013, 1.2, { seg: 20, rows: 6 }), 'basakEyeball', M.eye, e);
      const Rm = 0.0137, edge = (ph, kf) => {
        const c = Math.cos(ph), sn = Math.sin(ph), hh = sn > 0 ? 0.46 : 0.4;
        const r0 = 1 / Math.pow(Math.pow(Math.abs(c) / 0.82, 1.8) + Math.pow(Math.abs(sn) / hh, 1.8), 1 / 1.8);
        return [r0 * c, r0 * sn, kf];
      };
      build(k => k.sheet((a, b) => {
        const q = edge(a * Math.PI * 2), rho = Math.hypot(q[0], q[1]), ph = a * Math.PI * 2;
        const rr = (rho + (0.985 - rho) * b) * Rm, x = rr * Math.cos(ph), y = rr * Math.sin(ph);
        return [x, y, Math.sqrt(Math.max(1e-10, Rm * Rm - x * x - y * y))];
      }, 32, 3, [0, 0, 1]), 'basakEyeMask', M.skin, e);
      // üst kirpik çizgisi: açıklığın üst kenarı boyunca ince koyu şerit, dış köşede hafif kuyruk
      const lp = [];
      for (let i = 0; i <= 14; i++) {
        const ph = Math.PI * (i / 14) * 1.04 - 0.06, q = edge(Math.max(0.001, Math.min(Math.PI - 0.001, ph))), x = q[0] * Rm * 1.01, y = q[1] * Rm * 1.01 + 0.0004;
        lp.push(V(x, y, Math.sqrt(Math.max(1e-10, 0.000196 - x * x - y * y))));
      }
      const lash = BABYLON.MeshBuilder.CreateTube('basakLash', { path: lp, radius: 0.0009, tessellation: 5 }, scene);
      lash.material = M.lash; lash.parent = e; lash.isPickable = false; meshes.push(lash);
      const up = node('lidU', e, [0, 0, 0]), lo = node('lidL', e, [0, 0, 0]);
      build(k => k.cap(0.0146, Math.PI / 2, { axis: 'y', seg: 18, rows: 6 }), 'basakLidU', M.skin, up);
      build(k => k.cap(0.0146, Math.PI / 2, { axis: 'y', seg: 18, rows: 6 }), 'basakLidL', M.skin, lo);
      eyes.push({ up, lo });
    }
    const setLids = open => { // 1 açık (kapaklar badem açıklığın dışında), 0 kapalı
      const tu = -0.6 + 1.55 * open, tl = -0.1 + 0.95 * open;
      for (const e of eyes) { e.up.rotation.x = -tu; e.lo.rotation.x = Math.PI + tl; }
    };
    setLids(1);

    // --- Gözlük: iri, yarı saydam açık sarı, dış köşeleri yukarı kalkık kalın çerçeve
    const gl = [];
    const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    for (const s of [-1, 1]) {
      const cx = 0.033 * s, cy = eyeY - 0.003, path = [];
      for (let i = 0; i <= 36; i++) {
        const t = i / 36 * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        path.push(V(cx + s * 0.03 * pw(c, 0.96), cy + 0.0255 * pw(sn, 0.96) + 0.006 * Math.pow(Math.max(0, c), 1.4) * Math.max(0, sn), glassZ - 0.008 * Math.max(0, c)));
      }
      gl.push(BABYLON.MeshBuilder.CreateTube('rim', { path, radius: 0.0019, tessellation: 8, cap: BABYLON.Mesh.NO_CAP }, scene));
      gl.push(BABYLON.MeshBuilder.CreateTube('temple', { path: [V(cx + s * 0.027, cy + 0.013, glassZ - 0.007), V(0.077 * s, cy + 0.01, glassZ - 0.06), V(0.08 * s, cy, glassZ - 0.12)], radius: 0.0022, tessellation: 6 }, scene));
      const lens = BABYLON.MeshBuilder.CreateDisc('lens', { radius: 1, tessellation: 24 }, scene);
      lens.scaling.set(0.03, 0.0255, 1); lens.position.set(cx, cy + 0.002, glassZ - 0.003); lens.material = M.lens; lens.parent = head; lens.isPickable = false; meshes.push(lens);
    }
    gl.push(BABYLON.MeshBuilder.CreateTube('bridge', { path: [V(-0.0055, eyeY + 0.006, glassZ), V(0, eyeY + 0.009, glassZ + 0.002), V(0.0055, eyeY + 0.006, glassZ)], radius: 0.0024, tessellation: 6 }, scene));
    const frame = BABYLON.Mesh.MergeMeshes(gl, true, true);
    frame.material = M.frame; frame.parent = head; frame.isPickable = false; meshes.push(frame);
    // saç tutamlarını tek parçada birleştir (çizim çağrısı azalsın)
    const locks = meshes.filter(m => m.name === 'basakLock');
    for (const m of locks) meshes.splice(meshes.indexOf(m), 1);
    const lockMesh = BABYLON.Mesh.MergeMeshes(locks, true, true);
    lockMesh.material = M.hair; lockMesh.parent = head; lockMesh.isPickable = false; meshes.push(lockMesh);

    // --- Saçın gövdeye sabit kısmı (kafayla dönmez): omuzlardan göğse dökülen ince dalgalı tutamlar
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
      const zo = 0.012 + i * 0.03, ln = i ? 0.05 : 0;
      const sp3 = [[0.555, s * 0.05, -0.03], [0.525, s * 0.075, 0.02]];
      for (const sv of [0.49, 0.45, 0.41, 0.37, 0.33, 0.295 + ln]) {
        const z = s * (0.07 + zo + 0.011 * Math.sin((0.49 - sv) * 34 + i * 2 + s)); // dalga
        sp3.push([sv, z, chestF(sv, z) + 0.012]);
      }
      strand('basakHairLong', sp3.map(q => [T(q[0], q[2], q[1])]), i ? 0.008 : 0.011, [0, 0, 1], 0.0032, 0.9);
    }

    // Hareketsiz parçaları (gövde, bacaklar, üst kollar, yastık…) malzemeye göre birleştir
    const groups = new Map();
    meshes.filter(m => !m.parent).forEach(m => { const key = m.material.name; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(m); });
    const merged = [];
    groups.forEach((list, key) => {
      const mm = list.length > 1 ? BABYLON.Mesh.MergeMeshes(list, true, true) : list[0];
      mm.material = list.length > 1 ? scene.getMaterialByName(key) : mm.material; mm.isPickable = false; merged.push(mm);
    });
    for (let i = meshes.length - 1; i >= 0; i--) if (!meshes[i].parent) meshes.splice(i, 1);
    meshes.push(...merged);

    // Çarpışma: gövde (üstüne zıplanmaz) + kucak: uyluklar ve baldırlar (zıplanabilir)
    // Model eski yerleşimde (kanepe cumbanın önünde, x boyunca) kuruldu. Kanepe artık TV'ye bakıyor: her şey bir kök
    // düğümün altına alınır ve kanepeyle aynı dönüşümle (room.js, KG.SOFA) taşınır: yeni x = cx - z, yeni z = x + cz.
    const SO = KG.SOFA || { cx: 1.6, cz: -0.26 }, ROT = -Math.PI / 2;
    const rootN = new BABYLON.TransformNode('basakRoot', scene);
    rootN.rotation.y = ROT; rootN.position.set(SO.cx, 0, SO.cz);
    meshes.filter(m => !m.parent).forEach(m => { m.parent = rootN; });
    head.parent = rootN; armN.parent = rootN; rEl.parent = rootN;
    const WP = (x, y, z) => V(SO.cx - z, y, x + SO.cz);
    const wbox = (x0, y0, z0, x1, y1, z1, o) => world.addBox(SO.cx - z1, y0, x0 + SO.cz, SO.cx - z0, y1, x1 + SO.cz, o);
    wbox(-0.24, 0.46, 1.2, 0.36, 1.05, 1.66, { jump: false, name: 'basak' });
    wbox(0.36, 0.46, 1.26, 0.8, 0.665, 1.58, { jump: true, name: 'basakLap' });
    wbox(0.8, 0.46, 1.28, 1.24, 0.6, 1.56, { jump: true, name: 'basakShins' });
    const lap = { x0: SO.cx - 1.58, x1: SO.cx - 1.26, z0: 0.36 + SO.cz, z1: 1.24 + SO.cz, y0: 0.55, y1: 0.72 };

    // ---------- Sol kol: Sele'yi sevme (kök düğüm koordinatlarında iki kemikli IK) ----------
    const V3 = BABYLON.Vector3, Q4 = BABYLON.Quaternion, UPV = V(0, 1, 0);
    const SH = V(...Ls), E0 = V(...Le), W0 = V(...Lw);
    const L1 = V3.Distance(SH, E0), L2 = V3.Distance(E0, W0), POLE = V(-0.15, -0.2, 0.35); // severken dirsek dışa ve aşağı bakar
    const ELBOW_Y = 0.82, REACH = (L1 + L2) * 0.985, SHIFT = 0.05, PALM = 0.06; // bilekten avuç ortasına
    const swing = new Q4();
    // Bileği W noktasına götürür; w = 0 iken tam olarak dinlenme duruşu. Dönen: bileğin gerçekten vardığı yer
    // Uzağa uzanırken omuz da en çok SHIFT kadar öne gelir (S)
    function elbow(W, w, step) {
      const dl = W.subtract(SH), S = SH.add(dl.scale(KG.clamp(dl.length() - REACH, 0, SHIFT) / Math.max(dl.length(), 1e-6)));
      const d = W.subtract(S), D = KG.clamp(d.length(), Math.abs(L1 - L2) + 0.01, REACH), u = d.normalizeToNew();
      const c = KG.clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1);
      const pole = V3.Lerp(E0.subtract(SH).normalize(), POLE, w), H = S.add(u.scale(D));
      let E;
      for (let i = 0; i < 1.6 / step; i++) { // dirsek yandaki mindere girmesin: gerekirse yukarıdan geçer
        const side = pole.subtract(u.scale(V3.Dot(pole, u))).normalize();
        E = S.add(u.scale(L1 * c)).add(side.scale(L1 * Math.sqrt(1 - c * c)));
        if (E.y >= E0.y + (ELBOW_Y - E0.y) * w) break;
        pole.y += step;
      }
      return { S, E, H };
    }
    function poseArm(W, up, w) {
      const { S, E, H } = elbow(W, w, 0.04);
      lSh.position.copyFrom(S); lSh.rotationQuaternion = basis(E.subtract(S), UPV);
      const fd = H.subtract(E).normalize();
      Q4.FromUnitVectorsToRef(E.subtract(S).normalize(), fd, swing);
      lEl.position.copyFrom(E); lEl.rotationQuaternion = swing.multiply(lSh.rotationQuaternion);
      lTw.position.copyFrom(E); lTw.rotationQuaternion = basis(fd, up);
      lHd.position.copyFrom(H);
    }
    // Sele'nin gövdesi (kürk dahil): omurga boyunca yuvarlak kesitli boru, kafa, butlar ve omuzlar.
    // spineP (main.js, catSpine sırası): kalça, bel, sırt, ense, kafa; sonra ikişer ikişer but, but, omuz, omuz
    const spineP = Array.from({ length: 13 }, () => V(0, 0, 0)), latP = V(0, 0, 1), RB = 0.066, RS = 0.01, RH = 0.074, LIMB = [0.076, 0.076, 0.05, 0.05];
    const muzP = V(0, 0, 0), MUZ = V(0, 0.012, 0.035); // kafanın ön yarısı
    const segDist = (p, a, b) => { const ab = b.subtract(a), t = KG.clamp(V3.Dot(p.subtract(a), ab) / Math.max(ab.lengthSquared(), 1e-8), 0, 1); return p.subtract(a.add(ab.scale(t))); };
    const radius = v => RB + RS * Math.abs(V3.Dot(v, latP)); // yanlar sırttan geniş
    function skinDist(p) { // yüzeye uzaklık (eksi: içeride)
      let m = Math.min(V3.Distance(p, spineP[4]) - RH, V3.Distance(p, muzP) - 0.062, V3.Distance(p, spineP[0]) - 0.084);
      for (let i = 0; i < 3; i++) {
        const v = segDist(p, spineP[i], spineP[i + 1]), l = v.length(); m = Math.min(m, l - radius(v.scale(1 / Math.max(l, 1e-6))));
      }
      for (let i = 0; i < 4; i++) m = Math.min(m, segDist(p, spineP[5 + i * 2], spineP[6 + i * 2]).length() - LIMB[i]);
      return m;
    }
    const earP = [0, 1, 2, 3].map(() => V(0, 0, 0)), EAR = [[-0.045, 0.04, -0.006], [-0.066, 0.078, -0.012], [0.045, 0.04, -0.006], [0.066, 0.078, -0.012]].map(e => V(...e));
    const earDist = p => Math.min(segDist(p, earP[0], earP[1]).length(), segDist(p, earP[2], earP[3]).length()) - 0.014;
    // Gövdede bir temas noktası (u: 0 kalça, 1 ense, 1.33 kafa; tilt: 0 sırtın üstü, 1 omuza yakın böğür) ve yüzeyin yönü
    function bodyAt(u, tilt) {
      const f = KG.clamp(u * 3, 0, 3.999), i = f | 0, a = spineP[i], b = spineP[i + 1], ax = b.subtract(a).normalize();
      const n = UPV.subtract(ax.scale(ax.y)); if (n.length() < 0.2) n.copyFromFloats(-1, 0.3, 0); // dik oturunca bile bir yön olsun
      n.normalize();
      const q = V3.Lerp(a, b, f - i), l = V3.Cross(ax, n); if (V3.Dot(l, q.subtract(SH)) > 0) l.scaleInPlace(-1);
      n.scaleInPlace(Math.cos(tilt * Math.PI / 2)).addInPlace(l.scale(Math.sin(tilt * Math.PI / 2)));
      const p = q.add(n.scale(radius(n)));
      for (let k = 0; k < 3; k++) p.addInPlace(n.scale(Math.max(0, -skinDist(p)))); // but ya da omuz çıkıntısının üstüne
      return { p, n };
    }
    // Parmakların yönü: yüzeye paralel, omuzdan uzağa; yaw kadar yana çevrili
    function handDir(p, n, yaw) {
      const d = p.subtract(SH); d.subtractInPlace(n.scale(V3.Dot(d, n))).normalize();
      return d.scale(Math.cos(yaw)).add(V3.Cross(n, d).scale(Math.sin(yaw)));
    }
    // Bir temasın ne kadar doğal olduğu (küçük iyi): kol yetişsin, bilek fazla kırılmasın, kol Sele'nin gövdesinden ve kulaklarından geçmesin
    function contactCost(u, tilt, yaw) {
      const g = bodyAt(u, tilt), fd = handDir(g.p, g.n, yaw), W = g.p.add(g.n.scale(0.02)).subtract(fd.scale(PALM));
      const far = V3.Distance(W, SH) - REACH, rc = 5 * KG.clamp(far, 0, SHIFT) + 40 * Math.max(0, far - SHIFT);
      let c = 0.15 * tilt + 0.12 * Math.abs(yaw) + 0.5 * Math.max(0, u - 1) + rc + 10 * Math.max(0, 0.72 - W.y);
      const { E } = elbow(W, 1, 0.16), f = W.subtract(E).normalize(), bend = Math.acos(KG.clamp(V3.Dot(f, fd), -1, 1));
      c += 4 * Math.pow(Math.max(0, bend - 0.45), 2);
      let m = 1; for (const t of [0.3, 0.55, 0.8, 1]) { const p = V3.Lerp(E, W, t); m = Math.min(m, Math.min(skinDist(p), earDist(p)) - 0.036 + 0.014 * t); }
      c += 30 * Math.max(0, -m) + 20 * Math.max(0, 0.03 - Math.min(earDist(g.p), earDist(g.p.add(fd.scale(0.06)))));
      return c;
    }
    // Sevme planı: gövde boyunca her u için en doğal el duruşu; her karede bir u yeniden denenir
    const NU = 10, plan = Array.from({ length: NU }, (_, i) => ({ u: 0.06 + i * 0.138, tilt: 0, yaw: 0, st: 0, sy: 0, c: 9 }));
    let planI = 0, uLo = 0.2, uHi = 0.8, planOk = false;
    function planOne(i) {
      const P = plan[i]; let bc = 1e9, bt = 0, by = 0;
      for (const tilt of [0, 0.35, 0.7, 1]) for (const yaw of [-1, -0.5, 0, 0.5, 1]) {
        let c = contactCost(P.u, tilt, yaw); const raw = c;
        for (const Q of [P, plan[i - 1], plan[i + 1]]) if (Q && Q.c < 9) c += 0.12 * Math.abs(Q.tilt - tilt) + 0.08 * Math.abs(Q.yaw - yaw); // komşularla uyumlu, titremesin
        if (c < bc) { bc = c; bt = tilt; by = yaw; P.raw = raw; }
      }
      P.tilt = bt; P.yaw = by; P.c = P.raw;
    }
    function updatePlan(dt, first) {
      if (first) { plan.forEach(P => { P.c = 9; }); for (let i = 0; i < NU; i++) planOne(i); for (let i = NU - 1; i >= 0; i--) planOne(i); }
      else { planOne(planI); planI = (planI + 1) % NU; }
      const k = first ? 1 : 1 - Math.exp(-6 * dt);
      let best = 0, a = -1, bl = 0, ba = 0;
      plan.forEach((P, i) => {
        P.st += (P.tilt - P.st) * k; P.sy += (P.yaw - P.sy) * k; if (P.c < plan[best].c) best = i;
        if (P.c < 0.6) { if (a < 0) a = i; if (i - a + 1 > bl) { bl = i - a + 1; ba = a; } } else a = -1;
      });
      if (!bl) { ba = best; bl = 1; }
      planOk = plan[best].c < (planOk ? 1.6 : 1.2);
      uLo += (plan[ba].u - uLo) * k; uHi += (plan[ba + bl - 1].u - uHi) * k;
    }
    function planAt(u) {
      const f = KG.clamp((u - plan[0].u) / 0.138, 0, NU - 1.001), i = f | 0, t = f - i, A = plan[i], B = plan[i + 1];
      return { tilt: A.st + (B.st - A.st) * t, yaw: A.sy + (B.sy - A.sy) * t };
    }
    const tmpP = V(0, 0, 0), tmpQ = V(0, 0, 0);
    // El koordinatındaki nokta (parmak kökü o, kökün etrafında ang kadar bükülü) -> kök düğüm koordinatı
    function handPoint(o, p, ang) {
      const c = Math.cos(ang), n = Math.sin(ang); tmpP.copyFromFloats(o[0] + p[0], o[1] + p[1] * c - p[2] * n, o[2] + p[1] * n + p[2] * c);
      return tmpP.rotateByQuaternionToRef(lHd.rotationQuaternion, tmpQ).add(lHd.position);
    }
    // Parmak yüzeye değene kadar kapanır, içine girmez
    function fingerAngle(f) {
      let lo = f.open, hi = 0.75;
      for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (f.pts.every(q => { const p = handPoint(f.o, q.p, m); return Math.min(skinDist(p), earDist(p)) > q.r * 0.8; })) lo = m; else hi = m; }
      return lo;
    }
    const PALMPT = [[0.032, -0.008, 0.05], [-0.032, -0.008, 0.05], [0, -0.013, 0.06], [0, -0.018, 0.02], [0, -0.02, 0], [0, -0.006, 0.088]];
    let petP = 0, petW = 0, petLow = false; const lastW = W0.clone(); const hand0 = W0.clone(), handN = V(0, 1, 0), handQ = handRest.clone();
    function petArm(dt, on, spine) {
      let low = petLow;
      if (on && spine) {
        spine.forEach((n, i) => { const p = n.getAbsolutePosition(); spineP[i].copyFromFloats(p.z - SO.cz, p.y, SO.cx - p.x); });
        const hm = spine[4].getWorldMatrix(); [...EAR, MUZ].forEach((e, i) => { const p = V3.TransformCoordinates(e, hm); (earP[i] || muzP).copyFromFloats(p.z - SO.cz, p.y, SO.cx - p.x); });
        const h = spineP[2].subtract(spineP[0]); latP.copyFromFloats(-h.z, 0, h.x); if (latP.lengthSquared() > 1e-6) latP.normalize();
        low = petLow = spineP[3].y < 0.6;
        if (!low) { updatePlan(dt, petW === 0); on = planOk; } // kol hiçbir yere doğal biçimde yetişmiyorsa el kucakta kalır
      }
      petW += KG.clamp((on ? 1 : 0) - petW, -1.8 * dt, 1.8 * dt); // yaklaşık yarım saniyede kalkar ve iner
      if (petW < 0.002) {
        petW = 0; petP = 0; lastW.copyFrom(W0); hand0.copyFrom(W0); handN.copyFrom(UPV); handQ.copyFrom(handRest); poseArm(W0, UPV, 0);
        lHd.rotationQuaternion = handRest.clone(); fingers.forEach(f => { f.n.rotation.x = 0; }); return;
      }
      if (on && spine) {
        // Baştan kuyruğa doğru okşar, sonra elini kaldırıp başa döner; aralık kolun yetiştiği yer kadar
        petP = (petP + dt * 0.5) % 1;
        const down = petP < 0.68, q = down ? petP / 0.68 : (petP - 0.68) / 0.32, e = q * q * (3 - 2 * q);
        const u = down ? uHi + (uLo - uHi) * e : uLo + (uHi - uLo) * e, P = planAt(u), g = bodyAt(u, P.tilt);
        const lift = down ? 0 : Math.min(0.045, 0.08 * (uHi - uLo)) * Math.sin(Math.PI * q);
        const T1 = g.p.add(g.n.scale(0.013 + lift));
        if (low) { // Sele yerde: kol kendi gövdesinden geçmesin, eli kucağının üstünden ona uzanır
          T1.copyFromFloats(KG.clamp(T1.x, 0.4, 0.62), 0.84, 1.3); g.n.copyFrom(UPV);
          T1.y += 0.025 * Math.sin(petP * Math.PI * 4);
        }
        const k = 1 - Math.exp(-12 * dt); V3.LerpToRef(handN, g.n, k, handN);
        const fd = handDir(T1, g.n, low ? 0 : P.yaw);
        Q4.SlerpToRef(handQ, basis(fd, g.n), k, handQ);
        V3.LerpToRef(hand0, T1.subtract(fd.scale(PALM)), k, hand0);
      }
      const w = petW * petW * (3 - 2 * petW), W = V3.Lerp(W0, hand0, w); W.y += 0.1 * Math.sin(Math.PI * w); // bacağa sürtmeden kalkar
      lHd.rotationQuaternion = Q4.Slerp(handRest, handQ, w);
      if (!low) for (let i = 0; i < 3; i++) { // kolun yettiği yerde kalsın; avuç ve hafif kalkık parmaklar içeri girmesin
        const d = W.subtract(SH), l = d.length(); if (l > REACH + SHIFT) W.copyFrom(SH.add(d.scale((REACH + SHIFT) / l)));
        lHd.position.copyFrom(W); let m = 0;
        for (const q of PALMPT) m = Math.min(m, skinDist(handPoint([0, 0, 0], q, 0)));
        for (const f of fingers) for (const q of f.pts) m = Math.min(m, skinDist(handPoint(f.o, q.p, f.open + 0.05)) - q.r);
        if (m > -0.001) break;
        W.addInPlace(handN.scale(-m * w));
      }
      const mv = W.subtract(lastW), ml = mv.length(), mm = 2 * dt; if (ml > mm) W.copyFrom(lastW.add(mv.scale(mm / ml))); // el en çok 2 m/sn
      lastW.copyFrom(W);
      poseArm(W, V3.Lerp(UPV, handN, w), w);
      const an = fingers.map(f => low ? 0 : fingerAngle(f));
      for (let i = 1; i < 4; i++) an[i] = Math.min(an[i], an[i - 1] + 0.2); // yan yana parmaklar birbirinden kopmasın
      for (let i = 2; i >= 0; i--) an[i] = Math.min(an[i], an[i + 1] + 0.2);
      fingers.forEach((f, i) => { f.n.rotation.x = an[i] * w; });
    }
    petArm(0, false);
    const faceTex = M.face.diffuseTexture, faceWow = KG.canvasTex(scene, 't_basakFaceWow', 1024, 512, D.basakFaceWow);
    faceWow.uScale = faceTex.uScale; faceWow.vScale = faceTex.vScale;

    // ---------- Canlandırma ----------
    const headC = WP(Np[0], Np[1] + 0.08, Np[2]), tv2 = V(3.1, 1.0, 0.64), bodyYaw = Math.PI / 2 + ROT; // gövde artık +z'ye uzanıyor
    let yaw = bodyYaw, pitch = 0, t = 0, petT = 0, blinkT = 2, blink = 0, lidNow = 1;
    let rT = 99, rAt = null, rShake = false; // şaşırma: geçen süre, bakılan nokta, baş sallama
    function update(dt, cat, spine) {
      t += dt;
      const k = r => Math.min(1, dt * r);
      // Sele 3 m'den yakınsa ona bakar, değilse TV'ye
      const cp2 = V(cat.pos.x, cat.pos.y + 0.15, cat.pos.z);
      // Bir şey düşünce önce ona, sonra kim yaptı diye Sele'ye bakar
      rT += dt; const see = rT > 0.12 && rT < 2.1, who = rT >= 2.1 && rT < 4.6, wow = rT > 0.12 && rT < 1.7;
      const tgt = see ? rAt : who || BABYLON.Vector3.Distance(cp2, headC) < 3.2 ? cp2 : tv2, d = tgt.subtract(headC);
      const wy = bodyYaw + KG.clamp(KG.angDiff(Math.atan2(d.x, d.z), bodyYaw), -1.25, 1.25);
      yaw += KG.angDiff(wy, yaw) * k(see ? 8 : 3);
      pitch += (KG.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.45, 0.6) - pitch) * k(see ? 8 : 3);
      const jolt = rT < 1.2 ? Math.sin(Math.min(1, rT / 0.16) * Math.PI / 2) * Math.exp(-rT * 5) : 0; // irkilme
      const shake = rShake && rT > 2.7 && rT < 4.3 ? Math.sin((rT - 2.7) * 11) * 0.13 * Math.sin((rT - 2.7) / 1.6 * Math.PI) : 0; // "yine mi" diye baş sallar
      head.rotation.set(pitch - 0.08 - jolt * 0.28, yaw - ROT + shake, 0.12); // baş hafif geride, yastığa dayalı (yaw dünya açısı; kök düğümün dönüşü çıkarılır)
      // Göz kırpma
      blinkT -= dt;
      if (blinkT <= 0) { blink = 0.14; blinkT = 2.5 + Math.random() * 3.5; }
      if (blink > 0) blink -= dt;
      if (wow !== (M.face.diffuseTexture === faceWow)) { M.face.diffuseTexture = wow ? faceWow : faceTex; if (!wow) blink = 0.14; } // yüz göz kırparken eski hâline döner
      lidNow += ((blink > 0 ? 0 : wow ? 1.22 : 1) - lidNow) * k(26); setLids(lidNow);
      // Sevme: sol el Sele'nin sırtını okşar. Kadeh hafifçe sallanır.
      if (petT > 0) petT -= dt;
      petArm(dt, petT > 0, spine);
      rEl.rotation.z = Math.sin(t * 0.5) * 0.025 + jolt * 0.16 * Math.cos(rT * 22);
    }
    // at: düşen eşyanın yeri (canlı Vector3: eşya yuvarlanırsa gözüyle izler); shake: sonunda baş sallasın
    function startle(at, shake) { if (rT < 0.6) return; rT = 0; rAt = at; rShake = !!shake; blink = 0.1; }
    return { meshes, update, startle, get wow() { return rT < 4.6; }, lap, head: headC, center: WP(0.5, 0.6, 1.42), pet(sec) { petT = Math.max(petT, sec || 2.2); } };
  };
})();
