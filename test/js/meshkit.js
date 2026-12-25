// Pürüzsüz, tek parça modeller için küçük bir araç seti (Sele ve Başak bununla kurulur).
// - loft: bir yol boyunca dizilen elips kesitlerden "tüp" gövde (gövde, bacak, kuyruk, kol…)
// - blob: yön fonksiyonuyla yontulan küre (kafa, saç…)
// - sheet: açık yüzey (kulak…), cap: küre kapağı (göz, göz kapağı)
// Parçalar tek bir mesh'te birleşir; istenirse kemik ağırlıklarıyla (skinning) esner.
(function () {
  const KG = window.KG = window.KG || {};
  const V = BABYLON.Vector3;

  class Builder {
    constructor() { this.p = []; this.i = []; this.uv = []; this.ref = []; this.mi = []; this.mw = []; this.weld = []; this.parts = []; }
    get n() { return this.p.length / 3; }
    // w: [[kemik, ağırlık], ...] (en fazla 4); ref: yüzeyin dışarı baktığı yaklaşık yön
    vert(x, y, z, u, v, rx, ry, rz, w) {
      this.p.push(x, y, z); this.uv.push(u, v); this.ref.push(rx, ry, rz);
      const bi = [0, 0, 0, 0], bw = [0, 0, 0, 0];
      if (w && w.length) { let s = 0; for (const e of w) s += e[1]; w.slice(0, 4).forEach((e, k) => { bi[k] = e[0]; bw[k] = e[1] / s; }); }
      else bw[0] = 1;
      this.mi.push(bi[0], bi[1], bi[2], bi[3]); this.mw.push(bw[0], bw[1], bw[2], bw[3]);
      return this.n - 1;
    }
    _begin() { return { i0: this.i.length, v0: this.n }; }
    _end(part) { part.i1 = this.i.length; part.v1 = this.n; this.parts.push(part); }

    // rings: [{ p:[x,y,z], rx, ry | ryT+ryB, egg, w, v }]
    // rx: "yan" yöndeki yarıçap, ry: yola ve yana dik yöndeki yarıçap (T: a=0 tarafı, B: karşı taraf)
    // o: { seg, side:[x,y,z], u0, u1, v0, v1, capStart, capEnd }
    loft(rings, o) {
      o = o || {};
      if (o.sub > 1) rings = Builder.subdivide(rings, o.sub);
      const N = o.seg || 16, n = rings.length, part = this._begin();
      const side0 = o.side ? new V(o.side[0], o.side[1], o.side[2]) : new V(1, 0, 0);
      const P = rings.map(r => new V(r.p[0], r.p[1], r.p[2]));
      const u0 = o.u0 || 0, u1 = o.u1 != null ? o.u1 : 1, v0 = o.v0 || 0, v1 = o.v1 != null ? o.v1 : 1;
      const rs = [], tan = [];
      for (let k = 0; k < n; k++) {
        const r = rings[k];
        const t = P[Math.min(n - 1, k + 1)].subtract(P[Math.max(0, k - 1)]).normalize();
        let side = side0.subtract(t.scale(V.Dot(side0, t)));
        if (side.lengthSquared() < 1e-8) side = V.Cross(t, new V(0, 1, 0));
        side.normalize();
        const up = V.Cross(t, side);
        tan.push(t); rs.push(this.n);
        const vv = r.v != null ? r.v : v0 + (v1 - v0) * k / (n - 1);
        for (let j = 0; j <= N; j++) {
          const a = j / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          const ry = ca >= 0 ? (r.ryT != null ? r.ryT : r.ry) : (r.ryB != null ? r.ryB : r.ry);
          const rx = r.rx * (r.egg ? 1 - r.egg * ca : 1);
          const ox = side.x * rx * sa + up.x * ry * ca, oy = side.y * rx * sa + up.y * ry * ca, oz = side.z * rx * sa + up.z * ry * ca;
          const id = this.vert(P[k].x + ox, P[k].y + oy, P[k].z + oz, u0 + (u1 - u0) * j / N, vv, ox, oy, oz, r.w);
          if (j === N) this.weld.push([rs[k], id]);
        }
      }
      for (let k = 0; k < n - 1; k++) for (let j = 0; j < N; j++) {
        const a = rs[k] + j, b = rs[k] + j + 1, c = rs[k + 1] + j + 1, d = rs[k + 1] + j;
        this.i.push(a, b, c, a, c, d);
      }
      if (o.capStart !== false) {
        const r = rings[0], c = this.vert(P[0].x, P[0].y, P[0].z, 0.5, r.v != null ? r.v : v0, -tan[0].x, -tan[0].y, -tan[0].z, r.w);
        for (let j = 0; j < N; j++) this.i.push(c, rs[0] + j + 1, rs[0] + j);
      }
      if (o.capEnd !== false) {
        const r = rings[n - 1], c = this.vert(P[n - 1].x, P[n - 1].y, P[n - 1].z, 0.5, r.v != null ? r.v : v1, tan[n - 1].x, tan[n - 1].y, tan[n - 1].z, r.w);
        for (let j = 0; j < N; j++) this.i.push(c, rs[n - 1] + j, rs[n - 1] + j + 1);
      }
      this._end(part);
      return this;
    }

    // Kesitlerin arasına yumuşak (Catmull-Rom) ara kesitler ekler: daha az sayıyla pürüzsüz eğri.
    static subdivide(rings, sub) {
      const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
      const get = (r, key) => key === 'ryT' ? (r.ryT != null ? r.ryT : r.ry) : key === 'ryB' ? (r.ryB != null ? r.ryB : r.ry) : (r[key] || 0);
      const out = [], n = rings.length;
      for (let k = 0; k < n - 1; k++) {
        const r0 = rings[Math.max(0, k - 1)], r1 = rings[k], r2 = rings[k + 1], r3 = rings[Math.min(n - 1, k + 2)];
        for (let q = 0; q < sub; q++) {
          if (q === 0) { out.push(r1); continue; }
          const t = q / sub, nr = { p: [0, 1, 2].map(i => cr(r0.p[i], r1.p[i], r2.p[i], r3.p[i], t)) };
          for (const key of ['rx', 'ryT', 'ryB', 'egg']) nr[key] = Math.max(0, cr(get(r0, key), get(r1, key), get(r2, key), get(r3, key), t));
          if (r1.v != null && r2.v != null) nr.v = r1.v + (r2.v - r1.v) * t;
          const m = new Map();
          for (const e of (r1.w || [])) m.set(e[0], (m.get(e[0]) || 0) + e[1] * (1 - t));
          for (const e of (r2.w || [])) m.set(e[0], (m.get(e[0]) || 0) + e[1] * t);
          nr.w = [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4);
          out.push(nr);
        }
      }
      out.push(rings[n - 1]);
      return out;
    }

    // fn(d) -> [x,y,z]: d birim yön (x sağ, y yukarı, z ön). UV: u = boylam, v = enlem (dikiş arkada).
    blob(fn, o) {
      o = o || {};
      const N = o.seg || 24, M = o.rows || 16, part = this._begin(), rows = [], U = o.uv || [0, 0, 1, 1];
      for (let r = 0; r <= M; r++) {
        const lat = -Math.PI / 2 + Math.PI * r / M, cl = Math.cos(lat), sl = Math.sin(lat);
        rows.push(this.n);
        for (let c = 0; c <= N; c++) {
          // axis 'z': kutuplar önde/arkada (v = 1 ön). Kafada kutuplar burun ve ensede gizlenir, teller burundan geriye akar.
          const lon = -Math.PI + 2 * Math.PI * c / N;
          const d = o.axis === 'z' ? new V(cl * Math.sin(lon), cl * Math.cos(lon), sl) : new V(cl * Math.sin(lon), sl, cl * Math.cos(lon));
          const q = fn(d, lon, lat);
          const id = this.vert(q[0], q[1], q[2], U[0] + (U[2] - U[0]) * c / N, U[1] + (U[3] - U[1]) * r / M, d.x, d.y, d.z, o.w);
          if (c === N) this.weld.push([rows[r], id]);
          if ((r === 0 || r === M) && c > 0) this.weld.push([rows[r], id]);
        }
      }
      for (let r = 0; r < M; r++) for (let c = 0; c < N; c++) {
        const a = rows[r] + c, b = rows[r] + c + 1, cc = rows[r + 1] + c + 1, d = rows[r + 1] + c;
        if (r > 0) this.i.push(a, b, cc);
        if (r < M - 1) this.i.push(a, cc, d);
      }
      this._end(part);
      return this;
    }

    // Açık yüzey: fn(s,t) -> [x,y,z], s ve t 0..1. ref: yüzeyin baktığı yön [x,y,z].
    sheet(fn, S, T, ref, o) {
      o = o || {};
      const part = this._begin(), base = this.n;
      for (let b = 0; b <= T; b++) for (let a = 0; a <= S; a++) {
        const q = fn(a / S, b / T);
        this.vert(q[0], q[1], q[2], a / S, b / T, ref[0], ref[1], ref[2], o.w);
      }
      for (let b = 0; b < T; b++) for (let a = 0; a < S; a++) {
        const i0 = base + b * (S + 1) + a;
        this.i.push(i0, i0 + 1, i0 + S + 2, i0, i0 + S + 2, i0 + S + 1);
      }
      this._end(part);
      return this;
    }

    // Küre kapağı: kutup +z'de, maxT açısına kadar. UV düzlemsel (iris dokusu ortalanır).
    cap(r, maxT, o) {
      o = o || {};
      const N = o.seg || 20, M = o.rows || 6, part = this._begin(), rows = [], sm = Math.sin(maxT);
      const c = o.center || [0, 0, 0], ax = o.axis || 'z';
      for (let k = 0; k <= M; k++) {
        const th = maxT * k / M, st = Math.sin(th), ct = Math.cos(th);
        rows.push(this.n);
        for (let j = 0; j <= N; j++) {
          const ph = 2 * Math.PI * j / N;
          let d = [st * Math.cos(ph), st * Math.sin(ph), ct];
          if (ax === 'y') d = [d[0], d[2], -d[1]];
          const id = this.vert(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r,
            0.5 + 0.5 * st / sm * Math.cos(ph), 0.5 + 0.5 * st / sm * Math.sin(ph), d[0], d[1], d[2], o.w);
          if (j === N) this.weld.push([rows[k], id]);
          if (k === 0 && j > 0) this.weld.push([rows[0], id]);
        }
      }
      for (let k = 0; k < M; k++) for (let j = 0; j < N; j++) {
        const a = rows[k] + j, b = rows[k] + j + 1, cc = rows[k + 1] + j + 1, d = rows[k + 1] + j;
        if (k > 0) this.i.push(a, b, cc);
        this.i.push(a, cc, d);
      }
      this._end(part);
      return this;
    }

    build(name, scene, o) {
      o = o || {};
      let nrm = [];
      BABYLON.VertexData.ComputeNormals(this.p, this.i, nrm);
      // Her parçanın yüzleri dışarı bakıyor mu? Bakmıyorsa üçgenleri çevir.
      let flipped = false;
      for (const part of this.parts) {
        let s = 0;
        for (let v = part.v0; v < part.v1; v++) s += nrm[v * 3] * this.ref[v * 3] + nrm[v * 3 + 1] * this.ref[v * 3 + 1] + nrm[v * 3 + 2] * this.ref[v * 3 + 2];
        if ((s < 0) !== !!o.inside) {
          for (let k = part.i0; k < part.i1; k += 3) { const tmp = this.i[k + 1]; this.i[k + 1] = this.i[k + 2]; this.i[k + 2] = tmp; }
          flipped = true;
        }
      }
      if (flipped) { nrm = []; BABYLON.VertexData.ComputeNormals(this.p, this.i, nrm); }
      // Dikiş ve kutuplarda normalleri birleştir (çizgi görünmesin)
      const acc = new Map();
      for (const [root, id] of this.weld) {
        if (!acc.has(root)) acc.set(root, { ids: [root], x: nrm[root * 3], y: nrm[root * 3 + 1], z: nrm[root * 3 + 2] });
        const e = acc.get(root); e.ids.push(id); e.x += nrm[id * 3]; e.y += nrm[id * 3 + 1]; e.z += nrm[id * 3 + 2];
      }
      acc.forEach(e => {
        const l = Math.hypot(e.x, e.y, e.z) || 1;
        for (const id of e.ids) { nrm[id * 3] = e.x / l; nrm[id * 3 + 1] = e.y / l; nrm[id * 3 + 2] = e.z / l; }
      });
      this.nrm = nrm;
      const m = new BABYLON.Mesh(name, scene), vd = new BABYLON.VertexData();
      vd.positions = this.p; vd.indices = this.i; vd.normals = nrm; vd.uvs = this.uv;
      if (o.skeleton) { vd.matricesIndices = this.mi; vd.matricesWeights = this.mw; }
      vd.applyToMesh(m, false);
      if (o.skeleton) { m.skeleton = o.skeleton; m.numBoneInfluencers = 4; m.alwaysSelectAsActiveMesh = true; }
      m.isPickable = false;
      if (o.material) m.material = o.material;
      return m;
    }

    // Kürk katmanı ("shell"): aynı mesh'in, köşeleri fn(x,y,z,nx,ny,nz) -> [dx,dy,dz] kadar kaydırılmış kopyası.
    // build()'den sonra çağrılır. Üst üste birkaç katman + alfa testli tel dokusu = tüylü yüzey.
    shell(name, scene, fn, o) {
      o = o || {};
      const p = this.p.slice(), n = this.nrm;
      for (let i = 0; i < this.n; i++) {
        const d = fn(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
        p[i * 3] += d[0]; p[i * 3 + 1] += d[1]; p[i * 3 + 2] += d[2];
      }
      const m = new BABYLON.Mesh(name, scene), vd = new BABYLON.VertexData();
      vd.positions = p; vd.indices = this.i; vd.normals = n; vd.uvs = this.uv;
      if (o.skeleton) { vd.matricesIndices = this.mi; vd.matricesWeights = this.mw; }
      vd.applyToMesh(m, false);
      if (o.skeleton) { m.skeleton = o.skeleton; m.numBoneInfluencers = 4; m.alwaysSelectAsActiveMesh = true; }
      m.isPickable = false;
      if (o.material) m.material = o.material;
      return m;
    }
  }
  KG.MeshKit = Builder;

  // İki kemikli bacak için düzlemde ters kinematik. Açılar: (y,z) = uzunluk·(cos a, sin a).
  // fwd: dirsek/diz öne mi (z+) baksın. Dönen: [üst parça açısı, alt parça açısı]
  KG.ik2 = function (Sy, Sz, Ty, Tz, L1, L2, fwd) {
    const dy = Ty - Sy, dz = Tz - Sz, D = Math.hypot(dy, dz) || 1e-6;
    const Dc = KG.clamp(D, Math.abs(L1 - L2) + 1e-4, L1 + L2 - 1e-4);
    const aT = Math.atan2(dz, dy);
    const g = Math.acos(KG.clamp((L1 * L1 + Dc * Dc - L2 * L2) / (2 * L1 * Dc), -1, 1));
    const a1 = fwd ? aT - g : aT + g; // eklem hep aynı yöne bükülür (dirsek arkaya, diz öne): poz değişirken ters dönmez
    const Ey = Sy + L1 * Math.cos(a1), Ez = Sz + L1 * Math.sin(a1);
    const ty = Sy + dy / D * Dc, tz = Sz + dz / D * Dc;
    return [a1, Math.atan2(tz - Ez, ty - Ey)];
  };
})();
