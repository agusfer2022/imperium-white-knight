/* ESCENA 03 — THE LETTER
   La carta aparece como un documento envejecido que se despliega.
   Se lee con scroll vertical; la tinta aparece palabra por palabra a medida que se lee.
   Al final aparece I HAVE READ MY STORY, que dispara la escena 04. */
import { TEXT, LETTER_TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, deckleEdge, reducedMotion, escapeHTML as e, emberButton } from '../core/utils.js';
import { iso, arrow, hint, ISO_PATH } from '../core/icons.js';
import { DisintegrationTransition } from './DisintegrationTransition.js';
import { Envelope } from './Envelope.js';

/* Texto -> HTML de la carta, sin alterar el contenido: sólo se escapa, se respetan los saltos
   y cada palabra va en su propio <span> para que la tinta aparezca palabra por palabra.
   La forma de carta sale del propio texto:
   - primer bloque en mayúsculas: título; el bloque siguiente sin punto final: subtítulo;
   - bloque corto que termina en coma ("Juan,"): saludo;
   - bloques cortos del final ("Te quiero…", "— Agus"): despedida y firma. */
function inkWords(block) {
  let i = 0, inEm = false;
  return block.split('\n').map((line) => line.split(/(\s+)/).map((w) => {
    if (!w) return '';
    if (/^\s+$/.test(w)) return w;
    // __frase__ = destacada: medium y subrayada; el subrayado se dibuja cuando aparece su última palabra
    let pre = '', post = '';
    if (w.startsWith('__')) { w = w.slice(2); pre = '<span class="em" style="--ie:@IE@">'; inEm = true; }
    if (inEm && w.includes('__')) { w = w.replace('__', ''); post = '</span>'; inEm = false; }
    const n = Math.min(i++, 90);
    if (post) pre = pre.replace('@IE@', n);
    return pre + `<span class="w" style="--i:${n}">${e(w)}</span>` + post;
  }).join('')).join('<br>')
    .replace(/@IE@([\s\S]*?)--i:(\d+)">[^<]*<\/span><\/span>/g, (all, mid, n) => all.replace('@IE@', n));
}

function letterToHTML(raw) {
  const blocks = String(raw).replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n+/);
  const plain = blocks.map((b) => b.replace(/__/g, ''));   // las marcas de énfasis no cuentan para la forma
  const roles = blocks.map(() => 'p');
  let k = 0;
  const isTitle = (b) => /\p{Lu}/u.test(b) && b === b.toUpperCase() && b.length < 60;
  if (blocks.length > 3 && isTitle(plain[0])) {
    roles[0] = 'title'; k = 1;
    if (plain[1].length < 90 && !/[.!?:]$/.test(plain[1])) { roles[1] = 'subtitle'; k = 2; }
  }
  if (plain[k] && plain[k].length < 30 && /,$/.test(plain[k])) roles[k] = 'salute';
  let end = blocks.length;
  while (end - 1 > k + 1 && plain[end - 1].length <= 24 && !plain[end - 1].includes('\n')) end--;
  for (let j = end; j < blocks.length; j++) roles[j] = j === blocks.length - 1 && /^[—–-]/.test(plain[j]) ? 'signature' : 'closing';
  const first = roles.indexOf('p');
  if (first >= 0) roles[first] = 'first';

  let html = '';
  blocks.forEach((b, j) => {
    const r = roles[j];
    const words = inkWords(b);
    if (r === 'title') html += `<h2 class="ink letter__title">${words}</h2>`;
    else if (r === 'subtitle') html += `<p class="ink letter__subtitle">${words}</p>`;
    else if (r === 'salute') html += `<p class="ink letter__salute">${words}</p>`;
    else if (r === 'closing' || r === 'signature') {
      if (j === end) html += '<div class="letter__closing">';
      html += `<p class="ink letter__${r}">${words}</p>`;
      if (j === blocks.length - 1) html += '</div>';
    } else html += `<p class="ink${r === 'first' ? ' letter__first' : ''}">${words}</p>`;
  });
  return html;
}

export class LetterScene {
  announce = TEXT.letter.runhead;

  mount() {
    const t = TEXT.letter;
    // window.__IMPERIUM_LETTER__ permite probar con otro texto sin tocar content.js.
    const raw = window.__IMPERIUM_LETTER__ ?? LETTER_TEXT;
    const root = el(`
      <section aria-labelledby="letter-head">
        <div class="scene__col letter">
          <div class="letter__unfold">
            <span class="letter__shadow" aria-hidden="true"></span>
            <article class="paper parchment letter__paper">
              <header class="letter__head">
                <p class="letter__run" id="letter-head"><span>${e(TEXT.meta.file)}</span><span>${e(t.runhead)}</span></p>
                <svg class="seal letter__stamp" viewBox="0 0 100 100" aria-hidden="true">
                  <defs><path id="seal-arc" d="M50 50m-35.5 0a35.5 35.5 0 1 1 71 0a35.5 35.5 0 1 1-71 0"/></defs>
                  <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-width="2.6"/>
                  <circle cx="50" cy="50" r="43.2" fill="none" stroke="currentColor" stroke-width="0.9"/>
                  <circle cx="50" cy="50" r="27.5" fill="none" stroke="currentColor" stroke-width="1.3"/>
                  <text class="seal__tx"><textPath href="#seal-arc" textLength="221" lengthAdjust="spacing">${e(t.stamp)} · Nº 13 ·</textPath></text>
                  <svg x="40.5" y="33" width="19" height="34" viewBox="9.9 5.9 12.2 20.3"><path fill="currentColor" d="${ISO_PATH}"/></svg>
                </svg>
              </header>
              <div class="letter__body">${letterToHTML(raw)}</div>
              <footer class="letter__foot" aria-hidden="true">
                <div class="orn">${iso()}</div>
                <p class="letter__folio">— 13 —</p>
              </footer>
            </article>
            <span class="wax wax--sm letter__seal" aria-hidden="true">${iso()}</span>
          </div>

          <div class="letter__end">
            <button class="ember-btn letter__cta" type="button" tabindex="-1">
              <span class="ember-btn__shine" aria-hidden="true"></span><span class="ember-btn__tx">${e(t.cta)}</span>
            </button>
          </div>
        </div>
        ${hint('down', e(t.scrollHint), 'letter__hint')}
        <div class="letter__progress" aria-hidden="true"><i></i></div>
      </section>`);

    this.paper = root.querySelector('.letter__paper');
    this.unfold = root.querySelector('.letter__unfold');
    this.cta = emberButton(root.querySelector('.letter__cta'));
    this.progress = root.querySelector('.letter__progress i');
    this.endZone = root.querySelector('.letter__end');

    this.cta.addEventListener('click', () => this.finish());

    // Borde irregular del papel, recalculado si cambia el tamaño.
    this.ro = new ResizeObserver(() => {
      const r = this.paper.getBoundingClientRect();
      if (r.width && r.height) this.paper.style.clipPath = deckleEdge(r.width, r.height, { seed: 13 });
    });
    this.ro.observe(this.paper);

    // La tinta se asienta cuando cada párrafo entra en pantalla.
    // Con un scroll rápido un párrafo puede cruzar la pantalla entre dos cuadros:
    // al entintar uno se entintan también todos los anteriores, así nada queda invisible.
    const inks = [...root.querySelectorAll('.ink')];
    const inkUpTo = (idx) => {
      let fresh = 0;
      for (let i = 0; i <= idx; i++) {
        if (inks[i].classList.contains('is-inked')) continue;
        inks[i].classList.add('is-inked');
        this.inkIO.unobserve(inks[i]);
        fresh++;
      }
      // la pluma escribe (sin amontonar sonidos si se scrollea rápido)
      const now = performance.now();
      if (fresh && now - (this._quillT || 0) > 450) { this._quillT = now; audio.play('quill'); }
    };
    this.inkIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const passed = en.rootBounds && en.boundingClientRect.bottom < en.rootBounds.top;
        if (en.isIntersecting || passed) inkUpTo(inks.indexOf(en.target));
      });
    }, { root, rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    // Se empieza a observar recién cuando la carta sale del sobre (antes está oculta).
    this._startInk = () => inks.forEach((p) => this.inkIO.observe(p));

    // El botón aparece sólo al llegar al final.
    this.endIO = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting) && !this.ready) {
        this.ready = true;
        this.root.classList.add('is-end');
        this.cta.tabIndex = 0;
        audio.play('tap');
      }
    }, { root, threshold: 0.6 });
    this.endIO.observe(this.endZone);

    // Primero el sobre: la carta se lee recién cuando Juan la saca.
    this.envelope = new Envelope();
    root.append(this.envelope.mount());
    root.classList.add('is-envelope');

    root.addEventListener('scroll', () => {
      if (root.scrollTop > 40) root.classList.add('has-scrolled');
      // cuánto se leyó (una línea carmesí arriba) y, en el medio de la lectura, los botones
      // de navegación se apartan para no tapar el texto
      const max = Math.max(1, root.scrollHeight - root.clientHeight);
      const k = Math.min(1, root.scrollTop / max);
      if (this.progress) this.progress.style.transform = `scaleX(${k.toFixed(4)})`;
      document.body.classList.toggle('is-reading', !root.classList.contains('is-envelope') && k < 0.93);
      // el pergamino cruje un poco al moverlo
      const now = performance.now();
      const dy = Math.abs(root.scrollTop - (this._lastTop ?? root.scrollTop));
      this._lastTop = root.scrollTop;
      if (dy > 6 && now - (this._rustleT || 0) > 520 && !root.classList.contains('is-envelope')) {
        this._rustleT = now;
        audio.play('rustle');
      }
    }, { passive: true });

    return root;
  }

  async enter(payload) {
    await wait(60);
    // ya leída (se volvió con las flechas): la carta aparece abierta, sin el sobre
    if (!payload?.revisit) await this.envelope.play();
    if (!this.root) return;
    // La carta desplegada pasa a ser el documento para leer.
    this.root.scrollTop = 0;
    this.root.classList.remove('is-envelope');
    this.root.classList.add('is-in', 'from-envelope');
    this.envelope.dismiss();
    await wait(reducedMotion() ? 50 : 500);
    this.root.classList.add('is-open');
    await wait(reducedMotion() ? 0 : 450);
    this._startInk?.();
    // con la carta abierta, los botones de navegación no tapan el texto (vuelven al final)
    if (this.root && !this.ready) document.body.classList.add('is-reading');
  }

  async finish() {
    if (this.finishing || !this.ready) return;
    this.finishing = true;
    audio.play('stamp');
    haptic(16);
    this.cta.classList.add('is-pressed');
    await wait(260);
    this.manager.next();
  }

  /** ESCENA 04 — la desintegración es la salida de la carta. */
  async leave(nextName) {
    document.body.classList.remove('is-reading');
    this.root.classList.add('is-leaving');
    // hacia atrás (con las flechas) la carta sólo se desvanece
    if (nextName !== 'mirror' && nextName !== 'knight') {
      this.root.style.transition = 'opacity 0.6s';
      this.root.style.opacity = '0';
      await wait(600);
      return;
    }
    const folio = document.querySelector('.chrome__folio b');
    if (folio) folio.textContent = '04';
    const transition = new DisintegrationTransition({
      surface: this.root,
      paper: this.paper,
      inks: [...this.root.querySelectorAll('.ink')],
    });
    await transition.play();
  }

  destroy() {
    document.body.classList.remove('is-reading');
    this.root = null;
    this.ro?.disconnect();
    this.inkIO?.disconnect();
    this.endIO?.disconnect();
  }
}
