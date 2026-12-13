# IMPERIUM — The White Knight Protocol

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

1. **Pegá la carta.** En `js/content.js` reemplazá el contenido de `LETTER_TEXT`, que hoy tiene el marcador `[PEGAR AQUÍ EL TEXTO COMPLETO DE LA CARTA ORIGINAL]`. Va entre las comillas invertidas (`` ` ``). Una línea en blanco separa los párrafos y los saltos simples se respetan. El texto no se modifica, se muestra tal cual. Si la carta tiene alguna comilla invertida, escapala así: `` \` ``.
2. **Modelos 3D:** ya están incluidos. El cofre (`assets/models/chest.glb`) y el Funko (`assets/models/white-knight.glb`) salen de tus archivos originales, comprimidos para web (3,4 MB y 0,5 MB). Más detalles en `assets/models/README.md`.

## Recorrido

| # | Escena | Archivo |
|---|--------|---------|
| 01 | THE ARCHIVE: carpeta con lacre; romper el sello abre el archivo | `js/scenes/IntroScene.js` |
| 02 | THE SECRET CODE: acepta `TRECE` o `13` (sin distinguir mayúsculas ni acentos) | `js/scenes/SecretCodeScene.js` |
| 03 | THE LETTER: sobre de terciopelo con lacre de bronce. Se rompe el sello, se abre la solapa, se arrastra la carta hacia arriba para sacarla (o se toca), se despliega en tres y se lee el pergamino con scroll | `js/scenes/Envelope.js`, `js/scenes/LetterScene.js` |
| 04 | THE DISINTEGRATION: la tinta se va y el papel se vuelve polvo | `js/scenes/DisintegrationTransition.js` |
| 05 | THE WHITE KNIGHT: cofre tallado cerrado. Al tocarlo (o con OPEN THE CHEST) la tapa se abre y aparece el Funko acostado sobre el terciopelo; todo se gira con el dedo | `js/scenes/WhiteKnightScene.js`, `js/three/` |
| 06 | THE FINAL MESSAGE: el telegrama para Maru y el cierre | `js/scenes/FinalScene.js` |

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
js/core/              SceneManager, AudioController (Web Audio sintetizado), utilidades, íconos
js/scenes/            una clase por escena
js/three/             KnightStage (render, luces, cofre, apertura, rotación), KnightFigure (figura de reserva)
assets/               tipografías, marca, modelos (cofre + Funko), sobre y lacre (assets/letter)
vendor/three/         Three.js r187 y los addons que se usan
```

## Detalles

- **Audio:** no hay música, solo efectos breves generados con Web Audio. Nada suena hasta el primer toque. Arriba a la derecha está el botón para silenciar.
- **Accesibilidad:** respeta `prefers-reduced-motion` (las animaciones se acortan y la desintegración pasa a un fundido). Los botones funcionan con teclado y en el 3D se gira con las flechas.
- **3D:** usa WebGL2. Primero intenta cargar el cofre con el Funko; si falla, muestra el Funko parado y, si tampoco carga, una figura procedural. Si el dispositivo no soporta WebGL aparece una tarjeta de reemplazo y se puede seguir hasta el final.
- **Probar una escena suelta:** `http://localhost:8080/?dev#knight` (también `#code`, `#letter`, `#final`).
