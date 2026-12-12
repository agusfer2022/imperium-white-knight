/* SceneManager
   Una escena a la vez. Cada escena expone:
     mount()            -> HTMLElement   (se llama una vez, al entrar)
     enter(payload)     -> Promise       (animación de entrada)
     leave(nextName)    -> Promise       (animación de salida)
     destroy()          (opcional: liberar recursos)
     preload()          (opcional: se llama con anticipación para cargar recursos)
   El orden de la historia está en ORDER; la navegación siempre va hacia adelante. */

export class SceneManager {
  constructor({ stage, order, onChange }) {
    this.stage = stage;
    this.order = order;
    this.scenes = new Map();
    this.current = null;
    this.currentName = null;
    this.busy = false;
    this.onChange = onChange;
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
    const n = this.order[this.index + 1];
    if (n) return this.go(n, payload);
  }

  async go(name, payload) {
    if (this.busy || name === this.currentName) return;
    const next = this.scenes.get(name);
    if (!next) throw new Error(`Escena desconocida: ${name}`);
    this.busy = true;
    const prev = this.current;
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
      document.body.dataset.scene = name;
      this.onChange?.(name, this.index, next);

      // La siguiente escena empieza a cargar mientras esta se muestra.
      const upcoming = this.order[this.index + 1];
      if (upcoming) this.preload(upcoming);

      root.focus({ preventScroll: true });
      await next.enter(payload);
    } catch (e) {
      console.error('[imperium] error de escena', name, e);
    } finally {
      this.busy = false;
    }
  }
}
