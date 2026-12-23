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
   - __frase__ = destacada (medium y subrayada en carmesí).
   (Si el texto incluye un acento grave ` hay que escribirlo como \` )
   -------------------------------------------------------------------------- */
export const LETTER_TEXT = `AL CABALLERO BLANCO

Una historia de batallas, transformación y hermandad

Juan,

Si hay algo que aprendí durante todos estos años es que __las batallas no siempre se ganan avanzando__. A veces también se ganan frenando, cambiando de rumbo, equivocándose y teniendo __el valor de volver a empezar__.

Compartimos muchas batallas. Algunas las ganamos, otras nos costaron más de lo que imaginábamos y hubo momentos en los que las cosas no salieron como esperábamos. Pero, de alguna manera, __siempre encontramos la forma de seguir adelante__.

__Tuve la suerte de verte crecer__ durante todo este tiempo. Te vi adaptarte, enfrentarte a desafíos nuevos, asumir responsabilidades, liderar, organizar, perderte un poco en el camino y después volver a encontrarte.

Te vi tomar decisiones difíciles, cerrar una etapa de diez años y __animarte a apostar por algo distinto__: dedicarle tiempo a vos, a tus proyectos, a tus pasiones y a todo eso que durante tanto tiempo quizás había quedado esperando.

Y creo que __eso también es una forma de valentía__.

Porque no se trata solamente de lo que uno consigue, sino de todo lo que tiene que atravesar para __convertirse en quien quiere ser__.

Te vi forjarte, reconstruirte y volver a armarte una y otra vez. Y quiero que sepas que __estoy orgulloso de vos__. De tu crecimiento, de tu capacidad de adaptarte y, sobre todo, de que sigas buscando tu propio camino.

Este pequeño regalo representa algo de todo eso. El Caballero Blanco no es solamente un personaje: __es una parte de nuestra historia__, de nuestras batallas y de todo lo que fuimos construyendo juntos.

Porque más allá de las dificultades, de las diferencias y de los caminos que a veces parecen separarse, __seguimos estando ahí__. Trabajando en paralelo, acompañándonos y empujando para que aquello que alguna vez imaginamos pueda convertirse en realidad.

Y si algo tengo claro es que __todavía nos quedan muchas batallas por delante__.

Ojalá sigamos creciendo, aprendiendo, equivocándonos y __construyendo ese Imperium__ que tantas veces imaginamos. Que nunca perdamos las ganas de ir por más, ni la pasión por convertir nuestras ideas en algo real.

Por todas las batallas que peleamos, por las que nos hicieron más fuertes y por todas las que todavía nos esperan.

Estoy orgulloso de vos, Claxonait. Maison sobran.

Te quiero, bebé.

13mil. ⚔️🛡️

— Agus`;

/* La palabra que abre la escena 02: se forma arrastrando letras de metal.
   Hay imágenes para T, R, E, C, I y M (assets/letters/). */
export const SECRET_CODES = ['TRECE'];

export const TEXT = {
  // el reloj de Navidad (si Juan escanea antes de tiempo)
  gate: {
    title: 'Todavía <em>no</em>, Juan.',
    lead: 'Llegaste antes de tiempo. El archivo se abre en',
    units: { d: 'días', h: 'horas', m: 'minutos', s: 'segundos' },
    foot: 'Volvé cuando el reloj llegue a cero. Te estaré esperando.',
    sound: 'Tocá para oír el reloj',
  },
  meta: {
    title: 'IMPERIUM — El Protocolo del Caballero Blanco',
    file: 'EXPEDIENTE Nº 13',
    archive: 'IMPERIUM · ARCHIVO SECRETO',
    soundOn: 'SONIDO · SÍ',
    soundOff: 'SONIDO · NO',
    update: 'Hay una versión nueva',
    updateCta: 'Actualizar',
  },

  welcome: {
    // el aviso del comienzo
    gate: {
      kicker: 'Antes de entrar',
      title: 'Ponete auriculares',
      text: 'Esta experiencia tiene **sonido**. Con __auriculares__ y el volumen alto se vive mucho mejor.',
      cta: 'ENTRAR',
    },
    from: 'TRANSMISIÓN DEL CABALLERO NEGRO',
    // Niveles de lectura, separados por « | »: ^ = antetítulo (chico, dorado), _ = bajada (sans),
    // sin marca = frase principal (serif grande). **x** = rojo en bold, __x__ = dorado en bold.
    lines: [
      '¿Sorprendido?',
      '^Por fin llegaste | Te estaba esperando, __Juan__.',
      '^Lo sé… | Esto puede ser | **tétrico**.',
      'Y puedo dar | algo de **miedo**… | _Espero que __te animes__.',
      'Me **escaneaste**. | _Ya no hay __vuelta atrás__.',
      '^Lo que hay del otro lado | _se gana resolviendo este | **ENIGMA**',
    ],
    cta: 'ACEPTO EL ENIGMA',
    tap: 'Tocá la pantalla',
    tapDesk: 'Hacé clic para seguir',
    tilt: 'Mové el teléfono: te sigo con la mirada',
    tiltTouch: 'Tocá la pantalla y mové el teléfono',
    tiltDesk: 'Mové el mouse: te sigo con la mirada',
    label: 'El Caballero Negro, con ojos de humo rojo, te mira.',
    loading: 'Llega el Caballero Negro…',
  },

  ready: {
    name: 'Juan…',
    // el nombre hace «glitch» y va pasando por los apodos
    nicknames: ['Cloudpofy', 'Claxonight', 'JuanCloud'],
    question: '¿Estás listo?',
    cta: 'ESTOY LISTO',
    logo: 'Imperium',
    skip: 'tocá para saltar',
    sound: 'Tocá acá y subí el volumen',
    soundOn: 'Sonido activado',
    sword: 'Agarrá la espada y cortá el botón',
    swordMore: ['¡Eso! Cortalo otra vez', '¡Uno más y se parte!'],
    swordLabel: 'Tomar la espada y cortar el botón «Estoy listo»',
  },

  statues: {
    transmission: 'TRANSMISIÓN ENTRANTE',
    title: 'El guardián caído',
    subtitle: 'Tres guardianes custodian el archivo. Uno cayó.',
    count: (n, total) => `Pedazos · ${n} / ${total}`,
    loading: 'despertando a los guardianes…',
    hint: 'Arrastrá los pedazos · deslizá para girar',
    done: 'El guardián se alza.',
    next: 'CONTINUAR',
    fragments: 'Pedazos de la estatua',
    place: 'Devolver a su lugar:',
    inPlace: 'en su lugar',
    pieces: {
      maskL: 'mitad izquierda de la máscara',
      maskR: 'mitad derecha de la máscara',
      crownL: 'mitad izquierda de la corona',
      crownR: 'mitad derecha de la corona',
    },
    progress: (n, total) => `Pedazo en su lugar. ${n} de ${total}.`,
    piece: 'pedazo',
    reject: 'Ese pedazo no es de este guardián.',
    kbd: 'Arrastrá con el dedo cada pedazo de la estatua del centro hasta su lugar. Deslizando el dedo sobre el fondo se gira la vista 360°. Con teclado: los botones numerados devuelven cada pedazo y las flechas giran la vista.',
    canvasLabel: 'Tres bustos de Imperium con corona: uno de bronce, uno de acero y, en el centro, uno de mármol roto, con sus pedazos en el piso.',
    fallback: 'Los guardianes no pudieron aparecer en esta pantalla.',
    skip: 'SEGUIR',
  },

  code: {
    label: 'PROTOCOLO · PASO 02',
    line1: 'Toda historia tiene una llave.',
    line2: 'Forjá la palabra.',
    key: 'LLAVE',
    hint: 'Arrastrá las letras a la cerradura',
    motion: 'Inclinalo o agitalo',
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
    granted: 'ABIERTO',
    grantedKick: 'Acceso concedido',
    // después de 3 intentos fallidos aparece esta pista
    clueAfter: 3,
    clueTag: 'PISTA DEL IMPERIO',
    clue: 'Colapinto salió…',
    clueClose: 'Tocá para seguir',
  },

  envelope: {
    to: 'Al Caballero Blanco',
    sealHint: 'Tocá el sello para romperlo',
    pullHint: 'Deslizá la carta hacia arriba',
    sealLabel: 'Romper el sello del sobre',
    pullLabel: 'Sacar la carta del sobre',
    handHint: 'Tomá el sobre',
    handLabel: 'Tomar el sobre de la mano del caballero',
  },

  letter: {
    runhead: 'DOCUMENTO 03 · SÓLO PARA EL CABALLERO BLANCO',
    stamp: 'SECRETO IMPERIAL',
    scrollHint: 'Deslizá para seguir leyendo',
    cta: 'YA LEÍ MI HISTORIA',
  },

  disintegration: {
    lines: ['Las palabras desaparecen.', 'Lo que construimos permanece.'],
  },

  mirror: {
    kicker: 'Del otro lado',
    title: 'El',
    titleEm: 'espejo',
    sub: 'Al fondo del archivo, algo te espera.',
    subEm: 'Acercate.',
    hold: 'Mantené apretado\npara acercarte',
    press: 'Apoyá el dedo',
    tip: 'Apoyá el dedo en el espejo y no lo sueltes',
    named: 'Del otro lado, alguien te nombra…',
    // la palabra que aparece en el espejo, y lo que dice arriba
    word: 'JUAN',
    wordKicker: 'Alguien te nombra',
    who: 'El Caballero Negro',
    // *así* sale en rojo; una línea que empieza con ~ es la risa
    lines: ['Ya casi llegás, *Juan*…', 'Falta menos.', '~Je… je… je…', 'Pero lo mejor… lo guardé para *el final*.'],
    cta: 'CONTINUAR',
    again: 'Ver de nuevo',
    hallLabel: 'Una nave gótica con antorchas; al fondo, un espejo dorado',
    glassLabel: 'Espejo sucio: mantené el dedo apoyado',
  },

  knight: {
    tag: 'RELIQUIA Nº 13',
    title: 'EL CABALLERO BLANCO',
    line1: 'Forjado en cada batalla.',
    line2: 'En este imperio, cada caballero tiene una historia.',
    hint: 'Arrastrá para girarlo',
    loading: 'forjando la reliquia…',
    cta: 'CERRAR EL ARCHIVO',
    open: 'ABRIR EL COFRE',
    openNote: 'Tocá el cofre',
    // lo que grita el Caballero desde adentro del cofre (se repiten en orden).
    // Lo que va entre [[ ]] sale tapado con una barra negra y un pitido de censura.
    shouts: ['¡Juan, abrime!', '¡La p[[uta]] madre! ¡Abrí la caja ya, nene!', '¡Dale, nene!', '¡Sacame de acá!', '¡Está oscuro acá adentro!'],
    liftNote: 'Tocá al caballero',
    liftLabel: 'Sacar al Caballero Blanco de la caja',
    paintTitle: 'PINTÁ AL CABALLERO',
    paintSub: 'Elegí un balde: la pintura sube desde los pies.',
    paints: [
      { id: 'marfil', name: 'Marfil', color: '#ECE4D2', metal: 0, rough: 0.42 },
      { id: 'plata', name: 'Plata', color: '#C9CED4', metal: 0.85, rough: 0.28 },
      { id: 'oro', name: 'Oro', color: '#C9A25A', metal: 0.9, rough: 0.3 },
      { id: 'carmesi', name: 'Carmesí', color: '#D0102E', metal: 0.05, rough: 0.38 },
      { id: 'onix', name: 'Ónix', color: '#1E1E21', metal: 0.1, rough: 0.3 },
    ],
    painted: (name) => `El Caballero Blanco ahora es ${name}.`,
    fallbackTitle: 'La reliquia no pudo materializarse en esta pantalla.',
    fallbackBody: 'Pero existe. Y está más cerca de lo que creés.',
  },

  final: {
    call: ['MARU...', 'DALE EL REGALITO...'],
    close: ['DOS CABALLEROS.', 'UN IMPERIO.', 'INCONTABLES BATALLAS POR DELANTE.'],
    signature: 'El Caballero Negro.',
    tgTitle: 'TELEGRAMA IMPERIAL',
    tgNum: 'Nº 13',
    tgToLabel: 'PRIORIDAD',
    tgTo: 'MÁXIMA · ENTREGA INMEDIATA',
    tgFrom: 'TRANSMISIÓN 06 / 06',
    tgStamp: 'URGENTE',
    incoming: 'Transmisión entrante',
    by: 'Por el Imperio,',
    end: 'FIN DEL ARCHIVO',
    // botón final: abre WhatsApp con el mensaje ya escrito (Juan sigue escribiendo)
    wa: 'Escribirle al Caballero Negro',
    waPhone: '5491138158257', // 011 3815-8257, en formato internacional
    waText: 'He recibido tu mensaje nene',
  },
};
