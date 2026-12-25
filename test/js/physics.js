// Basit, öngörülebilir oyun fiziği:
// - Mobilyalar eksen hizalı kutular (AABB). Üstlerine çıkılabilir.
// - Duvarlar 2B çizgi parçaları (yukarıdan bakınca), tavana kadar.
// - Kedi yukarıdan bakınca bir daire, yandan bakınca bir yükseklik.
// Babylon'un fizik motorunu kullanmıyoruz: telefonda hafif kalsın ve
// kedinin zıplama hissini tamamen biz kontrol edelim diye.
(function () {
  const KG = window.KG = window.KG || {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  KG.clamp = clamp;
  KG.angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  function circleRect(x, z, r, b) {
    const qx = clamp(x, b.minX, b.maxX), qz = clamp(z, b.minZ, b.maxZ), dx = x - qx, dz = z - qz;
    return dx * dx + dz * dz < r * r;
  }
  function pointIn(x, z, b, m) { m = m || 0; return x >= b.minX - m && x <= b.maxX + m && z >= b.minZ - m && z <= b.maxZ + m; }

  function pushSeg(p, r, s) {
    const ex = s.bx - s.ax, ez = s.bz - s.az, L2 = ex * ex + ez * ez;
    const t = clamp(((p.x - s.ax) * ex + (p.z - s.az) * ez) / L2, 0, 1);
    const qx = s.ax + ex * t, qz = s.az + ez * t, dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;
    const L = Math.sqrt(L2), nx = -ez / L, nz = ex / L; // odanın içine bakan normal
    if (t > 0 && t < 1 && dx * nx + dz * nz < 0) { p.x = qx + nx * r; p.z = qz + nz * r; }
    else if (d2 > 1e-10) { const d = Math.sqrt(d2); p.x = qx + dx / d * r; p.z = qz + dz / d * r; }
    else { p.x = qx + nx * r; p.z = qz + nz * r; }
    return true;
  }
  function segInter(ax, az, bx, bz, cx, cz, dx, dz) {
    const d1 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx);
    const d2 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
    const d3 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    const d4 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
    return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
  }

  const SOFT = /^(sofa|chaise|blanket|chairs|ctBase|ctMid|ctTopP|ctHouse)/;
  class World {
    constructor() { this.boxes = []; this.segs = []; this.rugs = []; }
    // Halı: çarpışması yok, ama tutunması iyi ve patiler üstüne basar
    addRug(x0, z0, x1, z1, h) { this.rugs.push({ minX: x0, minZ: z0, maxX: x1, maxZ: z1, h }); }
    // Bastığı yüzeyin tutunması: parke/tezgâh 1, halı ve kumaş 1.6
    gripAt(x, z, y) {
      if (y < 0.03) { for (const r of this.rugs) if (pointIn(x, z, r)) return 1.6; return 1; }
      for (const b of this.boxes) if (Math.abs(b.maxY - y) < 0.02 && SOFT.test(b.name) && pointIn(x, z, b, 0.05)) return 1.6;
      return 1;
    }
    // Tek bir patinin altındaki yükseklik (feetY'ye göre en çok up kadar yukarısı sayılır)
    pawAt(x, z, feetY, up) {
      let g = 0;
      for (const b of this.boxes) if (b.maxY > g && b.maxY <= feetY + up && pointIn(x, z, b)) g = b.maxY;
      if (g === 0) for (const r of this.rugs) if (pointIn(x, z, r)) g = r.h;
      return g;
    }
    addBox(x0, y0, z0, x1, y1, z1, o) {
      o = o || {};
      const b = {
        minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minY: Math.min(y0, y1), maxY: Math.max(y0, y1),
        minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), jump: o.jump !== false, name: o.name || ''
      };
      this.boxes.push(b); return b;
    }
    addSeg(ax, az, bx, bz) { this.segs.push({ ax, az, bx, bz }); }
    // Ayakların altındaki en yüksek yüzey (adım yüksekliği kadar yukarısı dahil)
    groundAt(x, z, r, feetY, step) {
      let g = 0;
      for (const b of this.boxes) {
        if (b.maxY > feetY + step + 1e-4 || b.maxY <= g) continue;
        if (circleRect(x, z, r, b)) g = b.maxY;
      }
      return g;
    }
    ceilingAt(x, z, r, headY) {
      let c = Infinity;
      for (const b of this.boxes) {
        if (b.minY < headY - 1e-3 || b.minY >= c) continue;
        if (circleRect(x, z, r, b)) c = b.minY;
      }
      return c;
    }
    // Daireyi kutulardan ve duvarlardan dışarı it
    pushOut(p, r, feetY, h, step) {
      let hit = false;
      for (let it = 0; it < 2; it++) {
        for (const b of this.boxes) {
          if (b.maxY <= feetY + step + 1e-4 || b.minY >= feetY + h) continue;
          const qx = clamp(p.x, b.minX, b.maxX), qz = clamp(p.z, b.minZ, b.maxZ);
          const dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          hit = true;
          if (d2 > 1e-10) { const d = Math.sqrt(d2); p.x = qx + dx / d * r; p.z = qz + dz / d * r; }
          else {
            const l = p.x - b.minX, rr = b.maxX - p.x, n = p.z - b.minZ, f = b.maxZ - p.z, m = Math.min(l, rr, n, f);
            if (m === l) p.x = b.minX - r; else if (m === rr) p.x = b.maxX + r; else if (m === n) p.z = b.minZ - r; else p.z = b.maxZ + r;
          }
        }
        for (const s of this.segs) if (pushSeg(p, r, s)) hit = true;
      }
      return hit;
    }
    // (x,z) noktasında, top yüksekliğinden h kadar yukarısı boş mu?
    clearAt(x, z, r, top, h, self) {
      for (const b of this.boxes) {
        if (b === self || b.maxY <= top + 0.02 || b.minY >= top + h) continue;
        if (circleRect(x, z, r, b)) return false;
      }
      return true;
    }
    // (x,z) çevresinde r'den yakın duvar var mı?
    nearWall(x, z, r) {
      for (const s of this.segs) {
        const ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez || 1;
        const t = clamp(((x - s.ax) * ex + (z - s.az) * ez) / l2, 0, 1);
        const qx = s.ax + ex * t - x, qz = s.az + ez * t - z;
        if (qx * qx + qz * qz < r * r) return true;
      }
      return false;
    }
    lineBlocked(ax, az, bx, bz) {
      for (const s of this.segs) if (segInter(ax, az, bx, bz, s.ax, s.az, s.bx, s.bz)) return true;
      return false;
    }
  }
  KG.World = World;

  // Kanepe yastığı: yuvarlak kenarlı, eğik duran yumuşak kutu. Çarpışma kutusu yoktur (Sele yanına sokulabilir),
  // ama kuyruk ve kalça içine girmesin diye derinliği hesaplanır. Ölçüler tools/bake.py `pillow` ile aynı.
  KG.Pillow = class {
    constructor(x, y, z, ry) {
      const c = Math.cos(ry), s = Math.sin(ry), a = Math.cos(0.3), b = Math.sin(0.3);
      this.x = x; this.y = y; this.z = z;
      this.u = [-s, 0, c]; this.v = [b * c, a, b * s]; this.n = [a * c, -b, a * s]; // en, boy, kalınlık (n odaya bakar)
    }
    // r yarıçaplı kürenin yastığa girme derinliği (0: değmiyor)
    pen(x, y, z, r) {
      const dx = x - this.x, dy = y - this.y, dz = z - this.z, d = w => dx * w[0] + dy * w[1] + dz * w[2];
      const u = Math.abs(d(this.u)) / (0.21 + r), v = Math.abs(d(this.v)) / (0.2 + r); if (u >= 1 || v >= 1) return 0;
      return Math.max(0, (0.085 + r) * Math.pow((1 - u ** 4) * (1 - v ** 4), 0.42) - Math.abs(d(this.n)));
    }
  };

  // ---------- Zıplama yayı ----------
  // Gerçek atış hareketi: yatayda sabit hız, düşeyde yerçekimi. Yüksek hedef daha güçlü itiş ve daha uzun uçuş demek.
  const JG = 17;
  KG.makeJump = function (x0, y0, z0, x1, y1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), peak = Math.max(y0, y1) + 0.14 + 0.07 * d;
    let tu = Math.sqrt(2 * (peak - y0) / JG), td = Math.sqrt(2 * (peak - y1) / JG);
    const T = Math.max(tu + td, d / 4.6), k = T / (tu + td); tu *= k; td *= k; // uzun atlayışta uçuş biraz uzar
    return { x0, y0, z0, x1, y1, z1, peak, tu, td, T, t: 0 };
  };
  KG.jumpArc = function (j, s) {
    const t = s * j.T, u = t < j.tu ? 1 - t / j.tu : (t - j.tu) / j.td;
    return { x: j.x0 + (j.x1 - j.x0) * s, z: j.z0 + (j.z1 - j.z0) * s, y: j.peak - (j.peak - (t < j.tu ? j.y0 : j.y1)) * u * u };
  };
  // Yüksek hedef: Sele önce ön patileriyle kenara tutunur, sonra kendini yukarı çeker.
  // Tutunma noktası uygun değilse null döner (düz zıplar).
  const HANG = 0.5, REACH = 0.16;
  KG.makeClimb = function (world, x, y, z, t) {
    if (t.y - y < 0.95 || !t.box) return null;
    const b = t.box, dx = t.x - x, dz = t.z - z; let s = 0;
    const f = (p, d, a, c) => { if (Math.abs(d) < 1e-6) return p >= a && p <= c ? -1e9 : 1e9; return Math.min((a - p) / d, (c - p) / d); };
    s = Math.max(f(x, dx, b.minX, b.maxX), f(z, dz, b.minZ, b.maxZ)); // çizginin kutuya girdiği yer
    if (!(s > 0 && s < 1)) return null;
    const L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ex = x + dx * s, ez = z + dz * s, hx = ex - ux * REACH, hz = ez - uz * REACH, hy = t.y - HANG;
    if (!world.clearAt(hx, hz, 0.08, hy, HANG + 0.25, b) || world.nearWall(hx, hz, 0.1) || world.lineBlocked(x, z, hx, hz)) return null;
    const arc = KG.makeJump(x, y, z, hx, hy, hz);
    if (!arcClear(world, arc, b)) return null;
    arc.climb = { x: t.x, y: t.y, z: t.z, ex, ez, T: 0.34, t: 0 };
    return arc;
  };
  function arcClear(world, j, target) {
    for (let i = 1; i <= 6; i++) {
      const p = KG.jumpArc(j, 0.08 + i * 0.12);
      for (const b of world.boxes) {
        if (b === target) continue;
        if (p.y < b.maxY - 0.01 && p.y + 0.15 > b.minY && pointIn(p.x, p.z, b, 0.06)) return false;
      }
    }
    return true;
  }

  // ---------- Akıllı zıplama: bakılan yöndeki en uygun yüzeyi bul ----------
  KG.findJumpTarget = function (world, x, y, z, dx, dz) {
    let best = null, bs = 1e9;
    for (const b of world.boxes) {
      if (!b.jump) continue;
      const top = b.maxY, dh = top - y;
      if (dh > 1.65 || dh < -1.9) continue;
      const sx = b.maxX - b.minX, sz = b.maxZ - b.minZ;
      if (sx < 0.16 || sz < 0.16) continue;
      if (Math.abs(dh) < 0.03 && pointIn(x, z, b, 0.02)) continue; // zaten üstündeyiz
      const mx = Math.min(0.13, sx * 0.35), mz = Math.min(0.13, sz * 0.35);
      const ix0 = b.minX + mx, ix1 = b.maxX - mx, iz0 = b.minZ + mz, iz1 = b.maxZ - mz;
      const cands = [[clamp(x + dx * 0.45, ix0, ix1), clamp(z + dz * 0.45, iz0, iz1)], [(ix0 + ix1) / 2, (iz0 + iz1) / 2]];
      if (sx > 0.6 || sz > 0.6) for (const f of [0.25, 0.75])
        cands.push([ix0 + (ix1 - ix0) * (sx > sz ? f : 0.5), iz0 + (iz1 - iz0) * (sx > sz ? 0.5 : f)]);
      for (const c of cands) {
        const vx = c[0] - x, vz = c[1] - z, d = Math.hypot(vx, vz);
        if (d < 0.22) continue;
        if (Math.abs(dh) < 0.13 && d < 0.6) continue; // yürüyerek gidilebilir
        if (d > (dh > 0 ? 2.0 - dh * 0.45 : 2.2)) continue;
        const cos = (vx * dx + vz * dz) / d;
        if (cos < 0.6) continue;
        const sc = d + (1 - cos) * 2.5 + (dh < -0.05 ? 0.35 : 0);
        if (sc >= bs) continue;
        if (!world.clearAt(c[0], c[1], 0.1, top, 0.3, b)) continue;
        if (world.lineBlocked(x, z, c[0], c[1])) continue;
        if (!arcClear(world, KG.makeJump(x, y, z, c[0], top, c[1]), b)) continue;
        bs = sc; best = { x: c[0], y: top, z: c[1], box: b };
      }
    }
    return best;
  };

  // ---------- Kedi kontrolcüsü ----------
  // Sele'nin ağırlığı var: hızlanması, durması ve dönmesi zaman alır; koşarken geniş döner, parkede hafifçe kayar.
  // Ayarlar tek yerde (hissi değiştirmek için buradan oyna):
  const MV = KG.MOVE = {
    walk: 1.25, run: 3.1,           // en yüksek hız (m/sn)
    acc: 9, brake: 11,              // hızlanma ve fren (m/sn²; fren tutunmayla çarpılır)
    turn: 9.5,                      // yerinde dönüş hızı (rad/sn)
    side: 12,                       // dönüşte en yüksek yanal ivme (m/sn²; tutunmayla çarpılır): dönüş yarıçapı = hız² / bu
    slip: 13,                       // yana kaymanın sönme hızı (tutunmayla çarpılır)
    crouch: 0.085,                  // zıplamadan önce çömelme (sn)
    buffer: 0.16, coyote: 0.1,      // erken basılan zıplama hatırlanır; kenardan düşünce kısa süre daha zıplanabilir
  };
  const damp = (r, h) => 1 - Math.exp(-r * h);
  KG.CatController = class {
    constructor(world, x, z) {
      this.world = world; this.pos = new BABYLON.Vector3(x, 0, z);
      this.vx = 0; this.vz = 0; this.vy = 0; this.yaw = 0; this.w = 0; // w: dönüş hızı
      this.r = 0.15; this.h = 0.3; this.step = 0.12;
      this.grounded = true; this.jump = null; this.target = null; this._tt = 0;
      this.idle = 0; this.speed = 0; this.swatT = 0; this.meowT = 0; this.drinkT = 0; this.land = 0;
      this.prep = null; this.crouch = 0; this.climb = 0; this.ledge = null; // canlandırma için
      this.acc = 0; this.steer = 0; this.stepOff = 0; this.grip = 1; this._jb = 0; this._air = 0;
      this.events = [];
    }
    update(dt, inp, camYaw) {
      const ev = this.events; ev.length = 0;
      const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
      let mx = fz * inp.mx + fx * inp.my, mz = -fx * inp.mx + fz * inp.my; // kameraya göre
      let mag = Math.min(1, Math.hypot(inp.mx, inp.my));
      if (this.drinkT > 0) { mx = mz = 0; mag = 0; }
      if (inp.meow) { this.meowT = 0.8; ev.push('meow'); this.idle = 0; }
      if (inp.swat && this.grounded && !this.jump && !this.prep && this.drinkT <= 0) { this.swatT = 0.42; ev.push('swat'); this.idle = 0; }
      if (inp.jump) this._jb = MV.buffer;
      // Fizik en çok 1/120 sn'lik adımlarla ilerler: 30, 60 ve 120 fps'de aynı hareket
      const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)), h = dt / n, v0 = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
      for (let i = 0; i < n; i++) this._step(h, mx, mz, mag, inp.run);
      const v1 = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
      this.acc += ((this.grounded && !this.jump ? (v1 - v0) / Math.max(dt, 1e-3) : 0) - this.acc) * damp(14, dt);
      if (!isFinite(this.pos.x) || this.pos.y < -1) { this.pos.set(0.45, 0, -1.3); this.vx = this.vz = this.vy = 0; this.jump = this.prep = null; } // güvenlik
    }
    // Zıplamayı başlatır: hedef varsa ona, yoksa olduğu yönde küçük bir sıçrama
    _launch(t) {
      const p = this.pos, ev = this.events;
      this.prep = null; this.grounded = false; this.target = null; this._air = 9;
      if (t) {
        this.jump = KG.makeClimb(this.world, p.x, p.y, p.z, t) || KG.makeJump(p.x, p.y, p.z, t.x, t.y, t.z);
        this.yaw = Math.atan2(t.x - p.x, t.z - p.z); this.w = 0; ev.push('jump');
      } else { this.vy = 3.5; ev.push('hop'); }
    }
    // İnişte hız korunur; ama oyuncu o yöne basmıyorsa ya da önü boşluksa Sele durur
    _landOn(vx, vz, impact, mx, mz, mag) {
      const sp = Math.hypot(vx, vz), W = this.world, p = this.pos; let keep = 0.12;
      if (sp > 0.1 && mag > 0.15 && (vx * mx + vz * mz) / (sp * mag) > 0.3) {
        const ax = p.x + vx / sp * 0.45, az = p.z + vz / sp * 0.45;
        if (Math.abs(W.groundAt(ax, az, 0.05, p.y, 0.05) - p.y) < 0.06) keep = 0.7;
      }
      this.jump = null; this.grounded = true; this.vy = 0; this._air = 0;
      this.vx = vx * keep; this.vz = vz * keep; this.land = clamp(impact / 5, 0.25, 1); this.events.push('land');
    }
    _step(h, mx, mz, mag, wantRun) {
      const W = this.world, p = this.pos;
      this.swatT = Math.max(0, this.swatT - h); this.meowT = Math.max(0, this.meowT - h); this.drinkT = Math.max(0, this.drinkT - h);
      this.land = Math.max(0, this.land - h * 3.6); this._jb = Math.max(0, this._jb - h);
      this.stepOff *= 1 - damp(13, h);
      const busy = this.drinkT > 0;

      // Uçuş ve kenara tırmanma
      if (this.jump) {
        const j = this.jump; this.speed = 0; this.idle = 0; this.crouch = 0; this.steer = 0;
        if (j.t < j.T) {
          j.t += h; const q = KG.jumpArc(j, Math.min(1, j.t / j.T)); p.set(q.x, q.y, q.z);
          if (j.t < j.T) return;
          if (!j.climb) { this._landOn((j.x1 - j.x0) / j.T, (j.z1 - j.z0) / j.T, 2 * (j.peak - j.y1) / j.td, mx, mz, mag); return; }
          this.ledge = { x: j.climb.ex, y: j.climb.y, z: j.climb.ez }; this.events.push('grab');
        }
        const c = j.climb; c.t += h; const s = Math.min(1, c.t / c.T), e = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
        const up = e(s * 1.35), fw = e((s - 0.3) / 0.7); // önce yukarı, sonra ileri
        p.set(j.x1 + (c.x - j.x1) * fw, j.y1 + (c.y - j.y1) * up, j.z1 + (c.z - j.z1) * fw); this.climb = 1 - s;
        if (s >= 1) { this.climb = 0; this.ledge = null; this._landOn((c.x - j.x1) * 2, (c.z - j.z1) * 2, 1, mx, mz, mag); }
        return;
      }

      const hasDir = mag > 0.15, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      const dX = hasDir ? mx / mag : fx, dZ = hasDir ? mz / mag : fz;
      this._air = this.grounded ? 0 : this._air + h;
      this._tt -= h;
      if (!this.grounded) this.target = null;
      else if (this._tt <= 0) { this._tt = 0.08; this.target = KG.findJumpTarget(W, p.x, p.y, p.z, dX, dZ); }

      // Zıplama: önce kısa bir çömelme (arka bacaklar yaylanır), sonra itiş
      if (this._jb > 0 && !this.prep && !busy && (this.grounded || this._air < MV.coyote)) {
        this._jb = 0; this.idle = 0; this.swatT = 0;
        const t = this.grounded ? this.target || KG.findJumpTarget(W, p.x, p.y, p.z, dX, dZ) : null;
        if (this.grounded) this.prep = { t: 0, T: MV.crouch * (t ? 0.8 + 0.35 * clamp(t.y - p.y, 0, 1.6) : 0.7), to: t }; else this._launch(null);
      }
      if (this.prep) {
        const q = this.prep; q.t += h; this.crouch = Math.min(1, q.t / q.T);
        if (q.to) { const a = Math.atan2(q.to.x - p.x, q.to.z - p.z); this.yaw += KG.angDiff(a, this.yaw) * damp(26, h); } // hedefe döner
        if (q.t >= q.T) { // çömelirken biraz kaymış olabilir: hedefe yol hâlâ açık mı?
          let t = q.to;
          if (t && !arcClear(W, KG.makeJump(p.x, p.y, p.z, t.x, t.y, t.z), t.box)) t = KG.findJumpTarget(W, p.x, p.y, p.z, dX, dZ) || t;
          this._launch(t); return;
        }
      } else this.crouch = Math.max(0, this.crouch - h * 9);

      const slow = this.swatT > 0 || busy || (this.prep && this.prep.to);
      let want = slow ? 0 : mag * (wantRun ? MV.run : MV.walk);
      if (this.grounded) {
        const g = this.grip = W.gripAt(p.x, p.z, p.y);
        let fwd = this.vx * fx + this.vz * fz, lat = this.vx * fz - this.vz * fx; // ileri ve yana hız
        const diff = hasDir && !slow ? KG.angDiff(Math.atan2(mx, mz), this.yaw) : 0, ad = Math.abs(diff);
        // Dönüş: hız arttıkça yarıçap büyür; keskin dönüşte önce yavaşlar
        const wMax = Math.min(MV.turn, MV.side * g / Math.max(Math.abs(fwd), 0.05));
        this.w += (clamp(diff * 12, -wMax, wMax) - this.w) * damp(22, h);
        this.steer += (diff - this.steer) * damp(16, h);
        if (ad > 0.5) want *= clamp(1.25 - ad * 0.5, 0.1, 1);
        // Hızlanma ve fren
        const dv = want - fwd, lim = (dv > 0 ? MV.acc * (wantRun ? 1.15 : 1) : MV.brake * (slow ? 1.6 : 1)) * (dv > 0 ? 1 : g) * h;
        fwd += clamp(dv, -lim, lim);
        lat *= 1 - damp(MV.slip * g, h);
        this.vx = fx * fwd + fz * lat; this.vz = fz * fwd - fx * lat;
        this.yaw += this.w * h; // hız vektörü eski yönde kalır, yana kayma olarak söner
      } else { // havada: hız korunur, az yön verilebilir
        const k = damp(2.2, h); if (hasDir) { this.vx += (mx * MV.run * 0.6 - this.vx) * k; this.vz += (mz * MV.run * 0.6 - this.vz) * k; }
        this.w *= 1 - damp(6, h); this.yaw += this.w * h; this.steer *= 1 - damp(8, h);
      }

      const ox = p.x + this.vx * h, oz = p.z + this.vz * h, q = { x: ox, z: oz };
      if (W.pushOut(q, this.r, p.y, this.h, this.step)) { // engele çarpan hız söner, kenar boyunca kayar
        const nx = q.x - ox, nz = q.z - oz, l = Math.hypot(nx, nz);
        if (l > 1e-6) { const vn = (this.vx * nx + this.vz * nz) / l; if (vn < 0) { this.vx -= vn * nx / l; this.vz -= vn * nz / l; } }
      }
      p.x = q.x; p.z = q.z;
      this.speed = Math.hypot(this.vx, this.vz);

      const vy0 = this.vy; this.vy -= 22 * h;
      let ny = p.y + (vy0 + this.vy) / 2 * h;
      if (this.vy > 0) {
        const c = W.ceilingAt(p.x, p.z, this.r * 0.8, p.y + this.h);
        if (ny + this.h > c) { ny = c - this.h; this.vy = 0; }
      }
      const g = W.groundAt(p.x, p.z, this.r * 0.55, p.y, this.step);
      if (ny <= g && this.vy <= 0) {
        if (!this.grounded && this.vy < -1.5) { p.y = g; this._landOn(this.vx, this.vz, -this.vy, mx, mz, mag); }
        else if (this.grounded && Math.abs(g - p.y) > 0.004) this.stepOff += p.y - g; // basamak: gövde yumuşakça yükselir
        ny = g; this.vy = 0; this.grounded = true;
      } else this.grounded = false;
      p.y = ny;

      if (this.speed < 0.05 && Math.abs(this.w) < 0.3 && this.grounded && this.swatT <= 0 && this.meowT <= 0 && !busy && !this.prep) this.idle += h; else this.idle = 0;
    }
    startDrink() { this.drinkT = 2.2; this.idle = 0; }
  };

  // ---------- Devrilebilen eşyalar ----------
  // Durumlar: dik duran, havada takla atan, yatık. Yatık silindirler ve toplar yuvarlanır, eşyalar
  // birbirine çarpar, yere düşünce seker. Hızlı çarpılan dik silindir (şişe, bardak) devrilir.
  const Q = BABYLON.Quaternion, AXY = new BABYLON.Vector3(0, 1, 0), AXX = new BABYLON.Vector3(1, 0, 0);
  const lying = p => p.kind === 'cyl' && !p.upright;
  const colR = p => lying(p) ? Math.max(p.r, (p.len || 0) * 0.3) : p.r; // çarpışma yarıçapı
  // Yatık silindir/rulo: ekseni yatay, yuvarlanma yönü p.yaw; p.rollA kendi ekseni etrafındaki dönüş
  function orient(p) {
    const n = p.node;
    if (p.kind === 'ball') { if (!n.rotationQuaternion) n.rotationQuaternion = Q.Identity(); return; }
    if (lying(p)) n.rotationQuaternion = Q.RotationYawPitchRoll(p.yaw || 0, 0, Math.PI / 2).multiply(Q.RotationAxis(AXY, p.rollA || 0));
    else if (p.kind === 'roll') n.rotationQuaternion = Q.RotationYawPitchRoll(p.yaw || 0, 0, 0).multiply(Q.RotationAxis(AXX, p.rollA || 0));
    else n.rotationQuaternion = Q.RotationYawPitchRoll(p.yaw || 0, 0, 0);
  }
  function spinWorld(p, vx, vz, ang) { // (vx,vz) yönüne doğru yuvarlanma/takla: eksen hıza dik
    const sp = Math.hypot(vx, vz); if (sp < 1e-4) return;
    const n = p.node; if (!n.rotationQuaternion) orient(p);
    n.rotationQuaternion = Q.RotationAxis(new BABYLON.Vector3(vz / sp, 0, -vx / sp), ang).multiply(n.rotationQuaternion);
  }
  function tip(p) { // dik silindiri yatır
    if (p.kind === 'cyl' && p.upright) { p.upright = false; p.half = p.lieHalf; }
    const sp = Math.hypot(p.vx, p.vz);
    p.yaw = sp > 0.1 ? Math.atan2(p.vx, p.vz) : Math.random() * Math.PI * 2; p.rollA = 0; p.tumble = false;
    orient(p);
  }

  // onLand(p, düşme yüksekliği, zemin y): ses ve görev sayımı. onHit(a, b, hız): eşyalar çarpışınca.
  KG.updatePushables = function (world, list, dt, onLand, onHit) {
    for (const p of list) {
      if (p.pullT > 0) p.pullT -= dt;
      if (p.sleep) continue;
      const n = p.node.position, bottom = n.y - p.half, mass = p.mass || 1;
      if (p.len == null) { p.len = p.half * 2; p.yaw = p.yaw || 0; p.rollA = 0; }
      p.vy -= 20 * dt;
      const q = { x: n.x + p.vx * dt, z: n.z + p.vz * dt };
      // Hızlı eşya ince duvarı tek karede geçmesin; duvara çarpınca geri seker
      if (world.lineBlocked(n.x, n.z, q.x, q.z)) { q.x = n.x; q.z = n.z; p.vx *= -0.35; p.vz *= -0.35; }
      const bx = q.x, bz = q.z;
      if (world.pushOut(q, p.r, bottom, p.half * 2, 0.02)) { // mobilyaya çarptı: çarpma yönündeki hız söner
        const ox = q.x - bx, oz = q.z - bz, ol = Math.hypot(ox, oz);
        if (ol > 1e-5) { const vn = (p.vx * ox + p.vz * oz) / ol; if (vn < 0) { p.vx -= 1.4 * vn * ox / ol; p.vz -= 1.4 * vn * oz / ol; } }
      }
      if (world.lineBlocked(n.x, n.z, q.x, q.z)) { q.x = n.x; q.z = n.z; }
      let ny = bottom + p.vy * dt;
      const g = world.groundAt(q.x, q.z, p.r * 0.4, bottom, 0.02), sp = Math.hypot(p.vx, p.vz);
      if (ny <= g) {
        const vimp = -p.vy;
        if (!p.grounded) {
          const fall = Math.max(p.fallTop - g, vimp * vimp / 40);
          if (p.knocked || fall > 0.12 || (p.tumble && fall > 0.05)) tip(p);
          else if (p.tumble) { p.tumble = false; orient(p); } // küçük basamak: dik kalır
          onLand(p, fall, g);
          p.knocked = false;
        }
        const e = p.bounce != null ? p.bounce : 0.28;
        if (vimp > 1.2 && e > 0) { // seker
          p.vy = vimp * e; ny = g + 0.002; p.vx *= 0.82; p.vz *= 0.82; p.grounded = false; p.fallTop = g;
        } else {
          ny = g; p.vy = 0; p.grounded = true;
          // Hızlı itilen dik silindir devrilir (masada ya da yerde)
          if (p.kind === 'cyl' && p.upright && sp > 0.85 / Math.sqrt(mass)) { tip(p); p.vx *= 0.7; p.vz *= 0.7; onLand(p, 0.16, g); }
          if (p.kind === 'ball') {
            const f = Math.exp(-0.9 * dt) * Math.max(0, sp - 0.22 * dt) / (sp || 1); p.vx *= f; p.vz *= f; spinWorld(p, p.vx, p.vz, sp / p.r * dt);
          } else if (lying(p) || p.kind === 'roll') {
            // yalnızca eksenine dik yönde yuvarlanır; eksen yönündeki kayma çabuk söner
            const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), v0 = p.vx * fx + p.vz * fz, vf = Math.sign(v0) * Math.max(0, Math.abs(v0) * Math.exp(-1.5 * dt) - 0.3 * dt);
            const vs = (p.vx * fz - p.vz * fx) * Math.exp(-7 * dt);
            p.vx = fx * vf + fz * vs; p.vz = fz * vf - fx * vs;
            p.rollA += vf / (lying(p) ? p.lieHalf : p.half) * dt; orient(p);
          } else { const f = Math.exp(-4.5 * dt); p.vx *= f; p.vz *= f; }
          if (Math.hypot(p.vx, p.vz) < 0.03) { p.vx = p.vz = 0; p.sleep = true; }
        }
      } else {
        if (p.grounded) { p.fallTop = bottom; p.grounded = false; if (p.kind !== 'ball' && p.kind !== 'roll' && !lying(p)) p.tumble = true; }
        if (p.kind === 'ball') spinWorld(p, p.vx, p.vz, sp / p.r * dt);
        else if (p.tumble || p.knocked) spinWorld(p, p.vx || 0.01, p.vz, (4 + Math.abs(p.spin || 5)) * dt * Math.min(1, sp + 0.3));
      }
      n.set(q.x, ny + p.half, q.z);
    }
    // Eşyalar birbirine çarpar (yatay daireler, dikeyde üst üste geliyorsa)
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.sleep && b.sleep) continue;
      const na = a.node.position, nb = b.node.position;
      if (na.y - a.half > nb.y + b.half - 0.005 || nb.y - b.half > na.y + a.half - 0.005) continue;
      const dx = nb.x - na.x, dz = nb.z - na.z, d = Math.hypot(dx, dz), min = colR(a) + colR(b);
      if (d >= min || d < 1e-5) continue;
      const nx = dx / d, nz = dz / d, ma = a.mass || 1, mb = b.mass || 1, ov = min - d;
      const vrel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (vrel > -0.05 && (a.sleep || b.sleep)) continue; // biri uyurken hafif temas: dokunma
      na.x -= nx * ov * mb / (ma + mb); na.z -= nz * ov * mb / (ma + mb);
      nb.x += nx * ov * ma / (ma + mb); nb.z += nz * ov * ma / (ma + mb);
      if (vrel < 0) {
        const jn = -(1.35) * vrel / (1 / ma + 1 / mb);
        a.vx -= jn / ma * nx; a.vz -= jn / ma * nz; b.vx += jn / mb * nx; b.vz += jn / mb * nz;
        a.sleep = b.sleep = false;
        if (onHit && vrel < -0.5) onHit(a, b, -vrel);
      }
    }
  };

  // Sarkaç: kedi ağacındaki ipli top. İki eksende küçük açılı salınım; vurulunca sallanır.
  KG.Pendulum = class {
    constructor(node, len) { this.node = node; this.len = len; this.ax = 0; this.az = 0; this.vx = 0; this.vz = 0; }
    hit(dx, dz, power) { this.vx += dx * power / this.len; this.vz += dz * power / this.len; }
    get ball() { const p = this.node.getAbsolutePosition(); return { x: p.x + Math.sin(this.ax) * this.len, y: p.y - this.len * Math.cos(this.ax) * Math.cos(this.az), z: p.z + Math.sin(this.az) * this.len }; }
    update(dt) {
      const w2 = 20 / this.len;
      this.vx += (-w2 * Math.sin(this.ax) - 0.9 * this.vx) * dt; this.vz += (-w2 * Math.sin(this.az) - 0.9 * this.vz) * dt;
      this.ax = clamp(this.ax + this.vx * dt, -1.3, 1.3); this.az = clamp(this.az + this.vz * dt, -1.3, 1.3);
      this.node.rotation.z = this.ax; this.node.rotation.x = -this.az; // +x'e açı: z ekseni etrafında; +z'ye: x etrafında
    }
  };

  // Kedi yürürken eşyaya çarparsa iter (ağır eşya daha az gider)
  KG.catPush = function (cat, list) {
    for (const p of list) {
      const n = p.node.position, pb = n.y - p.half, pt = n.y + p.half;
      if (pb > cat.pos.y + cat.h - 0.02 || pt < cat.pos.y + 0.03) continue;
      const dx = n.x - cat.pos.x, dz = n.z - cat.pos.z, d = Math.hypot(dx, dz), min = cat.r * 0.85 + p.r;
      if (d < min && d > 1e-4) {
        const nx = dx / d, nz = dz / d;
        n.x = cat.pos.x + nx * min; n.z = cat.pos.z + nz * min;
        if (p.pullT > 0) { p.vx = p.vz = 0; continue; } // patiyle çekilen eşyayı geri itme, önünde dursun
        const sp = Math.max(0.5, cat.vx * nx + cat.vz * nz) / Math.sqrt(p.mass || 1);
        p.vx = nx * sp * 1.1; p.vz = nz * sp * 1.1; p.sleep = false;
      }
    }
  };

  // Pati: önündeki en yakın eşyaya vur
  // Hangi patiyle vurulacak: eşya kedinin sağındaysa sağ (+1), solundaysa sol (-1)
  KG.swatSide = function (cat, list) {
    const fx = Math.sin(cat.yaw), fz = Math.cos(cat.yaw);
    let side = 1, bd = 1e9;
    for (const p of list) {
      const n = p.node.position, dx = n.x - cat.pos.x, dz = n.z - cat.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.5 + p.r || d >= bd) continue;
      const dy = (n.y - p.half) - cat.pos.y;
      if (dy < -0.15 || dy > 0.45 || (dx * fx + dz * fz) / Math.max(d, 1e-3) < 0.35) continue;
      bd = d; side = dx * fz - dz * fx >= 0 ? 1 : -1;
    }
    return side;
  };
  // side: vuran pati (+1 sağ, -1 sol). Eşya süpürme yönünde, yani karşı tarafa doğru çapraz gider.
  KG.catSwat = function (cat, list, world, side) {
    const fx = Math.sin(cat.yaw), fz = Math.cos(cat.yaw);
    let best = null, bd = 1e9;
    for (const p of list) {
      const n = p.node.position, dx = n.x - cat.pos.x, dz = n.z - cat.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.5 + p.r) continue;
      const dy = (n.y - p.half) - cat.pos.y;
      if (dy < -0.15 || dy > 0.45) continue;
      if ((dx * fx + dz * fz) / Math.max(d, 1e-3) < 0.35) continue;
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return null;
    const n = best.node.position;
    const d = Math.hypot(n.x - cat.pos.x, n.z - cat.pos.z) || 1;
    const ox = (n.x - cat.pos.x) / d, oz = (n.z - cat.pos.z) / d; // kediden eşyaya
    // Eşya çoğunlukla kedinin baktığı yöne gider: oyuncu nişan alabilsin
    // Süpürme yönü: ileri yönün, vuran patinin karşı tarafına ~26° çevrilmişi (sağ pati sola doğru süpürür)
    const sd = side || 1, cs = Math.cos(0.45), sn = Math.sin(0.45) * sd, sx = fx * cs - fz * sn, sz = fz * cs + fx * sn;
    let ax = ox * 0.2 + sx * 0.8, az = oz * 0.2 + sz * 0.8; const L = Math.hypot(ax, az) || 1; ax /= L; az /= L;
    // O yön duvar/eşyaya çarpıyorsa yakın açıları dene. Hepsi kapalıysa (ör. kahve makinesinin
    // arkasına sıkışmış) kedi eşyayı patisiyle kendine doğru çeker; yoksa eşya oyunda kilitlenir.
    const bottom = n.y - best.half, h = best.half * 2;
    const pathFree = (dx, dz) => {
      for (let k = 1; k <= 4; k++) {
        const x = n.x + dx * 0.08 * k, z = n.z + dz * 0.08 * k;
        if (world.lineBlocked(n.x, n.z, x, z)) return false;
        // biraz küçük yarıçap: dibe dayanmış eşya, dokunduğu yüzeyi "engel" saymasın
        if (!world.clearAt(x, z, best.r * 0.7, bottom, h) || world.nearWall(x, z, best.r * 0.7)) return false;
      }
      return true;
    };
    const rot = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
    let dir = null, pull = false;
    for (const a of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5]) {
      const [dx, dz] = rot(ax, az, a);
      if (pathFree(dx, dz)) { dir = [dx, dz]; break; }
    }
    if (!dir) { // kendine çek: kediye doğru ya da yana kayarak açığa çıkar
      pull = true;
      for (const a of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.0, -2.0]) {
        const [dx, dz] = rot(-ox, -oz, a);
        if (pathFree(dx, dz)) { dir = [dx, dz]; break; }
      }
      if (!dir) dir = [-ox, -oz];
    }
    const sp = (pull ? 1.3 : 3.0) / Math.sqrt(best.mass || 1); // ağır eşya (su bidonu) az gider ama devrilir
    best.vx = dir[0] * sp; best.vz = dir[1] * sp; best.vy = pull ? 0.4 : 1.2; best.pulled = pull;
    best.pullT = pull ? 0.8 : 0;
    best.spin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 5);
    best.sleep = false; best.knocked = true;
    if (best.grounded) { best.fallTop = n.y - best.half; best.grounded = false; }
    return best;
  };
})();
