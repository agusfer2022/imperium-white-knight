/* ==========================================================================
   IMPERIUM — THE WHITE KNIGHT PROTOCOL
   Todos los textos de la experiencia viven acá.
   Para cambiar una palabra, se cambia en este archivo y en ningún otro.
   ========================================================================== */

/* --------------------------------------------------------------------------
   LA CARTA
   Pegá el texto completo entre los dos acentos graves (`), tal cual está.
   - Una línea en blanco separa párrafos.
   - Un salto de línea simple se respeta como salto de línea.
   El texto se muestra sin modificar: no se corrige, no se resume, no se recorta.
   (Si el texto incluye un acento grave ` hay que escribirlo como \` )
   -------------------------------------------------------------------------- */
export const LETTER_TEXT = `[PEGAR AQUÍ EL TEXTO COMPLETO DE LA CARTA ORIGINAL]`;

/* Códigos aceptados en la escena 02 (sin distinguir mayúsculas ni espacios). */
export const SECRET_CODES = ['TRECE', '13'];

export const TEXT = {
  meta: {
    title: 'IMPERIUM — The White Knight Protocol',
    file: 'FILE Nº 13',
    archive: 'IMPERIUM · SECRET ARCHIVE',
    soundOn: 'SOUND · ON',
    soundOff: 'SOUND · OFF',
  },

  intro: {
    brand: 'IMPERIUM',
    title: 'THE WHITE KNIGHT',
    subtitle: 'A Christmas transmission',
    cta: 'ACCESS THE ARCHIVE',
    stamp: 'CLASSIFIED',
    transmission: 'INCOMING TRANSMISSION',
    fields: [
      ['FILE', 'Nº 13'],
      ['CLEARANCE', 'WHITE KNIGHT'],
      ['FROM', 'THE BLACK KNIGHT'],
    ],
    note: 'abrir sólo en Navidad',
  },

  code: {
    label: 'PROTOCOL · STEP 02',
    line1: 'Every story has a key.',
    line2: 'Enter the secret code.',
    field: 'KEY',
    placeholder: '· · · · ·',
    submit: 'UNLOCK',
    wrong: [
      'Esa no es la llave.',
      'Casi. Pensá de nuevo.',
      'El archivo sigue cerrado.',
    ],
    granted: 'GRANTED',
  },

  envelope: {
    to: 'Al Caballero Blanco',
    sealHint: 'rompé el sello',
    pullHint: 'sacá la carta',
    sealLabel: 'Romper el sello del sobre',
    pullLabel: 'Sacar la carta del sobre',
  },

  letter: {
    runhead: 'DOCUMENT 03 · FOR THE WHITE KNIGHT ONLY',
    stamp: 'CONFIDENTIAL',
    margin: 'leer despacio',
    scrollHint: 'deslizá para leer',
    cta: 'I HAVE READ MY STORY',
  },

  disintegration: {
    lines: ['Las palabras desaparecen.', 'Lo que construimos permanece.'],
  },

  knight: {
    tag: 'RELIC Nº 13',
    title: 'THE WHITE KNIGHT',
    line1: 'Forged through every battle.',
    line2: 'In this empire, every knight has a story.',
    hint: 'Drag to rotate.',
    loading: 'forjando la reliquia…',
    cta: 'CLOSE THE ARCHIVE',
    open: 'OPEN THE CHEST',
    openNote: 'tocá el cofre',
    fallbackTitle: 'La reliquia no pudo materializarse en esta pantalla.',
    fallbackBody: 'Pero existe. Y está más cerca de lo que creés.',
  },

  final: {
    call: ['MARU...', 'DALE EL REGALITO...'],
    close: ['TWO KNIGHTS.', 'ONE EMPIRE.', 'COUNTLESS BATTLES AHEAD.'],
    signature: 'The Black Knight.',
  },
};
