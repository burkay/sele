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
        // asansör kapısının (js/story.js) ve gömülü yangın kapısının (js/corridor.js) yeri duvardan kesilir
        CUSTOM_FRAGMENT_MAIN_BEGIN: `
          #ifdef KGHOLE
          if (vPositionW.x > 3.53 && vPositionW.x < 3.63 && (abs(vPositionW.z + 6.) < .5 || abs(vPositionW.z - (${KG.LIFTZ.toFixed(2)})) < .5) && vPositionW.y < 2.1) discard;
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

  // Koridorda sonradan değişen hazır parçalar [malzeme, z0, z1, x0]: çizilmez, yerlerini js/corridor.js ve asansör (js/story.js) alır
  KG.LIFTZ = -9.15; // asansör kapısının ortası
  const DROP = [['m_xsteel', -6.7, -5.1, 3.4], ['m_xsteel', -8.95, -8.6, 3.4], ['m_xdoor', -9.8, -8.5, 3.4], ['m_xred', -5.1, -4.7, 3.4], ['m_xexit', -5.1, -4.9, 2.5], ['m_xlight', -13.3, -5.2, 2.4]];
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
    const statics = merged.filter(s => s.mesh.material === M.mirror), plain = [];
    const shadowMat = new BABYLON.StandardMaterial('m_shadow', scene); shadowMat.disableLighting = true;
    for (const p of B.json.parts) {
      if (p.mat === 'm_mirror') continue;
      const q = new Uint16Array(B.bin, p.p, p.nv * 3), n8 = new Int8Array(B.bin, p.n, p.nv * 3), pos = new Float32Array(p.nv * 3), nrm = new Float32Array(p.nv * 3);
      for (let i = 0; i < p.nv * 3; i++) { const a = i % 3; pos[i] = p.min[a] + q[i] / 65535 * (p.max[a] - p.min[a]); nrm[i] = n8[i] / 127; }
      const src = p.nv > 65535 ? new Uint32Array(B.bin, p.i, p.ni) : new Uint16Array(B.bin, p.i, p.ni), idx = src.slice();
      for (let i = 0; i < p.ni; i += 3) { idx[i + 1] = src[i + 2]; idx[i + 2] = src[i + 1]; }
      const drop = DROP.filter(d => d[0] === p.mat);
      if (drop.length) for (let i = 0; i < p.ni; i += 3) { const c = a => (pos[idx[i] * 3 + a] + pos[idx[i + 1] * 3 + a] + pos[idx[i + 2] * 3 + a]) / 3; if (drop.some(d => c(2) > d[1] && c(2) < d[2] && c(0) > d[3])) idx[i + 1] = idx[i + 2] = idx[i]; }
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
