# Rila

Simulador de ciclismo urbano en la Ciudad de México. Se juega en el navegador, en primera o tercera persona, sobre las calles y el relieve reales de las 16 alcaldías.

**Jugar:** https://izignamx.github.io/rila/

## Qué incluye

- Tráfico que sigue el Reglamento de Tránsito de la CDMX, con semáforos, pasos peatonales y distancia de rebase a ciclistas.
- Autos, taxis, motos, camiones, transporte público y peatones.
- Baches, coladeras, charcos, lluvia, inundación, contingencia ambiental y ciclo de día y noche.
- Un día completo en seis trayectos, tres retos y rodada libre desde la calle que elijas en el mapa.
- Mapa de toda la ciudad con buscador de calles, colonias y lugares, y rutas a cualquier destino.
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
| `datos/` | La ciudad en cuadros de 1 km, mapa general y buscador |
| `js/cuadros.js` | Carga y suelta cuadros según avanzas |
| `herramientas/ciudad.py` | Genera `datos/` desde OpenStreetMap, por medio de GitHub Actions en la rama `ciudad-completa` |
| `js/gl.js`, `js/shaders.js`, `js/render.js` | Motor gráfico WebGL2 |
| `js/tex.js` | Texturas generadas por código |
| `herramientas/fuentes.py` | Descarga huellas y alturas de edificios |
| `js/world.js` | Relieve, calles y edificios |
| `js/infra.js` | Metro, Cablebús, puentes peatonales, alta tensión, bardas y rejas |
| `js/models.js`, `js/veh.js`, `js/gente.js` | Bici, vehículos y personas |
| `js/sim.js`, `js/traffic.js` | Física de la bici, tráfico y peatones |
| `js/mapa.js` | Mapa completo, buscador, rutas y punto de inicio |
| `js/audio.js` | Sonido sintetizado |
| `js/game.js` | Misiones, cámara, controles y ciclo principal |

Los archivos de `js/` comparten un mismo ámbito global, así que el orden de carga importa.

## Datos y créditos

- Calles, edificios y áreas: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). La carpeta `datos/` es una base derivada y conserva esa licencia.
- Relieve: Terrain Tiles en AWS, con datos de SRTM, NASA y otras fuentes.
- Huellas de edificios que faltan en OpenStreetMap: © OpenStreetMap contributors, [Overture Maps Foundation](https://overturemaps.org), con datos de Google Open Buildings y Microsoft, bajo ODbL 1.0. Se separan en predios cuando la huella une varias casas.
- Alturas: [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/), estimadas por satélite para 2023, bajo CC BY 4.0. Se redondean a pisos completos.
- Fachadas, colores y algunas bardas son inventados. No se usó contenido de Google Maps ni de Street View.
- Los comercios, anuncios y placas son inventados. Algunos sentidos de calle y nombres se infirieron, por lo que el juego no sirve para navegar en la vida real.
