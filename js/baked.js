// Gerçekçi görünüm: Blender'da hesaplanan ışık (tex/lm.webp) + taranmış malzemeler + yuvarlatılmış geometri.
// room.js daireyi eskisi gibi kurar (çarpışma kutuları ve kamera engelleri oradan gelir); görünen parçalar
// buradaki hazır geometriyle değiştirilir. Yeniden üretmek için: tools/README.md
(function () {
  const KG = window.KG = window.KG || {};
  // Işık dengesi. K: dairenin genel parlaklığı; sun: Blender'daki güneş gücü (bake.py ile aynı olmalı).
  // knee/press: bu parlaklığın üstündeki ışık yumuşakça bastırılır (pencere önü bembeyaz yanmasın); patch: güneş lekesinin gücü.
  const L = KG.LOOK = { K: 5.0, sun: 3.2, env: 1, bump: 0.7, view: 1.7, dyn: 1.0, knee: 0.4, press: 1.1, patch: 0.5 };

  // ---------- Dosyaları yükle ----------
  const TEX = ['floor_c', 'floor_n', 'floor_r', 'oak_c', 'oak_n', 'oak_r', 'linen_c', 'linen_n', 'carpet_c', 'carpet_n', 'velvet_c', 'velvet_n', 'boucle_c', 'boucle_n', 'plaster_n', 'lm'];
  // index.html çift tıklanıp açıldıysa (file://) dosyalar js/offline.js içindeki gömülü kopyadan gelir
  // tex/ ve audio/ dosyaları da index.html'deki ?v=N ile istenir: ışık yeniden hesaplanınca telefon eskisini önbellekten açmasın
  const VER = ((document.currentScript && document.currentScript.src) || '').split('?v=')[1] || '';
  KG.url = p => (window.KG_FILES && window.KG_FILES[p]) || (VER ? p + '?v=' + VER : p);
  KG.loadBaked = async function (progress) {
    if (location.protocol === 'file:') await new Promise((ok, no) => {
      const e = document.createElement('script'); e.src = 'js/offline.js'; e.onload = ok; e.onerror = () => no(new Error('js/offline.js bulunamadı. Zip dosyasının tamamını bir klasöre çıkar.')); document.head.appendChild(e);
    });
    const files = { json: 'tex/room.json', bin: 'tex/room.bin', probe: 'tex/probe.bin' }, keys = Object.keys(files), out = {}; let done = 0;
    TEX.forEach(t => { out[t] = KG.url('tex/' + t + '.webp'); }); out.env = KG.url('tex/pano.webp'); // bunları Babylon kendisi yükler
    await Promise.all(keys.map(async k => {
      const r = await fetch(KG.url(files[k])); if (!r.ok) throw new Error(files[k] + ' yüklenemedi');
      out[k] = k === 'json' ? await r.json() : await r.arrayBuffer();
      if (progress) progress(++done / keys.length);
    }));
    KG.baked = out;
  };

  // ---------- Işık dokusunu malzemeye ekleyen eklenti ----------
  class LightPlugin extends BABYLON.MaterialPluginBase {
    constructor(m, tex, gloss, hole) { super(m, 'KGLight', 200, { KGLIGHT: false, KGHOLE: false }); this.tex = tex; this.gloss = gloss; this.hole = hole; this._enable(true); }
    prepareDefines(d) { d.KGLIGHT = true; d.KGHOLE = !!this.hole; }
    getClassName() { return 'KGLight'; }
    isReadyForSubMesh() { return this.tex.isReady(); }
    getSamplers(s) { s.push('kgLm'); }
    getAttributes(a) { a.push('lmuv'); }
    getUniforms() { return { ubo: [{ name: 'kgP', size: 4, type: 'vec4' }], fragment: 'uniform vec4 kgP;' }; }
    bindForSubMesh(u) { u.updateFloat4('kgP', L.K * KG.lmScale, L.bump, this.gloss, L.press); u.setTexture('kgLm', this.tex); }
    getCustomCode(t) {
      return t === 'vertex' ? { CUSTOM_VERTEX_DEFINITIONS: 'attribute vec2 lmuv; varying vec2 vKg;', CUSTOM_VERTEX_MAIN_END: 'vKg = lmuv;' } : {
        CUSTOM_FRAGMENT_DEFINITIONS: 'uniform sampler2D kgLm; varying vec2 vKg;',
        // gömülü yangın kapısının (js/corridor.js) yeri duvardan kesilir
        CUSTOM_FRAGMENT_MAIN_BEGIN: `
          #ifdef KGHOLE
          if (vPositionW.x > 3.53 && vPositionW.x < 3.63 && abs(vPositionW.z + 6.) < .5 && vPositionW.y < 2.1) discard;
          #endif`,
        CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
          vec3 kgC = texture2D(kgLm, vKg).rgb; vec3 kgE = kgC * kgC * kgP.x + vec3(.035, .034, .032);
          float kgO = max(0., dot(kgE, vec3(.3, .6, .1)) - ${L.knee.toFixed(2)}); kgE *= (${L.knee.toFixed(2)} + kgO / (1. + kgO * kgP.w)) / (${L.knee.toFixed(2)} + kgO + 1e-4) * step(1e-5, kgO) + 1. - step(1e-5, kgO);
          // ışık çoğunlukla pencereden gelir: kabartma (dokuma, sıva, derz) o yöne göre belirsin
          float kgB = clamp(1. + kgP.y * dot(normalW - geometricNormalW, vec3(-.1, .5, .86)) , .35, 1.8);
          #ifdef REFLECTION
          finalIrradiance = kgE * kgB * surfaceAlbedo.rgb;
          finalRadianceScaled *= clamp(dot(kgE, vec3(.4)) * kgP.z, .12, 1.);   // karanlık köşe parlamasın
          #endif`
      };
    }
  }

  const lin = h => BABYLON.Color3.FromHexString(h).toLinearSpace(true);
  // [doku takımı, tekrar (1 m'de), pürüz, metal, renk, kabartma]
  const F = 0.604; // kumaş dokularının ortalaması (doğrusal): rengi buna bölünce asıl renk çıkar
  const DEF = {
    m_floor: { t: 'floor', s: 1 / 2.4, k: [1.1, 1.25, 1.64], n: 0.9 } /* daha az turuncu, daha mat meşe */, m_oak: { t: 'oak', s: 1, c: '#ffffff', n: 0.7 },
    m_wall: { n: 0.35, nt: 'plaster', s: 0.9, r: 0.9, c: '#e8e7e2' }, m_walldim: { n: 0.35, nt: 'plaster', s: 0.9, r: 0.9, c: '#c6c5c1' }, m_ceil: { n: 0.25, nt: 'plaster', s: 0.9, r: 0.95, c: '#f3f0ea' },
    m_sofa: { t: 'linen', s: 2.2, r: 0.95, c: '#c4beb4', n: 1.2, sun: 0.4 } /* güneşte bembeyaz yanmasın */, m_chaise: { t: 'linen', s: 2.2, r: 0.95, c: '#5d5e63', n: 1.2 }, m_curtain: { t: 'linen', s: 2, r: 0.95, c: '#3c3e43', n: 1 },
    m_throw: { t: 'boucle', s: 2.4, r: 1, c: '#efe9de', n: 1.3, sun: 0.5 }, m_knitg: { t: 'boucle', s: 2.4, r: 1, c: '#d3d8bd', n: 1.3 }, m_blue: { t: 'boucle', s: 2.4, r: 1, c: '#7186aa', n: 1.3 },
    m_rugc: { t: 'carpet', s: 1.6, r: 1, c: '#e4ddd0', n: 1.4, sun: 0.5 }, m_rugg: { t: 'carpet', s: 1.6, r: 1, c: '#8c8c89', n: 1.4 },
    m_plush: { t: 'velvet', s: 2, r: 1, c: '#d6c3a8', n: 1 }, m_pink: { t: 'velvet', s: 2, r: 1, c: '#e59ab5', n: 1 }, m_slipper: { t: 'velvet', s: 2, r: 1, c: '#e8973a', n: 1 }, m_sisal: { t: 'boucle', s: 5, r: 1, c: '#c4a771', n: 1.6 },
    m_frame: { r: 0.35 }, m_black: { r: 0.42, c: '#1a1a1c' }, m_black2: { r: 0.42, c: '#1a1a1c', two: true }, m_metal: { r: 0.3, m: 1, c: '#b9b9ba' }, m_cab: { r: 0.38 }, m_cab2: { r: 0.42 },
    m_sbgrey: { r: 0.55, c: '#8b9096' }, m_screen: { r: 0.09, c: '#050506' }, m_hob: { r: 0.08, c: '#08090a' }, m_spk: { r: 0.4 }, m_woof: { r: 0.7 }, m_card: { r: 0.9 }, m_paper: { r: 0.9 },
    m_kgrey: { r: 0.16 }, m_kgrey2: { r: 0.16 }, m_ktop: { r: 0.25 }, m_splash: { r: 0.06, c: '#7b9cab' }, m_steel: { r: 0.36, m: 0.5, c: '#c9cbcd' }, m_rose: { r: 0.3, m: 1 },
    m_xwall: { n: 0.3, nt: 'plaster', s: 0.9, r: 0.9, c: '#c8bba6' }, m_xcarpet: { t: 'carpet', s: 1.3, r: 1, c: '#ffffff', n: 1.3, draw: 'corrCarpet' }, m_xceil: { r: 0.95, c: '#efece6' }, m_xskirt: { r: 0.5 },
    m_xdoor: { r: 0.45 }, m_xwhite: { r: 0.5 }, m_xmarble: { r: 0.15 }, m_xsteel: { r: 0.35, m: 0.6 }, m_xred: { r: 0.4 }, m_xmat: { r: 1 },
    m_doorg: { r: 0.5 }, m_jamb: { r: 0.45 }, m_door: { r: 0.4 }, m_rad: { r: 0.35 }, m_pot: { r: 0.2 }, m_terra: { r: 0.85 }, m_bowl: { r: 0.5 }, m_orange: { r: 0.45 }, m_plant: { r: 0.45 }, m_plant2: { r: 0.45 },
  };

  // Bina koridorunun planı (metre). Kapıdan çıkınca -z'ye yürünür, sol +x: yangın kapısı (z -6), asansör alanı (x 3.6..LX, z L0..L1),
  // sağda komşu kapısı (z -15.95), sonda düz duvar. Alanın öbür ucu
  // ikinci bir koridora açılır (x LX..LX+1.6, z F0..F1): iki uçta ve uçlara yakın yan duvarda birer daire kapısı. lifts: alanın solundaki üç asansör; lift: sağdaki, açılan asansör (js/story.js).
  KG.CORR = { end: -17.2, L0: -12.5, L1: -10.1, LX: 8.2, F0: -17.5, F1: -5.1, CH: 2.5, lifts: [4.6, 6.0, 7.4], lift: 5.0 };
  // Işık eski, kısa plana göre hesaplandı. Koridorun zemini, tavanı, duvarları ve süpürgelikleri `corrShell` içinde yeniden kurulur ve ışığını
  // eski koridorun aynı görünen yerinden alır (lambalar 2.4 m arayla: kaydırma hep bunun katı). Aşağıdaki eski parçalar çizilmez [malzeme, z0, z1, x0]
  const DROP = [['m_xsteel', -6.7, -5.1, 3.4], ['m_xsteel', -8.95, -8.6, 3.4], ['m_xdoor', -9.8, -8.5, 3.4], ['m_xwhite', -9.8, -8.5, 3.4], ['m_xred', -5.1, -4.7, 3.4], ['m_xexit', -5.1, -4.9, 2.5], ['m_xlight', -13.3, -5.2, 2.4],
    ['m_xsteel', -14.3, -14, 0], ['m_xdoor', -14.3, -14, 0], ['m_xwhite', -14.3, -14, 0]];
  const SHELL = /^m_x(wall|ceil|carpet|skirt)$/, NDOOR = -4.8; // komşu kapısı bu kadar ileri kaydırılır
  // Yeni yerdeki x ya da z -> eski koridorda lambaya uzaklığı aynı olan z (asansör alanı: lambalar x 4.7 ve 7.1; öbür koridor: ortadan 2.4 m arayla)
  const LOBM = 5.9, lobbyZ = x => -9.2 + Math.abs(x - LOBM);
  const farZ = z => { const d = Math.abs(z + 11.3); return d > 3.8 ? -14.2 + Math.max(0, 6.2 - d) : d > 2.4 ? -8 - (d - 2.4) : -8 - d; };
  function corrShell(src, door, make, scene) {
    const C = KG.CORR, H = C.CH, B = new Map();
    // Eski yüzeyde (a, b) koordinatından doku koordinatlarına doğrusal geçiş
    const fit = (mat, ok, ia, ib) => {
      const p = src[mat], v = []; for (let i = 0; i < p.pos.length / 3; i++) if (ok(p.nrm[i * 3], p.nrm[i * 3 + 1])) v.push(i);
      const A = i => p.pos[i * 3 + ia], D = i => p.pos[i * 3 + ib], o = v[0], q = v.find(i => Math.abs(A(i) - A(o)) > 0.5 && Math.abs(D(i) - D(o)) < 0.01), r = v.find(i => Math.abs(D(i) - D(o)) > 0.5 && Math.abs(A(i) - A(o)) < 0.01);
      return key => (a, b) => [0, 1].map(k => { const t = p[key], f = i => t[i * 2 + k]; return f(o) + (f(q) - f(o)) * (a - A(o)) / (A(q) - A(o)) + (f(r) - f(o)) * (b - D(o)) / (D(r) - D(o)); });
    };
    const R = fit('m_xwall', x => x > 0.9, 2, 1), W = fit('m_xwall', x => x < -0.9, 2, 1), F = fit('m_xcarpet', (x, y) => y > 0.9, 0, 2), T = fit('m_xceil', (x, y) => y < -0.9, 0, 2);
    // Dörtgen: at(a, b) konum, lm(a, b) ışık, uv(a, b) malzeme dokusu
    const quad = (mat, n, a0, a1, b0, b1, at, lm, uv) => {
      if (!B.has(mat)) B.set(mat, { p: [], n: [], u: [], l: [], i: [] }); const g = B.get(mat), k = g.p.length / 3, c = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], q = c.map(v => at(...v));
      q.forEach((v, i) => { g.p.push(...v); g.n.push(...n); g.l.push(...lm(...c[i])); g.u.push(...uv(...c[i])); });
      const e = q[1].map((v, i) => v - q[0][i]), f = q[3].map((v, i) => v - q[0][i]), z = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2];
      g.i.push(...(z < 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
    };
    // Duvar: ax 'z' ise x = c düzleminde z boyunca, 'x' ise z = c düzleminde x boyunca; dir içeriye bakan yön. holes: [s0, s1] kapı boşlukları (2.1 m)
    const wall = (ax, c, dir, s0, s1, S, map, holes = []) => {
      const n = ax === 'z' ? [dir, 0, 0] : [0, 0, dir], at = d => (s, y) => ax === 'z' ? [c + dir * d, y, s] : [s, y, c + dir * d], lm = S('lm'), uv = R('uv');
      const put = (a, b, y0, y1) => quad('m_xwall', n, a, b, y0, y1, at(0), (s, y) => lm(map(s), y), uv);
      let a = s0; for (const h of [...holes, [s1, s1]]) {
        if (h[0] > a) {
          put(a, h[0], 0, H);
          quad('m_xskirt', n, a, h[0], 0, 0.09, at(0.012), (s, y) => lm(map(s), 0.05 + y), uv);
          quad('m_xskirt', [0, 1, 0], a, h[0], 0, 0.012, (s, d) => at(d)(s, 0.09), s => lm(map(s), 0.14), uv);
        }
        if (h[1] > h[0]) put(h[0], h[1], 2.1, H); a = h[1];
      }
    };
    const id = z => z, sh = d => z => z + d, mid = x => -8.4 - (x - 2) * 0.5;
    wall('z', 2, 1, -10.4, -4.2, R, id); wall('z', 2, 1, -12.6, -10.4, R, sh(2.4)); wall('z', 2, 1, C.end, -12.6, R, sh(4.8));
    wall('z', 3.6, -1, -8.2, -4.2, W, id); wall('z', 3.6, -1, C.L1, -8.2, W, sh(-2.4)); wall('z', 3.6, -1, -14.6, C.L0, W, sh(2.4)); wall('z', 3.6, -1, C.end, -14.6, W, sh(4.8));
    wall('x', C.end, 1, 2, 3.6, R, mid);
    const l3 = C.lifts.map(x => [x - 0.5, x + 0.5]), one = [[C.lift - 0.5, C.lift + 0.5]];
    const cut = LOBM, part = (hs, a, b) => hs.map(h => [Math.max(a, h[0]), Math.min(b, h[1])]).filter(h => h[1] > h[0]);
    for (const [z, d, hs] of [[C.L1, -1, l3], [C.L0, 1, one]]) for (const [a, b] of [[3.6, cut], [cut, C.LX]]) wall('x', z, d, a, b, R, lobbyZ, part(hs, a, b));
    // Öbür koridor: yan duvarlar, iki uç; ışık eşlemesinin değiştiği yerlerden bölünür
    const zm = (C.L0 + C.L1) / 2, X0 = C.LX, X1 = C.LX + 1.6, br = [-6.2, -3.8, -2.4, -1.2, 0, 1.2, 2.4, 3.8, 6.2].map(v => zm + v);
    for (let i = 1; i < br.length; i++) {
      const a = br[i - 1], b = br[i], far = z => farZ(Math.min(b - 1e-4, Math.max(a + 1e-4, z))), open = a >= C.L0 - 1e-6 && b <= C.L1 + 1e-6; if (!open) wall('z', X0, 1, a, b, R, far); wall('z', X1, -1, a, b, R, far);
      for (const [mat, y, S] of [['m_xcarpet', 0, F], ['m_xceil', H, T]]) for (const [x0, x1] of [[X0, X0 + 0.8], [X0 + 0.8, X1]])
        quad(mat, [0, y ? -1 : 1, 0], x0, x1, a, b, (x, z) => [x, y, z], (x, z) => S('lm')(open && x0 === X0 ? (y ? 3.25 : 2.8) : 2 + X1 - x, far(z)), S('uv'));
    }
    wall('x', C.F0, 1, X0, X1, R, x => mid(x - 6.2)); wall('x', C.F1, -1, X0, X1, R, x => mid(x - 6.2));
    // Dört daire kapısı: komşu kapısının kopyası, duvarın içeri bakan yönüne (nx, nz) döndürülür
    for (const [cx, cz, nx, nz] of [[X0 + 0.8, C.F0, 0, 1], [X1, C.F0 + 2.2, -1, 0], [X0 + 0.8, C.F1, 0, -1], [X1, C.F1 - 2.2, -1, 0]]) for (const mat in door) {
      const p = door[mat], g = B.get(mat) || B.set(mat, { p: [], n: [], u: [], l: [], i: [] }).get(mat), k = g.p.length / 3, seen = new Map();
      for (const v of p.idx) {
        if (!seen.has(v)) {
          seen.set(v, k + seen.size); const d = p.pos[v * 3] - 2, a = p.pos[v * 3 + 2] + 11.15 - NDOOR, n = p.nrm.subarray(v * 3, v * 3 + 3);
          g.p.push(cx + nx * d - nz * a, p.pos[v * 3 + 1], cz + nz * d + nx * a); g.n.push(nx * n[0] - nz * n[2], n[1], nz * n[0] + nx * n[2]); g.u.push(p.uv[v * 2], p.uv[v * 2 + 1]); g.l.push(p.lm[v * 2], p.lm[v * 2 + 1]);
        }
        g.i.push(seen.get(v));
      }
    }
    for (const [mat, y, S] of [['m_xcarpet', 0, F], ['m_xceil', H, T]]) {
      const lm = S('lm'), uv = S('uv'), n = [0, y ? -1 : 1, 0], at = (x, z) => [x, y, z], q = (x0, x1, z0, z1, f) => quad(mat, n, x0, x1, z0, z1, at, f, uv), top = y ? -4.2 : -4;
      q(2, 3.6, C.L1, top, lm); q(2, 2.8, C.L0, C.L1, (x, z) => lm(x, z + 2.4)); q(2.8, 3.6, C.L0, C.L1, (x, z) => lm(y ? 3.25 : 2.8, z + 2.4)); q(2, 3.6, C.end, C.L0, (x, z) => lm(x, z + 4.8));
      for (const [x0, x1] of [[3.6, LOBM], [LOBM, C.LX]]) for (const s of [0, 1]) {
        // duvara yakın 0.8 m eski koridorun 0.4 metresine sıkışır, lamba çevresi aynı kalır
        for (const [d0, d1, e0, e1] of [[0, 0.8, 0, 0.4], [0.8, 1.2, 0.4, 0.8]]) q(x0, x1, s ? C.L1 - d1 : C.L0 + d0, s ? C.L1 - d0 : C.L0 + d1, (x, z) => lm(2 + e0 + ((s ? C.L1 - z : z - C.L0) - d0) / (d1 - d0) * (e1 - e0), lobbyZ(x)));
      }
    }
    return [...B].map(([mat, g]) => {
      const m = new BABYLON.Mesh('bk_corr_' + mat, scene), d = new BABYLON.VertexData(); d.positions = g.p; d.normals = g.n; d.uvs = g.u; d.indices = g.i; d.applyToMesh(m);
      m.setVerticesBuffer(new BABYLON.VertexBuffer(scene.getEngine(), new Float32Array(g.l), 'lmuv', false, false, 2)); m.material = make(mat); m.isPickable = false; m.freezeWorldMatrix(); return m;
    });
  }
  KG.applyBaked = function (scene, M, merged) {
    const B = KG.baked, tex = (n, srgb, s) => {
      const t = new BABYLON.Texture(B[n], scene, false, true); t.name = n;
      t.gammaSpace = !!srgb; t.uScale = t.vScale = s || 1; t.anisotropicFilteringLevel = 8; return t;
    };
    KG.lmScale = B.json.lmScale;
    const lm = new BABYLON.Texture(B.lm, scene, false, true); lm.gammaSpace = false; lm.wrapU = lm.wrapV = 0; lm.anisotropicFilteringLevel = 4; lm.name = 'lm';
    const env = new BABYLON.EquiRectangularCubeTexture(B.env, scene, 256, false, true); env.level = 3; // Blender'dan 360 derece görüntü
    env.boundingBoxSize = new BABYLON.Vector3(8.0, 2.7, 6.6); env.boundingBoxPosition = new BABYLON.Vector3(-0.6, 1.35, -0.7);
    env.rotationY = B.json.envRot || 0;
    const byName = {}; for (const k in M) byName[M[k].name] = M[k];
    const cache = {}, pbr = {};
    const T = (n, srgb, s) => cache[n + s] || (cache[n + s] = tex(n, srgb, s));
    function make(name) {
      if (pbr[name]) return pbr[name];
      const src = byName[name], d = DEF[name] || {}, m = new BABYLON.PBRMaterial(name, scene);
      m.albedoColor = d.c ? lin(d.c) : src.diffuseColor.toLinearSpace(true);
      if (d.k) m.albedoColor.set(d.k[0], d.k[1], d.k[2]);
      m.metallic = d.m || 0; m.roughness = d.r != null ? d.r : 0.6;
      if (d.t === 'floor' || d.t === 'oak') {
        m.albedoTexture = T(d.t + '_c', true, d.s); m.metallicTexture = T(d.t + '_r', false, d.s); m.roughness = 1; m.metallic = 0;
        m.useRoughnessFromMetallicTextureGreen = true; m.useRoughnessFromMetallicTextureAlpha = false; m.useMetallnessFromMetallicTextureBlue = true;
        m.bumpTexture = T(d.t + '_n', false, d.s);
      } else if (d.t) { m.albedoColor.scaleInPlace(1 / F); m.albedoTexture = T(d.t + '_c', true, d.s); m.bumpTexture = T(d.t + '_n', false, d.s); }
      if (d.draw) { m.albedoTexture = KG.canvasTex(scene, 't_' + d.draw, 512, 512, KG.draw[d.draw], { aniso: 8 }); m.albedoColor = BABYLON.Color3.White(); }
      if (d.t) { /* yukarıda */ } else if (d.nt) m.bumpTexture = T(d.nt + '_n', false, d.s);
      else if (src && src.diffuseTexture) { m.albedoTexture = src.diffuseTexture; m.albedoColor = BABYLON.Color3.White(); } // tablolar
      if (m.bumpTexture) m.bumpTexture.level = d.n || 1;
      m.reflectionTexture = env; m.environmentIntensity = L.K * L.env; m.directIntensity = L.K * L.sun / 0.9 * L.patch * (d.sun || 1);
      m.maxSimultaneousLights = 2; m.backFaceCulling = !d.two && name !== 'm_curtain'; m.twoSidedLighting = !!d.two;
      new LightPlugin(m, lm, 1.6 / L.K, /^m_x(wall|white|steel|skirt)$/.test(name));
      pbr[name] = m; return m;
    }
    merged.forEach(s => { if (s.mesh.material !== M.mirror) s.mesh.setEnabled(false); }); // kamera ışını için bellekte kalır
    const statics = merged.filter(s => s.mesh.material === M.mirror), plain = [], old = {}, door = {};
    const shadowMat = new BABYLON.StandardMaterial('m_shadow', scene); shadowMat.disableLighting = true;
    for (const p of B.json.parts) {
      if (p.mat === 'm_mirror' || (p.part === 'shadow' && SHELL.test(p.mat))) continue; // koridor güneşe gölge düşürmez, eski biçimi yolu kapatırdı
      const q = new Uint16Array(B.bin, p.p, p.nv * 3), n8 = new Int8Array(B.bin, p.n, p.nv * 3), pos = new Float32Array(p.nv * 3), nrm = new Float32Array(p.nv * 3);
      for (let i = 0; i < p.nv * 3; i++) { const a = i % 3; pos[i] = p.min[a] + q[i] / 65535 * (p.max[a] - p.min[a]); nrm[i] = n8[i] / 127; }
      const src = p.nv > 65535 ? new Uint32Array(B.bin, p.i, p.ni) : new Uint16Array(B.bin, p.i, p.ni), idx = src.slice();
      for (let i = 0; i < p.ni; i += 3) { idx[i + 1] = src[i + 2]; idx[i + 2] = src[i + 1]; }
      if (p.part === 'room' && SHELL.test(p.mat)) {
        const l = new Uint16Array(B.bin, p.l, p.nv * 2); old[p.mat] = { pos, nrm, uv: new Float32Array(B.bin, p.u, p.nv * 2), lm: Float32Array.from(l, v => v / 65535) }; continue;
      }
      if (/^m_x(white|door|steel)$/.test(p.mat)) for (let i = 0; i < p.nv; i++) if (pos[i * 3] < 2.2 && pos[i * 3 + 2] < -10.4 && pos[i * 3 + 2] > -11.9) pos[i * 3 + 2] += NDOOR;
      const drop = DROP.filter(d => d[0] === p.mat);
      if (drop.length) for (let i = 0; i < p.ni; i += 3) { const c = a => (pos[idx[i] * 3 + a] + pos[idx[i + 1] * 3 + a] + pos[idx[i + 2] * 3 + a]) / 3; if (drop.some(d => c(2) > d[1] && c(2) < d[2] && c(0) > d[3])) idx[i + 1] = idx[i + 2] = idx[i]; }
      if (p.part === 'room' && /^m_x(white|door|steel)$/.test(p.mat)) {
        const l = new Uint16Array(B.bin, p.l, p.nv * 2), keep = []; for (let i = 0; i < p.ni; i += 3) { const v = idx[i] * 3; if (idx[i + 1] !== idx[i] && pos[v] < 2.2 && pos[v + 2] < -14.5) keep.push(idx[i], idx[i + 1], idx[i + 2]); }
        door[p.mat] = { pos, nrm, uv: new Float32Array(B.bin, p.u, p.nv * 2), lm: Float32Array.from(l, v => v / 65535), idx: keep };
      }
      const mesh = new BABYLON.Mesh('bk_' + p.part + '_' + p.mat, scene), vd = new BABYLON.VertexData();
      vd.positions = pos; vd.normals = nrm; vd.indices = idx; if (p.u >= 0) vd.uvs = new Float32Array(B.bin, p.u, p.nv * 2); vd.applyToMesh(mesh);
      if (p.part === 'room') {
        const l = new Uint16Array(B.bin, p.l, p.nv * 2), lf = new Float32Array(p.nv * 2); for (let i = 0; i < lf.length; i++) lf[i] = l[i] / 65535;
        mesh.setVerticesBuffer(new BABYLON.VertexBuffer(scene.getEngine(), lf, 'lmuv', false, false, 2)); mesh.material = make(p.mat);
      } else if (p.part === 'un') { mesh.material = byName[p.mat]; plain.push(mesh); }
      else mesh.material = shadowMat;
      mesh.isPickable = false; mesh.freezeWorldMatrix(); mesh.alwaysSelectAsActiveMesh = false;
      statics.push({ mesh, cast: !!p.cast && p.part !== 'un' });
    }
    corrShell(old, door, make, scene).forEach(mesh => statics.push({ mesh, cast: false }));
    // Cam, tül ve stor: arkadan aydınlanır
    M.sheer.diffuseTexture = null; M.sheer.emissiveColor = BABYLON.Color3.FromHexString('#c9d0d4'); M.sheer.disableLighting = true; M.sheer.alpha = 0.62;
    M.blind.emissiveColor = BABYLON.Color3.FromHexString('#cfc8bb'); M.blind.disableLighting = true;
    M.bulb.emissiveColor = BABYLON.Color3.FromHexString('#fff0c8');
    KG.bakedPBR = pbr; KG.bakedEnv = env;
    return { statics, plain, textures: Object.values(cache).concat(lm, env) };
  };

  // ---------- Hareketli nesneler için ışık: ölçüm noktalarından ara değer ----------
  // Her noktada 6 yönden gelen ışık var; Sele odada gezerken ışığı buna göre değişir.
  KG.ambientAt = function (x, y, z, out) {
    const P = KG.baked.json.probe, d = KG._pf || (KG._pf = new Uint8Array(KG.baked.probe)), nx = P.x.length, ny = P.y.length, nz = P.z.length;
    if (z < -8 || (x > KG.CORR.LX && z < -4.2)) { // koridor sonradan uzadı, asansör alanı eklendi: ölçümler eski koridorun benzer yerinden
      if (x > KG.CORR.LX) { z = farZ(z); x = 2 + Math.max(0, KG.CORR.LX + 1.6 - x); } else if (x > 3.6) { z = lobbyZ(x); x = 2.8; } else if (z < -12.6) z += 4.8; else if (z < -10.4) z += 2.4;
    }
    const f = (v, a) => { const t = Math.max(0, Math.min(a.length - 1.001, (v - a[0]) / (a[1] - a[0]))), i = t | 0; return [i, t - i]; };
    const [ix, fx] = f(x, P.x), [iz, fz] = f(z, P.z), [iy, fy] = f(y, P.y);
    out = out || new Float32Array(18); out.fill(0);
    for (let c = 0; c < 8; c++) {
      const a = c & 1, b = (c >> 1) & 1, e = c >> 2, w = (a ? fx : 1 - fx) * (b ? fz : 1 - fz) * (e ? fy : 1 - fy); if (w < 1e-4) continue;
      const o = (((iy + e) * nz + iz + b) * nx + ix + a) * 18;
      for (let k = 0; k < 18; k++) { const v = d[o + k] / 255; out[k] += w * v * v * P.scale; }
    }
    return out; // +x,-x,+y,-y,+z,-z (Babylon eksenleri) x RGB
  };
  // Yarı küre ışığını o noktadaki ışığa göre ayarlar
  const tmp = new Float32Array(18), D = new BABYLON.Vector3();
  KG.setAmbient = function (light, x, y, z, k) {
    const a = KG.ambientAt(x, y, z, tmp), lum = i => a[i * 3] * 0.3 + a[i * 3 + 1] * 0.6 + a[i * 3 + 2] * 0.1;
    D.set(lum(0) - lum(1), lum(2) - lum(3) + 0.02, lum(4) - lum(5)); D.normalize();
    const g = s => { const r = [0, 0, 0]; for (let c = 0; c < 3; c++) { let v = 0; ['x', 'y', 'z'].forEach((ax, i) => { const t = D[ax] * s, j = i * 2 + (t > 0 ? 0 : 1); v += t * t * a[j * 3 + c]; }); r[c] = Math.pow(v * L.K * L.dyn * (k || 1), 1 / 2.2); } return r; };
    const u = g(1), n = g(-1); light.direction.copyFrom(D); light.diffuse.set(u[0], u[1], u[2]); light.groundColor.set(n[0], n[1], n[2]); light.intensity = 1;
    return (u[0] + u[1] + u[2]) / 3;
  };
})();
