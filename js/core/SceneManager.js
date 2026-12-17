/* SceneManager
   Una escena a la vez. Cada escena expone:
     mount()            -> HTMLElement   (se llama una vez, al entrar)
     enter(payload)     -> Promise       (animación de entrada)
     leave(nextName)    -> Promise       (animación de salida)
     destroy()          (opcional: liberar recursos)
     preload()          (opcional: se llama con anticipación para cargar recursos)
   El orden de la historia está en ORDER. `reached` es la escena más lejana a la que se llegó:
   las anteriores ya se resolvieron y se pueden volver a visitar (con las flechas) en modo «revisit». */
import { audio } from './AudioController.js';


// Índice del primer acertijo (las estatuas): antes están la bienvenida y «¿estás listo?», que no se navegan.
const FIRST_PUZZLE = 2;

export class SceneManager {
  constructor({ stage, order, onChange, onBusy }) {
    this.onBusy = onBusy;
    this.stage = stage;
    this.order = order;
    this.scenes = new Map();
    this.current = null;
    this.currentName = null;
    this.busy = false;
    this.onChange = onChange;
    this.reached = 0;
    try {
      // v2: se sumó la bienvenida al principio (los índices viejos se corren uno)
      let r = localStorage.getItem('imperium-reached-v2');
      if (r == null && localStorage.getItem('imperium-reached') != null) r = (parseInt(localStorage.getItem('imperium-reached'), 10) || 0) + 1;
      this.reached = Math.max(0, Math.min(order.length - 1, parseInt(r, 10) || 0));
    } catch (e) { /* sin almacenamiento */ }
  }

  /** ¿Se puede ir a la escena anterior / siguiente con las flechas? */
  get canBack() { return !this.busy && this.index > FIRST_PUZZLE; }
  get canForward() { return !this.busy && this.index >= FIRST_PUZZLE && this.index < this.reached; }

  back() { if (this.canBack) return this.go(this.order[this.index - 1], { revisit: true, dir: -1 }); }
  forward() {
    if (!this.canForward) return;
    const i = this.index + 1;
    return this.go(this.order[i], { revisit: i < this.reached, dir: 1 });
  }

  register(name, scene) {
    scene.manager = this;
    this.scenes.set(name, scene);
    return this;
  }

  get index() { return this.order.indexOf(this.currentName); }

  /** Pide a la escena siguiente que empiece a cargar lo que necesite. */
  preload(name) {
    const s = this.scenes.get(name);
    try { s?.preload?.(); } catch (e) { console.warn('[imperium] preload', name, e); }
  }

  next(payload) {
    const i = this.index + 1;
    const n = this.order[i];
    // una escena ya resuelta (Juan vuelve otro día) se muestra resuelta
    if (n) return this.go(n, payload ?? (i < this.reached ? { revisit: true, dir: 1 } : undefined));
  }

  async go(name, payload) {
    if (this.busy || name === this.currentName) return;
    let next = this.scenes.get(name);
    if (!next) throw new Error(`Escena desconocida: ${name}`);
    // Volver a una escena (con las flechas): una instancia nueva, sin el estado de la visita anterior.
    // Lo que ya se cargó (el módulo 3D) se conserva.
    if (next._used) {
      const fresh = new next.constructor();
      fresh.manager = this;
      if (next._mod) fresh._mod = next._mod;
      this.scenes.set(name, fresh);
      next = fresh;
    }
    next._used = true;
    this.busy = true;
    this.onBusy?.(true);
    const prev = this.current;
    // cambio de escena: un boom de metal
    if (prev) audio.play('sector');
    try {
      if (prev) await prev.leave(name);

      const root = next.mount();
      root.classList.add('scene', `scene--${name}`);
      root.setAttribute('tabindex', '-1');
      this.stage.append(root);
      next.root = root;

      if (prev) {
        prev.root?.remove();
        prev.destroy?.();
        prev.root = null;
      }

      this.current = next;
      this.currentName = name;
      if (this.index > this.reached) {
        this.reached = this.index;
        try { localStorage.setItem('imperium-reached-v2', String(this.reached)); } catch (e) { /* sin almacenamiento */ }
      }
      document.body.dataset.scene = name;
      this.onChange?.(name, this.index, next);

      // La siguiente escena empieza a cargar mientras esta se muestra.
      const upcoming = this.order[this.index + 1];
      if (upcoming) this.preload(upcoming);

      root.focus({ preventScroll: true });
      this.busy = false; // las flechas quedan disponibles mientras la escena corre
      this.onBusy?.(false);
      await next.enter(payload);
    } catch (e) {
      console.error('[imperium] error de escena', name, e);
    } finally {
      if (this.busy) { this.busy = false; this.onBusy?.(false); }
    }
  }
}
