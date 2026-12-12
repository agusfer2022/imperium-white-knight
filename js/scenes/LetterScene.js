/* ESCENA 03 — THE LETTER
   La carta aparece como un documento envejecido que se despliega.
   Se lee con scroll vertical; la tinta se asienta a medida que se lee.
   Al final aparece I HAVE READ MY STORY, que dispara la escena 04. */
import { TEXT, LETTER_TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, deckleEdge, reducedMotion, escapeHTML as e } from '../core/utils.js';
import { iso, arrow } from '../core/icons.js';
import { DisintegrationTransition } from './DisintegrationTransition.js';
import { Envelope } from './Envelope.js';

/** Texto -> párrafos HTML, sin alterar el contenido: sólo se escapa y se respetan los saltos. */
function letterToHTML(raw) {
  const text = String(raw).replace(/\r\n?/g, '\n').trim();
  return text
    .split(/\n[ \t]*\n+/)
    .map((p) => `<p class="ink">${e(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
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
                <span class="stamp letter__stamp" aria-hidden="true">${e(t.stamp)}</span>
              </header>
              <div class="letter__body">${letterToHTML(raw)}</div>
              <footer class="letter__foot" aria-hidden="true">
                <div class="orn">${iso()}</div>
                <p class="letter__folio">— 13 —</p>
              </footer>
            </article>
            <span class="wax wax--sm letter__seal" aria-hidden="true">${iso()}</span>
            <span class="annot letter__margin" aria-hidden="true">${e(t.margin)}</span>
          </div>

          <div class="letter__end">
            <button class="stamp-btn stamp-btn--bone letter__cta" type="button" tabindex="-1">
              <span class="stamp-btn__ink">${e(t.cta)} ${arrow()}</span>
            </button>
          </div>
        </div>
        <p class="annot letter__hint" aria-hidden="true">${e(t.scrollHint)}
          <svg viewBox="0 0 12 18"><path d="M6 1v15M1 11l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
        </p>
      </section>`);

    this.paper = root.querySelector('.letter__paper');
    this.unfold = root.querySelector('.letter__unfold');
    this.cta = root.querySelector('.letter__cta');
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
      for (let i = 0; i <= idx; i++) {
        if (inks[i].classList.contains('is-inked')) continue;
        inks[i].classList.add('is-inked');
        this.inkIO.unobserve(inks[i]);
      }
    };
    this.inkIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const passed = en.rootBounds && en.boundingClientRect.bottom < en.rootBounds.top;
        if (en.isIntersecting || passed) inkUpTo(inks.indexOf(en.target));
      });
    }, { root, rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    inks.forEach((p) => this.inkIO.observe(p));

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
    }, { passive: true });

    return root;
  }

  async enter() {
    await wait(60);
    await this.envelope.play();
    if (!this.root) return;
    // La carta desplegada pasa a ser el documento para leer.
    this.root.scrollTop = 0;
    this.root.classList.remove('is-envelope');
    this.root.classList.add('is-in', 'from-envelope');
    this.envelope.dismiss();
    await wait(reducedMotion() ? 50 : 500);
    this.root.classList.add('is-open');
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
  async leave() {
    this.root.classList.add('is-leaving');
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
    this.root = null;
    this.ro?.disconnect();
    this.inkIO?.disconnect();
    this.endIO?.disconnect();
  }
}
