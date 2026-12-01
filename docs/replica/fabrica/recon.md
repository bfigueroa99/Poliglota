# Recon: juegos de fábricas y de armar con código

Paso 1 del proceso `replica-*` (skill `replica-recon` de skillsf99), para un modo **original** de Políglota: armar
con un programa, en cualquier lenguaje, la fábrica de la nave. No se clona ningún juego: el recon dice qué esperan
quienes juegan fábricas y puzzles de construir, y qué les molesta.

Alcance: el ciclo «leer el pedido, armar la fábrica, verla correr, arreglar, optimizar», con el programa del jugador
como la única herramienta para construir. Para: quienes juegan Políglota. Fecha: 2026-12-01.

## Fuentes

Públicas, leídas como las lee una persona. Las citas son textuales y tienen su enlace.

| # | fuente | URL | qué dio |
| --- | --- | --- | --- |
| 1 | Opus Magnum, Steam | https://store.steampowered.com/app/558990/ | construir máquinas y competir por costo, ciclos y área |
| 2 | Opus Magnum, Wikipedia | https://en.wikipedia.org/wiki/Opus_Magnum_(video_game) | entregar N productos; un estado inválido detiene la corrida |
| 3 | Engadget sobre Opus Magnum | https://www.engadget.com/2018-07-09-opus-magnum-zachtronics-irl.html | los histogramas por métrica |
| 4 | Infinifactory, Wikipedia | https://en.wikipedia.org/wiki/Infinifactory | cintas, pausar cuando sea, armar sin límite |
| 5 | OpenCritic, Infinifactory | https://opencritic.com/game/1644/-/reviews | lo que gusta y lo que molesta |
| 6 | PC Gamer, Infinifactory | https://www.pcgamer.com/infinifactory-review | lo accesible |
| 7 | shapez 2, Steam | https://store.steampowered.com/app/2162800/shapez_2/ | edificios gratis, sin apuro, máquinas que muestran qué les falta |
| 8 | hilo de shapez en Steam | https://steamcommunity.com/app/1318690/discussions/0/603018753649744870 | esperar a que lleguen las piezas |
| 9 | wiki de Factorio, cintas | https://wiki.factorio.com/Belt_transport_system | cintas, colas, divisores |
| 10 | foro de Factorio | https://forums.factorio.com/viewtopic.php?p=705490 | las proporciones se calculan fuera del juego |
| 11 | Factorio, Friday Facts #384 | https://www.factorio.com/blog/post/fff-384 | depurar circuitos era incómodo (lo dicen sus autores) |
| 12 | Mindcode | https://github.com/cardillan/mindcode | un lenguaje de la comunidad que arma esquemas desde texto |
| 13 | Factorio Learning Environment | https://arxiv.org/html/2503.09617v1 | código de Python que arma una fábrica; dónde falla |
| 15 | Code Is Broken, itch.io | https://iverander.itch.io/code-is-broken | código que maneja las máquinas (pocos detalles) |

No se pudo leer: la wiki de Mindustry (402), otra página de Code Is Broken (404), el cuerpo del artículo de PC Gamer
sobre Opus Magnum.

## Ciclo central

Leer el pedido (qué entra, qué tiene que salir y cuánto), poner fuentes, cintas y máquinas en una grilla, correr,
ver dónde se atasca, arreglar y después hacerlo más barato o más rápido.

## Mecánicas del género (se pueden usar)

- Edificios en una grilla, cada uno mirando hacia un lado; fuentes, máquinas y una salida.
- Cintas que mueven una pieza por casilla a velocidad fija; si adelante está lleno, la fila espera.
- Máquinas con receta y tiempo de trabajo: de ahí salen las proporciones.
- Un pedido: N productos en un tiempo.
- Puntaje por costo, tiempo o área.
- Correr, pausar, avanzar de a un paso; armar sin apuro.

## Lo que gusta y lo que molesta

Gusta:

- Ver funcionar lo que uno armó: «uber-satisfying piecing together your own production line and watching it all
  work as intended» (#5).
- Que haya muchas soluciones: «The best Infinifactory solutions blow my mind, but I'm happy with my own ones too.» (#6)
- Volver a optimizar: «It's unlikely, if not impossible, for a machine to top all three charts.» (#3)

Molesta:

- Las cuentas de proporciones se hacen fuera del juego: «I have to pause or quit the game, pick up pen, paper,
  calculator» (#10).
- Depurar la lógica es incómodo, según los propios autores de Factorio: «awkward trying to troubleshoot some circuit
  setup» (#11).
- Esperar a que lleguen las piezas: «It's a little boring waiting on 600 items to travel down the conveyors» (#8).
- El código que arma fábricas falla en el espacio: en #13, los agentes ponían edificios encima de otros o sin dejar
  lugar para conectarlos (eran agentes de IA, pero quien empieza a programar choca con lo mismo; es una suposición).

## Fuera de alcance (es la firma de cada juego)

- Opus Magnum: la alquimia, la grilla hexagonal con brazos y glifos, la línea de tiempo por brazo.
- Infinifactory: construir en 3D en primera persona, los bloques soldados, su historia.
- shapez: el lenguaje de formas (cortar, apilar, pintar, girar), el centro que recibe todo, las capas.
- Factorio: su árbol de objetos (placas de hierro y cobre, circuitos, paquetes de ciencia), los insertadores, las
  cintas de dos carriles, sus velocidades y colores, los combinadores con cables rojo y verde.
- Mindustry: los nombres de su lenguaje de procesadores, sus planetas y objetos.

Lo nuestro: la cubierta de producción de la nave (Holograma), mineral, hielo, metal, lámina, aleación y módulo; horno,
prensa y mezcladora; y un programa que arma la fábrica en vez de manos que la dibujan.

## Tamaño

Pantallas 1, flujos 6, entidades 4 (cubierta, fuente, edificio, pieza). Lo difícil: un simulador determinista con
colas y máquinas, y que el programa del jugador sea la única forma de construir. Tamaño: M.
