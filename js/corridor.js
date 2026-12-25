// Bina koridorunun sonradan eklenen parçaları: elektrik odası, yangın alarmı, yangın merdiveni kapısı, tavan şeridi,
// asansör alanındaki üç kapalı asansör (dördüncüsü, açılan, js/story.js içinde).
// Işığı Blender'da hesaplanmadı: renkler kendinden ışıklı (asansördeki gibi), duvarın aydınlığına göre seçildi.
// Yerini aldıkları hazır parçalar js/baked.js `DROP` listesinde silinir. Kapıdan çıkınca sol duvar +x (x = 3.6).
(function () {
  const KG = window.KG = window.KG || {};
  KG.createCorridor = function (scene) {
    const X = 3.6, CH = 2.5, groups = new Map(), out = [];
    const mat = (n, w, h, draw) => {
      const m = new BABYLON.StandardMaterial('m_corr' + n, scene); m.disableLighting = true; m.diffuseColor = m.specularColor = BABYLON.Color3.Black();
      m.emissiveTexture = KG.canvasTex(scene, 't_corr' + n, w, h, draw, { aniso: 8 }); groups.set(m, []); return m;
    };
    const flat = (n, top, bot) => mat(n, 8, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bot || top); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const add = (m, mt) => { m.isPickable = false; m.material = mt; groups.get(mt).push(m); return m; };
    const box = (x0, y0, z0, x1, y1, z1, mt) => { const m = BABYLON.MeshBuilder.CreateBox('corr', { width: x1 - x0, height: y1 - y0, depth: z1 - z0 }, scene); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return add(m, mt); };
    const plane = (w, h, x, y, z, ry, mt) => { const m = BABYLON.MeshBuilder.CreatePlane('corr', { width: w, height: h }, scene); m.position.set(x, y, z); m.rotation.y = ry; return add(m, mt); };
    const cyl = (d, h, x, y, z, ax, mt, d2) => { const m = BABYLON.MeshBuilder.CreateCylinder('corr', { diameterBottom: d, diameterTop: d2 == null ? d : d2, height: h, tessellation: 20 }, scene); m.position.set(x, y, z); if (ax === 'x') m.rotation.z = Math.PI / 2; if (ax === 'z') m.rotation.x = Math.PI / 2; return add(m, mt); };

    const cream = flat('Cream', '#a59b89', '#8b8374'), leaf = flat('Leaf', '#aea493', '#968d7d'), steel = flat('Steel', '#9a9b9b', '#76787a'), dark = flat('Dark', '#1b1b1d');
    const metal = flat('Metal', '#a3a7a6', '#8b9090'), inner = flat('Inner', '#7f8483', '#6d7271'), red = flat('Red', '#a3170f', '#7d100a'), white = flat('White', '#c3bfb5', '#aaa69c');

    const lampY = flat('Btn', '#ffcf7a');

    // Elektrik odası: kapıdan çıkar çıkmaz solda
    box(X - 0.035, 0, -5.06, X, 2.16, -4.24, cream); box(X - 0.048, 0.006, -4.99, X - 0.035, 2.09, -4.31, leaf);
    for (const [y, d] of [[1.0, 0.05], [0.88, 0.044]]) cyl(d, 0.012, X - 0.054, y, -4.92, 'x', steel);
    cyl(0.018, 0.05, X - 0.075, 1.0, -4.92, 'x', steel); cyl(0.018, 0.12, X - 0.1, 1.0, -4.87, 'z', steel); cyl(0.014, 0.016, X - 0.062, 0.88, -4.92, 'x', dark);
    plane(0.17, 0.075, X - 0.012, 1.5, -5.22, Math.PI / 2, mat('Sign', 256, 112, (c, w, h) => { c.fillStyle = '#b4b5b3'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2d2f'; c.font = 'bold 29px sans-serif'; c.textAlign = 'center'; c.fillText('ELEKTRİK ODASI', w / 2, h / 2 + 10, w - 16); }));
    box(X - 0.011, 1.462, -5.305, X, 1.538, -5.135, steel);
    // Yangın alarmı: üstte siren, altta ihbar butonu
    cyl(0.12, 0.05, X - 0.025, 2.02, -5.23, 'x', red); cyl(0.09, 0.03, X - 0.065, 2.02, -5.23, 'x', red, 0.075); cyl(0.03, 0.04, X - 0.095, 2.02, -5.23, 'x', red, 0.02);
    box(X - 0.05, 1.13, -5.285, X, 1.24, -5.175, red);
    plane(0.085, 0.085, X - 0.0515, 1.185, -5.23, Math.PI / 2, mat('Call', 128, 128, (c, w, h) => {
      c.fillStyle = '#ad1a11'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9c7c0'; c.fillRect(26, 48, 76, 56); c.fillStyle = '#26282a'; c.beginPath(); c.arc(64, 76, 8, 0, 7); c.fill();
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(64 + s * 14, 76); c.lineTo(64 + s * 26, 67); c.lineTo(64 + s * 26, 85); c.fill(); c.fillRect(64 + s * 30 - 5, 73, 10, 6); }
      c.strokeStyle = '#e0c9c4'; c.lineWidth = 3; c.strokeRect(54, 12, 20, 22);
    }));

    // Yangın merdiveni kapısı: duvarın içine gömülü metal kapı, itme kolu, mermer eşik
    const Z0 = -6.5, Z1 = -5.5, D = X + 0.16, H = 2.1;
    box(D, 0, Z0, D + 0.02, H, Z1, metal); box(X - 0.03, 0, Z0 - 0.004, D, H, Z0 + 0.012, inner); box(X - 0.03, 0, Z1 - 0.012, D, H, Z1 + 0.004, inner); box(X - 0.03, H - 0.012, Z0, D, H + 0.004, Z1, inner);
    box(D - 0.003, 0.01, -6.36, D + 0.001, H - 0.03, -6.352, dark); box(D - 0.003, 0.01, -5.625, D + 0.001, H - 0.03, -5.617, dark); // kanat aralıkları
    box(X - 0.03, 0, Z0, D, 0.005, Z1, mat('Marble', 128, 64, (c, w, h) => {
      c.fillStyle = '#5f5a52'; c.fillRect(0, 0, w, h); const R = KG.rng(5);
      for (let i = 0; i < 260; i++) { const v = 70 + R() * 50 | 0; c.fillStyle = `rgba(${v},${v - 6},${v - 14},.5)`; c.beginPath(); c.ellipse(R() * w, R() * h, 1 + R() * 5, 1 + R() * 3, R() * 3, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(200,196,186,.6)'; for (let i = 0; i < 5; i++) { let x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) c.lineTo(x += (R() - 0.3) * 16, y += (R() - 0.5) * 14); c.stroke(); }
    }));
    cyl(0.032, 0.62, D - 0.085, 1.0, -5.99, 'z', steel);
    for (const z of [-6.28, -5.7]) { box(D - 0.03, 0.95, z - 0.022, D, 1.14, z + 0.022, dark); const b = box(D - 0.105, 0.985, z - 0.018, D - 0.01, 1.02, z + 0.018, dark); b.rotation.z = -0.35; }

    // Asansör alanı: solda üç kapalı asansör, kat göstergeleri, çağırma düğmeleri
    const C = KG.CORR, W = C.L1, lift = mat('LiftDoor', 64, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h), R = KG.rng(7); g.addColorStop(0, '#85878a'); g.addColorStop(1, '#66686b'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 800; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},.035)`; c.fillRect(R() * w, R() * h, 1, 1 + R() * 14); }
    }), jamb = flat('LiftJamb', '#a39f97', '#837e75');
    C.lifts.forEach((x, i) => {
      const a = x - 0.5, b = x + 0.5;
      box(a, 0.004, W + 0.012, x - 0.002, 2.09, W + 0.03, lift); box(x + 0.002, 0.004, W + 0.012, b, 2.09, W + 0.03, lift); box(x - 0.006, 0, W + 0.031, x + 0.006, 2.1, W + 0.036, dark);
      box(a - 0.006, 0, W - 0.045, a + 0.012, 2.1, W + 0.04, jamb); box(b - 0.012, 0, W - 0.045, b + 0.006, 2.1, W + 0.04, jamb); box(a, 2.088, W - 0.045, b, 2.106, W + 0.04, jamb); box(a, 0, W - 0.05, b, 0.005, W + 0.04, jamb);
      plane(0.2, 0.1, x, 2.28, W - 0.008, 0, mat('No' + i, 128, 64, (c, w, h) => { c.fillStyle = '#17181a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff9a3c'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.fillText(['Z', '2', '7'][i], 64, 49); }));
    });
    for (const [x, z, s] of [[(C.lifts[0] + C.lifts[1]) / 2, W, -1], [(C.lifts[1] + C.lifts[2]) / 2, W, -1], [C.lift + 0.72, C.L0, 1]]) {
      box(x - 0.04, 1.0, Math.min(z, z + s * 0.016), x + 0.04, 1.16, Math.max(z, z + s * 0.016), steel); cyl(0.03, 0.006, x, 1.08, z + s * 0.018, 'z', lampY);
    }

    // Tavan: delikli metal şerit, yuvarlak lambalar
    const strip = (len, x, z, ry) => { const g = BABYLON.MeshBuilder.CreateGround('corr', { width: 0.7, height: len }, scene), u = g.getVerticesData('uv').map((v, i) => i % 2 ? v * len * 1.6 : v); g.setVerticesData('uv', u); g.rotation.set(Math.PI, ry, 0); g.position.set(x, CH - 0.012, z); return g; };
    const sm = mat('Strip', 128, 128, (c, w, h) => {
      c.fillStyle = '#6f6c67'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(30,30,30,.4)'; for (let y = 14; y < h - 10; y += 4) for (let x = 14; x < w - 12; x += 4) c.fillRect(x, y, 2, 2);
      c.fillStyle = '#3f3d3b'; c.fillRect(0, 0, w, 2); c.fillStyle = '#1f1f20'; c.fillRect(0, 0, 5, h); c.fillRect(w - 5, 0, 5, h);
    }); const LM = (C.L0 + C.L1) / 2, L0 = -4.2 - C.end, L1 = C.LX + 0.45 - 3.15; add(strip(L0, 2.8, -4.2 - L0 / 2, 0), sm); add(strip(L1, 3.15 + L1 / 2, LM, Math.PI / 2), sm); add(strip(C.F1 - C.F0, C.LX + 0.8, LM, 0), sm);
    const lamp = flat('Lamp', '#ffffff'), rim = flat('Rim', '#b9b6ae');
    for (const [x, z] of [[2.8, -5.6], [2.8, -8], [2.8, -10.4], [2.8, -12.8], [2.8, -15.2], [4.7, LM], [7.1, LM], ...[-4.8, -2.4, 0, 2.4, 4.8].map(d => [C.LX + 0.8, LM + d])]) { cyl(0.24, 0.012, x, CH - 0.016, z, 'y', rim); cyl(0.2, 0.006, x, CH - 0.024, z, 'y', lamp); }

    // Çıkış tabelası: ok iki yüzde de yangın kapısını gösterir
    const sign = dir => mat('Exit' + dir, 256, 112, (c, w, h) => {
      c.fillStyle = '#0d5a3c'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9efe6'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center';
      const f = x => dir < 0 ? x : w - x; c.fillText('ÇIKIŞ', f(198), 50); c.fillText('EXIT', f(198), 92);
      c.fillRect(f(118) - 24, 16, 48, 80); c.fillStyle = '#0d5a3c'; c.fillRect(f(118) - 17, 23, 34, 73); c.strokeStyle = c.fillStyle = '#d9efe6'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.arc(f(116), 36, 6, 0, 7); c.fill(); const L = (...p) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(f(q[0]), q[1]) : c.moveTo(f(q[0]), q[1])); c.stroke(); };
      L([119, 48], [122, 66], [112, 78], [110, 92]); L([122, 66], [130, 78], [136, 84]); L([106, 58], [119, 50], [130, 60]);
      L([24, 56], [70, 56]); L([40, 40], [24, 56], [40, 72]);
    });
    box(2.56, 2.19, -5.03, 3.04, 2.4, -5.0, white); box(2.52, 2.4, -5.06, 3.08, 2.45, -4.97, white);
    plane(0.46, 0.195, 2.8, 2.295, -4.998, Math.PI, sign(-1)); plane(0.46, 0.195, 2.8, 2.295, -5.032, 0, sign(1));

    // Sağ duvar: havalandırma ızgarası ve priz
    plane(0.24, 0.3, 2.003, 2.1, -7.2, -Math.PI / 2, mat('Vent', 64, 80, (c, w, h) => { c.fillStyle = '#aaa79f'; c.fillRect(0, 0, w, h); for (let y = 9; y < h - 8; y += 7) { c.fillStyle = '#4c4b48'; c.fillRect(7, y, w - 14, 3); } }));
    box(2.0, 0.3, -6.04, 2.012, 0.38, -5.96, white); cyl(0.045, 0.004, 2.013, 0.34, -6, 'x', cream);

    for (const [m, l] of groups) { if (!l.length) continue; const g = l.length > 1 ? BABYLON.Mesh.MergeMeshes(l, true, true) : l[0]; g.name = 'corr_' + m.name; g.material = m; g.isPickable = false; g.freezeWorldMatrix(); out.push(g); }
    return out;
  };
})();
