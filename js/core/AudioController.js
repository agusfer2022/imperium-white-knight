/* AudioController
   Todos los efectos se sintetizan con Web Audio: no hay archivos que cargar
   y no suena nada hasta que la persona toca algo (unlock() se llama desde
   el primer gesto). Sin música de fondo: sólo efectos breves. */

const MASTER = 0.9;

/* Sonidos grabados (assets/sfx; gratuitos, ver CREDITOS.txt), con estilo de juego de
   estrategia medieval. Casi todos son de Mixkit (mk_*): cuerno y tambores de guerra,
   espadas, armaduras, yunque, campanas de iglesia, fanfarria medieval.
   Cada efecto toca una variante al azar de `f` con un leve cambio de tono, más las
   capas de `l` (cada una con su propia variante, volumen `g` y demora `d` en segundos).
   `synth: true` suma además la versión sintetizada. Lo que no está acá se sintetiza. */
const SFX = {
  // interfaz
  tap: { f: ['wc_ui1', 'wc_ui2', 'wc_ui3'], g: 0.32 },
  hover: { f: ['wc_ui4'], g: 0.21 },
  page: { f: ['bookFlip1', 'bookFlip2', 'bookFlip3'], g: 0.93 },
  tick: { f: ['wc_ui6'], g: 0.23 },
  // «Estoy listo»: cuerno de guerra y tambores
  ready: { f: ['mk_horn'], g: 0.68, l: [{ f: ['mk_drums'], g: 0.85 }] },
  enter: { f: ['mk_churchdoor'], g: 0.94, l: [{ f: ['mk_drums2'], g: 0.45 }] },
  // la espada
  unsheathe: { f: ['mk_unsheathe1', 'mk_unsheathe2', 'mk_unsheathe3'], g: 1.23 },
  scrape: { f: ['mk_swing1', 'mk_swing2', 'mk_swing3', 'mk_swing4'], g: 0.78 },
  whoosh: { f: ['mk_swing1', 'mk_swing2', 'mk_swing3', 'mk_swing4'], g: 0.78 },
  slash: { f: ['mk_slash1', 'mk_slash2', 'mk_slash3', 'mk_slash4'], g: 0.62,
    l: [{ f: ['mk_woodhit', 'mk_branch'], g: 0.7, d: 0.04 }] },
  shatter: { f: ['mk_smash'], g: 0.61, l: [{ f: ['mk_planks'], g: 0.9, d: 0.06 }, { f: ['wc_wood_breaking_01', 'wc_wood_breaking_02'], g: 0.7 }] },
  // estatuas
  grab: { f: ['item_stone_02', 'item_stone_04'], g: 0.67 },
  thud: { f: ['stones_04', 'item_stone_03'], g: 0.9 },
  stone: { f: ['stones_01', 'stones_02'], g: 0.9, l: [{ f: ['mk_forge'], g: 0.45 }] },
  restore: { f: ['mk_drums2'], g: 0.69, l: [{ f: ['mk_trumpet'], g: 0.6, d: 0.4 }, { f: ['stones_03'], g: 0.7 }] },
  // cerradura y letras de metal
  // la risa grave del Caballero Negro («¿Sorprendido?»): bajita, que no tape lo demás
  laugh: { f: ['px_evillaugh'], g: 0.47 },
  // botones: un golpe de metal (Pixabay, soundreality)
  button: { f: ['px_metalhit'], g: 0.4 },
  // cambio de escena (de «sector»): un boom metálico grave
  sector: { f: ['px_metalboom'], g: 0.43 },
  // el Caballero Negro se mueve: la armadura cruje y la cota de malla tintinea, bajito
  // (8 movimientos distintos de armadura, recortados de una grabación; nunca el mismo dos veces seguidas)
  armor: { f: ['armor_1', 'armor_2', 'armor_3', 'armor_4', 'armor_5', 'armor_6', 'armor_7', 'armor_8'], g: 0.5 },
  rattle: { f: ['wc_chainmail1', 'wc_chainmail2'], g: 0.34, l: [{ f: ['wc_chainmail1', 'wc_chainmail2'], g: 0.26, d: 0.32 }, { f: ['wc_armor-light'], g: 0.22, d: 0.62 }] },
  error: { f: ['wc_clash2', 'wc_clash4', 'wc_clash5'], g: 0.48, synth: true },
  lift: { f: ['wc_metal-small1', 'wc_armor-light'], g: 0.98 },
  clink: { f: ['wc_anvil'], g: 1.7, l: [{ f: ['wc_metal-ringing'], g: 0.35 }] },
  knock: { f: ['wc_wood_hit_01', 'wc_wood_hit_02', 'wc_wood_hit_03', 'wc_wood_hit_04'], g: 0.89 },
  unlock: { f: ['wc_lock_open_01'], g: 0.76, l: [{ f: ['mk_fanfare'], g: 0.8, d: 0.25 }] },
  // el cofre: sólo el cerrojo, y al abrirse UNA fanfarria (antes sonaban dos trompetas distintas encimadas)
  chestlock: { f: ['wc_lock_open_01'], g: 0.7 },
  chestopen: { f: ['mk_treasure'], g: 0.62, l: [{ f: ['cofre_fanfarria'], g: 1.2, d: 0.2 }] },
  metal: { f: ['wc_metal_hit_01', 'wc_metal_hit_02'], g: 0.59 },
  grit: { f: ['chain_01'], g: 0.66 },
  // sobre, carta, telegrama
  gauntlet: { f: ['mk_chainmail'], g: 0.9, l: [{ f: ['wc_chainmail1', 'wc_chainmail2'], g: 0.6 }] },
  cloth: { f: ['wc_cloth-heavy', 'cloth1', 'cloth2'], g: 0.66 },
  slide: { f: ['clothBelt'], g: 1.11 },
  rustle: { f: ['book_02'], g: 0.74 },
  unfold: { f: ['bookOpen', 'book_03'], g: 0.59 },
  stamp: { f: ['mk_hammerwood'], g: 1.09, l: [{ f: ['bookPlace1', 'bookPlace2'], g: 0.7 }] },
  chime: { f: ['mk_xmasbell', 'mk_bellpromise'], g: 0.43 },
  // «ENTRAR»: el golpe de metal de los botones, se desenvaina una espada y retumba un golpe grave
  gate: { f: ['mk_unsheathe2'], g: 0.6, l: [{ f: ['px_metalhit'], g: 0.45 }, { f: ['px_metalboom'], g: 0.32, d: 0.12 }] },
  close: { f: ['mk_churchbell'], g: 0.66, l: [{ f: ['mk_horn2'], g: 0.4, d: 0.4 }] },
  // el espejo: todo es agua y se sintetiza (ver _mstep … _mboom y water()), muy bajito.
  // Al apoyar el dedo en el vidrio: agua de verdad (Pixabay), en loop y bajita (ver loop()).
  mwater: { f: ['espejo_agua'], g: 0.42 },
  // el salón: antorchas que crepitan (loop) y los pasos de Juan acercándose al espejo
  fire: { f: ['fuego'], g: 0.1 },
  mstep: { f: ['paso_1', 'paso_2', 'paso_3', 'paso_4', 'paso_5', 'paso_6', 'paso_7', 'paso_8'], g: 0.4 },
  // la intro: lluvia de fondo en loop (Pixabay), con truenos sintetizados (_thunder)
  rain: { f: ['lluvia'], g: 0.2 },
  // el cofre y el Caballero
  // la voz de Agus encerrada en el cofre (grabada y procesada: un poco más aguda y apagada por la madera)
  voz1: { f: ['voz_1'], g: 1.25 }, voz2: { f: ['voz_2'], g: 1.25 }, voz3: { f: ['voz_3'], g: 1.25 }, voz4: { f: ['voz_4'], g: 1.25 }, voz5: { f: ['voz_5'], g: 1.25 },
  creak: { f: ['creak1', 'creak2', 'creak3'], g: 0.44 },
  bang: { f: ['mk_knockdoor', 'mk_slam', 'wc_wood_slam_01', 'wc_wood_slam_02'], g: 0.81 },
  glass: { f: ['item_gem_01', 'item_gem_02', 'item_gem_03'], g: 0.66 },
  woodtap: { f: ['mk_woodhit', 'wc_wood_hit_01', 'wc_wood_hit_02'], g: 0.97 },
  reveal: { f: ['mk_treasure'], g: 0.88, l: [{ f: ['mk_trumpet'], g: 0.55, d: 0.3 }] },
  paint: { f: ['mk_bubbles'], g: 0.75, l: [{ f: ['mk_coins'], g: 0.4 }] },
};
const SFX_DIR = 'assets/sfx/';
/* Los sonidos del botón ENTRAR se bajan apenas abre la página (bajar no necesita un toque;
   decodificar sí): así suenan en el primer toque sin demora. */
const FIRST = ['mk_unsheathe2', 'px_metalhit', 'px_metalboom'];
const PREFETCH = {};
FIRST.forEach((n) => {
  PREFETCH[n] = fetch(`${SFX_DIR}${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
  PREFETCH[n].catch(() => {});
});
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && 'ontouchend' in document);

export class AudioController {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.reverb = null;
    this.muted = false;
    this._noise = null;
  }

  /** Crear/reanudar el contexto. Debe llamarse dentro de un gesto del usuario
      (en iPhone sólo cuentan touchend y click: por eso se reintenta en cada gesto). */
  unlock() {
    // Sólo dentro de un gesto que el navegador acepta para sonido (tocar y soltar, click, tecla).
    // En iPhone, apoyar el dedo (pointerdown) no cuenta: si el audio se creara ahí queda mudo.
    const ua = navigator.userActivation;
    if (ua && !ua.isActive) return;
    try {
      // iPhone: que el sonido salga aunque el teléfono esté en silencio (iOS 17+).
      try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* opcional */ }
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : MASTER;
        // compresor + ganancia final: los parlantes del teléfono son chicos, todo sale más presente
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -22;
        comp.knee.value = 8;
        comp.ratio.value = 4;
        comp.attack.value = 0.003;
        comp.release.value = 0.18;
        const out = this.ctx.createGain();
        out.gain.value = 1.9;
        this.master.connect(comp).connect(out);
        this._outNode = out;
        // iPhone/iPad: el sonido sale por un <audio> (como un video), así suena
        // aunque el teléfono esté en silencio y no depende de la sesión de audio.
        if (IOS && this.ctx.createMediaStreamDestination && !/[?&]direct\b/.test(location.search)) {
          try {
            this._sd = this.ctx.createMediaStreamDestination();
            const el = document.createElement('audio');
            el.setAttribute('playsinline', '');
            el.setAttribute('aria-hidden', 'true');
            el.srcObject = this._sd.stream;
            el.style.display = 'none';
            document.body.append(el);
            this._streamEl = el;
            // si iOS pausa el <audio> (pantalla apagada, otra app), el sonido vuelve a salir directo
            el.addEventListener('playing', () => this._route(true));
            el.addEventListener('pause', () => this._route(false));
          } catch (e) { this._sd = null; }
        }
        this._route(false);
        this._loadSamples();
        this.reverb = this._makeReverb(2.4);
        this.reverbSend = this.ctx.createGain();
        this.reverbSend.gain.value = 0.28;
        this.reverbSend.connect(this.reverb).connect(this.master);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            this.ctx?.resume?.().catch(() => {});
            this._streamEl?.play().catch(() => {});
          }
        });
      }
      if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
      // el <audio> del iPhone arranca dentro del gesto; si no puede, el sonido sale directo
      const se = this._streamEl;
      if (se && se.paused) {
        se.play().catch((err) => { this.lastError = String(err?.name || err); this._route(false); });
      }
      // un sonido vacío dentro del gesto termina de "abrir" el audio en Safari
      const b = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = b;
      src.connect(this.ctx.destination);
      src.start(0);
      if (!this._streamOk) this._silentTrack();
    } catch (e) {
      this.lastError = String(e?.name || e);
      console.warn('[imperium] audio', e);
    }
  }

  /** Salida: por el <audio> (iPhone, si arrancó) o directo a los parlantes. */
  _route(stream) {
    if (!this._outNode) return;
    this._streamOk = !!stream;
    try { this._outNode.disconnect(); } catch (e) { /* nada conectado */ }
    this._outNode.connect(stream && this._sd ? this._sd : this.ctx.destination);
    if (stream && this._el) { this._el.pause(); this._el = null; }
  }

  /** Estado para el panel de diagnóstico (?audio). */
  info() {
    return {
      ctx: this.ctx ? this.ctx.state : 'sin crear',
      rate: this.ctx?.sampleRate,
      salida: this._streamOk ? '<audio> (stream)' : 'directa',
      streamEl: this._streamEl ? (this._streamEl.paused ? 'pausado' : 'sonando') : 'no',
      silencioso: this._el ? (this._el.paused ? 'pausado' : 'sonando') : 'no',
      sesion: navigator.audioSession ? navigator.audioSession.type : 'no existe',
      muted: this.muted,
      error: this.lastError || '—',
      ios: IOS,
    };
  }

  /** iPhone viejo: un <audio> silencioso en loop pasa la sesión a "reproducción"
      y así Web Audio no queda muda con el interruptor de silencio. */
  _silentTrack() {
    if (this._el || !/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
    const rate = 8000, n = rate / 2;
    const buf = new ArrayBuffer(44 + n);
    const v = new DataView(buf);
    const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    w(36, 'data'); v.setUint32(40, n, true);
    for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
    const a = document.createElement('audio');
    a.src = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    a.loop = true;
    a.setAttribute('playsinline', '');
    a.setAttribute('x-webkit-airplay', 'deny');
    a.preload = 'auto';
    this._el = a;
    a.play().catch(() => { this._el = null; });
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : MASTER, this.ctx.currentTime, 0.05);
  }

  get ready() { return !!this.ctx && !this.muted; }

  /* ------------------------------------------------------------ building blocks */
  _makeReverb(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const conv = ctx.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  _noiseBuffer() {
    if (this._noise) return this._noise;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return (this._noise = buf);
  }

  _out(node, wet = true) {
    node.connect(this.master);
    if (wet) node.connect(this.reverbSend);
  }

  /** Ráfaga de ruido filtrado. */
  _noise1({ t = 0, dur = 0.1, type = 'bandpass', freq = 2000, q = 1, gain = 0.3, attack = 0.002, freqEnd, wet = true }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + t;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer();
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g);
    this._out(g, wet);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + dur + 0.05);
  }

  /** Tono con envolvente percusiva. */
  _tone({ t = 0, freq = 440, freqEnd, dur = 0.4, type = 'sine', gain = 0.2, attack = 0.005, wet = true }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + t;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    this._out(g, wet);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  _thump(t = 0, gain = 0.5, f = 95) {
    this._tone({ t, freq: f, freqEnd: 38, dur: 0.38, gain, type: 'sine', wet: true });
    this._noise1({ t, dur: 0.06, type: 'lowpass', freq: 900, gain: gain * 0.5, wet: false });
  }

  _crackle(t, dur, density, { freq = 3500, gain = 0.06 } = {}) {
    const n = Math.floor(dur * density);
    for (let i = 0; i < n; i++) {
      const tt = t + Math.random() * dur;
      const fade = 1 - (tt - t) / dur;
      this._noise1({ t: tt, dur: 0.012 + Math.random() * 0.025, type: 'bandpass', freq: freq * (0.6 + Math.random() * 0.9), q: 2, gain: gain * (0.3 + Math.random()) * Math.max(fade, 0.15), wet: false });
    }
  }

  /* ---------- timbres medievales (estilo interfaz de juego de estrategia) */

  /** Cuerno / metales: sierras desafinadas por un filtro que se abre como un soplido. */
  _brass({ t = 0, freq = 196, dur = 0.6, gain = 0.1, attack = 0.05, bright = 2600, wet = true }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + t;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 2.2;
    f.frequency.setValueAtTime(freq * 1.5, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(bright, freq * 3), t0 + attack + 0.06);
    f.frequency.exponentialRampToValueAtTime(freq * 2.2, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.setValueAtTime(gain * 0.85, t0 + Math.max(attack, dur - 0.12));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.18);
    f.connect(g);
    this._out(g, wet);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.2;
    const vg = ctx.createGain();
    vg.gain.value = 4;
    vib.connect(vg);
    [-7, 0, 7].forEach((det, k) => {
      const o = ctx.createOscillator();
      o.type = k === 1 ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(freq * 0.985, t0);
      o.frequency.exponentialRampToValueAtTime(freq, t0 + 0.05);
      o.detune.value = det;
      vg.connect(o.detune);
      o.connect(f);
      o.start(t0);
      o.stop(t0 + dur + 0.25);
    });
    vib.start(t0);
    vib.stop(t0 + dur + 0.25);
  }

  /** Tambor de guerra: parche grave con golpe de cuero. */
  _drum(t = 0, gain = 0.5, f = 72) {
    this._tone({ t, freq: f * 1.6, freqEnd: f * 0.62, dur: 0.55, gain, type: 'sine', attack: 0.002 });
    this._noise1({ t, dur: 0.12, type: 'lowpass', freq: 420, gain: gain * 0.7, attack: 0.002, wet: true });
    this._noise1({ t, dur: 0.05, type: 'bandpass', freq: 190, q: 1.4, gain: gain * 0.5, attack: 0.001, wet: false });
  }

  /** Madera seca (botones de la interfaz, golpes en el cofre). */
  _wood(t = 0, gain = 0.2, f = 540) {
    this._tone({ t, freq: f, freqEnd: f * 0.82, dur: 0.07, gain, type: 'triangle', attack: 0.001, wet: false });
    this._tone({ t, freq: f * 2.43, dur: 0.035, gain: gain * 0.35, type: 'sine', attack: 0.001, wet: false });
    this._noise1({ t, dur: 0.03, type: 'bandpass', freq: f * 1.8, q: 2, gain: gain * 0.6, attack: 0.001, wet: false });
  }

  /** Yunque / acero: parciales inarmónicos que vibran. */
  _anvil(t = 0, f = 1240, gain = 0.08) {
    [[1, 1.1], [2.76, 0.6], [5.4, 0.35], [8.93, 0.2]].forEach(([m, d], i) =>
      this._tone({ t, freq: f * m, dur: d, gain: gain / (i * 0.8 + 1), type: 'sine', attack: 0.001 }));
    this._noise1({ t, dur: 0.018, type: 'highpass', freq: 4000, gain: gain * 2.5, attack: 0.001, wet: false });
  }

  /** Campana de bronce (parciales de campana de iglesia). */
  _bell(t = 0, f = 392, gain = 0.1, dur = 3.5) {
    [[0.5, 1], [1, 0.8], [1.19, 0.55], [1.5, 0.45], [2, 0.5], [2.52, 0.3], [3.01, 0.22]].forEach(([m, a], i) =>
      this._tone({ t, freq: f * m, dur: dur * (1 - i * 0.09), gain: gain * a, type: 'sine', attack: 0.002 }));
  }

  /* ------------------------------------------------------------ cues */
  play(name, opt) {
    if (!this.ready) return;
    try {
      const sx = SFX[name];
      const played = sx ? this._sample(sx) : false;
      if (!played || sx.synth) this[`_${name}`]?.(opt);
    } catch (e) { /* el audio nunca debe romper la historia */ }
  }

  /** Baja y decodifica los sonidos grabados (una vez, en segundo plano). */
  _loadSamples() {
    if (this._buf) return;
    this._buf = {};
    const names = [...new Set(Object.values(SFX).flatMap((x) => [...x.f, ...(x.l || []).flatMap((y) => y.f)]))];
    // primero lo del botón ENTRAR (es el primer toque), después las voces del cofre, después el resto
    const rank = (n) => (FIRST.includes(n) ? 3 : n === 'lluvia' ? 2 : /^(voz_|fuego|paso_|armor_)/.test(n) ? 1 : 0);
    names.sort((x, y) => rank(y) - rank(x));
    const decode = (ab) => new Promise((res, rej) => {
      const p = this.ctx.decodeAudioData(ab, res, rej); // Safari viejo sólo acepta callbacks
      if (p && p.then) p.then(res, rej);
    });
    names.forEach((n) => {
      (PREFETCH[n] || fetch(`${SFX_DIR}${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))))
        .then(decode)
        .then((b) => { this._buf[n] = b; })
        .catch(() => { /* sin ese archivo: queda el sintetizado */ });
    });
  }

  /** Toca una variante grabada (y sus capas); devuelve false si todavía no está lista. */
  _sample(sx) {
    const one = (list) => {
      const ok = list.filter((n) => this._buf?.[n]);
      if (!ok.length) return null;
      // nunca la misma variante dos veces seguidas
      const last = (this._last ||= {})[list[0]];
      const pool = ok.length > 1 ? ok.filter((n) => n !== last) : ok;
      const n = pool[Math.floor(Math.random() * pool.length)];
      this._last[list[0]] = n;
      return n;
    };
    const main = one(sx.f);
    if (!main) return false;
    this._hit(main, sx.g ?? 1, 0);
    for (const ly of sx.l || []) { const n = one(ly.f); if (n) this._hit(n, ly.g ?? 1, ly.d ?? 0); }
    return true;
  }

  _hit(n, gain, delay) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._buf[n];
    src.playbackRate.value = 0.95 + Math.random() * 0.1;
    const g = this.ctx.createGain();
    g.gain.value = gain * 0.9;
    src.connect(g);
    g.connect(this.master);
    const w = this.ctx.createGain();
    w.gain.value = 0.22;
    g.connect(w).connect(this.reverbSend);
    src.start(this.ctx.currentTime + delay);
  }


  /** Toque sutil sobre un control. */
  /** Botón de la interfaz: un golpecito de madera, como en un juego de estrategia medieval. */
  _tap() {
    this._wood(0, 0.32, 560 + Math.random() * 40);
    this._noise1({ t: 0.004, dur: 0.02, type: 'highpass', freq: 5200, gain: 0.03, wet: false });
  }

  /** Flechas de navegación: pergamino que se da vuelta y un toque de madera. */
  _page() {
    this._noise1({ dur: 0.32, type: 'bandpass', freq: 1600, freqEnd: 3600, q: 0.8, gain: 0.08, attack: 0.04, wet: false });
    this._wood(0.16, 0.15, 470);
  }


  /** Entrada al archivo: el lacre se quiebra y la carpeta se abre. */
  _enter() {
    this._noise1({ dur: 0.09, type: 'highpass', freq: 2500, gain: 0.35, wet: true });
    this._crackle(0.01, 0.12, 120, { freq: 4200, gain: 0.08 });
    this._thump(0.02, 0.45, 80);
    this._noise1({ t: 0.18, dur: 0.75, freq: 1200, freqEnd: 3200, q: 0.7, gain: 0.1, attack: 0.12 });
  }

  /** "Estoy listo": un golpe de tambor hondo, humo que sube y un acorde de metal. */
  /** "Estoy listo": cuerno de guerra sobre dos golpes de tambor. */
  _ready() {
    this._drum(0, 0.55, 64);
    this._drum(0.36, 0.38, 60);
    this._brass({ t: 0.08, freq: 98, dur: 1.1, gain: 0.07, attack: 0.18, bright: 900 });
    this._brass({ t: 0.08, freq: 146.83, dur: 1.1, gain: 0.05, attack: 0.2, bright: 1100 });
    this._brass({ t: 1.05, freq: 146.83, dur: 1.6, gain: 0.075, attack: 0.12, bright: 1500 });
    this._brass({ t: 1.05, freq: 196, dur: 1.6, gain: 0.05, attack: 0.14, bright: 1700 });
    this._drum(1.05, 0.5, 58);
    this._noise1({ dur: 2.4, type: 'lowpass', freq: 220, freqEnd: 1400, q: 0.5, gain: 0.05, attack: 0.6 });
  }


  /** Tomar la espada del piso: acero que raspa la piedra y queda sonando. */
  _unsheathe() {
    this._noise1({ dur: 0.42, type: 'bandpass', freq: 2400, freqEnd: 6400, q: 3, gain: 0.12, attack: 0.03, wet: true });
    this._noise1({ dur: 0.3, type: 'highpass', freq: 5200, gain: 0.04, attack: 0.05, wet: false });
    this._anvil(0.32, 1760, 0.05);
    this._anvil(0.33, 2637, 0.025);
  }

  /** La espada parte el botón: golpe de acero, estallido y pedazos que caen. */
  _shatter() {
    this._anvil(0, 980, 0.12);
    this._anvil(0.002, 1470, 0.07);
    this._thump(0, 0.6, 60);
    this._drum(0.01, 0.5, 52);
    this._noise1({ dur: 0.22, type: 'highpass', freq: 1800, gain: 0.32, attack: 0.001, wet: true });
    this._crackle(0.02, 0.5, 170, { freq: 3800, gain: 0.12 });
    for (let i = 0; i < 7; i++) this._anvil(0.12 + i * 0.07 + Math.random() * 0.05, 1500 + Math.random() * 900, 0.018);
  }

  /** La hoja corta el botón: un zumbido de aire, el filo que raspa y la madera que se raja. */
  _slash() {
    this._noise1({ dur: 0.2, type: 'bandpass', freq: 900, freqEnd: 4200, q: 1.4, gain: 0.2, attack: 0.02, wet: true });
    this._noise1({ t: 0.03, dur: 0.16, type: 'highpass', freq: 5000, gain: 0.07, attack: 0.01, wet: false });
    this._anvil(0.05, 1960, 0.05);
    this._crackle(0.06, 0.22, 140, { freq: 3000, gain: 0.1 });
    this._wood(0.07, 0.3, 300);
  }

  /** Censura: el pitido de la tele tapando la mala palabra. */
  _bleep() {
    this._tone({ freq: 1000, dur: 0.42, gain: 0.07, type: 'sine', attack: 0.004, wet: false });
  }

  /** Respuesta discreta a un código equivocado. */
  /** Código equivocado: madera hueca y un bocinazo grave que baja. */
  _error() {
    this._wood(0, 0.22, 180);
    this._wood(0.12, 0.2, 150);
    this._brass({ t: 0.05, freq: 110, dur: 0.38, gain: 0.07, attack: 0.03, bright: 700, wet: false });
    this._brass({ t: 0.05, freq: 116.5, dur: 0.38, gain: 0.05, attack: 0.03, bright: 700, wet: false });
  }


  /**
   * Glitch digital (el nombre que cambia de apodo): ráfagas cortas y entrecortadas de
   * ruido «roto» (reducido a pocos bits) y pitidos cuadrados que saltan de tono,
   * con algún corte seco en el medio. Dura lo mismo que el desarme de las letras (~0,45 s).
   */
  _glitch() {
    const ctx = this.ctx, t0 = ctx.currentTime + 0.005;
    const out = ctx.createGain();
    out.gain.value = 0.11;
    // bitcrusher: el sonido escalonado, como de señal rota
    const crush = ctx.createWaveShaper();
    const steps = 6, curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.round(x * steps) / steps; }
    crush.curve = curve;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 220;
    // y sin los agudos más filosos, para que no lastime con auriculares
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = 0.5;
    crush.connect(hp).connect(lp).connect(out).connect(this.master);
    const noise = this._noiseBuffer();
    let t = t0;
    const end = t0 + 0.44;
    while (t < end) {
      const len = 0.012 + Math.random() * 0.045;
      if (Math.random() < 0.18) { t += len; continue; } // un corte: silencio
      const g = ctx.createGain();
      const a = 0.5 + Math.random() * 0.5; // fuerte antes del bitcrusher: si no, los pocos bits lo apagan
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a, t + 0.002);
      g.gain.setValueAtTime(a, t + len - 0.003);
      g.gain.linearRampToValueAtTime(0, t + len);
      g.connect(crush);
      if (Math.random() < 0.55) {
        // ruido filtrado en una banda que salta
        const src = ctx.createBufferSource();
        src.buffer = noise;
        src.playbackRate.value = 0.4 + Math.random() * 1.6;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.Q.value = 2 + Math.random() * 6;
        bp.frequency.value = 600 + Math.random() * 5200;
        src.connect(bp).connect(g);
        src.start(t, Math.random() * 0.5, len + 0.01);
      } else {
        // pitido cuadrado, con un salto de tono adentro
        const o = ctx.createOscillator();
        o.type = 'square';
        const f = [220, 330, 440, 660, 880, 1320, 1760][(Math.random() * 7) | 0] * (Math.random() < 0.3 ? 0.5 : 1);
        o.frequency.setValueAtTime(f, t);
        o.frequency.setValueAtTime(f * (Math.random() < 0.5 ? 1.5 : 0.75), t + len * 0.5);
        const og = ctx.createGain();
        og.gain.value = 0.55;
        o.connect(og).connect(g);
        o.start(t); o.stop(t + len + 0.01);
      }
      t += len;
    }
    // un «tic» seco al final, cuando el nombre se rearma
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'square'; click.frequency.value = 2400;
    cg.gain.setValueAtTime(0.06, end + 0.02); cg.gain.exponentialRampToValueAtTime(0.0001, end + 0.06);
    click.connect(cg).connect(out);
    click.start(end + 0.02); click.stop(end + 0.07);
    setTimeout(() => out.disconnect(), 1200);
  }

  /** Debajo de la armadura: un roce grave, como si el caballero respirara al moverse. */
  _armor() {
    this._noise1({ dur: 0.9, type: 'lowpass', freq: 160, freqEnd: 420, q: 0.6, gain: 0.05, attack: 0.25 });
  }

  /**
   * Viento: una ráfaga que cruza de un lado al otro (en estéreo, con el humo).
   * dir: 1 = de izquierda a derecha, −1 = al revés.
   */
  _wind({ dir = 1, dur = 3.6, gain = 0.085 } = {}) {
    const ctx = this.ctx, t0 = ctx.currentTime + 0.02;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.35);
    out.gain.setValueAtTime(gain, t0 + dur * 0.55);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (pan) {
      pan.pan.setValueAtTime(-0.75 * dir, t0);
      pan.pan.linearRampToValueAtTime(0.75 * dir, t0 + dur);
      out.connect(pan);
      this._out(pan);
    } else this._out(out);
    const noise = this._noiseBuffer();
    // el cuerpo del viento: ruido en una banda que sube y baja, como una ráfaga
    const body = ctx.createBufferSource();
    body.buffer = noise; body.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(260, t0);
    bp.frequency.exponentialRampToValueAtTime(820, t0 + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(330, t0 + dur);
    body.connect(bp).connect(out);
    // un silbido fino y lejano por encima (un poco fantasmal)
    const wh = ctx.createBufferSource();
    wh.buffer = noise; wh.loop = true;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass'; bp2.Q.value = 9;
    bp2.frequency.setValueAtTime(700, t0);
    bp2.frequency.linearRampToValueAtTime(1040, t0 + dur * 0.5);
    bp2.frequency.linearRampToValueAtTime(820, t0 + dur);
    const g2 = ctx.createGain(); g2.gain.value = 0.55;
    wh.connect(bp2).connect(g2).connect(out);
    // y un rumor grave abajo
    const lo = ctx.createBufferSource();
    lo.buffer = noise; lo.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 140;
    const g3 = ctx.createGain(); g3.gain.value = 0.9;
    lo.connect(lp).connect(g3).connect(out);
    for (const src of [body, wh, lo]) { src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05); }
    setTimeout(() => { out.disconnect(); pan?.disconnect(); }, (dur + 0.5) * 1000);
  }

  /** Una letra de metal se levanta de la mesa. */
  _lift() {
    this._noise1({ dur: 0.07, type: 'bandpass', freq: 1800, freqEnd: 3200, q: 1.2, gain: 0.07, wet: false });
  }

  /** La letra encaja en la cerradura: metal contra piedra. */
  /** La letra encaja en la cerradura: un golpe de yunque. */
  _clink() {
    this._anvil(0, 1180 + Math.random() * 120, 0.075);
    this._thump(0.003, 0.16, 140);
  }


  /** Letras que chocan contra el borde o entre sí. */
  /** Letras que chocan contra el borde o entre sí. */
  _knock() {
    this._wood(0, 0.12, 420 + Math.random() * 260);
    this._anvil(0.002, 2600 + Math.random() * 600, 0.012);
  }


  /* ---------- escena 01: piedra */

  /** Levantar un pedazo de mármol: roce de piedra y un golpecito sordo. */
  _grab() {
    this._noise1({ dur: 0.16, type: 'bandpass', freq: 700, freqEnd: 1400, q: 0.9, gain: 0.11, attack: 0.01, wet: false });
    this._crackle(0.01, 0.12, 90, { freq: 2600, gain: 0.035 });
    this._tone({ freq: 210, freqEnd: 140, dur: 0.09, gain: 0.05, type: 'triangle', wet: false });
  }

  /** El pedazo está cerca de su lugar: un brillo grave, casi imperceptible. */
  _near() {
    this._tone({ freq: 392, dur: 0.5, gain: 0.025, attack: 0.04 });
    this._tone({ freq: 587.33, dur: 0.45, gain: 0.016, attack: 0.05 });
  }

  /** Un pedazo que cae al piso de piedra. */
  _thud() {
    this._thump(0, 0.26, 70);
    this._crackle(0.005, 0.1, 110, { freq: 2000, gain: 0.05 });
  }

  /** Un pedazo que se asienta en el piso (golpe chico). */
  _scrape() {
    this._noise1({ dur: 0.09, type: 'bandpass', freq: 1100, q: 1.1, gain: 0.08, wet: false });
    this._tone({ freq: 150, freqEnd: 90, dur: 0.08, gain: 0.07, type: 'sine', wet: false });
  }

  /** El pedazo encaja: piedra contra piedra, seco y con cuerpo. */
  /** El pedazo encaja: piedra contra piedra, con un golpe de tambor. */
  _stone() {
    this._noise1({ dur: 0.025, type: 'highpass', freq: 1800, gain: 0.22, wet: false });
    this._drum(0.004, 0.32, 78);
    this._noise1({ t: 0.01, dur: 0.18, type: 'lowpass', freq: 1300, freqEnd: 400, gain: 0.1, wet: true });
    this._crackle(0.02, 0.16, 60, { freq: 3200, gain: 0.03 });
  }


  /** El guardián vuelve a estar entero: un golpe grave y un acorde que se abre. */
  /** El guardián vuelve a estar entero: fanfarria de cuernos, tambores y campana. */
  _restore() {
    this._drum(0, 0.45, 62);
    this._drum(0.16, 0.25, 70);
    this._drum(0.3, 0.3, 66);
    const F = [[196, 0.1, 0.18], [261.63, 0.28, 0.18], [329.63, 0.46, 0.18], [392, 0.64, 1.3]];
    F.forEach(([f, t, d]) => {
      this._brass({ t, freq: f, dur: d, gain: 0.075, attack: 0.03, bright: 2600 });
      this._brass({ t, freq: f / 2, dur: d, gain: 0.04, attack: 0.04, bright: 1400 });
    });
    this._drum(0.64, 0.5, 56);
    this._bell(0.66, 392, 0.05, 3);
  }


  /* ---------- escena 03: la mano y el sobre */

  /** La mano con guantelete sube desde la oscuridad: placas de metal que rozan. */
  /** La mano con guantelete sube desde la oscuridad: cota de malla y placas que rozan. */
  _gauntlet() {
    this._noise1({ dur: 1.1, type: 'bandpass', freq: 500, freqEnd: 1100, q: 0.7, gain: 0.05, attack: 0.35 });
    for (let i = 0; i < 16; i++) {
      const t = 0.25 + Math.random() * 0.9;
      this._noise1({ t, dur: 0.012, type: 'bandpass', freq: 5000 + Math.random() * 3000, q: 4, gain: 0.03 + Math.random() * 0.03, wet: false });
    }
    [0.42, 0.9].forEach((t) => this._anvil(t, 1700 + Math.random() * 300, 0.012));
  }


  /** Tomar el sobre de terciopelo: un roce suave de tela. */
  _cloth() {
    this._noise1({ dur: 0.38, type: 'bandpass', freq: 1500, freqEnd: 700, q: 0.6, gain: 0.08, attack: 0.04, wet: false });
    this._noise1({ t: 0.12, dur: 0.3, type: 'lowpass', freq: 900, gain: 0.05, attack: 0.05, wet: false });
  }

  /** El papel sale del sobre. */
  _slide() {
    this._noise1({ dur: 0.55, type: 'bandpass', freq: 2400, freqEnd: 4200, q: 0.8, gain: 0.07, attack: 0.08, wet: false });
  }

  /** La tapa del cofre: bisagras de hierro que crujen y madera que cede. */
  _creak() {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(58, t0);
    o.frequency.linearRampToValueAtTime(74, t0 + 0.5);
    o.frequency.linearRampToValueAtTime(52, t0 + 1.1);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 23;
    const lg = ctx.createGain();
    lg.gain.value = 9;
    lfo.connect(lg).connect(o.frequency);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900;
    f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
    o.connect(f).connect(g);
    this._out(g);
    o.start(t0); lfo.start(t0);
    o.stop(t0 + 1.25); lfo.stop(t0 + 1.25);
    this._thump(1.05, 0.22, 75);
  }

  /** Humo que sale del cofre: un soplo grave que se abre y se apaga. */
  _smoke() {
    this._noise1({ dur: 2.6, type: 'lowpass', freq: 260, freqEnd: 1300, q: 0.4, gain: 0.09, attack: 0.5 });
    this._noise1({ t: 0.2, dur: 2.2, type: 'bandpass', freq: 600, freqEnd: 250, q: 0.6, gain: 0.04, attack: 0.6 });
  }

  /** El Funko sale de la caja: un soplo que sube y un brillo de campanas. */
  _rise() {
    this._noise1({ dur: 2.2, type: 'bandpass', freq: 300, freqEnd: 2400, q: 0.6, gain: 0.07, attack: 0.7 });
    this._noise1({ t: 0.1, dur: 1.4, type: 'lowpass', freq: 200, freqEnd: 700, gain: 0.06, attack: 0.4 });
    [587.33, 880, 1174.66, 1760].forEach((f, i) =>
      this._tone({ t: 0.9 + i * 0.16, freq: f, dur: 2 - i * 0.3, gain: 0.04 / (i + 1), attack: 0.02 }));
    this._thump(2.2, 0.16, 90);
  }

  /** Un balde de pintura que se vuelca: gorgoteo espeso. */
  _paint() {
    for (let i = 0; i < 5; i++) {
      const t = i * 0.09 + Math.random() * 0.04;
      const f = 260 + Math.random() * 180;
      this._tone({ t, freq: f, freqEnd: f * 1.9, dur: 0.09, gain: 0.07, type: 'sine', wet: false });
    }
    this._noise1({ t: 0.05, dur: 0.7, type: 'lowpass', freq: 900, freqEnd: 300, q: 0.8, gain: 0.08, attack: 0.08 });
    this._noise1({ t: 0.4, dur: 0.25, type: 'bandpass', freq: 1400, q: 1.2, gain: 0.05, wet: true });
  }

  /* ---------- sonidos de movimiento e interacción (cortos y bajos, para repetirse) */

  /** La pregunta aparece: un soplo grave y aire. */
  _whisper() {
    this._noise1({ dur: 1.6, type: 'bandpass', freq: 900, freqEnd: 400, q: 0.5, gain: 0.05, attack: 0.5 });
    this._tone({ t: 0.1, freq: 73.4, dur: 2.2, gain: 0.07, type: 'sine', attack: 0.4 });
  }

  /** Un control que se habilita: tic metálico mínimo. */
  _tick() {
    this._tone({ freq: 2400, freqEnd: 1900, dur: 0.06, gain: 0.025, wet: true });
    this._noise1({ dur: 0.02, type: 'highpass', freq: 4500, gain: 0.04, wet: false });
  }

  /** Piedra que se mueve por el aire: grano áspero, muy corto. */
  _grit() {
    const f = 700 + Math.random() * 900;
    this._noise1({ dur: 0.09 + Math.random() * 0.06, type: 'bandpass', freq: f, freqEnd: f * 0.7, q: 1.1, gain: 0.035, attack: 0.02, wet: false });
  }

  /** El pedazo se aleja de su lugar: la vibración se corta. */
  _away() {
    this._tone({ freq: 330, freqEnd: 247, dur: 0.18, gain: 0.025, type: 'sine', wet: false });
  }

  /** Destello al encajar: campanita y polvo brillante. */
  /** Destello al encajar: una campanita de bronce. */
  _chime() {
    const base = [659.25, 783.99, 880, 987.77][Math.floor(Math.random() * 4)];
    this._bell(0, base * 2, 0.03, 1.4);
    this._crackle(0.02, 0.4, 40, { freq: 6500, gain: 0.014 });
  }


  /** Soplo de cámara que se acerca. */
  /** Espada que corta el aire. */
  _whoosh() {
    this._noise1({ dur: 0.5, type: 'bandpass', freq: 600, freqEnd: 3800, q: 2.2, gain: 0.16, attack: 0.22 });
    this._noise1({ t: 0.12, dur: 0.9, type: 'bandpass', freq: 250, freqEnd: 1200, q: 0.7, gain: 0.04, attack: 0.4 });
  }


  /** Letra de metal arrastrada: roce fino. */
  _metal() {
    const f = 2600 + Math.random() * 1600;
    this._noise1({ dur: 0.07, type: 'bandpass', freq: f, q: 3, gain: 0.022, attack: 0.01, wet: false });
  }

  /** La letra pasa sobre un hueco de la cerradura. */
  /** La letra pasa sobre un hueco de la cerradura. */
  _hover() {
    this._wood(0, 0.08, 880);
  }


  /** Pluma sobre papel: la tinta de un párrafo. */
  _quill() {
    for (let i = 0; i < 5; i++) {
      this._noise1({ t: i * 0.07 + Math.random() * 0.03, dur: 0.05 + Math.random() * 0.05, type: 'bandpass', freq: 3800 + Math.random() * 1800, freqEnd: 2600, q: 2.2, gain: 0.018, attack: 0.01, wet: false });
    }
  }

  /** Papel que se mueve con el scroll. */
  _rustle() {
    this._noise1({ dur: 0.22, type: 'bandpass', freq: 2000 + Math.random() * 1200, freqEnd: 1300, q: 0.9, gain: 0.03, attack: 0.05, wet: false });
  }

  /** La figura gira con el dedo: aire que pasa. */
  _turn() {
    this._noise1({ dur: 0.28, type: 'bandpass', freq: 500 + Math.random() * 300, freqEnd: 1100, q: 0.8, gain: 0.03, attack: 0.08, wet: false });
  }

  /** Teclas de la máquina del telegrama. */
  _type() {
    this._noise1({ dur: 0.025, type: 'bandpass', freq: 1800 + Math.random() * 800, q: 1.5, gain: 0.07, wet: false });
    this._tone({ freq: 140, freqEnd: 90, dur: 0.04, gain: 0.04, type: 'triangle', wet: false });
  }

  /** Bolas de Navidad de vidrio que se tocan: un tintineo corto. */
  _glass() {
    const f = 2300 + Math.random() * 900;
    this._tone({ freq: f, dur: 0.35, gain: 0.035, type: 'sine', attack: 0.002 });
    this._tone({ freq: f * 2.76, dur: 0.18, gain: 0.014, type: 'sine', attack: 0.002 });
    this._noise1({ dur: 0.015, type: 'highpass', freq: 5000, gain: 0.05, wet: false });
  }

  /** Golpes desde adentro del cofre: madera gruesa, bisagras de hierro que tiemblan. */
  _bang() {
    this._drum(0, 0.38, 84);
    this._wood(0.004, 0.22, 230);
    this._wood(0.03, 0.12, 330);
    for (let i = 0; i < 5; i++) this._noise1({ t: 0.02 + i * 0.035 + Math.random() * 0.02, dur: 0.015, type: 'bandpass', freq: 2800 + Math.random() * 1600, q: 3, gain: 0.05, wet: false });
  }

  /** El Caballero grita apagado, desde adentro de la caja: «¡a-bri-me!». */
  _shout() {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const syl = [[0, 0.12, 210], [0.15, 0.1, 235], [0.28, 0.24, 190]];
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 650;
    bp.Q.value = 2.4;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100; // apagado por la madera
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    bp.connect(lp).connect(g);
    this._out(g, true);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const end = t0 + 0.6;
    syl.forEach(([t, d, f]) => {
      o.frequency.setValueAtTime(f, t0 + t);
      o.frequency.linearRampToValueAtTime(f * 0.9, t0 + t + d);
      g.gain.setValueAtTime(0.0001, t0 + t);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + d);
      bp.frequency.setValueAtTime(t === 0.15 ? 900 : 620, t0 + t); // las vocales cambian
    });
    o.connect(bp);
    o.start(t0);
    o.stop(end);
  }

  /** Una bola contra la madera del cofre. */
  _woodtap() {
    this._noise1({ dur: 0.04, type: 'bandpass', freq: 700, q: 1.5, gain: 0.12, wet: false });
    this._tone({ freq: 240, freqEnd: 160, dur: 0.07, gain: 0.05, type: 'triangle', wet: false });
    this._tone({ t: 0.005, freq: 2600, dur: 0.2, gain: 0.015, type: 'sine' });
  }

  /** Código correcto: cerrojo + campana. */
  /** Código correcto / cofre: cerrojo de hierro, trinquete y un llamado de cuerno. */
  _unlock() {
    this._anvil(0, 820, 0.05);
    [0.05, 0.09, 0.13].forEach((t) => this._noise1({ t, dur: 0.02, type: 'bandpass', freq: 2400, q: 3, gain: 0.12, wet: false }));
    this._thump(0.16, 0.34, 110);
    this._noise1({ t: 0.16, dur: 0.05, type: 'highpass', freq: 2200, gain: 0.3, wet: false });
    this._brass({ t: 0.32, freq: 261.63, dur: 0.22, gain: 0.07, attack: 0.03, bright: 2200 });
    this._brass({ t: 0.56, freq: 392, dur: 1.1, gain: 0.08, attack: 0.04, bright: 2600 });
    this._brass({ t: 0.56, freq: 196, dur: 1.1, gain: 0.045, attack: 0.05, bright: 1300 });
  }


  /** Sello de goma sobre papel. */
  /** Sello de lacre / estampa: un golpe seco con cuerpo. */
  _stamp() {
    this._drum(0, 0.3, 96);
    this._wood(0, 0.14, 300);
    this._noise1({ dur: 0.05, freq: 1500, gain: 0.1, wet: false });
  }

  /** El documento se despliega. */
  _unfold() {
    this._noise1({ dur: 1.1, freq: 900, freqEnd: 2800, q: 0.6, gain: 0.12, attack: 0.25 });
    this._crackle(0.1, 0.9, 40, { freq: 2400, gain: 0.05 });
  }


  /** Desintegración del papel: polvo, ceniza y un grave que se aleja. */
  _disintegrate() {
    const ctx = this.ctx;
    this._noise1({ dur: 4.2, type: 'lowpass', freq: 5000, freqEnd: 300, q: 0.3, gain: 0.14, attack: 0.6 });
    this._crackle(0.2, 3.4, 70, { freq: 3800, gain: 0.05 });
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(55, t0);
    o.frequency.exponentialRampToValueAtTime(41, t0 + 4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.4);
    o.connect(g);
    this._out(g);
    o.start(t0);
    o.stop(t0 + 4.5);
  }

  /** La figura aparece: un pad que se abre y un brillo agudo. */
  /** La figura aparece: un acorde de metales que se abre sobre el pad, con campana. */
  _reveal() {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(200, t0);
    f.frequency.exponentialRampToValueAtTime(1800, t0 + 2.6);
    f.frequency.exponentialRampToValueAtTime(500, t0 + 5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.06, t0 + 1.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 5.2);
    f.connect(g);
    this._out(g);
    [110, 164.81, 220, 277.18].forEach((fr, i) => {
      [-6, 6].forEach((det) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = fr;
        o.detune.value = det + i;
        o.connect(f);
        o.start(t0);
        o.stop(t0 + 5.3);
      });
    });
    this._drum(0.9, 0.4, 60);
    [[220, 0.9], [277.18, 0.9], [329.63, 0.9], [440, 0.9]].forEach(([fr, t], i) =>
      this._brass({ t: t + i * 0.04, freq: fr, dur: 2.2, gain: 0.045, attack: 0.35, bright: 2000 }));
    this._bell(1.1, 440, 0.04, 3);
  }


  /** Cierre de la experiencia: una campana grave. */
  /** Cierre de la experiencia: la campana grande del castillo y un cuerno lejano. */
  _close() {
    this._drum(0, 0.4, 56);
    this._bell(0.02, 196, 0.14, 5.5);
    this._brass({ t: 0.6, freq: 98, dur: 2.4, gain: 0.045, attack: 0.5, bright: 700 });
    this._brass({ t: 0.6, freq: 146.83, dur: 2.4, gain: 0.03, attack: 0.6, bright: 800 });
    this._bell(2.2, 196, 0.07, 4.5);
  }

  /* ------------------------------------------------------------ agua (el espejo) */
  /** Una gota: un seno que sube rápido de tono («plip»). */
  _drop(t = 0, f = 800, gain = 0.02, wet = true) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + t;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.5, t0);
    o.frequency.exponentialRampToValueAtTime(f * 1.6, t0 + 0.055);
    o.frequency.exponentialRampToValueAtTime(f * 1.75, t0 + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(gain * 0.25, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.17);
    o.connect(g);
    this._out(g, wet);
    o.start(t0);
    o.stop(t0 + 0.2);
  }

  /** Un oleaje sordo: ruido grave que se abre y se cierra. */
  _swell(t = 0, dur = 1.4, gain = 0.03, lo = 160, hi = 700) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + t;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer();
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 3;
    f.frequency.setValueAtTime(lo, t0);
    f.frequency.exponentialRampToValueAtTime(hi, t0 + dur * 0.45);
    f.frequency.exponentialRampToValueAtTime(lo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g);
    this._out(g, true);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + dur + 0.05);
  }

  _bubbles(t = 0, n = 6, gain = 0.008, f = 900) {
    for (let i = 0; i < n; i++) this._drop(t + i * (0.04 + Math.random() * 0.07), f * (0.7 + Math.random() * 0.9), gain * (0.5 + Math.random() * 0.6));
  }

  // caminar hacia el espejo: gotitas en vez de pasos
  _mstep() { /* los pasos son grabados (paso_N); si todavía no bajaron, silencio: nada de gotas */ }
  // llegar: el agua se mueve
  _marrive() { this._swell(0, 1.6, 0.022); }
  // apoyar el dedo en el vidrio
  _mpress() { this._drop(0, 480, 0.02); this._drop(0.08, 950, 0.008); }
  // cada onda mientras se aprieta
  _mdrip() { this._drop(0, 700 + Math.random() * 700, 0.006 + Math.random() * 0.004); }
  // la palabra empieza a formarse
  _mwhisper() { this._bubbles(0, 7, 0.007, 1100); }
  // la palabra aparece entera: una gota grave que resuena
  _mbell() { this._drop(0, 260, 0.03); this._swell(0.05, 2.2, 0.014, 140, 520); this._bubbles(0.3, 5, 0.006, 1300); }
  // el Caballero aparece en el agua
  _mboom() {
    this._swell(0, 2.4, 0.045, 90, 420);
    this._tone({ freq: 62, freqEnd: 40, dur: 1.4, gain: 0.04, type: 'sine', attack: 0.08 });
    this._bubbles(0.1, 10, 0.007, 700);
  }

  /** Fondo de agua muy bajo frente al espejo: un rumor grave. */
  water(on) {
    if (!on) {
      clearTimeout(this._waterT); this._waterT = 0;
      if (this._waterBed) {
        const { src, g } = this._waterBed; this._waterBed = null;
        try { g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.4); src.stop(this.ctx.currentTime + 2); } catch (e) { /* ya parado */ }
      }
      return;
    }
    if (!this.ready || this._waterBed) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer();
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 340;
    f.Q.value = 1.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lg = ctx.createGain();
    lg.gain.value = 120;
    lfo.connect(lg).connect(f.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.setTargetAtTime(0.012, ctx.currentTime, 1.2);
    src.connect(f).connect(g);
    this._out(g, true);
    src.start(); lfo.start();
    src.onended = () => { try { lfo.stop(); } catch (e) { /* nada */ } };
    this._waterBed = { src, g };   // (sin gotas sueltas: sólo el rumor)
  }

  /** Como play(), pero si el audio grabado todavía se está bajando (el primer toque de todos)
      lo espera hasta `ms`; si no llega a tiempo suena el golpe de metal sintetizado. */
  playSoon(name, ms = 900) {
    if (!this.ready) return;
    const sx = SFX[name];
    const all = sx ? [sx.f[0], ...(sx.l || []).map((y) => y.f[0])] : [];
    const ok = () => all.every((n) => this._buf?.[n]);
    if (!sx || ok()) { this.play(name); return; }
    const t0 = performance.now();
    const check = () => {
      if (ok()) this.play(name);
      else if (performance.now() - t0 > ms) { try { this._anvil(0, 1240, 0.12); this._thump(0.04, 0.4, 80); } catch (e) { /* sin audio */ } }
      else setTimeout(check, 40);
    };
    check();
  }

  /** Un audio grabado en loop que entra y sale con fundido (la lluvia, el agua del espejo).
      on=false lo apaga. Si todavía no bajó, empieza apenas llegue (mientras siga pedido). */
  loop(name, on, { gain, fade = 0.8 } = {}) {
    this._loops ||= {};
    this._want ||= {};
    this._want[name] = on;
    const cur = this._loops[name];
    const ctx = this.ctx;
    if (!on) {
      if (cur && ctx) {
        delete this._loops[name];
        const t = ctx.currentTime;
        cur.g.gain.cancelScheduledValues(t);
        cur.g.gain.setTargetAtTime(0.0001, t, fade / 3);
        try { cur.src.stop(t + fade * 2); } catch (e) { /* ya parado */ }
      }
      return;
    }
    // sin audio todavía (nadie tocó la pantalla): queda pedido y arranca apenas se habilite
    if (!this.ready || !this._buf?.[SFX[name]?.f[0]]) {
      clearTimeout(this['_loopT' + name]);
      this['_loopT' + name] = setTimeout(() => { if (this._want[name]) this.loop(name, true, { gain, fade }); }, 150);
      if (!this.ready) return;
    }
    const level = gain ?? SFX[name]?.g ?? 0.3;
    if (cur) { cur.g.gain.setTargetAtTime(level, ctx.currentTime, fade / 3); return; }
    const b = this._buf?.[SFX[name]?.f[0]];
    if (!b) return;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.loop = true;
    src.loopStart = 0.06;                 // el mp3 trae un silencio mínimo en las puntas
    src.loopEnd = b.duration - 0.06;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.setTargetAtTime(level, ctx.currentTime, fade / 3);
    src.connect(g).connect(this.master);
    src.start(ctx.currentTime, Math.random() * (b.duration - 1));
    this._loops[name] = { src, g };
  }

  /** Un trueno lejano: un crujido (si está cerca) y un retumbo grave que va y viene. */
  _thunder({ near = 0.4 } = {}) {
    // con cuerpo en medios para que se oiga en el parlante del teléfono, pero por debajo de la voz
    const g = 0.08 + near * 0.08;
    if (near > 0.55) this._noise1({ dur: 0.35, type: 'highpass', freq: 1400, gain: g * 0.4, attack: 0.004, freqEnd: 500 });
    this._swell(0.05, 4.6, g, 70, 420);
    this._swell(0.4, 3.6, g * 0.7, 60, 300);
    this._swell(1.3, 3.2, g * 0.45, 50, 220);
    this._tone({ t: 0.08, freq: 55, freqEnd: 36, dur: 2.6, gain: g * 0.6, type: 'sine', attack: 0.2 });
  }

  /** Espera (hasta `ms`) a que un audio grabado esté cargado; resuelve true si llegó. */
  whenClip(name, ms = 4000) {
    const n = SFX[name]?.f[0];
    return new Promise((res) => {
      const t0 = performance.now();
      const check = () => {
        if (this._buf?.[n]) return res(true);
        if (performance.now() - t0 > ms) return res(false);
        setTimeout(check, 100);
      };
      check();
    });
  }

  /** Toca un audio grabado tal cual (sin variar el tono) y devuelve su duración; 0 si no está listo. */
  clip(name) {
    if (!this.ready) return 0;
    const n = SFX[name]?.f[0], b = this._buf?.[n];
    if (!b) return 0;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    const g = this.ctx.createGain();
    g.gain.value = SFX[name].g ?? 1;
    src.connect(g).connect(this.master);
    src.start();
    return b.duration;
  }
}

export const audio = new AudioController();
