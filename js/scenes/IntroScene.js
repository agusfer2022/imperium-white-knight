/* ESCENA 01 — THE ARCHIVE
   Una carpeta de archivo sobre la mesa, cerrada con un hilo y un sello de lacre.
   Romper el sello es la acción: ACCESS THE ARCHIVE. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, escapeHTML as e, askMotionPermission } from '../core/utils.js';
import { iso, lockup, handArrow, arrow } from '../core/icons.js';

// Las dos mitades del lacre (el corte es irregular; los márgenes negativos conservan el relieve y la sombra).
const CRACK = '47% 18%, 56% 34%, 45% 52%, 54% 70%, 46% 86%';
const WAX_HALF_L = `polygon(-30% -30%, 52% -30%, ${CRACK}, 50% 130%, -30% 130%)`;
const WAX_HALF_R = `polygon(52% -30%, 130% -30%, 130% 130%, 50% 130%, ${CRACK.split(', ').reverse().join(', ')})`;

export class IntroScene {
  announce = `${TEXT.intro.brand}. ${TEXT.intro.title}. ${TEXT.intro.subtitle}.`;

  mount() {
    const t = TEXT.intro;
    const root = el(`
      <section aria-labelledby="intro-title">
        <div class="scene__col intro">
          <p class="intro__tx"><i class="ember" aria-hidden="true"></i>${e(t.transmission)} <span>· 25 · XII</span></p>

          <div class="folder intro__folder">
            <span class="folder__tab">${e(TEXT.meta.file)}</span>

            <div class="paper intro__label">
              <span class="tape intro__tape" aria-hidden="true"></span>
              <dl class="typed">
                ${t.fields.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}
              </dl>
            </div>
            <span class="stamp intro__stamp" aria-hidden="true">${e(t.stamp)}</span>

            <div class="plate intro__plate">${lockup('intro__lockup')}</div>

            <h1 class="intro__title" id="intro-title">
              <span class="sr-only">${e(t.brand)} — </span>
              <span class="intro__line">${e(t.title)}</span>
            </h1>
            <p class="intro__sub">${e(t.subtitle)}</p>

            <div class="intro__seal-zone">
              <span class="intro__string" aria-hidden="true"></span>
              <button class="intro__seal" type="button">
                <span class="intro__wax" aria-hidden="true">
                  <span class="wax intro__half" style="clip-path:${WAX_HALF_L}">${iso()}</span>
                  <span class="wax intro__half intro__half--r" style="clip-path:${WAX_HALF_R}">${iso()}</span>
                </span>
                <span class="intro__cta">${e(t.cta)} ${arrow()}</span>
              </button>
              <p class="annot intro__note" aria-hidden="true">${e(t.note)} ${handArrow('intro__harrow')}</p>
            </div>

            <span class="intro__scan" aria-hidden="true"></span>
          </div>
        </div>
      </section>`);

    this.btn = root.querySelector('.intro__seal');
    this.btn.addEventListener('click', () => this.open());
    return root;
  }

  async enter() {
    await wait(30);
    this.root.classList.add('is-in');
    await wait(2600);
  }

  async open() {
    if (this.opened) return;
    this.opened = true;
    audio.unlock();
    askMotionPermission(); // la escena 02 usa la inclinación del teléfono
    audio.play('enter');
    haptic([18, 40, 12]);
    this.root.classList.add('is-broken');
    this.btn.disabled = true;
    await wait(900);
    this.manager.next();
  }

  async leave() {
    this.root.classList.add('is-out');
    await wait(950);
  }
}
