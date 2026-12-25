// Üçüncü şahıs takip kamerası: kedinin arkasında durur, duvara girmez.
(function () {
  const KG = window.KG = window.KG || {};

  KG.FollowCam = class {
    constructor(scene) {
      this.scene = scene;
      this.cam = new BABYLON.UniversalCamera('cam', new BABYLON.Vector3(0.5, 1, -3), scene);
      this.cam.minZ = 0.03; this.cam.maxZ = 300; this.cam.fov = 1.0;
      this.cam.inputs.clear();
      this.yaw = 0; this.pitch = 0.32; this.dist = 1.5; this.cur = 1.5;
      this.target = null;
      this.ray = new BABYLON.Ray(BABYLON.Vector3.Zero(), new BABYLON.Vector3(0, 0, 1), 1);
      this.pred = m => !!(m.metadata && m.metadata.camBlock);
    }
    update(dt, cat, inp) {
      const C = KG.clamp;
      this.yaw += inp.lookX * 0.006;
      this.pitch = C(this.pitch + inp.lookY * 0.0045, -0.1, 1.3);
      this.dist = C(this.dist + inp.zoom * 0.18, 0.6, 3.2);
      // Kedi yürürken ve oyuncu kamerayı çevirmiyorken kamera yavaşça arkasına geçer.
      // Yalnızca kedi kabaca ileri (kameradan uzağa) giderken: yana/geri giderken takip etseydi
      // joystick'in yönü sürekli dönerdi ve kedi daire çizerdi.
      if (cat.speed > 0.3 && !cat.jump && performance.now() - inp.lastLook > 1500) {
        const diff = KG.angDiff(cat.yaw, this.yaw), fw = Math.max(0, Math.cos(diff));
        this.yaw += diff * Math.min(1, dt * 0.8) * fw * fw;
      }

      const want = new BABYLON.Vector3(cat.pos.x, cat.pos.y + 0.3, cat.pos.z);
      if (!this.target) this.target = want.clone();
      else BABYLON.Vector3.LerpToRef(this.target, want, 1 - Math.exp(-dt * 10), this.target);

      // Arkada engel varsa (masa üstünde duvar/cam) önce yükselip yukarıdan bakmayı dene,
      // yetmezse yaklaş. Yoksa kamera kedinin sırtına yapışıp ekranı kaplıyordu.
      const free = p => {
        const cp = Math.cos(p), sp = Math.sin(p);
        this.ray.origin.copyFrom(this.target);
        this.ray.direction.set(-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp);
        this.ray.length = this.dist + 0.25;
        const hit = this.scene.pickWithRay(this.ray, this.pred, false);
        return hit && hit.hit ? Math.max(0.22, Math.min(this.dist, hit.distance - 0.2)) : this.dist;
      };
      let bestP = this.pitch, d = free(this.pitch);
      const enough = Math.min(this.dist * 0.75, 0.75); // bu kadar mesafe yeterli, daha dik açıya çıkma
      if (d < enough) {
        for (const p of [this.pitch + 0.3, this.pitch + 0.6, 1.0]) {
          const pp = Math.min(Math.max(p, this.pitch), 1.3), fd = free(pp);
          if (fd > d + 0.05) { d = fd; bestP = pp; }
          if (fd >= enough) break;
        }
      }
      if (this.pEff == null) this.pEff = bestP;
      this.pEff += (bestP - this.pEff) * Math.min(1, dt * 4);
      const cp = Math.cos(this.pEff), sp = Math.sin(this.pEff);
      const dir = new BABYLON.Vector3(-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp);
      if (Math.abs(this.pEff - bestP) > 0.02) d = free(this.pEff); // geçiş sırasında da duvara girmesin
      // Engele yaklaşınca hızlı ama ani olmayan yakınlaşma (önceden tek karede zıplıyordu), açılırken yavaş
      this.cur += (d - this.cur) * Math.min(1, dt * (d < this.cur ? 14 : 3));

      const p = this.target.add(dir.scale(this.cur));
      p.y = C(p.y, 0.06, 2.62);
      this.cam.position.copyFrom(p);
      this.cam.setTarget(this.target);
    }
  };
})();
