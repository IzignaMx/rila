# Rila

Simulador de ciclismo urbano en la Ciudad de México. Se juega en el navegador, en primera o tercera persona, sobre calles, edificios y relieve reales entre Chapultepec y el Zócalo.

**Jugar:** https://izignamx.github.io/rila/

## Qué incluye

- Tráfico que sigue el Reglamento de Tránsito de la CDMX, con semáforos, pasos peatonales y distancia de rebase a ciclistas.
- Autos, taxis, motos, camiones, transporte público y peatones.
- Baches, coladeras, charcos, lluvia, inundación, contingencia ambiental y ciclo de día y noche.
- Un día completo en seis trayectos, tres retos y rodada libre desde la calle que elijas en el mapa.
- Controles para teclado, control de juego y pantalla táctil.

## Controles

| Acción | Teclado |
| --- | --- |
| Pedalear y frenar | W y S, o flechas |
| Girar | A y D, o flechas |
| Acelerar | Shift |
| Mapa completo | M |
| Cámara | C |
| Timbre | Espacio |
| Interactuar | E |
| Pausa | P o Esc |

En el celular aparecen una palanca y botones en pantalla. Toca el mapa redondo para verlo completo.

## Ejecutar en local

No hay dependencias ni compilación. Necesitas un navegador con WebGL2.

```sh
python3 -m http.server 8000
```

Abre http://localhost:8000.

## Estructura

| Archivo | Contenido |
| --- | --- |
| `index.html` | Interfaz, estilos y orden de carga |
| `js/city.js` | Datos de la ciudad, comprimidos |
| `js/gl.js`, `js/shaders.js`, `js/render.js` | Motor gráfico WebGL2 |
| `js/tex.js` | Texturas generadas por código |
| `js/world.js` | Relieve, calles y edificios |
| `js/models.js`, `js/veh.js`, `js/gente.js` | Bici, vehículos y personas |
| `js/sim.js`, `js/traffic.js` | Física de la bici, tráfico y peatones |
| `js/mapa.js` | Mapa completo y punto de inicio |
| `js/audio.js` | Sonido sintetizado |
| `js/game.js` | Misiones, cámara, controles y ciclo principal |

Los archivos de `js/` comparten un mismo ámbito global, así que el orden de carga importa.

## Datos y créditos

- Calles, edificios y áreas: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). `js/city.js` es una base derivada y conserva esa licencia.
- Relieve: SRTM, NASA.
- Los comercios, anuncios y placas son inventados. Algunos sentidos de calle y nombres se infirieron, por lo que el juego no sirve para navegar en la vida real.
