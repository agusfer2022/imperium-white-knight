/* El sobre de terciopelo (parte de la escena 03).
   0. Una mano con guantelete sube de la oscuridad y le entrega el sobre: Juan lo toma.
   1. Juan rompe el sello de bronce.
   2. La solapa se abre.
   3. Arrastra la carta hacia arriba y la saca del sobre.
   4. La carta, doblada en tres, se despliega.
   play() se resuelve cuando la carta ya está desplegada. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, escapeHTML as e } from '../core/utils.js';
import { handArrow } from '../core/icons.js';

// absoluta: un url() relativo dentro de una custom property se resuelve contra la hoja de estilos (css/)
const IMG = new URL('assets/letter/envelope.webp', document.baseURI).href;
const SEAL = 'assets/letter/seal.webp';
const HAND = 'assets/letter/hand.webp';          // la mano sosteniendo el sobre (foto 9:16)
const HAND_EMPTY = 'assets/letter/hand-empty.webp'; // la misma mano, ya sin el sobre
/* Dónde está el sobre dentro de la foto de la mano (en fracciones de la foto). */
const HAND_ENV = { x: 0.193, y: 0.36, w: 0.612, h: 0.256 };

/* Geometría de la foto del sobre (en % del sobre). */
const FLAP = [[0, 0], [100, 0], [100, 3.7], [61.9, 53.3], [49.9, 69.5], [38.8, 55.7], [0, 4.3]];
const poly = (pts) => `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
const FLAP_CLIP = poly(FLAP);
const FLAP_BACK_CLIP = poly(FLAP.map(([x, y]) => [x, 100 - y])); // la cara interior, vista girada
const POCKET_CLIP = poly([[0, 4.3], [38.8, 55.7], [49.9, 69.5], [61.9, 53.3], [100, 3.7], [100, 100], [0, 100]]);
/* El sello se parte por una grieta irregular: la mitad de arriba se va con la solapa. */
const CRACK = [[100, 44], [82, 49], [66, 43], [52, 53], [38, 46], [22, 52], [0, 47]];
const SEAL_TOP = poly([[0, 0], [100, 0], ...CRACK]);
const SEAL_BOTTOM = poly([...[...CRACK].reverse(), [100, 100], [0, 100]]);

export class Envelope {
  constructor() {
    this.t = TEXT.envelope;
  }

  mount() {
    const t = this.t;
    const root = el(`
      <div class="env" style="--img:url(${IMG})">
        <div class="env__hand" aria-hidden="true">
          <img class="env__handimg env__handimg--empty" src="${HAND_EMPTY}" alt="" decoding="async">
          <img class="env__handimg env__handimg--full" src="${HAND}" alt="" decoding="async">
        </div>
        <button class="env__take" type="button" tabindex="-1" aria-label="${e(t.handLabel)}"></button>
        <p class="annot env__hint env__hint--take" aria-hidden="true">${e(t.handHint)}
          <svg viewBox="0 0 12 18"><path d="M6 17V2M1 7l5-5 5 5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
        </p>
        <p class="annot env__hint env__hint--pull" aria-hidden="true">
          <svg viewBox="0 0 12 18"><path d="M6 17V2M1 7l5-5 5 5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
          ${e(t.pullHint)}
        </p>
        <div class="env__stage">
          <div class="env__back" aria-hidden="true"></div>

          <button class="env__card" type="button" tabindex="-1" aria-label="${e(t.pullLabel)}">
            <span class="env__panel env__panel--b" aria-hidden="true"><span class="env__face env__face--in"></span></span>
            <span class="env__panel env__panel--m" aria-hidden="true"><span class="env__face env__face--in"></span></span>
            <span class="env__panel env__panel--t" aria-hidden="true">
              <span class="env__face env__face--in"></span>
              <span class="env__face env__face--out">
                <span class="env__to">${e(t.to)}</span>
                <span class="env__num">— XIII —</span>
              </span>
            </span>
          </button>

          <div class="env__pocket" aria-hidden="true" style="clip-path:${POCKET_CLIP}"></div>
          <img class="env__sealhalf env__sealhalf--b" src="${SEAL}" alt="" aria-hidden="true" style="clip-path:${SEAL_BOTTOM}">

          <div class="env__flap" aria-hidden="true">
            <div class="env__flapface env__flapface--front" style="clip-path:${FLAP_CLIP}"></div>
            <img class="env__sealhalf env__sealhalf--t" src="${SEAL}" alt="" style="clip-path:${SEAL_TOP}">
            <div class="env__flapface env__flapface--back" style="clip-path:${FLAP_BACK_CLIP}"></div>
          </div>

          <button class="env__seal" type="button" aria-label="${e(t.sealLabel)}"></button>
        </div>
        <p class="annot env__hint env__hint--seal" aria-hidden="true">${e(t.sealHint)} ${handArrow('env__harrow')}</p>

      </div>`);
    this.root = root;
    this.stage = root.querySelector('.env__stage');
    this.card = root.querySelector('.env__card');
    this.sealBtn = root.querySelector('.env__seal');
    this.takeBtn = root.querySelector('.env__take');
    this.handFull = root.querySelector('.env__handimg--full');
    return root;
  }

  /* ----------------------------------------------------------- la mano entrega el sobre */
  /** Rectángulo (en pantalla) del sobre dentro de la foto de la mano. */
  _handEnvRect() {
    const r = this.handFull.getBoundingClientRect();
    return { left: r.left + r.width * HAND_ENV.x, top: r.top + r.height * HAND_ENV.y, width: r.width * HAND_ENV.w, height: r.height * HAND_ENV.h };
  }

  /** El botón invisible sobre el sobre de la foto (medido sin la animación de entrada de la mano). */
  _placeTake() {
    const w = this.handFull.offsetWidth, h = this.handFull.offsetHeight;
    const left = (this.root.clientWidth - w) / 2 + w * HAND_ENV.x;
    const top = h * HAND_ENV.y;
    Object.assign(this.takeBtn.style, {
      left: `${left}px`, top: `${top}px`, width: `${w * HAND_ENV.w}px`, height: `${h * HAND_ENV.h}px`,
    });
    this.root.style.setProperty('--take-top', `${top}px`);
  }

  async _handOver() {
    const rm = reducedMotion();
    try {
      await this.handFull.decode();
    } catch (err) {
      return null; // sin la foto, el sobre aparece solo
    }
    if (!this.root.isConnected) return null;
    this.root.classList.add('is-hand');
    this._placeTake();
    this._onResize = () => { if (!this._handTaken) this._placeTake(); };
    addEventListener('resize', this._onResize);

    const taken = new Promise((r) => { this._takeNow = r; });
    const take = (byKeyboard) => this._takeNow?.(byKeyboard);
    let y0 = null;
    this.takeBtn.addEventListener('pointerdown', (ev) => { y0 = ev.clientY; this.takeBtn.setPointerCapture?.(ev.pointerId); });
    this.takeBtn.addEventListener('pointermove', (ev) => { if (y0 !== null && y0 - ev.clientY > 14) { y0 = null; take(false); } });
    this.takeBtn.addEventListener('pointerup', () => { y0 = null; });
    this.takeBtn.addEventListener('click', (ev) => take(ev.detail === 0));

    requestAnimationFrame(() => requestAnimationFrame(() => this.root.classList.add('is-hand-in')));
    audio.play('gauntlet');
    wait(rm ? 50 : 1500).then(() => {
      if (this._handTaken) return;
      this.root.classList.add('is-hand-ready');
      this.takeBtn.tabIndex = 0;
      this.takeBtn.focus({ preventScroll: true, focusVisible: false });
    });

    const byKeyboard = await taken;
    this._handTaken = true;
    this.takeBtn.tabIndex = -1;
    this.takeBtn.disabled = true;
    audio.play('cloth');
    haptic(10);

    // El sobre de la foto pasa a ser el sobre de verdad: arranca exactamente donde estaba en la mano.
    const from = this._handEnvRect();
    const st = this.stage;
    st.style.transition = 'none';
    st.style.transform = 'none';
    const to = st.getBoundingClientRect();
    const sc = from.width / to.width;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    st.style.transform = `translate(${dx}px, ${dy}px) scale(${sc})`;
    st.style.opacity = '1';
    void st.offsetWidth;
    this.root.classList.add('is-taken', 'is-in');
    requestAnimationFrame(() => {
      st.style.transition = '';
      st.style.transform = '';
      st.style.opacity = '';
    });
    return byKeyboard;
  }

  /** Espera toda la secuencia. */
  play() {
    return new Promise((resolve) => {
      this._resolve = resolve;
      this.sealBtn.addEventListener('click', (ev) => this.breakSeal(ev.detail === 0), { once: true });
      this._bindPull();
      this._handOver().then((byKeyboard) => {
        if (byKeyboard === null) requestAnimationFrame(() => this.root.classList.add('is-in'));
        setTimeout(() => this.sealBtn.focus({ preventScroll: true, focusVisible: !!byKeyboard }), reducedMotion() ? 50 : 1200);
      });
    });
  }

  async breakSeal(byKeyboard = false) {
    if (this.broken) return;
    this.broken = true;
    this.sealBtn.disabled = true;
    audio.play('enter');
    haptic([18, 40, 12]);
    const rm = reducedMotion();
    this.root.classList.add('is-cracked');
    await wait(rm ? 120 : 520);
    audio.play('unfold');
    this.root.classList.add('is-open');
    await wait(rm ? 60 : 650);
    this.root.classList.add('is-flap-back'); // ya pasó la vertical: la solapa queda detrás de la carta
    await wait(rm ? 60 : 600);
    this.pull = -0.2 * this.stage.clientHeight;
    this.card.style.setProperty('--pull', `${this.pull}px`);
    this.root.classList.add('is-peek');
    this.card.tabIndex = 0;
    // con teclado el foco sigue a la carta; con el dedo no hace falta el anillo de foco
    if (byKeyboard) this.card.focus({ preventScroll: true });
    this.ready = true;
    if (this._early) this.takeOut(true); // la tocaron mientras se abría la solapa
  }

  /* ----------------------------------------------------------- sacar la carta */
  _bindPull() {
    const card = this.card;
    let startY = 0, base = 0, dragging = false, moved = 0;
    const H = () => this.stage.clientHeight;
    const peek = () => -0.2 * H();
    const max = () => -1.02 * H();

    const set = (px) => {
      this.pull = px;
      card.style.setProperty('--pull', `${px}px`);
    };

    card.addEventListener('pointerdown', (ev) => {
      if (!this.ready || this.out) return;
      dragging = true;
      moved = 0;
      startY = ev.clientY;
      base = this.pull ?? peek();
      card.setPointerCapture?.(ev.pointerId);
      this.root.classList.add('is-pulling');
      audio.play('tap');
    });
    card.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      const dy = ev.clientY - startY;
      moved = Math.max(moved, Math.abs(dy));
      // Resistencia suave hacia abajo; libre hacia arriba.
      const next = Math.min(peek() * 0.3, Math.max(max(), base + dy));
      set(next);
      if (next <= max() * 0.96) { dragging = false; this.takeOut(); }
    });
    const end = (ev) => {
      if (!dragging) return;
      dragging = false;
      card.releasePointerCapture?.(ev.pointerId);
      this.root.classList.remove('is-pulling');
      if (moved < 6) return; // fue un toque: lo resuelve el click
      if (this.pull < max() * 0.5) this.takeOut();
      else set(peek());      // vuelve a asomar
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
    // Toque o teclado: la carta sale sola.
    card.addEventListener('click', () => {
      if (!this.ready) { if (this.broken) this._early = true; return; }
      if (!this.out && (this.pull ?? peek()) > max() * 0.5) this.takeOut(true);
    });
  }

  async takeOut(auto = false) {
    if (this.out) return;
    this.out = true;
    this.card.tabIndex = -1;
    const card = this.card;
    const H = this.stage.clientHeight;
    this.root.classList.remove('is-pulling');
    audio.play('slide');
    haptic(12);

    if (auto) {
      // Sale del sobre deslizándose hacia arriba.
      this.root.classList.add('is-sliding');
      card.style.setProperty('--pull', `${-1.02 * H}px`);
      await wait(reducedMotion() ? 60 : 700);
    }

    // De la mano al centro: la carta queda al frente y el sobre se va.
    const r = card.getBoundingClientRect();
    const vw = innerWidth, vh = innerHeight;
    const unfoldedH = r.height * 3;
    const s = Math.min((Math.min(vw * 0.88, 400)) / r.width, (vh * 0.8) / unfoldedH);
    const dx = vw / 2 - (r.left + r.width / 2);
    const dy = vh / 2 - (r.top + r.height / 2);
    card.style.setProperty('--fx', `${dx}px`);
    card.style.setProperty('--fy', `${dy}px`);
    card.style.setProperty('--fs', s.toFixed(3));
    this.root.classList.add('is-free');
    audio.play('unfold');
    await wait(reducedMotion() ? 60 : 900);
    this.root.classList.add('is-unfolded');
    haptic(8);
    await wait(reducedMotion() ? 60 : 1300);
    this._resolve?.();
  }

  /** La capa se desvanece mientras aparece la carta para leer. */
  async dismiss() {
    removeEventListener('resize', this._onResize);
    this.root.classList.add('is-gone');
    await wait(reducedMotion() ? 50 : 800);
    this.root.remove();
  }
}
