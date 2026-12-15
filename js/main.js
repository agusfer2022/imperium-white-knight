import { TEXT } from './content.js';
import { SceneManager } from './core/SceneManager.js';
import { audio } from './core/AudioController.js';
import { ReadyScene } from './scenes/ReadyScene.js';
import { StatuesScene } from './scenes/StatuesScene.js';
import { SecretCodeScene } from './scenes/SecretCodeScene.js';
import { LetterScene } from './scenes/LetterScene.js';
import { WhiteKnightScene } from './scenes/WhiteKnightScene.js';
import { FinalScene } from './scenes/FinalScene.js';

/* Orden del relato. La 00 es la pregunta inicial ("¿estás listo?"). La escena 04 (desintegración) es la transición
   entre la carta y la figura: la ejecuta LetterScene al salir. */
const ORDER = ['ready', 'statues', 'code', 'letter', 'knight', 'final'];
const FOLIO = { ready: '00', statues: '01', code: '02', letter: '03', knight: '05', final: '06' };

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
  audio.play('tap');
});
paintSound();
// Cada gesto (hasta que el audio corra) intenta habilitarlo. En iPhone sólo
// touchend y click cuentan como gesto para el sonido, pointerdown no.
const kick = () => { if (!audio.ctx || audio.ctx.state !== 'running') audio.unlock(); };
['touchend', 'click', 'keydown', 'pointerup'].forEach((t) => window.addEventListener(t, kick, { capture: true, passive: true }));

const folio = document.querySelector('.chrome__folio b');
const announcer = document.getElementById('announcer');

const manager = new SceneManager({
  stage: document.getElementById('stage'),
  order: ORDER,
  onChange(name, i, scene) {
    folio.textContent = FOLIO[name] ?? String(i + 1).padStart(2, '0');
    if (scene.announce) announcer.textContent = scene.announce;
  },
});

manager
  .register('ready', new ReadyScene())
  .register('statues', new StatuesScene())
  .register('code', new SecretCodeScene())
  .register('letter', new LetterScene())
  .register('knight', new WhiteKnightScene())
  .register('final', new FinalScene());

// Acceso directo para revisar una escena: index.html?dev#knight
const params = new URLSearchParams(location.search);
const start = params.has('dev') && ORDER.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'ready';

const begin = () => manager.go(start);
// Esperar a las tipografías principales evita saltos de layout en la entrada.
Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]).then(begin);

window.__imperium = { manager, audio };
