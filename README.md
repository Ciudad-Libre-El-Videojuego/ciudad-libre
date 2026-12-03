# Ciudad Libre

Juego de mundo abierto en 3D: una isla con ciudad, robos, persecuciones policiales, construcción y modo online.
Hecho con **Three.js** y empaquetado como programa de Windows con **Electron**. Código abierto bajo licencia [MIT](LICENSE).

## La historia
Tu hermano Leo le debía **un millón de dólares** a Iván Vargas, el prestamista que controla el puerto de Ciudad Libre. Leo desapareció y la deuda pasó a tu nombre.
Cada dos días de juego Vargas pasa a cobrar como mínimo $50.000; si no llegás, sube la deuda y manda a sus sicarios.
Llegás a la ciudad en **avión** (aeropuerto), en **barco** (puerto) o en **tren** (metro), y tenés que juntar la plata como puedas:
tiendas, cajeros, joyerías y el Banco Central.

## Qué tiene
- Isla de 16×16 manzanas con distritos distintos: financiero, casco viejo, mercado, suburbios, paseo marítimo, zona industrial, puerto y aeropuerto.
- Peatones, tráfico, policía, SWAT, pandillas y sicarios, con animaciones (correr, agacharse, recargar, bailar, cubrirse…).
- Robos con alarmas y nivel de búsqueda, armas con modelos 3D, construcción de paredes, rampas y suelos.
- Gráficos configurables por separado: sombras, oclusión ambiental, antialiasing, texturas, relieve, bloom, rayos de sol, corrección de color, desenfoque de velocidad, distancia de dibujado y más.
- Controles reasignables desde el menú.
- Modo online: el servidor es otro proyecto de código abierto, [ciudad-libre-server](https://github.com/Ciudad-Libre-El-Videojuego/ciudad-libre-server).

## Estructura
| Carpeta / archivo | Contenido |
|---|---|
| `game/index.html`, `game/style.css` | Página del juego, menú y HUD |
| `game/src/core.js` | Motor: renderer, materiales, texturas generadas, colisiones |
| `game/src/world.js` | Generación de la isla, edificios, aeropuerto, puntos de interés |
| `game/src/actors.js` | Peatones, tráfico, enemigos, botín y cofres |
| `game/src/humans.js` | Personajes humanoides y sus animaciones |
| `game/src/vehicles.js` | Vehículos |
| `game/src/weapons.js` | Modelos de armas |
| `game/src/fx.js` | Partículas, sangre, sonido sintetizado y clima |
| `game/src/post.js` | Efectos de imagen (post-procesado) |
| `game/src/story.js` | Historia, deuda, robos y llegada a la ciudad |
| `game/src/net.js` | Cliente del modo online |
| `game/src/settings.js` | Opciones gráficas y controles |
| `game/src/main.js` | Jugador, cámara, menú y bucle principal |
| `electron/` | Programa de escritorio (ventana, servidor local opcional) |
| `tools/` | Scripts para descargar Three.js y armar el `.exe` |

## Cómo correrlo
1. Descargá Three.js (versión 0.170.0) a `game/vendor/three`:
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\fetch-three.ps1
   ```
2. **En el navegador:** serví la carpeta `game` con cualquier servidor web local y abrí `index.html`.
3. **Como .exe de Windows:** descargá `electron-v45.6.1-win32-x64.zip` desde las [versiones oficiales de Electron](https://github.com/electron/electron/releases/tag/v45.6.1), ponelo en `tools/electron-dl/` y ejecutá:
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\build.ps1
   ```
   El juego queda en `dist/CiudadLibre/CiudadLibre.exe`.

## Licencias
- Código de Ciudad Libre: [MIT](LICENSE).
- [Three.js](https://github.com/mrdoob/three.js) y [Electron](https://github.com/electron/electron) son proyectos de terceros, también con licencia MIT; no se incluyen en este repositorio y se descargan con los pasos de arriba.
