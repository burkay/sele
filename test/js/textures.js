// Prosedürel (kodla çizilen) dokular. Hiç resim dosyası yüklemiyoruz:
// sayfa hafif kalsın ve telefonda hızlı açılsın diye.
(function () {
  const KG = window.KG = window.KG || {};

  // Tohumlu rastgele sayı üreteci (her açılışta aynı desen çıksın)
  KG.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  KG.canvasTex = function (scene, name, w, h, draw, opt) {
    opt = opt || {};
    const t = new BABYLON.DynamicTexture(name, { width: w, height: h }, scene, opt.mips !== false);
    const ctx = t.getContext();
    draw(ctx, w, h);
    t.update(true);
    t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    if (opt.alpha) t.hasAlpha = true;
    t.anisotropicFilteringLevel = opt.aniso || 4;
    return t;
  };

  // Yükseklik çiziminden normal haritası üretir (kürk/saç telleri ışığı tel tel kırsın diye).
  KG.normalTex = function (scene, name, w, h, drawHeight, strength) {
    const t = new BABYLON.DynamicTexture(name, { width: w, height: h }, scene, true);
    const ctx = t.getContext();
    drawHeight(ctx, w, h);
    const src = ctx.getImageData(0, 0, w, h).data, out = ctx.createImageData(w, h), d = out.data;
    const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
    t.update(true);
    t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    t.anisotropicFilteringLevel = 4;
    return t;
  };

  const D = KG.draw = {};

  // ---------- Sele (siyah kedi) dokuları ----------
  // Tel tel kürk yüksekliği: dikey (v yönünde) ince çizgiler; normal haritasına çevrilir.
  D.furStrands = function (ctx, w, h) {
    const R = KG.rng(21);
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 28; i++) {
      const x = R() * w, y = R() * h, len = 8 + R() * 30, g = 60 + R() * 150 | 0, dx = (R() - 0.5) * 4;
      ctx.strokeStyle = `rgba(${g},${g},${g},0.5)`; ctx.lineWidth = 0.8 + R() * 0.8;
      for (const oy of [0, -h, h]) { ctx.beginPath(); ctx.moveTo(x, y + oy); ctx.lineTo(x + dx, y + oy + len); ctx.stroke(); }
    }
  };
  // Kürkün parıltı haritası: parıltı düz bir leke değil, tel tel ve öbek öbek olsun (yoksa kürk plastik gibi durur). lv: ortalama parlaklık 0..1
  D.furGloss = function (ctx, w, h, lv) {
    const R = KG.rng(77), c = v => Math.min(255, v * lv * 255) | 0;
    ctx.fillStyle = `rgb(${c(0.6)},${c(0.6)},${c(0.62)})`; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 22; i++) {
      const x = R() * w, y = R() * h, len = 10 + R() * 26, g = c(R() < 0.55 ? 0.15 + R() * 0.4 : 1.2 + R() * 1.6), dx = (R() - 0.5) * 5;
      ctx.strokeStyle = `rgba(${g},${g},${g},0.6)`; ctx.lineWidth = 0.7 + R() * 0.9;
      for (const oy of [0, -h, h]) { ctx.beginPath(); ctx.moveTo(x, y + oy); ctx.lineTo(x + dx, y + oy + len); ctx.stroke(); }
    }
  };
  // Siyah kürk: tam siyah değil; kahve-siyah zemin, tel tel açık/koyu kıllar, güneşte kızıla çalan lekeler.
  function coatBase(ctx, w, h, seed, whites) {
    const R = KG.rng(seed);
    ctx.fillStyle = '#1c1512'; ctx.fillRect(0, 0, w, h); // sıcak kahve-siyah: güneş vurunca kızıla çalar
    for (let i = 0; i < 14; i++) {
      const x = R() * w, y = R() * h, r = w * (0.12 + R() * 0.2), g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, R() < 0.65 ? 'rgba(66,38,20,0.22)' : 'rgba(0,0,0,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < w * h / 16; i++) {
      const x = R() * w, y = R() * h, len = 5 + R() * 16, k = R();
      ctx.strokeStyle = k < 0.45 ? 'rgba(0,0,0,0.3)' : k < 0.9 ? 'rgba(92,82,78,0.1)' : 'rgba(150,140,132,0.07)'; // hafif: kürk "karlı" görünmesin
      ctx.lineWidth = 0.7 + R() * 0.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 2, y + len); ctx.stroke();
    }
    for (let i = 0; i < (whites ? w * h / 16000 : 0); i++) { // tek tük beyaz kıl: yalnızca gövdede
      const x = R() * w, y = R() * h;
      ctx.strokeStyle = `rgba(215,210,200,${0.3 + R() * 0.35})`; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 4, y + 12 + R() * 22); ctx.stroke();
    }
    return R;
  }
  // Kürk katmanları için alfa: her tel rastgele yükseklikte (alfa = telin boyu). Katman yükseldikçe
  // daha az tel kalır. Yalnızca katman dokusunda kullanılır (alfa 0 pikselin rengi kaybolur).
  D.furAlpha = function (ctx, w, h, seed) {
    const R = KG.rng(seed), img = ctx.getImageData(0, 0, w, h), d = img.data, a = new Uint8Array(w * h);
    for (let i = 0; i < w * h * 0.5; i++) {
      const x = R() * w | 0, y = R() * h | 0, v = 70 + R() * 185 | 0, len = 1 + (R() * 3 | 0);
      for (let k = 0; k < len; k++) { const j = ((y + k) % h) * w + x; if (a[j] < v) a[j] = v; }
    }
    for (let i = 0; i < w * h; i++) d[i * 4 + 3] = a[i];
    ctx.putImageData(img, 0, 0);
  };
  // Gövde: göğüste küçük beyaz tutam (u = 0.5 karın/göğüs çizgisi, v ≈ 0.82 boyun altı)
  D.furCoat = function (ctx, w, h) {
    const R = coatBase(ctx, w, h, 31, true), cx = 0.5 * w, cy = (1 - 0.82) * h;
    const hair = (x, y, al, len) => {
      ctx.strokeStyle = `rgba(${228 + R() * 22 | 0},${224 + R() * 22 | 0},${214 + R() * 22 | 0},${al})`;
      ctx.lineWidth = 0.8 + R();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 4, y + len); ctx.stroke();
    };
    // yumuşak taban: teller tek tek seçilmesin, tutam bir bütün olarak okunsun
    ctx.save(); ctx.translate(cx, cy + h * 0.006); ctx.scale(w * 0.05, h * 0.03);
    const tg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); tg.addColorStop(0, 'rgba(214,210,200,0.5)'); tg.addColorStop(0.55, 'rgba(190,186,178,0.22)'); tg.addColorStop(1, 'rgba(170,166,160,0)');
    ctx.fillStyle = tg; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    // çekirdek: yatay hilal (ortada kalın, uçlara doğru incelen)
    for (let i = 0; i < 150; i++) {
      const u = (R() * 2 - 1), x = cx + u * w * 0.04, t = 1 - u * u, y = cy + (R() - 0.5) * h * 0.034 * t - h * 0.004 * t;
      hair(x, y, 0.3 + 0.5 * t * R(), 4 + R() * 8 * t);
    }
    // dağınık uzun beyaz kıllar: tutamın çevresinde ve altında (göğse doğru)
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2, rr = 0.5 + R() * 0.8;
      hair(cx + Math.cos(a) * rr * w * 0.05, cy + Math.abs(Math.sin(a)) * rr * h * 0.045, 0.14 + R() * 0.22, 7 + R() * 12);
    }
  };
  // Kafa: burun ön kutupta (v = 1, tuvalin üstü), teller burundan geriye akar.
  // Ağız çevresi hafif gri, gözle kulak arasında seyrek tüylü açık bölgeler.
  D.furHead = function (ctx, w, h) {
    coatBase(ctx, w, h, 32);
    // Alında çok hafif "hayalet" çizgiler (siyah kedilerde güneşte beliren tekir izi): gözlerin arasından tepeye
    for (const dx of [-0.034, -0.012, 0.012, 0.034]) {
      const x = (0.5 + dx) * w, g0 = ctx.createLinearGradient(0, 0.2 * h, 0, 0.42 * h);
      g0.addColorStop(0, 'rgba(78,62,52,0)'); g0.addColorStop(0.4, 'rgba(78,62,52,0.2)'); g0.addColorStop(1, 'rgba(78,62,52,0)');
      ctx.fillStyle = g0; ctx.fillRect(x - w * 0.005, 0.2 * h, w * 0.01, 0.22 * h);
    }
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.2);
    g.addColorStop(0, 'rgba(96,88,86,0.3)'); g.addColorStop(1, 'rgba(96,88,86,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h * 0.2);
    for (const s of [-1, 1]) {
      const x = (0.5 + s * 0.115) * w, y = 0.3 * h, gg = ctx.createRadialGradient(x, y, 0, x, y, w * 0.07);
      gg.addColorStop(0, 'rgba(86,72,66,0.34)'); gg.addColorStop(1, 'rgba(86,72,66,0)');
      ctx.save(); ctx.translate(x, y); ctx.scale(0.6, 1.5); ctx.translate(-x, -y);
      ctx.fillStyle = gg; ctx.fillRect(x - w * 0.1, y - w * 0.1, w * 0.2, w * 0.2); ctx.restore();
    }
  };
  // Göz: altın-amber iris (kenarda koyu halka), orta genişlikte dikey göz bebeği, ışık noktası.
  // Görünen kısım dokunun ~%85'i; dışı göz kapağının altında kalır.
  D.seleEye = function (ctx, w, h) {
    const cx = w / 2, cy = h / 2, r = w / 2, R = KG.rng(12);
    ctx.fillStyle = '#070505'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 0.9);
    g.addColorStop(0, '#e9dc6c'); g.addColorStop(0.3, '#efd24c'); g.addColorStop(0.62, '#e6b632'); g.addColorStop(0.82, '#c0851c'); g.addColorStop(0.9, '#4a2c08'); g.addColorStop(1, '#070505');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 160; i++) {
      const a = R() * Math.PI * 2, r0 = r * (0.2 + R() * 0.2), r1 = r * (0.5 + R() * 0.3);
      ctx.strokeStyle = R() < 0.5 ? 'rgba(130,78,12,0.22)' : 'rgba(255,238,150,0.22)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke();
    }
    // Göz bebeği ayrı bir parça (cat.js): ışığa ve heyecana göre daralıp genişler.
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(cx - r * 0.34, cy - r * 0.4, r * 0.085, r * 0.06, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(cx + r * 0.22, cy + r * 0.3, r * 0.05, 0, Math.PI * 2); ctx.fill();
  };
  // Kulak içi: kenarda siyah kürk, ortada pembemsi-kahve deri, iç kenardan çıkan açık renkli kıllar.
  // u = 0 iç kenar (kafanın ortasına bakan), v = 0 taban, v = 1 uç.
  D.earInner = function (ctx, w, h) {
    const R = KG.rng(14);
    ctx.fillStyle = '#141010'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.62, 0, w * 0.5, h * 0.62, w * 0.5);
    g.addColorStop(0, '#80595a'); g.addColorStop(0.55, '#5c3d3c'); g.addColorStop(1, 'rgba(20,16,16,0)');
    ctx.save(); ctx.translate(w * 0.5, h * 0.62); ctx.scale(0.74, 1.25); ctx.translate(-w * 0.5, -h * 0.62);
    ctx.fillStyle = g; ctx.fillRect(-w, -h, w * 3, h * 3); ctx.restore();
    const g2 = ctx.createRadialGradient(w * 0.5, h * 0.95, 0, w * 0.5, h * 0.95, w * 0.42);
    g2.addColorStop(0, 'rgba(8,5,5,0.95)'); g2.addColorStop(1, 'rgba(8,5,5,0)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const y0 = h * (0.45 + R() * 0.5), len = w * (0.25 + R() * 0.4);
      ctx.strokeStyle = `rgba(205,198,190,${0.12 + R() * 0.2})`; ctx.lineWidth = 0.8 + R() * 0.7;
      ctx.beginPath(); ctx.moveTo(w * 0.08, y0); ctx.quadraticCurveTo(w * 0.08 + len * 0.5, y0 - h * 0.1, w * 0.08 + len, y0 - h * (0.12 + R() * 0.15)); ctx.stroke();
    }
  };

  // Açık meşe parke
  D.wood = function (ctx, w, h) {
    const R = KG.rng(11), rows = 8, rh = h / rows;
    ctx.fillStyle = '#cfae84'; ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r++) {
      let x = -R() * w * 0.6;
      while (x < w) {
        const len = w * (0.45 + R() * 0.5), k = R() * 22 - 11;
        ctx.fillStyle = `rgb(${206 + k | 0},${172 + k * 0.9 | 0},${134 + k * 0.7 | 0})`;
        ctx.fillRect(x, r * rh, len, rh);
        for (let g = 0; g < 18; g++) {
          const y0 = r * rh + 2 + R() * (rh - 4), ph = R() * 6, amp = R() * 2.5;
          ctx.strokeStyle = `rgba(${120 + R() * 30 | 0},${85 + R() * 20 | 0},55,${0.04 + R() * 0.09})`;
          ctx.lineWidth = 0.5 + R() * 1.5;
          ctx.beginPath(); ctx.moveTo(x, y0);
          for (let s = 1; s <= 10; s++) ctx.lineTo(x + len * s / 10, y0 + Math.sin(ph + s * 0.7) * amp);
          ctx.stroke();
        }
        if (R() < 0.5) {
          ctx.fillStyle = 'rgba(120,85,50,0.16)';
          ctx.beginPath(); ctx.ellipse(x + R() * len, r * rh + R() * rh, 6 + R() * 8, 2 + R() * 2, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = 'rgba(95,70,45,0.45)'; ctx.fillRect(x, r * rh, 2, rh);
        x += len;
      }
      ctx.fillStyle = 'rgba(95,70,45,0.5)'; ctx.fillRect(0, r * rh, w, 1.5);
    }
  };

  // Gri tonlu kumaş dokusu (renk malzemede verilir)
  D.fabric = function (ctx, w, h) {
    const img = ctx.createImageData(w, h), R = KG.rng(3);
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = (i / w) | 0;
      const v = Math.min(255, 228 + R() * 27 - (x % 4 === 0 ? 7 : 0) - (y % 4 === 0 ? 7 : 0));
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  };

  // Örgü (battaniye, halı)
  D.knit = function (ctx, w, h) {
    const R = KG.rng(8);
    ctx.fillStyle = '#e6e6e6'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) {
      const v = 212 + R() * 40 | 0;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath(); ctx.ellipse(x + 3, y + 3, 2.6, 3.2, ((x / 6 + y / 6) % 2 ? 0.5 : -0.5), 0, Math.PI * 2); ctx.fill();
    }
  };

  // Perde kıvrımları (her parçada 2 kıvrım)
  D.folds = function (ctx, w, h) {
    for (let x = 0; x < w; x++) {
      const t = x / w;
      const v = 0.7 + 0.3 * Math.pow(Math.sin(t * Math.PI * 2), 2);
      const c = 255 * v | 0;
      ctx.fillStyle = `rgb(${c},${c},${c})`; ctx.fillRect(x, 0, 1, h);
    }
  };

  // Zebra stor perde: opak ve tül bantlar
  D.zebra = function (ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    const n = 12, band = h / n;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(240,233,220,0.97)' : 'rgba(246,242,234,0.38)';
      ctx.fillRect(0, i * band, w, band);
    }
  };

  // Pencere manzarası: bulutlu gökyüzü, uzakta su ve şehir, yakında yüksek bloklar
  D.view = function (ctx, w, h) {
    const R = KG.rng(42), hz = Math.round(h * 0.572);
    let g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#a9b3ba'); g.addColorStop(0.65, '#d0d5d7'); g.addColorStop(1, '#e2e4e1');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz + 2);
    for (let i = 0; i < 60; i++) {
      const x = R() * w, y = hz * (0.25 + R() * 0.7), rx = 60 + R() * 260, ry = 4 + R() * 14;
      ctx.fillStyle = `rgba(255,255,255,${0.04 + R() * 0.07})`;
      for (const o of [-w, 0, w]) { ctx.beginPath(); ctx.ellipse(x + o, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    // uzak tepeler
    ctx.fillStyle = '#a7b0b3'; ctx.beginPath(); ctx.moveTo(0, hz);
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, hz - 6 - 8 * Math.abs(Math.sin(x / w * Math.PI * 6)) - 4 * Math.sin(x / w * Math.PI * 22));
    ctx.lineTo(w, hz + 4); ctx.lineTo(0, hz + 4); ctx.fill();
    // uzak siluet
    for (let i = 0; i < 260; i++) {
      const x = R() * w, bw = 2 + R() * 7, tall = R() < 0.12, bh = tall ? 14 + R() * 34 : 3 + R() * 10;
      const c = 150 + R() * 25 | 0;
      ctx.fillStyle = `rgb(${c - 8},${c},${c + 6})`; ctx.fillRect(x, hz - bh - 5, bw, bh + 6);
    }
    // su
    const w0 = hz + 1, w1 = hz + Math.round(h * 0.045);
    g = ctx.createLinearGradient(0, w0, 0, w1); g.addColorStop(0, '#b9c4c5'); g.addColorStop(1, '#9fb0b3');
    ctx.fillStyle = g; ctx.fillRect(0, w0, w, w1 - w0);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 120; i++) ctx.fillRect(R() * w, w0 + R() * (w1 - w0), 10 + R() * 40, 1);
    // yakın şehir (yukarıdan aşağı: uzaktan yakına)
    ctx.fillStyle = '#8d978b'; ctx.fillRect(0, w1, w, h - w1);
    let y = w1 + 2;
    while (y < h) {
      const t = (y - w1) / (h - w1), size = 3 + t * t * 90;
      let x = -R() * size * 2;
      while (x < w) {
        const bw = size * (0.7 + R() * 1.3), bh = size * (0.6 + R() * 1.4), pick = R();
        let col;
        if (pick < 0.16) col = `rgb(${80 + R() * 30 | 0},${110 + R() * 30 | 0},${70 + R() * 20 | 0})`;
        else if (pick < 0.62) { const c = 200 + R() * 35 | 0; col = `rgb(${c},${c - 6},${c - 16})`; }
        else if (pick < 0.8) { const c = 150 + R() * 40 | 0; col = `rgb(${c},${c + 2},${c + 6})`; }
        else col = `rgb(${170 + R() * 30 | 0},${120 + R() * 20 | 0},${100 + R() * 20 | 0})`;
        ctx.fillStyle = col; ctx.fillRect(x, y - bh * 0.5, bw, bh);
        if (pick >= 0.16) {
          if (size > 10) {
            ctx.fillStyle = 'rgba(40,50,60,0.28)';
            const rows = Math.floor(bh / (size * 0.18)), cols = Math.floor(bw / (size * 0.2));
            for (let r = 0; r < rows; r++) for (let c2 = 0; c2 < cols; c2++)
              ctx.fillRect(x + c2 * size * 0.2 + size * 0.05, y - bh * 0.5 + r * size * 0.18 + size * 0.05, size * 0.1, size * 0.08);
          }
          ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(x + bw * 0.7, y - bh * 0.5, bw * 0.3, bh);
        }
        x += bw + R() * size * 0.4;
      }
      y += Math.max(2, size * 0.42);
    }
    // yakındaki yüksek bloklar
    for (let i = 0; i < 7; i++) {
      const x = R() * w, bw = 50 + R() * 90, top = hz - 40 - R() * 130, c = 205 + R() * 25 | 0;
      ctx.fillStyle = `rgb(${c},${c - 4},${c - 10})`; ctx.fillRect(x, top, bw, h - top);
      ctx.fillStyle = 'rgba(60,70,80,0.25)';
      for (let yy = top + 6; yy < h; yy += 14) for (let xx = x + 5; xx < x + bw - 8; xx += 13) ctx.fillRect(xx, yy, 7, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(x + bw * 0.65, top, bw * 0.35, h - top);
    }
    // pus
    g = ctx.createLinearGradient(0, hz - 60, 0, h);
    g.addColorStop(0, 'rgba(225,228,226,0.55)'); g.addColorStop(0.35, 'rgba(225,228,226,0.25)'); g.addColorStop(1, 'rgba(225,228,226,0.05)');
    ctx.fillStyle = g; ctx.fillRect(0, hz - 60, w, h - hz + 60);
  };

  // Duvar tabloları (palmiye, agav, deniz)
  D.palm = function (ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#bcd3db'); g.addColorStop(1, '#eef1ec');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const R = KG.rng(9);
    [[0.25, 0.30], [0.48, 0.18], [0.62, 0.36], [0.8, 0.28]].forEach(([px, py], i) => {
      const bx = w * (px + (R() - 0.5) * 0.1), tx = w * px + (R() - 0.5) * 40, ty = h * py;
      ctx.strokeStyle = '#4f5d59'; ctx.lineWidth = 4 - i * 0.4;
      ctx.beginPath(); ctx.moveTo(bx, h); ctx.quadraticCurveTo(bx + (tx - bx) * 0.2 + 15, h * 0.6, tx, ty); ctx.stroke();
      for (let f = 0; f < 10; f++) {
        const a = (f / 10) * Math.PI * 2 + R() * 0.3, L = 40 + R() * 25;
        const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.45 + L * 0.35;
        ctx.strokeStyle = '#3e5550'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty - 12 + Math.sin(a) * L * 0.2, ex, ey); ctx.stroke();
        ctx.lineWidth = 1;
        for (let k = 1; k < 8; k++) {
          const s = k / 8, qx = tx + (ex - tx) * s, qy = ty + (ey - ty) * s - 8 * Math.sin(s * Math.PI);
          ctx.beginPath();
          ctx.moveTo(qx, qy); ctx.lineTo(qx + Math.cos(a + 1.3) * 9 * (1 - s * 0.5), qy + 10 * (1 - s * 0.4));
          ctx.moveTo(qx, qy); ctx.lineTo(qx + Math.cos(a - 1.3) * 9 * (1 - s * 0.5), qy + 10 * (1 - s * 0.4));
          ctx.stroke();
        }
      }
    });
  };

  D.agave = function (ctx, w, h) {
    ctx.fillStyle = '#eef0ea'; ctx.fillRect(0, 0, w, h);
    const R = KG.rng(21), bx = w * 0.5, by = h * 0.98;
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI * (0.08 + 0.84 * R()), L = h * (0.35 + R() * 0.5), bw = w * (0.03 + R() * 0.03);
      const tx = bx + Math.cos(a) * L, ty = by + Math.sin(a) * L, nx = -Math.sin(a), ny = Math.cos(a);
      const mx = bx + Math.cos(a) * L * 0.5, my = by + Math.sin(a) * L * 0.5;
      ctx.fillStyle = R() < 0.5 ? '#7aa39c' : '#5d8a84';
      ctx.beginPath(); ctx.moveTo(bx + nx * bw, by + ny * bw);
      ctx.quadraticCurveTo(mx + nx * bw * 1.4, my + ny * bw * 1.4, tx, ty);
      ctx.quadraticCurveTo(mx - nx * bw * 1.4, my - ny * bw * 1.4, bx - nx * bw, by - ny * bw); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
    }
  };

  D.sea = function (ctx, w, h) {
    const hz = h * 0.42, sh = h * 0.78;
    let g = ctx.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#cddbe1'); g.addColorStop(1, '#eef1f0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hz);
    g = ctx.createLinearGradient(0, hz, 0, sh); g.addColorStop(0, '#7e9fae'); g.addColorStop(1, '#a8c3c8');
    ctx.fillStyle = g; ctx.fillRect(0, hz, w, sh - hz);
    const R = KG.rng(4); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    for (let i = 0; i < 40; i++) { const y = hz + R() * (sh - hz), x = R() * w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10 + R() * 30, y); ctx.stroke(); }
    ctx.fillStyle = '#ece5d6'; ctx.fillRect(0, sh, w, h - sh);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.moveTo(0, sh);
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, sh + 3 + Math.sin(x * 0.08) * 3);
    ctx.lineTo(w, sh); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(w * 0.62, hz + 18, 14, 4);
    ctx.fillStyle = '#d9543f'; ctx.fillRect(w * 0.62 + 3, hz + 13, 5, 5);
  };

  // Hasır duvar tabağı
  D.wicker = function (ctx, w, h) {
    const cx = w / 2, cy = h / 2;
    ctx.fillStyle = '#c9a46e'; ctx.beginPath(); ctx.arc(cx, cy, w / 2, 0, Math.PI * 2); ctx.fill();
    for (let r = 4; r < w / 2; r += 5) {
      ctx.strokeStyle = (r / 5) % 2 ? 'rgba(120,85,45,0.45)' : 'rgba(240,215,170,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#c44f3a';
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 12, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#e7b840'; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
  };




  // Kedinin altındaki yumuşak gölge
  D.blob = function (ctx, w, h) {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.55, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  };

  // ---------- Başak dokuları ----------
  const SKIN = '#f6d9c8';
  function skinBase(ctx, w, h, seed) {
    const R = KG.rng(seed);
    ctx.fillStyle = SKIN; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 60; i++) {
      ctx.fillStyle = R() < 0.5 ? 'rgba(200,140,120,0.05)' : 'rgba(255,235,220,0.06)';
      ctx.fillRect(R() * w, R() * h, 2, 2);
    }
    return R;
  }
  // Gövde: u = 0.5 ön orta, v: 0 kalça altı .. 1 boyun üstü (s = -0.07 .. 0.62 omurga boyunca).
  // Şeftali rengi askılı atlet (oval yaka), siyah şort.
  D.basakTorso = function (ctx, w, h) {
    const R = skinBase(ctx, w, h, 41), S0 = -0.07, S1 = 0.62, Y = s => (1 - (s - S0) / (S1 - S0)) * h;
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // köprücük kemiği ve göğüs arası gölgeleri
    for (const sg of [-1, 1]) {
      const g = ctx.createLinearGradient(0, Y(0.47), 0, Y(0.44));
      g.addColorStop(0, 'rgba(170,110,90,0)'); g.addColorStop(0.5, 'rgba(170,110,90,0.22)'); g.addColorStop(1, 'rgba(170,110,90,0)');
      ctx.fillStyle = g; ctx.fillRect((0.5 + sg * 0.015) * w + (sg < 0 ? -0.1 * w : 0), Y(0.47), 0.1 * w, Y(0.44) - Y(0.47));
    }
    const cg = ctx.createRadialGradient(0.5 * w, Y(0.37), 0, 0.5 * w, Y(0.37), 0.035 * w);
    cg.addColorStop(0, 'rgba(160,100,85,0.35)'); cg.addColorStop(1, 'rgba(160,100,85,0)');
    ctx.fillStyle = cg; ctx.fillRect(0.4 * w, Y(0.45), 0.2 * w, Y(0.3) - Y(0.45));
    // atlet: üst kenarı ön ortaya uzaklığa göre değişir (yaka, askı, kol oyuğu)
    for (let x = 0; x < w; x++) {
      const u = x / w, du = Math.abs(u - 0.5), back = du > 0.25, d = back ? 0.5 - du : du;
      let top = (back ? 0.42 : 0.36 + 0.075 * Math.min(1, d / 0.075)); // V yaka
      top = top + (0.48 - top) * sm(0.074, 0.084, d);   // ince askı
      top = top + (0.345 - top) * sm(0.1, 0.12, d);     // kol oyuğu
      const y0 = Y(top), y1 = Y(0.085), k = R();
      const sh = 1 - 0.1 * sm(0.1, 0.24, d) - (back ? 0.06 : 0);
      ctx.fillStyle = `rgb(${250 * sh | 0},${198 * sh + k * 4 | 0},${176 * sh + k * 4 | 0})`; // malzemenin sıcak ten tonu üstüne biner: doku biraz açık tutulur
      ctx.fillRect(x, y0, 1, y1 - y0);
      ctx.fillStyle = 'rgba(255,225,205,0.5)'; ctx.fillRect(x, y0, 1, 2);
    }
    // göğüs altı gölgesi (form versin)
    const bg = ctx.createLinearGradient(0, Y(0.33), 0, Y(0.27));
    bg.addColorStop(0, 'rgba(150,80,60,0)'); bg.addColorStop(0.45, 'rgba(150,80,60,0.28)'); bg.addColorStop(1, 'rgba(150,80,60,0)');
    ctx.fillStyle = bg; ctx.fillRect(0.3 * w, Y(0.33), 0.4 * w, Y(0.27) - Y(0.33));
    // şort ve bel lastiği
    ctx.fillStyle = '#232327'; ctx.fillRect(0, Y(0.1), w, h - Y(0.1));
    ctx.fillStyle = '#34343a'; ctx.fillRect(0, Y(0.1), w, 5);
  };
  // Yüz: u = 0.5 ön orta, v = 0.5 ekvator. Kaşlar, dudaklar, allık, çiller.
  // wow: şaşkın yüz (kaşlar kalkık, ağız hafif açık)
  D.basakFaceWow = (ctx, w, h) => D.basakFace(ctx, w, h, true);
  D.basakFace = function (ctx, w, h, wow) {
    const R = skinBase(ctx, w, h, 42);
    const X = lon => (0.5 + lon / (2 * Math.PI)) * w, Y = lat => (0.5 - lat / Math.PI) * h;
    const soft = (lon, lat, rx, ry, rgb, al) => {
      ctx.save(); ctx.translate(X(lon), Y(lat)); ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${al})`); g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    };
    for (const s of [-1, 1]) {
      soft(s * 0.52, -0.2, 46, 34, '228,128,118', 0.3);      // allık
      soft(s * 0.36, 0.06, 34, 18, '150,100,90', 0.22);      // göz çevresi gölgesi
      soft(s * 0.085, -0.255, 7, 5, '90,45,40', 0.6);        // burun delikleri
      // kaş: içte kalın, dışa doğru incelen yay
      ctx.strokeStyle = 'rgba(42,28,22,0.94)'; ctx.lineCap = 'round';
      for (let k = 0; k < 14; k++) {
        const t0 = k / 14, t1 = (k + 1) / 14, lon = t => s * (0.15 + 0.4 * t), lat = t => 0.262 + 0.085 * Math.sin(t * 2.3) - 0.04 * t + (wow ? 0.105 - 0.03 * t + 0.03 * Math.sin(t * 2.6) : 0);
        ctx.lineWidth = 12.5 - 8 * t0;
        ctx.beginPath(); ctx.moveTo(X(lon(t0)), Y(lat(t0))); ctx.lineTo(X(lon(t1)), Y(lat(t1))); ctx.stroke();
      }
    }
    soft(0, -0.31, 26, 9, '150,95,85', 0.25);                 // burun altı gölgesi
    for (let i = 0; i < 90; i++) {                             // çiller
      const lon = (R() - 0.5) * 1.1, lat = -0.3 + R() * 0.4;
      ctx.fillStyle = `rgba(170,105,75,${0.12 + R() * 0.2})`; ctx.beginPath(); ctx.arc(X(lon), Y(lat), 0.8 + R() * 1.2, 0, 7); ctx.fill();
    }
    // dudaklar: üstte yay, altta dolgun; köşeler hafif yukarıda
    const mx = X(0), my = Y(-0.47), mw = 38;
    if (wow) { // "aa!": dudakların arasında küçük oval açıklık
      const oval = (rx, ry, dy, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(mx, my + dy, rx, ry, 0, 0, 7); ctx.fill(); };
      oval(25, 19, 3, '#cf8484'); oval(23, 13, 8, '#dc9596'); oval(16, 11.5, 3, '#5a2326'); oval(10, 4.5, 9, '#a85358');
      soft(0, -0.56, 12, 4, '255,235,230', 0.3); return;
    }
    ctx.fillStyle = '#cf8484';
    ctx.beginPath(); ctx.moveTo(mx - mw, my - 2);
    ctx.quadraticCurveTo(mx - mw * 0.45, my - 11, mx - 5, my - 8); ctx.quadraticCurveTo(mx, my - 5, mx + 5, my - 8);
    ctx.quadraticCurveTo(mx + mw * 0.45, my - 11, mx + mw, my - 2); ctx.quadraticCurveTo(mx, my + 3, mx - mw, my - 2); ctx.fill();
    ctx.fillStyle = '#dc9596';
    ctx.beginPath(); ctx.moveTo(mx - mw, my - 2); ctx.quadraticCurveTo(mx, my + 3, mx + mw, my - 2); ctx.quadraticCurveTo(mx, my + 19, mx - mw, my - 2); ctx.fill();
    ctx.strokeStyle = 'rgba(130,66,68,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mx - mw - 2, my - 3); ctx.quadraticCurveTo(mx, my + 3, mx + mw + 2, my - 3); ctx.stroke();
    soft(0, -0.5, 14, 4, '255,235,230', 0.35);                // alt dudak parlaması
  };
  // Göz: beyaz + koyu kahve iris (doku yarıçapının yarısı) + göz bebeği + ışık noktası
  D.humanEye = function (ctx, w, h) {
    const cx = w / 2, cy = h / 2, r = w / 2;
    const g0 = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r);
    g0.addColorStop(0, '#f4f0ea'); g0.addColorStop(1, '#d9c2ba');
    ctx.fillStyle = g0; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.6);
    g.addColorStop(0, '#80522e'); g.addColorStop(0.6, '#5c3920'); g.addColorStop(0.9, '#2c1a10'); g.addColorStop(1, '#1a0f09');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#050303'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.25, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(cx - r * 0.2, cy - r * 0.2, r * 0.085, 0, 7); ctx.fill();
  };
  // Saç: koyu kahve, tepeden aşağı akan teller
  D.hairDark = function (ctx, w, h) {
    const R = KG.rng(44);
    ctx.fillStyle = '#2a1c16'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 10; i++) {
      const x = R() * w, y = R() * h, len = 10 + R() * 40, k = R();
      ctx.strokeStyle = k < 0.5 ? 'rgba(0,0,0,0.3)' : k < 0.9 ? 'rgba(104,70,50,0.26)' : 'rgba(160,114,82,0.24)';
      ctx.lineWidth = 0.8 + R();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 5, y + len); ctx.stroke();
    }
  };
  // Yastık: gri-beyaz dokuma
  D.weave = function (ctx, w, h) {
    const R = KG.rng(45);
    ctx.fillStyle = '#d6d3cc'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      const k = R(); ctx.fillStyle = k < 0.45 ? '#b9b7b2' : k < 0.8 ? '#e6e3dc' : '#8f8e8b';
      ctx.fillRect(x + ((y / 4) % 2) * 2, y, 3, 2);
    }
  };
})();
