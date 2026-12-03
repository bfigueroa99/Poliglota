# Dominio: avanzar lo necesario, con ejercicios a tu medida

Diseño, 2026-12-02. Estado: implementado, pendiente de que Benjamin lo pruebe (los números están en un solo lugar y
se ajustan sin tocar el resto: «Los números»).

## Para qué

Benjamin: «cada persona avanza muy rápido», y pidió «un sistema como el de Duolingo para avanzar lo necesario y darle
las lecciones que estén bien de nivel de dificultad».

Hoy un nivel se abre al **terminar una vez** el anterior. Como un error devuelve el ejercicio al final de la cola,
todos terminan: con 1 estrella y tres errores se abre el siguiente igual que con 3. Una pista de 16 niveles se
recorre en una tarde, y lo que costó vuelve recién al día siguiente, en el repaso, si alguien lo abre.

Duolingo resuelve lo mismo de tres maneras (recon en [`docs/replica/dominio/recon.md`](../../replica/dominio/recon.md)):
cada nivel son varias lecciones con dificultad creciente; cada lección trae un ejercicio de repaso de unas
habilidades atrás; y un modelo (Birdbrain) estima la habilidad de cada persona y la dificultad de cada ejercicio para
elegir los que están en el borde de lo que sabe.

## Metas

1. **Rondas.** Cada nivel se juega en hasta tres rondas: **Aprender** (la lección y sus ejercicios, como hoy),
   **Practicar** (los mismos en otro orden, sin lección al empezar, con repaso de niveles anteriores) y **Dominar**
   (los más difíciles del nivel, con más repaso).
2. **Avanzar lo necesario.** El nivel siguiente se abre con **2 de dominio**. Una ronda suma 1; una ronda **limpia**
   (sin errores, sin pasarse del par ni quedar bajo la meta, sin pedir ayuda ni ver la solución) suma 2. Quien lo
   hace perfecto avanza con una ronda; quien se equivoca juega una más antes de seguir, con lo que le costó.
3. **Repaso intercalado.** Desde el cuarto nivel de la pista, cada ronda trae ejercicios de niveles ya jugados: 1 en
   Aprender, 2 en Practicar y 3 en Dominar. Nunca entre los dos primeros ni los dos últimos (como en Duolingo), y se
   eligen a la medida (meta 4). El jefe es la excepción (2026-12-03): repasa su mundo, con uno de cada nivel ya jugado
   del mundo en cada ronda, como el repaso que cierra cada unidad de Duolingo.
4. **Dificultad a tu medida.** Una **habilidad por pista** (Elo) que se corrige con cada respuesta, y una
   **dificultad estimada** por ejercicio. Con las dos se predice la probabilidad de acertar, y los repasos de las
   rondas y la práctica libre eligen los ejercicios que quedan más cerca de **0,7**.
5. **Ejercicio difícil.** Si la probabilidad de acertar es menor que 0,45, el ejercicio lo dice.
6. **Se ve en el mapa.** Cada nivel muestra su dominio (tres marcas), y «¡Aquí!» va al primer nivel que pide otra
   ronda.

## No-metas

- No se vuelve a cerrar nada que alguien ya tenía abierto: los niveles terminados antes de esto cuentan como 2 de
  dominio, y los saltados con la prueba también.
- Ni límite diario, ni energía, ni esperar: `docs/DISEÑO.md` deja fuera lo que presiona. Se avanza lo necesario,
  no más lento a la fuerza.
- No cambian las estrellas, las monedas, las medallas ni la certificación: siguen mirando «terminado» y las mejores
  estrellas. Las rondas no inflan nada (una ronda que no sube el dominio da la XP de repetir).
- No hay modelo que aprenda de todos los jugadores (Birdbrain v2): la app funciona sin servidor.

## Diseño

### Dominio por nivel (`core/game.ts`)

- `LevelRecord.mastery?: 1 | 2 | 3`. `masteryOf(record)`: sin registro, 0; saltado con la prueba o sin `mastery`
  (de antes), `MASTERY_TO_UNLOCK` (2); si no, el guardado.
- `masteryGain(outcome)`: 2 si la ronda fue limpia, 1 si no. `applyOutcome` guarda `min(3, antes + ganancia)`.
- `isUnlocked`: el anterior con dominio ≥ 2 (o el nivel ya jugado). `nextLevel`: el primero con dominio < 2.
- XP: una ronda que sube el dominio da la XP de un nivel nuevo; si no, la regla de siempre (la mitad la primera vez
  del día, nada después, salvo mejores estrellas). La racha avanza si subió el dominio o las estrellas.
- El legendario superado deja el dominio en 3: de memoria y sin errores es dominarlo.
- `mergeProgress`: el mayor dominio de los dos dispositivos.

### Habilidad y dificultad (`core/ability.ts`, sin dependencias)

- `exerciseDifficulty(ex, posición, jefe)`, en logits: la del tipo (elegir −1, trampa −0,4, ordenar −0,2, error 0,
  mecanografía 0,2, escribir 0,6, Vim 0,6: reconocer es más fácil que producir) + `2·posición − 1` (posición de 0 a
  1 en la pista) + 0,3 si es de un jefe. Es la v1 de Birdbrain con rasgos propios: la suma de la dificultad de los
  rasgos.
- `successChance(θ, b) = 1 / (1 + e^(b − θ))`.
- `updateAbility`: por cada respuesta al primer intento, `θ ← θ + K·(acierto − p)`, con
  `K = max(0,08; 0,5 / √(1 + n/10))`: se mueve rápido al principio y se asienta con las respuestas. θ entre −4 y 4.
- `Progress.ability?: Record<pista, { rating, answers }>`. Al fusionar, queda la de más respuestas.
- Cuentan las rondas, el legendario, el repaso y la práctica (en el repaso y la práctica, solo los ejercicios de las
  pistas que se cargaron). El reto del día, el examen y la prueba de saltar no la mueven: tienen sus propias reglas y
  mezclan pistas.

### Armar una ronda (`core/rounds.ts`)

- Aprender: los ejercicios del nivel en el orden del autor (la lección los supone en ese orden).
- Practicar: los del nivel, barajados con una semilla.
- Dominar: los más difíciles del nivel (al menos 4, o el 70 %), de menor a mayor dificultad.
- Repaso: candidatos de los niveles anteriores **ya jugados** de la misma pista. Puntaje: distancia de su
  probabilidad a 0,7, menos 0,3 si está vencido en el repaso espaciado y 0,1 si está en él; a igual puntaje decide
  un hash con la semilla. Se reparten entre las posiciones del medio. En un jefe, los candidatos son los niveles ya
  jugados de su mundo y se elige uno de cada uno, con el mismo puntaje.
- La semilla sale de la pista, el nivel, la ronda y las veces jugado: cada ronda trae otra mezcla, y la misma ronda
  armada dos veces trae la misma (las pruebas no dependen del azar).

### Pantallas

- `LevelPlayer` arma la ronda que toca (`dominio + 1`, hasta 3) una vez por intento: al terminar, el progreso cambia y
  la partida no debe moverse. «Seguir con la ronda N» arma la siguiente.
- `Player`: «Ronda 2 de 3 · Practicar» en la barra; antes de Practicar y Dominar, una portada con lo que trae la
  ronda (la lección sigue a un botón); «Ejercicio difícil» y «Repaso de «nivel»» junto al tipo de ejercicio.
- El cierre dice el dominio («2 de 3») y, si el siguiente no se abrió, que una ronda más lo abre.
- El mapa: tres marcas por nivel y, en el bloqueado, «Juega otra ronda de «X» para abrirlo».
- Práctica libre: diez ejercicios en el borde de lo que sabes, en vez de al azar.

## Los números

Todos en `core/game.ts` (`MASTERY_MAX`, `MASTERY_TO_UNLOCK`) y `core/ability.ts` (`TARGET_CHANCE`, `HARD_CHANCE`,
`KIND_DIFFICULTY`) o `core/rounds.ts` (`ROUND_REVIEWS`, `REVIEW_FROM_LEVEL`). Si a Benjamin le parece que todavía
se avanza rápido, lo primero es subir `MASTERY_TO_UNLOCK` a 3 (todas las rondas); si se hace lento, bajar
`ROUND_REVIEWS`.

## Pruebas

- `core/ability.test.ts`, `core/rounds.test.ts` y `core/game.test.ts`: la ganancia, el desbloqueo, los registros
  viejos, la XP de las rondas, la fusión, la habilidad que sube y baja, la elección a la medida, las posiciones del
  repaso y la semilla.
- `backend/progress/tests`: `mastery` (1 a 3) y `ability` (rating entre −4 y 4, respuestas enteras) se aceptan y lo
  demás se rechaza.
- Pantallas: una ronda con errores no abre el siguiente y ofrece la ronda 2; una limpia lo abre; la ronda 2 trae el
  repaso; el mapa dice el dominio; todo pasa axe.

## Actualización del mismo día: lo de Duolingo 2025 y 2026

La revisión de vigencia (`docs/replica/dominio/recon.md`, «Vigencia») encontró lo que Duolingo cambió después de las
fuentes de este diseño, y se sumó:

- **Banco por nivel** (`LESSON_SIZE`, `roundLength` en `core/rounds.ts`): Aprender muestra los primeros 8 (10 en un
  jefe), con la trampa al final; Practicar saca primero lo que Aprender no mostró; Dominar lo prefiere entre los más
  difíciles. Sin banco, todo queda como antes. Cada nivel común de las 29 pistas tiene 12 ejercicios.
- **Desafío de una ronda limpia** (`pickChallenge`, `CHALLENGE_SIZE`): 3 ejercicios cerca de `HARD_CHANCE`, del banco
  del nivel o de lo ya jugado; opcional, sin vidas, cerrado como una práctica.
- **Una racha devuelve una vida** (`STREAK_FOR_HEART` en `screens/Player.tsx`): solo en los niveles.
- **Camino con herramientas en paralelo** (`recommendOnPath` en `content/path.ts`): hechas las bases de las
  herramientas, sigue Programar y la que va más atrás queda para calentar.
