/* Escena 05 · THE WHITE KNIGHT
   La reliquia aparece en la oscuridad: se encienden los focos, la figura
   (todavía vinilo blanco sin pintar) recibe su pintura de abajo hacia arriba
   y queda para girarla con el dedo. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, reducedMotion, haptic, escapeHTML, emberButton } from '../core/utils.js';
import { iso, hint } from '../core/icons.js';
import { Smoke2D } from '../core/smoke2d.js';

const T = TEXT.knight;

const bucket = (c) => `<svg class="bucket__svg" viewBox="0 0 44 48" aria-hidden="true">
  <path d="M9 17C9 5 35 5 35 17" fill="none" stroke="#8d8a86" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M8 17h28l-2.6 25.2a3.2 3.2 0 0 1-3.2 2.8H13.8a3.2 3.2 0 0 1-3.2-2.8z" fill="#26262a" stroke="#ffffff22"/>
  <path d="M10.2 30h23.6" stroke="#ffffff14"/>
  <ellipse cx="22" cy="17" rx="14" ry="4.2" fill="${c}"/>
  <ellipse cx="18" cy="16.2" rx="5" ry="1.2" fill="#ffffff" opacity=".28"/>
  <path d="M10.5 18.5c0 5 2.6 6 2.6 10a1.7 1.7 0 0 0 3.4 0c0-3.2 1.2-4.4 1.2-8.6" fill="${c}"/>
</svg>`;

export class WhiteKnightScene {
  constructor() {
    this.announce = `${T.title}. ${T.line1}`;
  }

  /** Empieza a bajar Three.js y la figura mientras Juan lee la carta. */
  preload() {
    this._mod ||= import('../three/KnightStage.js').catch((e) => {
      console.warn('[imperium] no se pudo cargar el módulo 3D', e);
      return null;
    });
    return this._mod;
  }

  mount() {
    const root = el(`
      <section class="knight" aria-labelledby="knight-title">
        <div class="knight__vitrine">
          <canvas class="knight__smoke" aria-hidden="true"></canvas>
          <div class="knight__beam" aria-hidden="true"></div>
          <div class="knight__gl"></div>
          <div class="knight__shade" aria-hidden="true"></div>
          <p class="knight__loading annot" aria-live="polite">${T.loading}</p>
        </div>

        ${hint('rotate', T.hint, 'knight__hint', { tag: 'div' })}

        <div class="knight__plaque">
          <div class="knight__tag"><span class="knight__tagnum">${T.tag}</span>${iso('knight__iso')}</div>
          <h2 class="knight__title" id="knight-title">${T.title}</h2>
          <span class="statues__rule knight__rule" aria-hidden="true"><i></i></span>
          <div class="knight__lines">
            <p class="knight__l1">${T.line1}</p>
            <p class="knight__l2">${T.line2}</p>
          </div>
          <div class="knight__paint" role="group" aria-labelledby="knight-paint-title" hidden>
            <p class="knight__painttitle" id="knight-paint-title">${T.paintTitle}</p>
            <p class="knight__paintsub">${T.paintSub}</p>
            <ul class="buckets">${T.paints.map((p) => `
              <li><button class="bucket" type="button" data-paint="${p.id}" aria-pressed="false" style="--c:${p.color}">
                ${bucket(p.color)}<span class="bucket__name">${p.name}</span>
              </button></li>`).join('')}
            </ul>
          </div>
          <div class="knight__actions">
            <button class="ember-btn knight__cta" type="button" tabindex="-1"><span class="ember-btn__shine" aria-hidden="true"></span><span class="ember-btn__tx">${T.cta}</span></button>
            <button class="ember-btn knight__open" type="button" tabindex="-1"><span class="ember-btn__shine" aria-hidden="true"></span><span class="ember-btn__tx">${T.open}</span></button>
          </div>
        </div>
        <p class="knight__shout" aria-live="polite"><span></span></p>
        ${hint('tap', T.openNote, 'knight__tapnote')}
        ${hint('sound', T.listenNote, 'knight__tapnote knight__listen')}
        ${hint('tap', T.liftNote, 'knight__lift', { tag: 'button', attrs: `type="button" tabindex="-1" aria-label="${T.liftLabel}"` })}
        <p class="sr-only knight__status" aria-live="polite"></p>
      </section>`);
    this.root = root;
    this.gl = root.querySelector('.knight__gl');
    this.cta = emberButton(root.querySelector('.knight__cta'));
    this.cta.addEventListener('click', () => this.close());
    this.openBtn = emberButton(root.querySelector('.knight__open'));
    this.openBtn.addEventListener('click', () => this._open());
    this.liftBtn = root.querySelector('.knight__lift');
    this.liftBtn.addEventListener('click', () => this._lift());
    this.paintBox = root.querySelector('.knight__paint');
    this.status = root.querySelector('.knight__status');
    root.querySelectorAll('.bucket').forEach((b) => b.addEventListener('click', () => this._paint(b)));
    return root;
  }

  async enter(payload) {
    this._revisit = !!payload?.revisit;
    const reduced = reducedMotion();
    const root = this.root;
    // humo de fondo, detrás del cofre (el lienzo 3D es transparente)
    this.smoke = new Smoke2D(root.querySelector('.knight__smoke'), {
      reduced,
      rate: 4.4,
      intensity: 1.9,
      glow: 0.12,
      tints: { ash: '#8a8380', deep: '#45302f', glow: '#ff3a55' },
      source: (w, h) => ({ x: w * (0.02 + Math.random() * 0.96), y: h * (0.3 + Math.random() * 0.42) }),
    });
    this.smoke.prime(14);
    this.smoke.start();
    await wait(60);
    root.classList.add('is-in');

    let stage = null;
    try {
      const mod = await this.preload();
      if (!mod || !mod.webglAvailable()) throw new Error('WebGL no disponible');
      stage = new mod.KnightStage(this.gl, {
        reduced,
        label: `${T.title}: figura 3D. Arrastrá para girarla.`,
        onInteract: () => {
          this._interacted();
          // aire al girar la reliquia con el dedo (espaciado para no saturar)
          const now = performance.now();
          if (now - (this._turnT || 0) > 380) { this._turnT = now; audio.play('turn'); }
        },
        onTap: (e) => {
          if (this.root?.classList.contains('is-closed')) this._open();
          else if (this.root?.classList.contains('is-liftable') && this.stage?.hitKnight(e)) this._lift();
        },
        // bolas de Navidad que chocan: vidrio entre ellas, golpe seco contra el cofre
        onBump: (k, kind) => {
          const now = performance.now();
          if (now - (this._lastBump || 0) < 70) return;
          this._lastBump = now;
          audio.play(kind === 'wood' ? 'woodtap' : 'glass');
          if (k > 0.4) haptic(6);
        },
        // Alto que ocupan la indicación y la placa: la figura se encuadra por encima.
        reserveBottom: () => {
          const hint = this.root?.querySelector('.knight__hint');
          if (!hint) return 0;
          return this.root.getBoundingClientRect().bottom - hint.getBoundingClientRect().top + 6;
        },
      });
      this.stage = stage;
      this._bindShake();
      stage.showPrimer();
      await stage.load();
      if (!this.root) { stage.dispose(); return; } // la escena ya se fue
      // diagnóstico: con ?dev, si no apareció el cofre, se muestra por qué
      if (stage.mode !== 'chest' && /[?&]dev\b/.test(location.search) && mod.loadErrors?.length) {
        const d = document.createElement('pre');
        d.style.cssText = 'position:fixed;left:8px;right:8px;top:60px;z-index:99;margin:0;padding:8px;font:11px/1.35 monospace;white-space:pre-wrap;color:#ffb3bf;background:#000c;border:1px solid #ff133a66;border-radius:6px';
        d.textContent = mod.loadErrors.join('\n') + '\n' + navigator.userAgent;
        this.root.append(d);
      }
      stage.start();
    } catch (e) {
      console.warn('[imperium] la reliquia 3D no está disponible:', e);
      stage?.dispose?.();
      this.stage = null;
      this._fallback();
    }

    root.classList.add('is-loaded');
    // Las frases de la desintegración todavía flotan: un respiro en la oscuridad.
    await wait(1300);
    if (!this.root) return;

    if (this.stage?.mode === 'chest') {
      // El cofre aparece cerrado; Juan lo abre.
      this._dropTag();
      root.classList.add('is-lighting', 'is-chest');
      await this.stage.lightUp();
      if (!this.root) return;
      root.classList.add('is-lit', 'is-closed');
      this.openBtn.tabIndex = 0;
      this.stage.releaseIntroYaw();
      // Adentro, el Caballero quiere salir: la tapa salta, el cofre se sacude y grita.
      // El cofre queda trabado hasta que dijo sus primeras 3 frases, así Juan las escucha.
      this._shoutN = 0;
      this._locked = true;
      const tryEscape = () => {
        if (this._opening || !this.root) return;
        this._escape();
      };
      const sequence = async () => {
        await wait(reduced ? 600 : 1000);
        // si vuelve a pasar por acá ya las escuchó: alcanza con la primera
        for (let i = 0; i < (this._revisit ? 1 : 3); i++) {   // trabado hasta la 3ª frase
          if (this._opening || !this.root) return;
          const said = this._escape();
          await wait(Math.max(2900, said * 1000 + 1300));
        }
        if (!this.root) return;
        this._locked = false;
        root.classList.add('is-unlocked');
        audio.play('unlock'); haptic([10, 30, 10]);
        this._knock = setInterval(tryEscape, reduced ? 6000 : 4600);
      };
      sequence();
      await new Promise((r) => { this._opened = r; });
      if (!this.root) return;
    } else if (this.stage) {
      root.classList.add('is-lighting');
      await this.stage.lightUp();
      root.classList.add('is-lit');
      audio.play('reveal');
      haptic([10, 40, 18]);
      await this.stage.revealPaint(reduced ? 200 : 2800);
      this.stage.releaseIntroYaw();
    } else {
      audio.play('reveal');
    }

    root.classList.add('is-revealed');
    await wait(1400);
    if (!this.root) return;
    root.classList.add('is-ready');
    this.cta.tabIndex = 0;
    // Con el cofre abierto, el Funko se puede sacar de la caja.
    if (this.stage?.mode === 'chest' && !this._lifting) {
      root.classList.add('is-liftable');
      this.liftBtn.tabIndex = 0;
    }
  }

  /** El Funko sale de su caja y aparecen los baldes de pintura. */
  async _lift() {
    if (this._lifting || !this.stage) return;
    this._lifting = true;
    const root = this.root;
    root.classList.remove('is-liftable');
    this.liftBtn.tabIndex = -1;
    if (document.activeElement === this.liftBtn) this.cta.focus({ preventScroll: true });
    audio.play('rise');
    haptic([10, 40, 10, 40, 24]);
    root.classList.add('is-lifting');
    const lift = this.stage.liftKnight();
    await wait(900);
    if (!this.root) return;
    this.paintBox.hidden = false;
    await wait(30);
    root.classList.add('is-painting');
    await lift;
    this.root?.querySelector('.bucket')?.focus?.({ preventScroll: true, focusVisible: false });
  }

  async _paint(btn) {
    const p = T.paints.find((x) => x.id === btn.dataset.paint);
    if (!p || !this.stage) return;
    this.root.querySelectorAll('.bucket').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    btn.classList.remove('is-pour');
    void btn.offsetWidth;
    btn.classList.add('is-pour');
    audio.play('paint');
    haptic([8, 30, 14]);
    this.status.textContent = T.painted(p.name);
    this._interacted();
    await this.stage.paint(p);
  }

  /** Con el cofre cerrado sólo está la etiqueta: baja hasta el borde de la pantalla
      y deja libre el piso, para que las bolas rueden sin chocar con el texto. */
  _dropTag() {
    const tag = this.root?.querySelector('.knight__tag');
    const plaque = this.root?.querySelector('.knight__plaque');
    if (!tag || !plaque) return;
    const d = plaque.getBoundingClientRect().bottom - tag.getBoundingClientRect().bottom;
    this.root.style.setProperty('--tagdrop', `${Math.max(0, Math.round(d))}px`);
  }

  /** Un intento de escape: golpes desde adentro y una frase en un globo. */
  _escape() {
    const lines = T.shouts;
    const text = lines[this._shoutN++ % lines.length];
    this.stage?.struggle((k) => { audio.play('bang'); haptic(Math.round(10 + k * 16)); });
    const bub = this.root.querySelector('.knight__shout');
    const bleep = text.includes('[[');
    bub.querySelector('span').innerHTML = escapeHTML(text)
      .replace(/\[\[(.+?)\]\]/g, '<span class="bleep" aria-hidden="true">$1</span>')
      .replace(/([!?]) (¡|¿)/g, '$1<br>$2');
    bub.classList.toggle('is-long', bleep || text.length > 26);
    bub.classList.remove('is-on');
    void bub.offsetWidth;
    bub.classList.add('is-on');
    bub.style.setProperty('--tilt', `${(this._shoutN % 2 ? -1 : 1) * (2 + Math.random() * 3)}deg`);
    // la voz dice la frase (con el pitido de censura adentro); sin audio, sólo el globo
    // la voz grabada de cada frase (si no cargó, la voz de muñeco sintetizada)
    const said = audio.clip(`voz${((this._shoutN - 1) % lines.length) + 1}`) || audio.voice(text);
    if (!said && bleep) setTimeout(() => audio.play('bleep'), 180);
    clearTimeout(this._shoutT);
    this._shoutT = setTimeout(() => bub.classList.remove('is-on'), Math.max(bleep ? 3400 : 2600, said * 1000 + 1000));
    return said;
  }

  /** Abrir el cofre (toque sobre el cofre o el botón). */
  async _open() {
    if (!this.root?.classList.contains('is-closed') || this._opening) return;
    if (this._locked) {   // todavía trabado: el cofre se sacude pero no abre
      if (performance.now() - (this._lockT || 0) > 700) { this._lockT = performance.now(); audio.play('rattle'); haptic(14); }
      return;
    }
    this._opening = true;
    clearInterval(this._knock);
    clearTimeout(this._shoutT);
    this.root.querySelector('.knight__shout')?.classList.remove('is-on');
    this.openBtn.tabIndex = -1;
    this.root.classList.remove('is-closed');
    this.root.classList.add('is-opening');
    audio.play('unlock');
    setTimeout(() => audio.play('creak'), 120);
    setTimeout(() => audio.play('smoke'), 520);
    haptic([12, 50, 20]);
    setTimeout(() => audio.play('reveal'), 600);
    await this.stage.openChest();
    this._opened?.();
  }

  _interacted() {
    if (this._dragged) return;
    this._dragged = true;
    this.root?.classList.add('has-dragged');
  }

  _fallback() {
    this.root.classList.add('is-fallback');
    this.gl.replaceChildren(el(`
      <div class="knight__fallback paper">
        ${iso('knight__fallbackiso', '#FF133A')}
        <p class="knight__fallbacktitle">${T.fallbackTitle}</p>
        <p class="annot">${T.fallbackBody}</p>
      </div>`));
  }

  async close() {
    if (!this.root?.classList.contains('is-ready') || this._closing) return;
    this._closing = true;
    this.cta.classList.add('is-pressed');
    audio.play('stamp');
    haptic(14);
    await wait(420);
    this.manager.next();
  }

  /** Sacudir el teléfono hace saltar las bolas de Navidad. */
  _bindShake() {
    let lp = null, last = 0;
    const onMotion = (ev) => {
      const a = ev.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      // filtro pasa-altos: queda el sacudón, sin la gravedad
      if (!lp) lp = { x: a.x, y: a.y, z: a.z };
      lp.x += (a.x - lp.x) * 0.12; lp.y += (a.y - lp.y) * 0.12; lp.z += (a.z - lp.z) * 0.12;
      const mag = Math.hypot(a.x - lp.x, a.y - lp.y, a.z - lp.z);
      const now = performance.now();
      if (mag > 10 && now - last > 260) {
        last = now;
        this.shake(Math.min(mag / 18, 1.5));
      }
    };
    addEventListener('devicemotion', onMotion);
    this._unbindShake = () => removeEventListener('devicemotion', onMotion);
  }

  shake(power = 1) {
    if (!this.stage) return;
    this.stage.shakeBalls(power);
    haptic(14);
  }

  async leave() {
    this.root.classList.add('is-out');
    await wait(1100);
  }

  destroy() {
    this._unbindShake?.();
    this.smoke?.dispose();
    this.smoke = null;
    clearInterval(this._knock);
    this._opened?.();
    this.stage?.dispose();
    this.stage = null;
    this.root = null;
  }
}
