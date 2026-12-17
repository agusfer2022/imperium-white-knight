# IMPERIUM — El Protocolo del Caballero Blanco

Una experiencia narrativa web (mobile-first, 9:16) que acompaña el regalo físico del Caballero Blanco.
Es un sitio estático: HTML, CSS, JavaScript con módulos ES y Three.js incluido en `vendor/`. No necesita build ni `npm install`.

## Cómo correrlo en tu compu

Hace falta un servidor local, porque los módulos ES no cargan abriendo el archivo con doble clic (`file://`).

```bash
cd imperium-white-knight
```

```bash
python3 -m http.server 8080
```

Abrí `http://localhost:8080`. Si preferís Node: `npx serve .`

Para probarlo en el celular, abrí desde el teléfono la IP de tu compu en la misma red Wi-Fi (por ejemplo `http://192.168.0.10:8080`).

Para publicarlo, subí la carpeta completa tal como está a cualquier hosting estático (Vercel, Netlify, GitHub Pages) y apuntá el QR a esa URL.

## Publicado

GitHub Pages sirve la rama `main` tal cual: no hay build. La dirección es `https://agusfer2022.github.io/imperium-white-knight/` y se actualiza sola con cada push.

## Antes de regalarlo

1. **La carta** ya está cargada en `LETTER_TEXT` (`js/content.js`), tal cual la escribiste. La forma de carta sale del texto: el primer bloque en mayúsculas es el título, el siguiente el subtítulo, "Juan," el saludo y los bloques cortos del final la despedida y la firma. Las palabras aparecen de a una a medida que cada párrafo entra en pantalla.
2. **Modelos 3D:** ya están incluidos. La estatua (`assets/models/statue.glb`), el cofre (`assets/models/chest.glb`) y el Funko (`assets/models/white-knight.glb`) salen de tus archivos originales, comprimidos para web (3 MB, 3,4 MB y 0,5 MB). Más detalles en `assets/models/README.md`.

## Recorrido

| # | Escena | Archivo |
|---|--------|---------|
| 00 | ¿ESTÁS LISTO?: al escanear el código, pantalla negra con humo rojizo; el isotipo de Imperium (el yelmo) y el logotipo nuevo (`assets/brand/imperium-logotipo-nuevo.svg`) se dibujan trazo a trazo, se llenan de color y brillan. Después aparece «Juan… ¿Estás listo?» (el nombre hace glitch, con un sonido de señal rota sintetizado, y pasa por los apodos Cloudpofy, Claxonight y JuanCloud, en `TEXT.ready.nicknames`) y el botón ESTOY LISTO, con la pista «Subí el volumen». El botón no se aprieta: en el piso brilla una espada (`assets/ready/espada.webp`) con humo detrás. Juan la agarra (queda en su mano con la hoja para arriba) y la pasa por encima del botón (también cuenta pasar el dedo): mientras la hoja pasa se abre un tajo de luz que la sigue, y cada pasada que lo cruza deja una rajadura con chispas y un tajo de luz; a la tercera el botón se parte por las rajaduras y los pedazos caen. Con teclado, Enter sobre la espada corta sola. Soltar la espada habilita el sonido y el permiso de movimiento. Un toque en cualquier lado adelanta la animación | `js/scenes/ReadyScene.js`, `js/core/smoke2d.js` |
| 01 | LOS GUARDIANES: tres bustos de Imperium sobre pedestales, uno de bronce, uno de acero y, en el centro, uno de mármol roto. Juan arrastra los cuatro pedazos (las dos mitades de la máscara y de la corona) a su lugar; cuando está entero, se abre la cerradura. Al llegar, la cámara se acerca al busto de bronce, después al de acero, y vuelve al caído (un toque corta el recorrido). Detrás de los bustos sube humo gris. Los pedazos están en el piso a los costados del pedestal; si se sueltan lejos de su lugar, vuelven en un arco a donde estaban. El pedazo se inclina al moverlo; cerca de su lugar brilla y el hueco lo atrae; al encajar hay un destello con chispas y un pequeño sacudón; con el guardián entero la cámara se acerca. Con teclado: los botones I–IV devuelven cada pedazo | `js/scenes/StatuesScene.js`, `js/three/StatueStage.js` |
| 02 | LA CERRADURA: letras de metal sueltas (bronce y colores de la marca, de varios tamaños, con un destello que las recorre), las lejanas desenfocadas. Se arrastran sin soltar a la cerradura hasta formar `TRECE`. Inclinar el teléfono las desliza y las amontona; agitarlo las hace saltar. Después de 3 intentos fallidos aparece un papelito con la pista «Colapinto salió…» (se cambia en `TEXT.code.clue`). Con teclado: Enter coloca o saca cada letra | `js/scenes/SecretCodeScene.js`, `assets/letters/` |
| 03 | LA CARTA: una mano con guantelete sube de la oscuridad con el sobre de terciopelo; Juan lo toma (tocándolo o deslizándolo hacia arriba). Se rompe el sello, se abre la solapa, se arrastra la carta hacia arriba para sacarla (o se toca), se despliega en tres y se lee el pergamino con scroll (textura de papel real en `assets/letter/parchment.webp`) | `js/scenes/Envelope.js`, `js/scenes/LetterScene.js` |
| 04 | LA DESINTEGRACIÓN: la tinta se va y el papel se vuelve polvo | `js/scenes/DisintegrationTransition.js` |
| 05 | EL CABALLERO BLANCO: cofre tallado cerrado, con un resplandor cálido detrás y bolas de Navidad de Imperium en el piso: un toque las hace salir rodando, se arrastran y se lanzan, chocan entre sí y contra el cofre, y al sacudir el teléfono saltan todas (el cofre no se mueve). Fondo oscuro con humo y viñeta. Mientras está cerrado, el Caballero quiere escapar: la tapa salta, el cofre se sacude, se escapa luz y humo, y grita en un globo («¡Juan, abrime!», «¡Dale, nene!», «¡La p███ madre! ¡Abrí la caja ya, nene!» con la palabrota tapada y un pitido de censura…; las frases están en `TEXT.knight.shouts`, y lo que va entre `[[ ]]` sale censurado). Con el cofre cerrado no hay botón: la etiqueta RELIQUIA Nº 13 baja al borde de la pantalla y el piso queda libre para las bolas. Al tocar el cofre la tapa se abre, sale humo rojizo y aparece el Funko acostado sobre el terciopelo; todo se gira con el dedo. Al tocar el Funko (o «tocá al caballero») sale de la caja, se endereza y queda flotando; aparece un panel con baldes de pintura (Marfil, Plata, Oro, Carmesí, Ónix) y cada balde lo pinta desde los pies hacia arriba | `js/scenes/WhiteKnightScene.js`, `js/three/KnightStage.js`, `js/three/ChestFX.js` |
| 06 | EL MENSAJE FINAL: un telegrama imperial en pergamino que el teletipo escribe letra por letra («MARU…», «DALE EL REGALITO…») y sella URGENTE; después el telegrama se va y aparece la ilustración del Caballero Negro arrodillado (`assets/final/caballero-negro.webp`), que se funde con la oscuridad; debajo, el cierre en tres líneas y la firma del Caballero Negro con el lacre. Al final, el botón ESCRIBIRLE AL CABALLERO NEGRO abre WhatsApp con «He recibido tu mensaje nene» ya escrito (número y texto en `TEXT.final.waPhone` y `TEXT.final.waText`) | `js/scenes/FinalScene.js` |

Todos los textos de la interfaz y la carta están en `js/content.js`.

## Estructura

```
index.html            entrada, importmap de three
css/base.css          tipografías, colores, mesa, cromo
css/paper.css         papel, carpeta, sellos, lacre, cinta
css/scenes.css        estilos de cada escena
js/main.js            arranque y orden de las escenas
js/content.js         carta + todos los textos
js/config.js          rutas de los modelos GLB y altura de la figura
js/core/              SceneManager, AudioController (Web Audio sintetizado), humo 2D, utilidades, íconos
js/scenes/            una clase por escena
js/three/             StatueStage (panteón de la escena 01), KnightStage (render, luces, cofre, apertura, rotación), KnightFigure (figura de reserva)
assets/               tipografías, marca, modelos (estatua, cofre, Funko), mano, sobre y lacre (assets/letter), letras de metal (assets/letters)
vendor/three/         Three.js r187 y los addons que se usan
tools/bump-version.py sube la versión de caché (?v=N) de CSS y de cada módulo JS
```

## Sonidos

Los botones suenan con un golpe de metal (`px_metalhit`) y cada cambio de escena con un boom metálico grave (`px_metalboom`); los dos son de Pixabay, como la risa malvada del Caballero Negro. Los volúmenes de todos los efectos están nivelados (botones bajitos, acciones medias, momentos grandes más fuertes).

Los efectos tienen estilo de juego de estrategia medieval: cuerno de guerra, tambores de guerra al cortar el botón (sin gritos), espadazos y madera que se astilla en cada corte, choque de espadas al errar el código, metales y cerradura para las letras, campanas, fanfarria al abrir la cerradura y portazos de madera cuando el Caballero golpea el cofre (el muñeco no grita: solo se oye la caja). Son grabaciones gratuitas, casi todas de Mixkit (archivos `mk_*`) y el resto de OpenGameArt, en `assets/sfx/` con los créditos en `assets/sfx/CREDITOS.txt`. Qué sonido va en cada momento se define en la tabla `SFX` de `js/core/AudioController.js`: cada efecto elige una variante al azar y puede sumar capas (por ejemplo, espadazo + madera que cruje). Lo que no tiene grabación (teletipo, humo, el pitido de la censura) se sintetiza.

## Sonido en iPhone

En iPhone/iPad el sonido sale por un `<audio>` alimentado por Web Audio (como si fuera un video), así suena aunque el teléfono esté en modo silencio. Para revisar qué pasa en un teléfono, abrir la página con `?audio` al final de la dirección: aparece un panel con el estado del sonido y un botón PROBAR SONIDO. Con `?audio&direct` se prueba la salida directa (sin el `<audio>`).

## Detalles

- **Audio:** no hay música, solo efectos breves (ver «Sonidos»): piedra al levantar y encajar los pedazos de la estatua, metal de la mano, roce del terciopelo y del papel, las letras contra la cerradura, la bisagra del cofre, el Funko que sube y la pintura que se vuelca; también hay sonidos de movimiento (la piedra y el metal al arrastrarlos, el pergamino al hacer scroll, la pluma cuando aparece la tinta, el aire al girar la reliquia, las teclas del telegrama). Nada suena hasta el primer toque. Arriba a la derecha está el botón para silenciar.
- **Bienvenida (Caballero Negro):** lo primero que aparece es un aviso: «Ponete auriculares» (textos en `TEXT.welcome.gate`); su botón ENTRAR habilita el sonido y, en iPhone, pide el permiso de movimiento. Después, El Caballero Negro de Agus en primer plano: la forma es el render 3D (`assets/models/black-knight.glb`) y la piel es la ilustración original (`assets/welcome/caballero-negro-arte.webp`), proyectada de frente sobre el modelo, el yelmo casi en la cara, con todo oscuro alrededor, humo que sale del casco y hilos de humo rojo que se escapan del visor (las volutas de humo pintadas a los costados del casco, que en el render eran parte del modelo, se recortan en el shader). El casco usa una versión en el doble de resolución (`assets/welcome/caballero-negro-casco.webp`, escalada con EDSR ×2 y enfocada). Cada tanto, y en cada toque, pasa una ráfaga de viento: una nube de humo cruza por delante y por detrás del caballero (`gust()`), con un viento sintetizado que va de un oído al otro (`_wind`, en `js/core/AudioController.js`). Arranca con un primer plano de los ojos, todo lo demás negro: los ojos están cerrados, se abren de a poco y al rato sonríe (los entrecierra y ladea la cabeza); también parpadea cada tanto (lento y pesado), las brasas de los ojos se mueven adentro del yelmo, como mirando alrededor, cada 35 a 55 segundos suelta una risa y, cada 6 a 12 segundos, hace un gesto suelto: ladea la cabeza, gira el torso hacia un costado y vuelve a buscarte, o baja la cabeza despacio (con un crujido de armadura) (gestos en `gesture()`, `js/three/BlackKnightStage.js`). Cuando se mueve cruje la armadura y tintinea la cota de malla (`armor`, `rattle`). Al primer toque suelta una risa malvada (`assets/sfx/px_evillaugh.mp3`): la cabeza va para atrás y los hombros se sacuden, mientras la cámara se aleja despacio y el caballero pregunta «¿Sorprendido?». Después, Juan va tocando la pantalla y en cada toque la cámara cambia de plano, siempre de frente (se acerca o se aleja y corre al caballero para dejar lugar al texto) y aparece la frase siguiente: arriba, al costado y abajo (los planos están en `SHOTS`, en `js/scenes/WelcomeScene.js`); al inclinar el teléfono (o con el dedo o el mouse) la cámara se corre y el caballero gira para seguir mirándote. Si no hay WebGL se muestra la ilustración. En todo el sitio está bloqueado el zoom de la página (pellizcar o tocar dos veces), porque en iPhone dejaba las escenas cortadas. El botón «Acepto el enigma» habilita el sonido y, en iPhone, pide el permiso de movimiento. Los textos están en `TEXT.welcome` (`js/content.js`).
- **Flechas ‹ ›:** abajo a los costados. Con ‹ se vuelve a una escena ya resuelta (aparece resuelta: el guardián armado, la llave puesta, la carta abierta) y con › se avanza hasta donde ya se llegó; nunca se saltea un acertijo sin resolver. El progreso queda guardado en el teléfono (`localStorage`, clave `imperium-reached-v2`; la bienvenida y «¿estás listo?» no se navegan con flechas).
- **Versión nueva:** `tools/bump-version.py` también escribe `version.json`; una pestaña vieja lo consulta al abrir o al volver a primer plano y, si está en la pantalla inicial, se recarga sola con la versión nueva.
- **Pistas:** todas las indicaciones («Arrastrá…», «Tocá…», «Deslizá…») son la misma píldora oscura con un ícono carmesí animado (`hint()` en `js/core/icons.js`).
- **Sonido en iPhone:** el sitio pide la sesión de audio de reproducción (iOS 17+) y reproduce una pista silenciosa para que el interruptor de silencio no lo apague; igual conviene subir el volumen.
- **Accesibilidad:** respeta `prefers-reduced-motion` (las animaciones se acortan y la desintegración pasa a un fundido). Los botones funcionan con teclado y en el 3D se gira con las flechas.
- **Guardián caído en 360°:** deslizando el dedo sobre el fondo (no sobre un pedazo) se gira la vista alrededor del busto, con inercia; con teclado, las flechas sobre el 3D. El guardián de un costado que queda delante se vuelve transparente. Al quedar entero, la cámara da una vuelta completa antes de pasar a la cerradura.
- **Inclinación y sacudón (escenas 02 y 05):** en Android funcionan solos. En iPhone el navegador pide permiso de movimiento; se pide con el primer toque en la escena de las estatuas y, si no, al primer toque en la cerradura. Sin sensores (o en escritorio) las letras flotan apenas y se arrastran igual.
- **3D:** usa WebGL2. Primero intenta cargar el cofre con el Funko; si falla, muestra el Funko parado y, si tampoco carga, una figura procedural. Si el dispositivo no soporta WebGL aparece una tarjeta de reemplazo y se puede seguir hasta el final.
- **Probar una escena suelta:** `http://localhost:8080/?dev#knight` (también `#welcome`, `#ready`, `#statues`, `#code`, `#letter`, `#final`).
- **Tipografías:** según el manual de marca, Instrument Serif en mayúsculas para títulos y DM Sans para textos, pistas, botones y datos. La carta usa EB Garamond (es el pergamino) y las firmas (carta y final), Pinyon Script, caligráfica.
- **Caché del celular:** después de cambiar archivos, correr `python3 tools/bump-version.py N` con un número nuevo antes de publicar.

## Botones

La acción principal de las escenas oscuras (ENTRAR, ESTOY LISTO, ACEPTO EL ENIGMA) usa el **botón de brasa** (`.ember-btn` en `css/base.css`): una chapa de hierro con borde carmesí y puntas de estandarte, dos rombos que arden, un brillo que la recorre, una luz que sigue al dedo o al mouse y un destello al tocarlo (`emberButton()` en `js/core/utils.js`). Las escenas de papel siguen con el botón de sello (`.stamp-btn`).
