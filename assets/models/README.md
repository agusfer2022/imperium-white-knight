# Modelos 3D

| Archivo | Origen | Qué es |
|---|---|---|
| `statue.glb` | `estatua-imperium.glb` (~150 MB) | Busto de Imperium con corona. Simplificado a ~215 mil triángulos, texturas a 1024 px, comprimido con meshopt (3 MB). Viene partido en cinco nodos con bordes de quiebre irregulares: `base`, `maskL`, `maskR`, `crownL`, `crownR`; ensamblados forman la estatua entera. |
| `chest.glb` | `Caja.glb` (~150 MB) | Cofre tallado. Dos nodos: `Body` y `Lid`. Simplificado a ~190 mil triángulos y comprimido con meshopt (3,4 MB). La textura es un JPEG de 2048 px. |
| `black-knight.glb` | `dark knight 3d model.glb` (~148 MB, render de Tripo) | El Caballero Negro de la bienvenida. Una sola malla de 4,9 millones de triángulos reducida a ~88 mil (simplificación «sloppy» de meshoptimizer: la malla original no se deja simplificar con `gltf-transform simplify`), texturas a 1024 px en WebP, comprimido con meshopt (0,8 MB). Los ojos están en `(±0.03, 0.858, 0.057)` (constante `EYES` de `js/three/BlackKnightStage.js`). |
| `white-knight.glb` | `knight warrior 3d model.stl` (~97 MB) | El Funko. Convertido de STL, simplificado a ~146 mil triángulos y comprimido con meshopt (0,5 MB). No tiene colores: en la web se le aplica un material de vinilo blanco. |

Los originales no están en el proyecto; guardalos aparte.

**Las estatuas** (`js/three/StatueStage.js`): los dos bustos de los costados son copias enteras con el material teñido (bronce y acero). El del centro deja la `base` en el pedestal y los otros cuatro nodos en el piso; cada pedazo vuelve a su posición original. La ruta está en `js/config.js` (`STATUE_MODEL_URL`).

**Cómo se arma la escena del cofre** (`js/three/KnightStage.js`):

- La tapa gira sobre una bisagra que se recrea al cargar, en el punto `(0, 0.5, -0.3)` del cofre (`HINGE`). Los ángulos son `LID_CLOSED = 1.05` y `LID_OPEN = -0.5`, en radianes.
- El Funko se acuesta dentro del cofre (el STL tiene Z hacia arriba y el frente hacia -Y). Se inclina un poco hacia la cámara para que se vea el visor y se escala para que mida 0,56 del largo del cofre.
- Las rutas están en `js/config.js` (`CHEST_MODEL_URL` y `KNIGHT_MODEL_URL`). Si dejás `CHEST_MODEL_URL` vacío, se muestra el Funko parado.
- La compresión meshopt se decodifica con `vendor/three/addons/libs/meshopt_decoder.module.js`. Draco no se usa.

**Para reemplazar un modelo**, comprimilo antes con `gltf-transform`, por ejemplo:
`gltf-transform simplify in.glb tmp.glb --ratio 0.1 && gltf-transform meshopt tmp.glb out.glb`
