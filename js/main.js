import { TEXT } from './content.js';
import { SceneManager } from './core/SceneManager.js';
import { audio } from './core/AudioController.js';
import { WelcomeScene } from './scenes/WelcomeScene.js';
import { ReadyScene } from './scenes/ReadyScene.js';
import { StatuesScene } from './scenes/StatuesScene.js';
import { SecretCodeScene } from './scenes/SecretCodeScene.js';
import { LetterScene } from './scenes/LetterScene.js';
import { MirrorScene } from './scenes/MirrorScene.js';
import { WhiteKnightScene } from './scenes/WhiteKnightScene.js';
import { FinalScene } from './scenes/FinalScene.js';
import { gateOpen, showGate } from './core/Gate.js';

/* Orden del relato. Primero la bienvenida del Caballero Negro; la 00 es la pregunta inicial ("¿estás listo?"). La escena 04 (desintegración) es la transición
   entre la carta y la figura: la ejecuta LetterScene al salir. */
/* Sin zoom de página: en iPhone, un toque doble o pellizcar la pantalla agrandaba toda la
   página y las escenas quedaban cortadas (con los textos afuera). Es una experiencia a
   pantalla completa, así que el zoom se bloquea: pellizco (gesture*), dos dedos y doble toque. */
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (ev) => ev.preventDefault(), { passive: false });
document.addEventListener('touchmove', (ev) => { if (ev.touches.length > 1) ev.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', (ev) => ev.preventDefault(), { passive: false });

const ORDER = ['welcome', 'ready', 'statues', 'code', 'letter', 'mirror', 'knight', 'final'];
const FOLIO = { welcome: '00', ready: '00', statues: '01', code: '02', letter: '03', mirror: '05', knight: '06', final: '07' };

// Textos fijos del cromo
document.title = TEXT.meta.title;
document.querySelectorAll('[data-text]').forEach((n) => {
  n.textContent = n.dataset.text.split('.').reduce((o, k) => o?.[k], TEXT) ?? '';
});

// Sonido: activado por defecto, pero nada suena hasta el primer gesto.
const soundBtn = document.querySelector('.chrome__sound');
const paintSound = () => {
  soundBtn.textContent = audio.muted ? TEXT.meta.soundOff : TEXT.meta.soundOn;
  soundBtn.setAttribute('aria-pressed', String(!audio.muted));
};
soundBtn.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  paintSound();
  audio.play('button');
});
paintSound();
// Cada gesto (hasta que el audio corra) intenta habilitarlo. En iPhone sólo
// touchend y click cuentan como gesto para el sonido, pointerdown no.
const kick = () => { if (!audio.ctx || audio.ctx.state !== 'running' || audio._streamEl?.paused) audio.unlock(); };
['touchend', 'click', 'keydown', 'pointerup'].forEach((t) => window.addEventListener(t, kick, { capture: true, passive: true }));

const folio = document.querySelector('.chrome__folio b');
const announcer = document.getElementById('announcer');

/* Flechas: volver a lo ya resuelto, o avanzar hasta donde Juan ya llegó. */
const navBack = document.querySelector('.nav__btn--back');
const navNext = document.querySelector('.nav__btn--next');
const paintNav = () => {
  navBack.hidden = !manager.canBack;
  navNext.hidden = !manager.canForward;
  document.body.classList.toggle('has-nav', manager.canBack || manager.canForward);
};

const manager = new SceneManager({
  stage: document.getElementById('stage'),
  order: ORDER,
  onChange(name, i, scene) {
    folio.textContent = FOLIO[name] ?? String(i + 1).padStart(2, '0');
    if (scene.announce) announcer.textContent = scene.announce;
  },
  onBusy: () => paintNav(),
});
navBack.addEventListener('click', () => { audio.unlock(); audio.play('button'); manager.back(); });
navNext.addEventListener('click', () => { audio.unlock(); audio.play('button'); manager.forward(); });

manager
  .register('welcome', new WelcomeScene())
  .register('ready', new ReadyScene())
  .register('statues', new StatuesScene())
  .register('code', new SecretCodeScene())
  .register('letter', new LetterScene())
  .register('mirror', new MirrorScene())
  .register('knight', new WhiteKnightScene())
  .register('final', new FinalScene());

// Acceso directo para revisar una escena: index.html?dev#knight
const params = new URLSearchParams(location.search);
// Después de actualizar a una versión nueva, se vuelve a la escena donde estaba (?s=escena).
const resumeAt = params.get('s');
const resumeOk = resumeAt && ORDER.indexOf(resumeAt) >= 2 && ORDER.indexOf(resumeAt) <= manager.reached;
const start = params.has('dev') && ORDER.includes(location.hash.slice(1)) ? location.hash.slice(1)
  : resumeOk ? resumeAt : 'welcome';
if (params.has('r') || params.has('s')) {
  // la dirección queda limpia (sin los parámetros de la recarga)
  const u = new URL(location.href);
  u.searchParams.delete('r'); u.searchParams.delete('s');
  history.replaceState(null, '', u.href);
}

const begin = () => manager.go(start, resumeOk && start === resumeAt ? { revisit: ORDER.indexOf(start) < manager.reached } : undefined);
// Esperar a las tipografías principales evita saltos de layout en la entrada.
// Antes de Navidad, Juan sólo ve el reloj (Agus entra con su llave: ver core/Gate.js).
const fontsReady = Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
if (gateOpen(params)) fontsReady.then(begin);
else fontsReady.then(showGate).then(begin);

/* Versión nueva publicada: una pestaña vieja (el celular la deja abierta días) se recarga sola.
   Se consulta al abrir y cada vez que la pestaña vuelve a primer plano; si Juan ya está en medio
   del recorrido, no se lo interrumpe. */
const RUNNING = new URL(import.meta.url).searchParams.get('v');
const checkVersion = async () => {
  if (!RUNNING || params.has('dev')) return;
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const { v } = await r.json();
    if (!v || String(v) === RUNNING) return;
    // una URL distinta obliga a bajar el HTML nuevo (y se vuelve a la misma escena)
    const go = () => {
      const u = new URL(location.href);
      u.searchParams.set('r', `${v}-${Date.now().toString(36)}`);
      if ((manager.index ?? 0) >= 2) u.searchParams.set('s', manager.currentName);
      location.replace(u.href);
    };
    // en medio del recorrido no se lo interrumpe: aparece un aviso para actualizar cuando quiera
    if ((manager.index ?? 0) > 0) return showUpdate(go);
    // al principio, se recarga solo (una sola vez por versión: evita un bucle si el HTML viene de la caché)
    const key = `imperium-reload-${v}`;
    if (sessionStorage.getItem(key)) return showUpdate(go);
    sessionStorage.setItem(key, '1');
    go();
  } catch (e) { /* sin red: seguimos con lo que hay */ }
};
let updateEl = null;
function showUpdate(go) {
  if (updateEl) return;
  updateEl = document.createElement('div');
  updateEl.className = 'update';
  updateEl.setAttribute('role', 'status');
  updateEl.innerHTML = `<span class="update__tx">${TEXT.meta.update ?? 'Hay una versión nueva'}</span><button class="update__btn" type="button">${TEXT.meta.updateCta ?? 'Actualizar'}</button>`;
  updateEl.querySelector('button').addEventListener('click', () => { audio.play('button'); go(); });
  document.body.append(updateEl);
  requestAnimationFrame(() => updateEl.classList.add('is-on'));
}
checkVersion();
// y cada minuto y medio, mientras la pestaña está a la vista
setInterval(() => { if (document.visibilityState === 'visible') checkVersion(); }, 90000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkVersion(); });
addEventListener('pageshow', (e) => { if (e.persisted) checkVersion(); });

window.__imperium = { manager, audio };

/* Diagnóstico de sonido: abrir con ?audio al final de la dirección. */
if (new URLSearchParams(location.search).has('audio')) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:9999;left:8px;right:8px;top:34px;padding:8px;background:#000d;color:#fff;font:10px/1.35 monospace;pointer-events:none;border:1px solid #ff133a;border-radius:8px;white-space:pre-wrap';
  const pre = document.createElement('div');
  const btn = document.createElement('button');
  btn.textContent = 'PROBAR SONIDO';
  btn.style.cssText = 'pointer-events:auto;margin-top:6px;padding:10px 14px;background:#ff133a;color:#fff;border:0;border-radius:6px;font:600 13px sans-serif';
  btn.addEventListener('click', () => { audio.unlock(); audio.play('ready'); setTimeout(() => audio.play('chime'), 600); });
  box.append(pre, btn);
  document.body.append(box);
  const paint = () => { pre.textContent = Object.entries(audio.info()).map(([k, v]) => `${k}: ${v}`).join('\n') + `\n${navigator.userAgent}`; };
  setInterval(paint, 500); paint();
}
