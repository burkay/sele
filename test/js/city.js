// Pencere manzarası: yüksek bir kattan görünen, tamamen uydurma bir şehir (bloklar, sokaklar, orman, göl, uzak tepeler).
// Şehir metre cinsinden kurulur (göz 0 yükseklikte, zemin G aşağıda) ve iki yüzeye izdüşürülür:
//   D.view: dairenin çevresindeki silindir · D.viewFloor: silindirin altındaki disk (camdan aşağı bakınca görünen yer).
// Doku çevrede iki kez döner; bu yüzden şehir merkeze göre simetriktir: (x, z) neredeyse (-x, -z) de aynıdır.
(function () {
  const KG = window.KG = window.KG || {}, D = KG.draw = KG.draw || {};
  // Silindir: yarıçap R, alt Y0, üst Y1; dokunun VK kadarı YM altına ayrılır (ayrıntı şehirde, gökyüzü az yer kaplar)
  const S = KG.SKY = { R: 45, Y0: -50, YM: 12, Y1: 70, VK: 0.8, EYE: 1.2 }, G = -78, PITCH = 74, HALF = 28, TURN = 0.3;
  const HAZE = [186, 194, 196], DIM = 0.6; // DIM: dışarısı odadan parlak çizilir, renkler burada koyulaştırılır
  const rot = (x, z, a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];

  // --- izdüşümler: dünya noktası -> tuval noktası
  function cylinder(w, h) {
    const v = y => h * (1 - (y < S.YM ? (y - S.Y0) / (S.YM - S.Y0) * S.VK : S.VK + (y - S.YM) / (S.Y1 - S.YM) * (1 - S.VK)));
    const ang = (x, z) => Math.atan2(-z, x) / Math.PI;
    return {
      cyl: true, w, h, v, pxm: d => w / Math.PI / d,
      poly(pts, cx, cz) { // köşeleri merkezin açısına göre sırala, dikişi aşmasın
        const c = ang(cx, cz), c0 = ((c % 1) + 1) % 1;
        return pts.map(([x, y, z]) => { let a = ang(x, z) - c; a -= Math.round(a / 2) * 2; return [(c0 + a) * w, v(S.EYE + y * S.R / Math.max(8, Math.hypot(x, z)))]; });
      },
    };
  }
  function floorDisc(w, h) {
    const H = S.EYE - S.Y0;
    return { cyl: false, w, h, pxm: () => H / -G * w / (2 * S.R), poly: pts => pts.map(([x, y, z]) => { const s = H / Math.max(12, -y); return [w / 2 + x * s * w / (2 * S.R), h / 2 - z * s * h / (2 * S.R)]; }) };
  }

  function paint(ctx, V) {
    const R = KG.rng(77), w = V.w;
    const col = (c, d, k) => { const f = 1 - Math.exp(-d / 3200); return 'rgb(' + c.map((v, i) => ((v * (k == null ? 1 : k)) * DIM * (1 - f) + HAZE[i] * 0.86 * f) | 0).join() + ')'; };
    const fill = (pts, cx, cz, style) => {
      const q = V.poly(pts, cx, cz); let a = 1e9, b = -1e9; for (const p of q) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
      ctx.fillStyle = style;
      for (const o of V.cyl ? [-w, 0, w] : [0]) { if (b + o < 0 || a + o > w) continue; ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0] + o, p[1]) : ctx.moveTo(p[0] + o, p[1])); ctx.closePath(); ctx.fill(); }
    };
    // Yerde dikdörtgen (kenarları bölünür: silindirde düz çizgi eğri görünür)
    const rect = (cx, cz, hx, hz, a, style, y) => {
      const p = [], n = Math.max(1, Math.min(10, Math.ceil(Math.max(hx, hz) / 10))), C = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
      for (let i = 0; i < 4; i++) for (let k = 0; k < n; k++) { const A = C[i], B = C[(i + 1) % 4], t = k / n, q = rot(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, a); p.push([cx + q[0], y == null ? G : y, cz + q[1]]); }
      fill(p, cx, cz, style);
    };
    const tree = (x, z, r, y) => {
      const d = Math.hypot(x, z), k = 0.75 + R() * 0.5, g = [70, 92, 52];
      const blob = (dx, up, rr, kk) => {
        const p = []; const n = d < 170 ? 14 : 8; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; V.cyl ? p.push([x - z / d * (dx + Math.cos(a) * rr), (y || G) + up + Math.sin(a) * rr, z + x / d * (dx + Math.cos(a) * rr)]) : p.push([x + dx + Math.cos(a) * rr, G + up, z + Math.sin(a) * rr]); }
        fill(p, x, z, col(g, d, kk));
      };
      blob(0, r * 0.9, r, k * 0.72); if (d < 650) blob(r * 0.25, r * 1.25, r * 0.6, k * 1.08);
    };
    const car = (x, z, a) => { const c = [[225, 225, 222], [60, 62, 66], [150, 152, 155], [150, 50, 44], [70, 92, 130]][R() * 5 | 0], d = Math.hypot(x, z); rect(x, z, 2.2, 0.95, a, col([40, 42, 42], d)); rect(x, z, 2.0, 0.85, a, col(c, d), G + 1.2); };

    // --- Bina: kutu + katlar. Biçimler: tuğla (beyaz kat bantlı), beyaz, gri panel
    const LOOKS = {
      brick: { wall: [122, 74, 62], band: [226, 224, 218], glass: [48, 50, 54], roof: [112, 112, 110] },
      white: { wall: [222, 219, 210], band: null, glass: [84, 92, 100], roof: [150, 148, 143] },
      panel: { wall: [176, 174, 168], band: null, glass: [92, 98, 104], roof: [140, 139, 135], patch: true },
      tower: { wall: [226, 224, 218], band: null, glass: [96, 104, 112], roof: [172, 104, 80], tile: true },
      house: { wall: [214, 202, 184], band: null, glass: [96, 98, 100], roof: [156, 98, 78] },
    };
    function box(cx, cz, hx, hz, a, h, look, y0) {
      const L = LOOKS[look], b = y0 == null ? G : y0, top = b + h, d = Math.hypot(cx, cz);
      const C = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(p => { const q = rot(p[0], p[1], a); return [cx + q[0], cz + q[1]]; });
      const floorPx = 3.1 * V.pxm(d) * 0.9, faces = [];
      for (let i = 0; i < 4; i++) {
        const A = C[i], B = C[(i + 1) % 4], nx = B[1] - A[1], nz = A[0] - B[0], l = Math.hypot(nx, nz), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
        if (nx * mx + nz * mz < 0) faces.push({ A, B, l, k: 0.86 + 0.2 * (nx * 0.8 - nz * 0.35) / l, d: Math.hypot(mx, mz) });
      }
      faces.sort((p, q) => q.d - p.d);
      for (const f of faces) {
        const at = (s, y) => [f.A[0] + (f.B[0] - f.A[0]) * s, y, f.A[1] + (f.B[1] - f.A[1]) * s];
        const part = (s0, s1, y0, y1, c, k) => fill([at(s0, y0), at(s1, y0), at(s1, y1), at(s0, y1)], cx, cz, col(c, d, f.k * (k || 1)));
        part(0, 1, b, top, L.wall);
        if (floorPx < 1.6) continue;
        const n = Math.max(1, Math.round(h / 3.1)), fh = h / n, m = Math.max(1, Math.round(f.l / 3.6));
        if (L.patch) for (let i = 0; i < n * m / 5; i++) { const c = R() * m | 0, r = R() * n | 0, u = R(); part(c / m, Math.min(1, (c + 1 + (R() * 2 | 0)) / m), b + r * fh, b + (r + 1) * fh, u < 0.08 ? [186, 104, 62] : u < 0.5 ? [138, 137, 134] : [204, 202, 196]); }
        for (let r = 0; r < n; r++) {
          const y = b + r * fh;
          if (L.band) {
            part(0.03, 0.97, y + fh * 0.3, y + fh * 0.88, L.glass);
            if (floorPx > 3) for (let c = 0; c < m; c++) if (R() < 0.42) part((c + 0.1) / m, (c + 0.75) / m, y + fh * 0.28, y + fh * 0.9, L.wall, 0.8 + R() * 0.35);
            part(0, 1, y, y + fh * 0.24, L.band);
          } else if (floorPx < 3.2) part(0.04, 0.96, y + fh * 0.36, y + fh * 0.74, L.glass, 1.45);
          else for (let c = 0; c < m; c++) { const g = R(); part((c + 0.24) / m, (c + 0.78) / m, y + fh * 0.32, y + fh * 0.84, L.glass, 0.7 + g * 0.6); }
        }
      }
      if (top < -1) {
        const lid = (k, c, kk) => fill(C.map(p => [cx + (p[0] - cx) * k, top, cz + (p[1] - cz) * k]), cx, cz, col(c, d, kk));
        lid(1, look === 'house' ? L.roof : [224, 222, 216], 1.02); if (L.tile) { lid(0.86, L.roof, 1); lid(0.42, [214, 210, 202], 1); } else if (look !== 'house') lid(1 - 1.4 / Math.min(hx, hz) * 0.7, L.roof, 1);
        if (look !== 'house' && !L.tile && d < 520 && h > 12) { // çatıda asansör kulesi ve küçük kutular
          const q = rot(hx * (R() - 0.5) * 0.7, 0, a); box(cx + q[0], cz + q[1], 2.4, 2, a, 2.8, 'white', top);
        }
      }
    }
    const shadow = (cx, cz, hx, hz, a, h) => { // güneş +x +z'den: gölge bize doğru uzar
      const s = Math.min(h, 40) * 0.8, d = Math.hypot(cx, cz); ctx.globalAlpha = 0.3;
      for (let i = 1; i <= 4; i++) rect(cx - 0.36 * s * i / 4, cz - 0.93 * s * i / 4, hx, hz, a, col([28, 34, 40], d)); ctx.globalAlpha = 1;
    };

    // --- Yer: çimen, sokak ızgarası, adalar
    const maxD = V.cyl ? 470 : 165, N = Math.ceil(maxD / PITCH) + 1, cells = [];
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
      const [x, z] = rot(i * PITCH, j * PITCH, TURN), d = Math.hypot(x, z), key = i > 0 || (i === 0 && j >= 0) ? [i, j] : [-i, -j];
      if (d < maxD) cells.push({ x, z, d, R: KG.rng(1000 + key[0] * 131 + key[1] * 17), flip: key[0] !== i || key[1] !== j, own: !i && !j, i, j });
    }
    if (V.cyl) cells.splice(0, cells.length, ...cells.filter(c => c.z > 0 || (c.z === 0 && c.x > 0) || c.own));
    for (const c of cells) rect(c.x, c.z, PITCH / 2 + 0.5, PITCH / 2 + 0.5, TURN, col([118, 119, 116], c.d));
    const side = PITCH / 2 - 5.5, objs = [];
    for (const c of cells) {
      const r = c.R, sg = c.flip ? -1 : 1, P = (u, v) => { const q = rot(u * sg, v * sg, TURN); return [c.x + q[0], c.z + q[1]]; }, o = (x, z, f) => objs.push({ d: Math.hypot(x, z), f });
      rect(c.x, c.z, side + 1.6, side + 1.6, TURN, col([172, 170, 162], c.d));
      const kind = r(), mood = r();
      rect(c.x, c.z, side, side, TURN, col(mood < 0.25 ? [158, 140, 98] : [104, 122, 74], c.d));
      // kaldırım ağaçları
      for (let k = 0; k < 26; k++) { const t = r() * 2 - 1, e = k % 4, q = e < 2 ? P(t * side, (e ? 1 : -1) * (side - 1.5)) : P((e === 2 ? 1 : -1) * (side - 1.5), t * side), s = 2 + r() * 1.6; o(q[0], q[1], () => tree(q[0], q[1], s)); }
      // yoldaki ve kaldırım kenarındaki arabalar
      for (let k = 0; k < 7; k++) { const t = r() * 2 - 1, q = k % 2 ? P(t * side, side + 3.2) : P(side + 3.2, t * side), a = TURN + (k % 2 ? 0 : Math.PI / 2); if (c.d < 330) o(q[0], q[1], () => car(q[0], q[1], a)); }
      if (c.own || kind < 0.16) { // bahçe: yürüyüş yolu, havuz ya da otopark
        const p = P(0, 0); rect(p[0], p[1], side, 1.6, TURN + 0.5, col([186, 180, 166], c.d)); rect(p[0], p[1], side * 0.9, 1.4, TURN - 0.9, col([186, 180, 166], c.d));
        const q = P(15, 12); rect(q[0], q[1], 10, 6, TURN, col([214, 210, 200], c.d)); rect(q[0], q[1], 8, 4, TURN, col([92, 178, 190], c.d));
        for (let k = 0; k < 30; k++) { const q = P((r() * 2 - 1) * side, (r() * 2 - 1) * side), s = 2 + r() * 2.4; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < (c.own ? 12 : 0)) continue; const pw = P(15, 12); if (Math.hypot(q[0] - pw[0], q[1] - pw[1]) < 14) continue; o(q[0], q[1], () => tree(q[0], q[1], s)); }
        continue;
      }
      if (kind < 0.3 && c.d < 420) { // otopark
        rect(c.x, c.z, side - 5, side - 6, TURN, col([104, 105, 104], c.d));
        for (let u = -20; u <= 20; u += 3) for (const v of [-17, -6, 5, 16]) if (r() < 0.62) { const q = P(u, v); o(q[0], q[1], () => car(q[0], q[1], TURN + Math.PI / 2)); }
        continue;
      }
      // Bloklar: yöne göre biçim değişir; yakındakiler bizden alçak
      const f = ((Math.atan2(-c.z, c.x) / Math.PI) % 1 + 1) % 1, slim = f < 0.24 || f > 0.8, look = slim ? 'tower' : (f > 0.3 && f < 0.62) ? (kind < 0.82 ? 'brick' : 'white') : (kind < 0.62 ? 'white' : kind < 0.85 ? 'panel' : 'brick');
      const far = c.d > 200, H = far && kind > 0.93 ? 92 : look === 'panel' ? 40 + r() * 16 : 17 + r() * (far ? 30 : 19), put = (u, v, hx, hz, h) => {
        const q = P(u, v); shadow(q[0], q[1], hx, hz, TURN, h); o(q[0], q[1], () => box(q[0], q[1], hx, hz, TURN, h, look));
      };
      if (slim) { // ince kuleler, aralarında bol ağaç
        const t = 38 + r() * (far ? 26 : 12); put(-13, -10, 7.5, 7.5, t); put(-4, -4, 5, 5, t * 0.93); if (r() < 0.75) { put(15, 13, 7.5, 7.5, t * (0.8 + r() * 0.3)); }
        for (let k = 0; k < 26; k++) { const q = P((r() * 2 - 1) * side, (r() * 2 - 1) * side), s = 2.2 + r() * 2.4; if ([[-13, -10], [-4, -4], [15, 13]].some(b => { const g = P(b[0], b[1]); return Math.hypot(q[0] - g[0], q[1] - g[1]) < 13; })) continue; o(q[0], q[1], () => tree(q[0], q[1], s)); }
      } else if (H > 80) put(0, 0, 11, 11, H);
      else if (look === 'brick') { put(-14, 4, 9, 13, H); put(8, -12, 13, 7.5, H * 0.72); put(15, 13, 8, 9, H * 0.5); }
      else if (r() < 0.5) { put(0, -14, 22, 7, H); put(0, 14, 22, 7, H * (0.7 + r() * 0.3)); } else { put(-14, 0, 7, 21, H); put(12, -11, 11, 7, H * 0.62); put(12, 13, 11, 7, H * 0.8); }
    }
    objs.sort((a, b) => b.d - a.d);
    return { R, col, fill, rect, tree, box, objs };
  }

  D.viewFloor = function (ctx, w, h) {
    ctx.fillStyle = '#4a4f3c'; ctx.fillRect(0, 0, w, h);
    paint(ctx, floorDisc(w, h)).objs.forEach(o => o.f());
  };

  D.view = function (ctx, w, h) {
    const V = cylinder(w, h), hz = V.v(S.EYE), R = KG.rng(42), at = d => V.v(S.EYE + G * S.R / d), css = (c, k) => 'rgb(' + c.map(v => v * (k || 1) | 0).join() + ')';
    // Gökyüzü: üstte gri-mavi, ufukta ılık açık; yumuşak bulut kümeleri
    let g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#44709f'); g.addColorStop(0.3, '#5f86ad'); g.addColorStop(0.7, '#93a8b8'); g.addColorStop(1, '#bdbab0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz + 2);
    const cloud = (x, y, rx, ry, c) => { for (const o of [-w, 0, w]) { ctx.save(); ctx.translate(x + o, y); ctx.scale(rx, ry); const q = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c + ')'); q.addColorStop(1, c.replace(/,[^,]*$/, ',0') + ')'); ctx.fillStyle = q; ctx.fillRect(-1, -1, 2, 2); ctx.restore(); } };
    for (let i = 0; i < 34; i++) { // küme: koyu taban, açık tepe
      const x = R() * w, y = hz * (0.12 + R() * 0.72), s = 0.5 + 0.9 * (1 - y / hz) + R() * 0.4;
      for (let k = 0; k < 9; k++) cloud(x + (R() - 0.5) * 260 * s, y + (R() - 0.5) * 26 * s, (50 + R() * 90) * s, (9 + R() * 15) * s, k < 4 ? 'rgba(112,124,138,.20' : 'rgba(214,217,216,.24');
    }
    // Uzak kıyı ve arkasındaki tepelerde uzak şehir
    const hill = x => 7 + 5 * Math.sin(x / w * Math.PI * 4 + 1) + 2.5 * Math.sin(x / w * Math.PI * 14);
    const band = (y0, y1, c) => { ctx.fillStyle = c; ctx.beginPath(); for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y0(x)); for (let x = w; x >= 0; x -= 8) ctx.lineTo(x, y1(x)); ctx.fill(); };
    for (let i = 0; i < 42; i++) { // ufuktaki silik kuleler
      const x = ((i % 6) * 0.17 + 0.05 + R() * 0.07) * w, bw = 2 + R() * 4, bh = 5 + R() * R() * 26, c = 148 + R() * 14; ctx.fillStyle = css([c, c + 6, c + 10]); ctx.fillRect(x % w, hz - hill(x) - bh, bw, bh + 8);
    }
    band(x => hz - hill(x), () => hz + 30, css([140, 147, 146]));
    for (let i = 0; i < 5200; i++) { // uzak mahalleler
      const x = R() * w, y = hz - hill(x) + 1 + R() * (hill(x) + 9), c = 128 + R() * 62; ctx.fillStyle = css([c + 4, c, c - 4]); ctx.fillRect(x, y, 1 + R() * 2.6, 1 + R() * 2.2);
    }
    // göl yalnızca salon penceresinin önünde (tuvalin ortası); yanlarda kıyılar birleşir
    const lake = x => { const f = x / w, t = Math.max(0, Math.min(1, (0.31 - Math.abs(f - 0.5)) / 0.1)); return t * t * (3 - 2 * t); };
    const sh0 = x => at(3000) + 1.5 * Math.sin(x / w * Math.PI * 6), sh1 = x => at(1900) + 1.6 * Math.sin(x / w * Math.PI * 8 + 2), sh2 = x => sh1(x) + lake(x) * (at(960) - at(1900)) + 3 * Math.sin(x / w * Math.PI * 4 + 0.6) + 1.5 * Math.sin(x / w * Math.PI * 18);
    band(sh0, x => sh1(x) + 2, css([142, 128, 102])); // tarlalar
    for (let i = 0; i < 16; i++) { const x = R() * w, l = 40 + R() * 150, y = sh0(x) + R() * 5; ctx.fillStyle = css([[158, 142, 108], [124, 126, 92], [112, 104, 88]][i % 3]); ctx.fillRect(x, y, l, 2 + R() * 2.5); }
    for (let i = 0; i < 700; i++) { const x = R() * w; if (Math.sin(x / w * Math.PI * 10) < -0.2) continue; ctx.fillStyle = css([74 + R() * 18, 88 + R() * 16, 76]); ctx.fillRect(x, sh1(x) - R() * 3, 3 + R() * 5, 2.4); }
    g = ctx.createLinearGradient(0, at(1900), 0, at(960)); g.addColorStop(0, '#a9b0ae'); g.addColorStop(0.5, '#8f9ca2'); g.addColorStop(1, '#75858d'); // göl
    band(sh1, x => sh2(x) + 3, g);
    for (let i = 0; i < 260; i++) { const x = R() * w, t = R(); if (lake(x) < 0.9) continue; ctx.fillStyle = `rgba(215,218,212,${0.05 + R() * 0.12})`; ctx.fillRect(x, sh1(x) + 1 + t * (sh2(x) - sh1(x) - 2), 14 + R() * 60, 0.8); }

    // Beri kıyı: çayır, orman, kasaba evleri; sonra bloklar
    band(sh2, () => h, css([88, 94, 66], 0.92));
    for (const [d0, d1, n] of [[2100, 5000, 2600], [1300, 2100, 1700], [900, 1300, 900]]) for (let i = 0; i < n; i++) { // gölsüz yanlarda ufka kadar mahalleler
      const x = R() * w; if (lake(x) > 0.05 + R() * 0.3) continue;
      const d = d1 - (d1 - d0) * i / n, tall = R() < 0.3, bh = (tall ? 34 + R() * 24 : 9 + R() * 12) * S.R / d * (h * S.VK / (S.YM - S.Y0)), bw = (tall ? 14 : 12 + R() * 12) * w / Math.PI / d, y = at(d), k = 0.62 + 0.12 * R(), f = 1 - Math.exp(-d / 3200), c = (a, j) => (a * k * (1 - f) + HAZE[j] * 0.84 * f) | 0;
      if (R() < 0.35) { ctx.fillStyle = `rgb(${c(70, 0)},${c(88, 1)},${c(58, 2)})`; ctx.fillRect(x - bw, y - bh * 0.25, bw * 2.4, bh * 0.3); continue; }
      ctx.fillStyle = `rgb(${c(226, 0)},${c(222, 1)},${c(214, 2)})`; ctx.fillRect(x, y - bh, bw, bh); ctx.fillStyle = `rgb(${c(150, 0)},${c(150, 1)},${c(152, 2)})`; ctx.fillRect(x + bw * 0.62, y - bh, bw * 0.38, bh);
      if (!tall || R() < 0.4) { ctx.fillStyle = `rgb(${c(176, 0)},${c(108, 1)},${c(84, 2)})`; ctx.fillRect(x, y - bh, bw, Math.max(1, bh * 0.16)); }
    }
    const P = paint(ctx, V); // sokak ızgarasını da çizer
    const objs = P.objs, wood = (f, d) => Math.sin(f * Math.PI * 6 + d / 160) + Math.sin(f * Math.PI * 14 + 2) * 0.5;
    const spot = (f, d) => { const a = -(f + 0) * Math.PI; return [Math.cos(a + Math.PI) * d * -1, Math.sin(a + Math.PI) * d]; };
    for (let i = 0; i < 26; i++) { const f = R(), d = 480 + R() * 420, [x, z] = spot(f, d); if (z > 0) P.rect(x, z, 30 + R() * 40, 14 + R() * 26, R() * 3, P.col([[156, 140, 100], [112, 122, 80], [138, 126, 92]][i % 3], d)); }
    for (let i = 0; i < 3400; i++) { const f = R(), d = 455 + Math.sqrt(R()) * 520; if (wood(f, d) < -0.15) continue; const [x, z] = spot(f, d), s = 4 + R() * 4; objs.push({ d, f: () => P.tree(x, z, s) }); }
    for (let i = 0; i < 520; i++) { const f = R(), d = 470 + R() * 400; if (wood(f, d) > -0.25) continue; const [x, z] = spot(f, d), s = 5 + R() * 4, a = R() * 3, q = R(); objs.push({ d, f: () => P.box(x, z, s, s * 0.8, a, 6 + q * 9, q < 0.7 ? 'house' : 'white') }); }
    objs.sort((a, b) => b.d - a.d).forEach(o => o.f());
    // pus: ufka yakın yerler solar
    g = ctx.createLinearGradient(0, hz - 26, 0, at(420)); g.addColorStop(0, 'rgba(196,200,196,0)'); g.addColorStop(0.3, 'rgba(196,200,196,.3)'); g.addColorStop(1, 'rgba(196,200,196,0)');
    ctx.fillStyle = g; ctx.fillRect(0, hz - 26, w, at(420) - hz + 26);
  };
})();
