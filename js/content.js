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
export const LETTER_TEXT = `AL CABALLERO BLANCO

Una historia de batallas, transformación y hermandad

Juan,

Si hay algo que aprendí durante todos estos años es que las batallas no siempre se ganan avanzando. A veces también se ganan frenando, cambiando de rumbo, equivocándose y teniendo el valor de volver a empezar.

Compartimos muchas batallas. Algunas las ganamos, otras nos costaron más de lo que imaginábamos y hubo momentos en los que las cosas no salieron como esperábamos. Pero, de alguna manera, siempre encontramos la forma de seguir adelante.

Tuve la suerte de verte crecer durante todo este tiempo. Te vi adaptarte, enfrentarte a desafíos nuevos, asumir responsabilidades, liderar, organizar, perderte un poco en el camino y después volver a encontrarte.

Te vi tomar decisiones difíciles, cerrar una etapa de diez años y animarte a apostar por algo distinto: dedicarle tiempo a vos, a tus proyectos, a tus pasiones y a todo eso que durante tanto tiempo quizás había quedado esperando.

Y creo que eso también es una forma de valentía.

Porque no se trata solamente de lo que uno consigue, sino de todo lo que tiene que atravesar para convertirse en quien quiere ser.

Te vi forjarte, reconstruirte y volver a armarte una y otra vez. Y quiero que sepas que estoy orgulloso de vos. De tu crecimiento, de tu capacidad de adaptarte y, sobre todo, de que sigas buscando tu propio camino.

Este pequeño regalo representa algo de todo eso. El Caballero Blanco no es solamente un personaje: es una parte de nuestra historia, de nuestras batallas y de todo lo que fuimos construyendo juntos.

Porque más allá de las dificultades, de las diferencias y de los caminos que a veces parecen separarse, seguimos estando ahí. Trabajando en paralelo, acompañándonos y empujando para que aquello que alguna vez imaginamos pueda convertirse en realidad.

Y si algo tengo claro es que todavía nos quedan muchas batallas por delante.

Ojalá sigamos creciendo, aprendiendo, equivocándonos y construyendo ese Imperium que tantas veces imaginamos. Que nunca perdamos las ganas de ir por más, ni la pasión por convertir nuestras ideas en algo real.

Por todas las batallas que peleamos, por las que nos hicieron más fuertes y por todas las que todavía nos esperan.

Estoy orgulloso de vos, Claxonait. Maison sobran.

Te quiero, bebé.

13mil. ❤️

— Agus`;

/* La palabra que abre la escena 02: se forma arrastrando letras de metal.
   Hay imágenes para T, R, E, C, I y M (assets/letters/). */
export const SECRET_CODES = ['TRECE'];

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
    line2: 'Forge the word.',
    key: 'KEY',
    hint: 'arrastrá las letras a la cerradura',
    motion: 'inclinalo · agitalo',
    lockLabel: 'Cerradura de cinco letras',
    letter: 'Letra',
    empty: 'vacío',
    status: 'Cerradura:',
    kbd: 'Con teclado: Tab recorre las letras; Enter o Espacio la pone en el primer hueco libre, o la saca si ya está puesta.',
    materials: { bronce: 'bronce', carmesi: 'carmesí', hueso: 'hueso', acero: 'acero', niebla: 'niebla' },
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
