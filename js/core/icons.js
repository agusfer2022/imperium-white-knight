/* Piezas gráficas de marca y anotaciones, como SVG en línea. */

/** Isotipo Imperium (yelmo), en su sistema de coordenadas original. */
export const ISO_PATH =
  'M20.6223 13.1735C20.9503 12.685 20.8477 11.9576 20.4311 11.5531C20.2048 11.3336 19.9387 11.2067 19.6321 11.2064C17.2112 11.2046 14.7902 11.1995 12.3696 11.2091C11.5773 11.2122 11.0213 12.0278 11.2199 12.8582C11.2426 12.9533 11.2896 13.0418 11.3238 13.1299C11.3551 13.1206 11.3641 13.1209 11.3689 13.1164C12.0125 12.4661 12.5909 12.3631 13.386 12.7731C14.2071 13.1966 14.694 13.9019 14.7631 14.8816C14.8862 16.6209 14.9712 18.3637 15.0716 20.105C15.163 21.688 15.2513 23.2711 15.3501 24.8534C15.3571 24.9637 15.4198 25.0888 15.4917 25.1715C15.6717 25.3775 15.7059 25.614 15.5557 25.8083C15.4095 25.9974 15.2612 26.0157 15.1128 25.856C13.4509 24.0641 11.79 22.2713 10.1287 20.4784C10.1037 20.4514 10.0817 20.421 10.0388 20.3685C10.2284 20.3301 10.3982 20.3055 10.5632 20.2609C11.6726 19.9595 12.4438 18.8439 12.3914 17.6221C12.337 16.3592 11.4811 15.3287 10.3317 15.1427C10.0024 15.0894 10.0014 15.0894 10.003 14.7202C10.0072 13.8556 9.98416 12.9896 10.0232 12.127C10.0983 10.462 10.7118 9.04047 11.8111 7.87991C12.9835 6.64191 14.4075 6.03277 16.0442 6.02931C18.4223 6.02412 20.637 7.64206 21.5422 10.0244C21.8353 10.7964 21.9968 11.596 21.9984 12.4316C22 13.2091 21.9997 13.9862 22 14.7638C22 14.9809 21.8993 15.105 21.6979 15.1361C20.4628 15.3276 19.5813 16.4325 19.5982 17.768C19.6145 19.0551 20.5056 20.141 21.6883 20.3152C21.7724 20.3277 21.8561 20.3418 21.9808 20.3615C21.718 20.645 21.4811 20.8998 21.2445 21.1553C19.8169 22.6961 18.3897 24.2373 16.9608 25.7771C16.7409 26.0143 16.6491 26.0254 16.4835 25.8535C16.316 25.68 16.2933 25.3758 16.4752 25.2195C16.6302 25.0861 16.6523 24.9333 16.6629 24.7462C16.7738 22.7753 16.8899 20.8048 17.003 18.8338C17.0766 17.5519 17.1568 16.27 17.2179 14.9874C17.2812 13.6644 18.289 12.5837 19.517 12.5394C19.9419 12.5242 20.2927 12.676 20.558 13.04C20.5843 13.076 20.5983 13.1227 20.6223 13.1735V13.1735Z';

export const iso = (cls = '', fill = 'currentColor') =>
  `<svg class="${cls}" viewBox="9.9 5.9 12.2 20.3" aria-hidden="true"><path fill="${fill}" d="${ISO_PATH}"/></svg>`;

export const arrow = (cls = '') =>
  `<svg class="${cls}" viewBox="0 0 16 10" aria-hidden="true"><path d="M0 5h14M10 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;

/** Flecha dibujada a mano (para anotaciones). */
export const handArrow = (cls = '') =>
  `<svg class="scribble ${cls}" viewBox="0 0 60 40" aria-hidden="true"><path d="M4 6c10 2 26 6 34 16 4 5 6 9 8 13"/><path d="M38 31l8 5 1-10"/></svg>`;

/** Clip de oficina. */
export const paperclip = (cls = '') =>
  `<svg class="${cls}" viewBox="0 0 26 76" aria-hidden="true"><path d="M8 20v38a6 6 0 0 0 12 0V12a9 9 0 0 0-18 0v48a11 11 0 0 0 22 0V22" fill="none" stroke="url(#clipg)" stroke-width="2.4" stroke-linecap="round"/><defs><linearGradient id="clipg" x1="0" x2="1"><stop offset="0" stop-color="#6f6e6b"/><stop offset=".45" stop-color="#e2e1de"/><stop offset="1" stop-color="#8d8c88"/></linearGradient></defs></svg>`;

/** Lockup Imperium (isotipo + palabra) como imagen. */
export const lockup = (cls = '') =>
  `<img class="${cls}" src="assets/brand/imperium-combinado.svg" alt="Imperium" width="539" height="354">`;

/* ------------------------------------------------------------------ pistas de interacción
   Todas las indicaciones ("arrastrá", "tocá", "deslizá"…) comparten la misma pieza:
   una píldora oscura con un ícono carmesí a la izquierda. */
const HINT_GLYPH = {
  drag: '<circle cx="7.5" cy="16.5" r="3.2"/><path d="M10.5 13.5 18 6M13 6h5v5"/>',
  tap: '<circle class="hint__ring" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none"/>',
  up: '<path d="M12 20V4.5M6 10.5l6-6 6 6"/>',
  down: '<path d="M12 4v15.5M6 13.5l6 6 6-6"/>',
  rotate: '<path d="M4.5 12a7.5 7.5 0 0 1 13-5.1M19.5 12a7.5 7.5 0 0 1-13 5.1"/><path d="M17.8 3v4.2h-4.2M6.2 21v-4.2h4.2"/>',
  tilt: '<rect x="7.5" y="3.5" width="9" height="17" rx="2.2"/><path class="hint__wave" d="M3 8.5c-1.2 2.3-1.2 4.7 0 7M21 8.5c1.2 2.3 1.2 4.7 0 7"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="hint__wave" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
};

/** Píldora de indicación. kind: drag | tap | up | down | rotate | tilt | sound. */
export const hint = (kind, text, cls = '', { tag = 'p', attrs = 'aria-hidden="true"' } = {}) =>
  `<${tag} class="hint hint--${kind} ${cls}" ${attrs}><svg class="hint__ico" viewBox="0 0 24 24" aria-hidden="true">${HINT_GLYPH[kind] || HINT_GLYPH.tap}</svg><span class="hint__tx">${text}</span></${tag}>`;
