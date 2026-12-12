/* ESCENA 02 — THE SECRET CODE
   Una ficha de archivo sujeta con un clip. Pide la llave.
   Acepta TRECE o 13 (ver SECRET_CODES en content.js). */
import { TEXT, SECRET_CODES } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, escapeHTML as e } from '../core/utils.js';
import { paperclip, arrow, iso } from '../core/icons.js';

const normalize = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '').toUpperCase();

export class SecretCodeScene {
  announce = `${TEXT.code.line1} ${TEXT.code.line2}`;
  attempts = 0;

  mount() {
    const t = TEXT.code;
    const root = el(`
      <section aria-labelledby="code-title">
        <div class="scene__col code">
          <div class="folder code__folder" aria-hidden="true">
            <span class="folder__tab">${e(TEXT.meta.file)}</span>
            <span class="code__keytag"><i></i>${iso()}<span>KEY REQUIRED</span></span>
          </div>

          <form class="paper paper--ruled code__card" autocomplete="off" novalidate>
            ${paperclip('code__clip')}
            <p class="kicker code__kicker">${e(t.label)}</p>
            <h2 class="code__title" id="code-title">${e(t.line1)}</h2>
            <p class="code__instr">${e(t.line2)}</p>

            <label class="code__field">
              <span>${e(t.field)}</span>
              <input name="code" type="text" inputmode="text" enterkeyhint="go"
                autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="12"
                placeholder="${e(t.placeholder)}" aria-describedby="code-msg">
            </label>
            <p class="annot annot--red code__msg" id="code-msg" role="status" aria-live="polite"></p>

            <button class="stamp-btn code__submit" type="submit">
              <span class="stamp-btn__ink">${e(t.submit)} ${arrow()}</span>
            </button>

            <span class="stamp code__granted" aria-hidden="true">${e(t.granted)}</span>
          </form>
        </div>
      </section>`);

    this.form = root.querySelector('form');
    this.input = root.querySelector('input');
    this.msg = root.querySelector('.code__msg');
    this.card = root.querySelector('.code__card');
    this.submitBtn = root.querySelector('.code__submit');

    this.form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      this.check();
    });
    this.input.addEventListener('input', () => {
      this.card.classList.remove('is-wrong');
      if (this.input.value) audio.play('tap');
    });
    return root;
  }

  async enter() {
    await wait(30);
    this.root.classList.add('is-in');
    audio.play('unfold');
    await wait(1100);
    // En celulares, abrir el teclado sólo cuando la ficha ya se asentó.
    this.input.focus({ preventScroll: true });
  }

  async check() {
    if (this.unlocked) return;
    const value = normalize(this.input.value);
    this.submitBtn.classList.remove('is-pressed');
    void this.submitBtn.offsetWidth;
    this.submitBtn.classList.add('is-pressed');
    if (!value) {
      this.input.focus();
      return;
    }

    if (SECRET_CODES.map(normalize).includes(value)) {
      this.unlocked = true;
      this.input.blur();
      this.input.readOnly = true;
      this.msg.textContent = '';
      this.card.classList.remove('is-wrong');
      this.card.classList.add('is-granted');
      audio.play('unlock');
      haptic([10, 60, 24]);
      await wait(380);
      audio.play('stamp');
      await wait(1500);
      this.manager.next();
      return;
    }

    const lines = TEXT.code.wrong;
    this.msg.textContent = lines[this.attempts % lines.length];
    this.attempts++;
    this.card.classList.remove('is-wrong');
    void this.card.offsetWidth;
    this.card.classList.add('is-wrong');
    audio.play('error');
    haptic([30, 50, 30]);
    this.input.select();
  }

  async leave() {
    this.root.classList.add('is-out');
    await wait(800);
  }
}
