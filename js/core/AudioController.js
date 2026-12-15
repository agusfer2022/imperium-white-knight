/* AudioController
   Todos los efectos se sintetizan con Web Audio: no hay archivos que cargar
   y no suena nada hasta que la persona toca algo (unlock() se llama desde
   el primer gesto). Sin música de fondo: sólo efectos breves. */

const MASTER = 0.9;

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
        this.master.connect(comp).connect(out).connect(this.ctx.destination);
        this.reverb = this._makeReverb(2.4);
        this.reverbSend = this.ctx.createGain();
        this.reverbSend.gain.value = 0.28;
        this.reverbSend.connect(this.reverb).connect(this.master);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') this.ctx?.resume?.().catch(() => {});
        });
      }
      if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
      // un sonido vacío dentro del gesto termina de "abrir" el audio en Safari
      const b = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = b;
      src.connect(this.ctx.destination);
      src.start(0);
      this._silentTrack();
    } catch (e) {
      console.warn('[imperium] audio', e);
    }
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

  /* ------------------------------------------------------------ cues */
  play(name) {
    if (!this.ready) return;
    try { this[`_${name}`]?.(); } catch (e) { /* el audio nunca debe romper la historia */ }
  }

  /** Toque sutil sobre un control. */
  _tap() {
    this._noise1({ dur: 0.05, freq: 2600, q: 1.4, gain: 0.12, wet: false });
    this._tone({ freq: 1800, freqEnd: 1200, dur: 0.05, gain: 0.03, wet: false });
  }

  /** Entrada al archivo: el lacre se quiebra y la carpeta se abre. */
  _enter() {
    this._noise1({ dur: 0.09, type: 'highpass', freq: 2500, gain: 0.35, wet: true });
    this._crackle(0.01, 0.12, 120, { freq: 4200, gain: 0.08 });
    this._thump(0.02, 0.45, 80);
    this._noise1({ t: 0.18, dur: 0.75, freq: 1200, freqEnd: 3200, q: 0.7, gain: 0.1, attack: 0.12 });
  }

  /** "Estoy listo": un golpe de tambor hondo, humo que sube y un acorde de metal. */
  _ready() {
    this._thump(0, 0.55, 58);
    this._thump(0.42, 0.3, 52);
    this._noise1({ dur: 2.2, type: 'lowpass', freq: 220, freqEnd: 1600, q: 0.5, gain: 0.08, attack: 0.6 });
    [110, 164.81, 220, 329.63].forEach((f, i) =>
      this._tone({ t: 0.06 + i * 0.05, freq: f, dur: 3.4 - i * 0.4, gain: 0.08 / (i + 1.2), type: i ? 'sine' : 'triangle', attack: 0.04 }));
    [880, 1318.5].forEach((f, i) => this._tone({ t: 0.5 + i * 0.18, freq: f, dur: 2, gain: 0.02, attack: 0.1 }));
  }

  /** Respuesta discreta a un código equivocado. */
  _error() {
    this._tone({ freq: 160, freqEnd: 120, dur: 0.16, gain: 0.22, type: 'triangle', wet: false });
    this._tone({ t: 0.13, freq: 130, freqEnd: 96, dur: 0.22, gain: 0.18, type: 'triangle', wet: false });
  }

  /** Una letra de metal se levanta de la mesa. */
  _lift() {
    this._noise1({ dur: 0.07, type: 'bandpass', freq: 1800, freqEnd: 3200, q: 1.2, gain: 0.07, wet: false });
  }

  /** La letra encaja en la cerradura: metal contra piedra. */
  _clink() {
    this._noise1({ dur: 0.02, type: 'highpass', freq: 3500, gain: 0.28, wet: false });
    this._thump(0.005, 0.16, 140);
    [1312, 2084, 3150].forEach((f, i) =>
      this._tone({ t: 0.004, freq: f * (0.98 + Math.random() * 0.04), dur: 0.5 - i * 0.12, gain: 0.05 / (i + 1), type: 'sine' }));
  }

  /** Letras que chocan contra el borde o entre sí. */
  _knock() {
    this._noise1({ dur: 0.03, type: 'bandpass', freq: 900 + Math.random() * 700, q: 1.6, gain: 0.12, wet: false });
    this._tone({ freq: 620 + Math.random() * 300, freqEnd: 380, dur: 0.06, gain: 0.03, type: 'triangle', wet: false });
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
  _stone() {
    this._noise1({ dur: 0.025, type: 'highpass', freq: 1800, gain: 0.22, wet: false });
    this._thump(0.004, 0.32, 105);
    this._noise1({ t: 0.01, dur: 0.18, type: 'lowpass', freq: 1300, freqEnd: 400, gain: 0.1, wet: true });
    this._crackle(0.02, 0.16, 60, { freq: 3200, gain: 0.03 });
  }

  /** El guardián vuelve a estar entero: un golpe grave y un acorde que se abre. */
  _restore() {
    this._thump(0, 0.36, 62);
    this._noise1({ dur: 1.6, type: 'lowpass', freq: 400, freqEnd: 2600, q: 0.5, gain: 0.06, attack: 0.5 });
    [146.83, 220, 293.66, 440, 587.33].forEach((f, i) =>
      this._tone({ t: 0.08 + i * 0.09, freq: f, dur: 3.2 - i * 0.35, gain: 0.07 / (i + 1.3), attack: 0.05 }));
    [1174.66, 1760].forEach((f, i) => this._tone({ t: 0.9 + i * 0.25, freq: f, dur: 1.6, gain: 0.018, attack: 0.2 }));
  }

  /* ---------- escena 03: la mano y el sobre */

  /** La mano con guantelete sube desde la oscuridad: placas de metal que rozan. */
  _gauntlet() {
    this._noise1({ dur: 1.1, type: 'bandpass', freq: 500, freqEnd: 1100, q: 0.7, gain: 0.05, attack: 0.35 });
    [0.42, 0.62, 0.9].forEach((t, i) => {
      this._noise1({ t, dur: 0.03, type: 'highpass', freq: 3800, gain: 0.06 - i * 0.012, wet: true });
      this._tone({ t, freq: 1900 + i * 240, dur: 0.22, gain: 0.012, type: 'sine' });
    });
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
  _chime() {
    const base = [659.25, 783.99, 880, 987.77][Math.floor(Math.random() * 4)];
    this._tone({ freq: base * 2, dur: 1.1, gain: 0.04, attack: 0.003 });
    this._tone({ t: 0.04, freq: base * 3, dur: 0.8, gain: 0.018, attack: 0.003 });
    this._crackle(0.02, 0.45, 50, { freq: 6500, gain: 0.018 });
  }

  /** Soplo de cámara que se acerca. */
  _whoosh() {
    this._noise1({ dur: 1.3, type: 'bandpass', freq: 250, freqEnd: 1400, q: 0.7, gain: 0.06, attack: 0.55 });
  }

  /** Letra de metal arrastrada: roce fino. */
  _metal() {
    const f = 2600 + Math.random() * 1600;
    this._noise1({ dur: 0.07, type: 'bandpass', freq: f, q: 3, gain: 0.022, attack: 0.01, wet: false });
  }

  /** La letra pasa sobre un hueco de la cerradura. */
  _hover() {
    this._tone({ freq: 1320, dur: 0.07, gain: 0.025, type: 'triangle', wet: false });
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

  /** Una bola contra la madera del cofre. */
  _woodtap() {
    this._noise1({ dur: 0.04, type: 'bandpass', freq: 700, q: 1.5, gain: 0.12, wet: false });
    this._tone({ freq: 240, freqEnd: 160, dur: 0.07, gain: 0.05, type: 'triangle', wet: false });
    this._tone({ t: 0.005, freq: 2600, dur: 0.2, gain: 0.015, type: 'sine' });
  }

  /** Código correcto: cerrojo + campana. */
  _unlock() {
    this._noise1({ dur: 0.03, type: 'highpass', freq: 3000, gain: 0.3, wet: false });
    this._noise1({ t: 0.09, dur: 0.04, type: 'highpass', freq: 2200, gain: 0.35, wet: false });
    this._thump(0.1, 0.3, 120);
    [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) =>
      this._tone({ t: 0.16 + i * 0.015, freq: f, dur: 2.2 - i * 0.3, gain: 0.07 / (i + 1), type: 'sine' }));
  }

  /** Sello de goma sobre papel. */
  _stamp() { this._thump(0, 0.35, 110); this._noise1({ dur: 0.05, freq: 1500, gain: 0.12, wet: false }); }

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
  _reveal() {
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(200, t0);
    f.frequency.exponentialRampToValueAtTime(2400, t0 + 2.6);
    f.frequency.exponentialRampToValueAtTime(500, t0 + 5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.09, t0 + 1.8);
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
    [1760, 2637, 3520].forEach((fr, i) => this._tone({ t: 1.4 + i * 0.22, freq: fr, dur: 1.8, gain: 0.025, attack: 0.3 }));
  }

  /** Cierre de la experiencia: una campana grave. */
  _close() {
    this._thump(0, 0.3, 70);
    [196, 392, 587.33, 784, 1175].forEach((f, i) =>
      this._tone({ t: 0.02, freq: f * (1 + i * 0.002), dur: 4 - i * 0.5, gain: 0.12 / (i + 1.2), attack: 0.004 }));
  }
}

export const audio = new AudioController();
