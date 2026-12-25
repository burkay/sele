// Sesler Web Audio ile sentezleniyor (ses dosyası yok).
// iOS'ta ses ancak kullanıcı dokununca başlayabilir: init() "Başla" butonundan çağrılır.
(function () {
  const KG = window.KG = window.KG || {};

  KG.Audio = {
    ctx: null, master: null, noise: null, muted: false,
    setMuted(m) {
      this.muted = m;
      if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
    },
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.9; this.master.connect(this.ctx.destination);
      // Küçük oda yankısı: sesler odanın içinde çıkıyormuş gibi duyulur
      const rl = this.ctx.sampleRate * 0.35 | 0, rb = this.ctx.createBuffer(2, rl, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const dd = rb.getChannelData(ch); for (let i = 0; i < rl; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3); }
      const conv = this.ctx.createConvolver(); conv.buffer = rb;
      const wet = this.ctx.createGain(); wet.gain.value = 0.2;
      this.master.connect(conv); conv.connect(wet); wet.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      this.ambience();
      this.loadSamples();
    },
    // Sele'nin gerçek ses kayıtları (kullanıcının videolarından kesildi, audio/ klasöründe).
    samples: {},
    loadSamples() {
      const files = { short: 'audio/meow_short.mp3', chirp: 'audio/meow_chirp.mp3' };
      for (const k in files) {
        fetch(KG.url ? KG.url(files[k]) : files[k]).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
          .then(b => this.ctx.decodeAudioData(b, buf => { this.samples[k] = buf; }, () => { }))
          .catch(() => { });
      }
    },
    playSample(k, rate, gain) {
      const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
      s.buffer = this.samples[k]; s.playbackRate.value = rate; g.gain.value = gain;
      s.connect(g); g.connect(this.master); s.start();
      return s.buffer.duration / rate;
    },
    // Miyav: önce gerçek kayıtlar (her seferinde hızı biraz değişir, aynı ses tekrar etmesin diye).
    // type 'trill': selamlama ("mrrp"). Kayıtlar yüklenemediyse kodla üretilen sese düşer. Dönen değer: süre (sn).
    meow(type) {
      if (!this.ctx) return 0.6;
      const has = k => !!this.samples[k], r = Math.random();
      let k = type === 'trill' ? 'chirp' : r < 0.7 ? 'short' : 'chirp';
      if (!has(k)) k = ['short', 'chirp'].find(has);
      if (!k) return this.meowSynth(type);
      return this.playSample(k, 0.9 + Math.random() * 0.2, 1);
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    _noise() { const s = this.ctx.createBufferSource(); s.buffer = this.noise; return s; },
    _env(g, t, peak, attack, decay) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    },
    // Uzaktan gelen şehir uğultusu
    ambience() {
      const c = this.ctx, s = this._noise(); s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
      const g = c.createGain(); g.gain.value = 0.03;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
    },
    // Miyav: gerçek kedi sesinin yapısı taklit edilir.
    //  - kaynak: testere + kare dalga (gırtlak titreşimi), hafif titreme ve pürüz (düzensiz küçük dalgalanma)
    //  - ağız: üç formant filtresi; "mi-a-uu" gibi ağız açılıp kapanırken yer değiştirir
    //  - nefes: aynı filtrelerden geçen hafif hışırtı, başta ve sonda daha belirgin
    // Türler: 'meow' (normal), 'long' (ısrarcı, uzun), 'short' (kısa "mek"), 'trill' (selamlama: "mrrp", dalgalı ve yükselen).
    // Sele genç bir dişi kedi: ses ince (temel frekans 520-820 Hz). Dönen değer: süre (sn).
    meowSynth(type) {
      const c = this.ctx; if (!c) return 0.6;
      type = type || (Math.random() < 0.55 ? 'meow' : Math.random() < 0.5 ? 'short' : 'long');
      const t = c.currentTime + 0.01, p = 0.92 + Math.random() * 0.2;
      const S = {
        meow: { d: 0.72, f: [[0, 520], [0.18, 700], [0.42, 780], [0.75, 640], [1, 470]], open: [0, 0.35, 0.75, 1], peak: 0.5 },
        long: { d: 1.05, f: [[0, 540], [0.15, 760], [0.5, 820], [0.8, 700], [1, 480]], open: [0, 0.3, 0.8, 1], peak: 0.55 },
        short: { d: 0.3, f: [[0, 600], [0.35, 780], [1, 560]], open: [0, 0.4, 0.7, 1], peak: 0.42 },
        trill: { d: 0.42, f: [[0, 430], [0.5, 560], [1, 760]], open: [0, 0.6, 0.9, 1], peak: 0.4 },
      }[type] || null;
      if (!S) return 0.6;
      const d = S.d * (0.9 + Math.random() * 0.25), at = x => t + x * d;
      // --- kaynak
      const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
      for (const o of [o1, o2]) { o.frequency.setValueAtTime(S.f[0][1] * p, t); for (const [x, f] of S.f.slice(1)) o.frequency.linearRampToValueAtTime(f * p, at(x)); }
      o2.detune.value = 7;
      const mod = (hz, depth) => { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = hz; g.gain.value = depth; l.connect(g); g.connect(o1.frequency); g.connect(o2.frequency); l.start(t); l.stop(t + d + 0.1); };
      mod(5.5 + Math.random() * 2, 9); mod(31, 5); mod(47, 3.5); // titreme + pürüz
      const src = c.createGain(), g2 = c.createGain(); g2.gain.value = 0.35;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.4;
      o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(src);
      // --- nefes hışırtısı
      const nz = this._noise(), ng = c.createGain(), nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2600; nf.Q.value = 0.6;
      ng.gain.setValueAtTime(0.16, t); ng.gain.linearRampToValueAtTime(0.05, at(0.3)); ng.gain.linearRampToValueAtTime(0.14, at(1));
      nz.connect(nf); nf.connect(ng); ng.connect(src);
      // --- ağız: kapalı (m/i) -> açık (a) -> yuvarlak (u). [kapalı, açık, yuvarlak] formant frekansları
      const out = c.createGain();
      const F = [[380, 1050, 420, 1.0, 5], [2300, 1700, 950, 0.55, 7], [3300, 2900, 2500, 0.22, 8]];
      for (const [fc, fo, fu, gain, q] of F) {
        const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q;
        b.frequency.setValueAtTime(fc, t); b.frequency.linearRampToValueAtTime(fo, at(S.open[1])); b.frequency.setValueAtTime(fo, at(S.open[2]));
        b.frequency.linearRampToValueAtTime(fu, at(S.open[3]));
        const g = c.createGain(); g.gain.value = gain;
        src.connect(b); b.connect(g); g.connect(out);
      }
      // --- ses zarfı: yumuşak giriş, ağız açıkken en yüksek, sönerek biter
      const env = c.createGain(), pk = S.peak;
      env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(pk * 0.35, at(0.08));
      env.gain.linearRampToValueAtTime(pk, at(S.open[1] + 0.08)); env.gain.setValueAtTime(pk * 0.9, at(S.open[2]));
      env.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.06);
      out.connect(env);
      if (type === 'trill') { // "mrrp": saniyede ~24 kez titreyen ses
        const am = c.createGain(); am.gain.value = 0.6; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 24; lg.gain.value = 0.4;
        l.connect(lg); lg.connect(am.gain); l.start(t); l.stop(t + d + 0.1); env.connect(am); am.connect(this.master);
      } else env.connect(this.master);
      for (const n of [o1, o2, nz]) { n.start(t); n.stop(t + d + 0.1); }
      return d;
    },
    thud(v) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime, s = this._noise();
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500 + v * 600;
      const g = c.createGain(); this._env(g, t, 0.2 + 0.5 * v, 0.005, 0.17);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.2);
      const o = c.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.15);
      const og = c.createGain(); this._env(og, t, 0.05 + 0.3 * v, 0.004, 0.15);
      o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.17);
    },
    clink(v) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime;
      [1850, 2710, 3920].forEach((fq, i) => {
        const o = c.createOscillator(); o.frequency.value = fq * (0.95 + Math.random() * 0.1);
        const g = c.createGain(); this._env(g, t, (0.12 + 0.18 * v) / (i + 1), 0.004, 0.35 + 0.2 * v);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.6);
      });
      this.thud(v * 0.5);
    },
    pat() { this.thud(0.06); },
    // Kısa ses dizisi: [frekans, başlangıç sn, süre, güç, bitiş frekansı]
    _tones(list, type) {
      const c = this.ctx; if (!c) return;
      for (const [f, at, d, v, f2] of list) {
        const t = c.currentTime + at, os = c.createOscillator(), g = c.createGain(); os.type = type || 'sine';
        os.frequency.setValueAtTime(f, t); if (f2) os.frequency.exponentialRampToValueAtTime(f2, t + d);
        this._env(g, t, v, 0.006, d); os.connect(g); g.connect(this.master); os.start(t); os.stop(t + d + 0.05);
      }
    },
    // Güçler miyava göre ayarlı (miyav -12 dB, bunlar -15..-23 dB): daha kısığı telefon hoparlöründe duyulmuyor
    ding() { this._tones([[1318, 0, 1.1, 0.34], [2637, 0, 0.6, 0.1], [1046, 0.32, 1.5, 0.34], [2093, 0.32, 0.8, 0.1]]); },
    click() { this._tones([[900, 0, 0.05, 0.24], [1500, 0.05, 0.05, 0.17]], 'square'); },
    chirp(v) {
      v = (v || 1) * 0.42; const p = 0.94 + Math.random() * 0.12;
      this._tones([[3100, 0, 0.11, v, 4300], [3600, 0.14, 0.1, v * 0.9, 4700], [3300, 0.28, 0.16, v * 0.9, 2600]].map(n => [n[0] * p, n[1], n[2], n[3], n[4] * p]));
    },
    // Asansör kapısı: kayma hışırtısı + motor uğultusu, sonunda tok bir vuruş
    slide() {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime;
      for (const [type, hz, v] of [['lowpass', 380, 0.3], ['bandpass', 1100, 0.34]]) {
        const s = this._noise(), f = c.createBiquadFilter(), g = c.createGain(); f.type = type; f.frequency.value = hz; f.Q.value = 0.8;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.25); g.gain.setValueAtTime(v, t + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.55);
        s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 1.6);
      }
      this._tones([[210, 1.42, 0.16, 0.4, 90], [520, 1.42, 0.07, 0.16, 300]]);
    },
    // Mırlama: alçak gürültü, saniyede ~26 kez açılıp kapanan ses (nefes alıp verir gibi iki dalga)
    purr(sec) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime, d = sec || 2.2, s = this._noise(); s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
      const am = c.createGain(); am.gain.value = 0.5;
      const lfo = c.createOscillator(); lfo.frequency.value = 26;
      const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < Math.ceil(d / 1.1); i++) {
        const t0 = t + i * 1.1;
        g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.35); g.gain.exponentialRampToValueAtTime(0.15, t0 + 1.05);
      }
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
      s.connect(f); f.connect(am); am.connect(g); g.connect(this.master);
      s.start(t, Math.random()); s.stop(t + d + 0.3); lfo.start(t); lfo.stop(t + d + 0.3);
    },
    lap() {
      const c = this.ctx; if (!c) return;
      for (let i = 0; i < 7; i++) {
        const t = c.currentTime + 0.15 + i * 0.26, s = this._noise();
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400 + Math.random() * 400; f.Q.value = 5;
        const g = c.createGain(); this._env(g, t, 0.25, 0.01, 0.06);
        s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.08);
      }
    },
    swish() {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime, s = this._noise();
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(2500, t + 0.15);
      const g = c.createGain(); this._env(g, t, 0.12, 0.03, 0.14);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.2);
    },
  };
})();
