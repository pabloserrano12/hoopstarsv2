# HoopStars V2 🏀⚽

Baloncesto y fútbol arcade 1v1 y 2v2 para el navegador, con **partidas online**, **parties con código**, **retos amistosos**, **torneos**, presentación de jugadores y una tienda de personalización.

Elige el deporte en la página principal. La elección se aplica a los partidos rápidos y a los torneos contra CPU. En una party, el anfitrión elige el deporte en los ajustes del torneo; los partidos, retos y rondas usan esa modalidad.

Sin dependencias: solo Node.js (≥ 18). El servidor incluye su propio WebSocket.

## Controles

| Acción | Teclas |
|---|---|
| Moverse | `←` `→` (o `A` `D`) |
| Saltar / tirar | `↑` (o `W`) |
| Amagar / bloquear | `↓` (o `S`) |
| Robar el balón | `X` (o `L`) |
| Supertirada | `Z` (o `K`) |
| Correr (dash) | pulsar dos veces `←` o `→` |
| Pausa / menú | `Esc` |

En móvil y tablet aparecen botones táctiles (doble toque en ◀ ▶ para correr).

### Fútbol

| Acción | Teclas |
|---|---|
| Moverse por el campo | `←` `→` `↑` `↓` (o `W` `A` `S` `D`) |
| Robar el balón | `X` (o `L`) |
| Chutar | `C` |
| Entrada | `V` |
| SUPER (gol garantizado, con la barra llena) | `Z` (o `K`) |
| Pasar al compañero | `B` |
| Pausa / menú | `Esc` |

El fútbol tiene campo en dos dimensiones, posesión, pases, entradas, porteros que se desplazan para intentar detener los tiros, goles, reloj y prórroga a gol de oro. La barra SUPER se carga mientras conservas la pelota; al activarla, la habilidad equipada modifica el tiro o el movimiento. Las habilidades de la tienda —como Bird, Catapult, Gonzalo, Alex, Antman, Hugi/Soccer y las demás técnicas— tienen efectos propios en este modo. En móvil aparecen controles táctiles específicos para fútbol. La leyenda de controles permanece siempre debajo del campo. Los torneos pueden ser de baloncesto, fútbol o mixtos: en el mixto se alternan rondas de ambos deportes y la final siempre se juega en baloncesto.

## Reglas

- **Mate**: pulsa `↑` con el balón cerca del aro para intentar una entrada aérea de 2 puntos; un rival cercano puede bloquearla.
- **2v2**: elige el formato en el menú para partidos normales y torneos. En partidas individuales controlas a tu jugador y la CPU completa ambas parejas; online se emparejan cuatro jugadores.
- **Tienda Hoops**: elige por separado camiseta, pantalones, zapatillas, color, personaje, pelo, cara, tono de piel, público y frase del comentarista para cada tipo de jugada. Ganas monedas y desbloqueas objetos por progreso. Las gradas se dividen por equipo; los niveles superiores añaden ultras, banderas y mascotas. El jugador empieza con solo lo básico. El código `xxxx` desbloquea de forma permanente todo lo de la tienda.
- **Mis jugadores**: en **Mi jugador** hay 5 ranuras para guardar, editar, usar y borrar jugadores (nombre, aspecto, equipo, efecto y habilidades). En la tienda de la party puedes cambiar entre ellos.
- **Hoop Pass**: pestaña **Pase** con 30 niveles de XP, recompensa diaria de 7 días y 3 misiones al día. Sus objetos (balones, estelas, celebraciones, mascotas, accesorios, títulos, marcos y pista) son exclusivos: no están en la tienda ni se desbloquean con códigos.
- **Builds**: escoge un personaje predefinido o desbloquea **Mi build** al final de la tienda (60 victorias) para repartir 25 puntos entre velocidad, salto, tiro, robo y bloqueo.
- **Presentación y repeticiones**: cada jugador tiene cinco segundos para mostrar su equipación antes del partido. Algunos triples y mates paran la acción y activan una escena exagerada a cámara lenta con zoom, expresiones, polvo o petrificación.
- **Comentarista**: selecciona manualmente una frase para canastas de 2, triples, mates y tapones. La voz masculina disponible depende de las voces instaladas en el navegador o sistema.
- **Cuenta opcional**: crea una cuenta con nombre de usuario y contraseña, sin correo ni Google. La contraseña se cifra en el servidor y el perfil se sincroniza al iniciar sesión desde otro dispositivo. Si olvidas la contraseña no hay forma de recuperarla.
- 60 s por partido (en las parties se puede elegir 30, 60, 90 o 120 s).
- Canasta de **2 puntos** dentro de la línea discontinua y de **3** desde detrás.
- Gana quien tenga más puntos al acabar el tiempo. Si hay empate, **prórroga a muerte súbita**.
- Un tiro en el aire cuando suena el final cuenta si entra.
- **Tiro**: `↑` con balón salta y suelta el balón en lo alto del salto. Cuanto más lejos y más cerca esté el defensor, menos probable es que entre.
- **Bloqueo**: salta justo cuando el rival salta a tirar. `↓` en el aire amplía el alcance de tus brazos.
- **Amago** (`↓` con balón): finge el tiro para que el defensor salte.
- **Robo** (`X`): cerca del que tiene el balón; si fallas, te quedas un momento descolocado.
- **Supertirada** (`Z`): la barra SUPER se llena anotando, robando y bloqueando. Con la barra llena, el tiro entra seguro salvo que te lo bloqueen.
- Los personajes tienen estadísticas distintas (velocidad, salto, tiro, robo, bloqueo); el equipo y los colores de la equipación se personalizan desde el menú y la tienda, respectivamente.

## Modos

- **Modos locos** (en local y en la party): canasta gigante, gravedad lunar, pista de hielo, canasta que se mueve, turbo, balón saltarín, cabezones, a oscuras y fútbol sobre hielo. Se definen en `MODES`, en `public/sim.js`.
- **Pistas**: pabellón, playa, azotea, barrio, espacio y volcán (`public/courts.js`).
- **Partida rápida**: el botón JUGAR empareja con la primera persona conectada que busque partido; a los 20 segundos sin rival, juegas contra la CPU.
- **Durante el partido**: teclas `1`–`6` (o el botón 😀) para los emotes, `Espacio` o un toque para saltar la presentación.
- **Al acabar**: repeticiones de fondo, tabla de estadísticas, historial entre los dos jugadores y tarjeta para compartir.

**Online**
- *Partida rápida 1v1 o 2v2*: te empareja con otro jugador o con otros tres jugadores. Tras la partida 1v1, revancha.
- *Crear party*: te da un código de 4 letras y un enlace para invitar (hasta 8 jugadores).
  - *Retar* a un miembro para un 1v1 amistoso.
  - *Partida amistosa 2v2*: inicia una partida con cuatro miembros disponibles.
  - *Torneo*: selecciona 1v1 o 2v2, y **eliminatoria** (con pase directo si el número es impar) o **liga** todos contra todos con tabla de clasificación. Los torneos 2v2 agrupan a los miembros en parejas; si sobra una persona sin pareja, no participa en ese torneo.
  - Los que no juegan pueden **ver en directo** los partidos de la party.
  - Chat de party.

**Un jugador**
- Partida rápida 1v1 o 2v2 vs CPU (fácil, normal, difícil).
- Torneo 1v1 vs CPU (eliminatoria de 8) o torneo 2v2 (cuatro parejas).
- Entrenamiento (maniquí, tiempo infinito y supertirada siempre lista; `R` reinicia).

## Ejecutar en local

```bash
npm start
# abre http://localhost:3000
```

Ejecuta `npm test` para verificar la simulación.

Para probar online en tu propio equipo, abre dos pestañas (o dos navegadores) en `http://localhost:3000`.

## Subir a GitHub

```bash
git init
git add .
git commit -m "HoopStars V2"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/hoopstarsv2.git
git push -u origin main
```

## Desplegar en Render

1. En [render.com](https://render.com): **New → Web Service** y conecta tu repositorio de GitHub.
   - *Alternativa*: **New → Blueprint** y Render leerá el `render.yaml` incluido.
2. Configuración (si no usas el blueprint):
   - **Runtime**: Node
   - **Build command**: `npm install`
   - **Start command**: `npm start`
   - **Health check path**: `/healthz`
3. Despliega. Render te dará una URL `https://…onrender.com`; los WebSockets funcionan sobre ella sin configuración extra.

Notas:
- En el plan gratuito de Render el servicio se duerme tras ~15 min sin tráfico; la primera visita tarda unos segundos en despertarlo.
- El servidor es autoritativo (la simulación corre en el servidor a 60 Hz y envía estados a 30 Hz), así que el juego es justo para ambos jugadores. Con mucha latencia notarás algo de retardo en los controles; lo ideal es desplegar en la región más cercana a tus jugadores.
- El estado de parties y torneos vive en memoria: si el servicio se reinicia, las parties se pierden.

## Estructura

```
server.js          Servidor HTTP + WebSocket, colas, parties, torneos
public/sim.js      Simulación del juego (compartida servidor/navegador) + IA
public/render.js   Dibujo en canvas, efectos y sonido
public/client.js   Menús, red, controles y bucle de juego
public/index.html  Interfaz
public/style.css   Estilos
render.yaml        Configuración para Render
```

Todo el arte y los sonidos se generan por código; no se usa ningún recurso del juego original.

## Retos

- **Modo carrera** (`public/career.js`): tres divisiones con cinco rivales cada una, clasificación, ascensos, patrocinador, objetivos por jornada, entrenamiento de cinco habilidades, fans y noticias.
- **Ranking semanal**: puntos (3 por ganar, 1 por jugar), victorias, triples, mates y tapones en partidos online entre cuentas distintas (máx. 5 al día contra el mismo rival). Los tres primeros por puntos cobran 1000, 500 y 250 monedas. Se reinicia los lunes (hora de España).
- **Logros**: metas a largo plazo con monedas y títulos exclusivos.
- **Liga de Copias** (`public/league.js`, `public/league-ui.js`, `clones.js`): el juego aprende cómo juegas y crea una copia que otros pueden retar aunque no estés. Hay seis divisiones, premio semanal y revancha. Los rivales marcados "de la casa" son inventados, para que siempre haya alguien de tu nivel.
- **Tutorial** (`public/tutorial.js`): ocho lecciones jugables con premio la primera vez. **Música y ambiente** (`public/audio.js`) hechos con el sintetizador del navegador, sin archivos. En el móvil, un mando deslizante y botones que dicen lo que van a hacer.

## Jefes finales

Diez rivales gigantes en `public/bosses.js`: vida, tus corazones, fases, ataques y premio. Los ataques y las trampas de la pista están en `public/world.js` (solo lógica, lo ejecuta `sim.js` cuando el partido lleva `world`) y su dibujo en `public/world-art.js` y `public/boss-art.js`. El progreso se guarda en `progress.bosses` (estrellas por jefe).

## Pistas creadas

`public/maker.js` define qué se puede cambiar y limpia cada pista (también en el servidor); `public/maker-ui.js` es el editor y la galería; `tracks.js` las publica. Cada pista tiene un código de 6 letras y se abre con `/?pista=CODIGO`. Con tres denuncias desde sitios distintos se esconde sola. En una party se elige en «Deporte → Pista creada».

## Mi Club

`public/club.js` lleva toda la lógica (plantilla, mercado, entrenamiento, estadio, liga de ocho equipos, copa y ascensos) y `public/club-ui.js` las pantallas. Se guarda en `progress.club`. El azar sale de una semilla guardada: recargar la página no cambia el mercado ni los resultados.

## Visitas

El código `estadisticas` de la tienda abre un panel con quién entra, desde qué país, cuándo, cuánto rato y con qué aparato (`visits.js`). Solo lo ve una cuenta: la primera que lo abre o la que diga la variable `STATS_OWNER`. No se guarda la IP; el detalle de cada visita se borra a los 90 días sin actividad y como mucho se guardan 300. También cuenta qué se juega, a qué horas, cómo llega la gente (invitación, otra web o directo), quién vuelve y el récord de gente a la vez. La ficha de cada persona (apodo, país, visitas, rato y partidos) no caduca. Las pruebas hechas con `?claude` en la dirección salen con el nombre "claude".

## Cuentas (variables de entorno)

Sin ellas el juego funciona, pero las cuentas se guardan en un archivo local (Render gratis lo borra en cada despliegue).

| Variable | De dónde sale |
|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | upstash.com → base de datos Redis → REST API |
