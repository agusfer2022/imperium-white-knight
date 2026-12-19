/* Configuración técnica (no narrativa). */

/* Modelo 3D real del Caballero Blanco (el Funko, convertido del STL original).
   Si no carga, el cofre se reintenta y, si igual falla, la escena muestra un aviso de texto. */
export const KNIGHT_MODEL_URL = 'assets/models/white-knight.glb';

/* El cofre donde descansa la figura (tapa separada, pivote en la bisagra).
   Si falta o no carga, la figura se muestra de pie, sin cofre. */
export const CHEST_MODEL_URL = 'assets/models/chest.glb';

/* Alto final de la figura en unidades de escena (el GLB se escala a esto). */
export const KNIGHT_HEIGHT = 2.6;

/* La estatua de Imperium de la escena 01, ya partida en fragmentos
   (nodos base · maskL · maskR · crownL · crownR; ver assets/models/README.md). */
export const STATUE_MODEL_URL = 'assets/models/statue.glb';
// versión liviana (sin texturas, ~6 mil triángulos) para las filas de guardianes del fondo
export const STATUE_FAR_URL = 'assets/models/statue-far.glb';

/* El Caballero Negro de la bienvenida (render de Agus, reducido y comprimido con meshopt).
   Mide 1 de alto; los ojos están en EYES (coordenadas del modelo). */
export const BLACK_KNIGHT_MODEL_URL = 'assets/models/black-knight.glb';
