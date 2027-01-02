# Bitácora de avances

Revisión de avances para leer de corrido. El detalle por iteración está en `loop/BITACORA.md`.
Las fechas son las de fusión del PR, en hora UTC. Entrada nueva arriba.

## 2026-12-28 · Revisión general

**En qué va:** Políglota enseña Vim, mecanografía, lenguajes y ciencias de la computación jugando. Hoy, en `dev`,
suma 34 pistas, 157 mundos, 613 niveles y 7011 ejercicios. Cambia todos los días, pero casi todo lo hecho desde el
22 de diciembre sigue en `dev`: a `master` pasó por última vez ese día.

### Avances desde el 14 de diciembre
- 2026-12-14: en el reto del día, pedir ayuda ya no cuenta como respuesta buena (#77).
- 2026-12-15: cuatro puzzles se ven en 3D si el navegador puede, y el tablero plano sigue disponible (#89).
- 2026-12-21: «Empezar» lleva directo a la primera lección: la primera pregunta queda a dos clics, antes cinco (#115).
- 2026-12-22: cada ejercicio y cada lección tienen un enlace para reportar un error (#191).
- 2026-12-23: la app se instala y funciona sin conexión (#222).
- 2026-12-23: racha compartida con amigos, y cada persona puede no compartirla (#224, #296).
- 2026-12-23: la cuenta se puede borrar desde la app (#299).
- 2026-12-23: buscador en todas las lecciones (#246), ajustes de lectura (#243) y el resumen «Tu año en Políglota» (#244).
- 2026-12-23: Misterio SQL, un puzzle con tres casos que se resuelven con consultas (#259, #261).
- 2026-12-23: cuarto mundo en Bash, JavaScript, SQL y TypeScript (#249, #250, #251, #252).
- 2026-12-24: pista nueva de Java (#332) y cuarto mundo de C (#331).
- 2026-12-24: puzzle «Ramas de Git» (#328), rondas de código contra el reloj (#326) y modo de alto contraste (#321).
- 2026-12-24: ejercicios nuevos en que se escribe la línea corregida, no solo se señala (#324).
- 2026-12-24: se corrigen respuestas buenas que se marcaban como error en Go, Rust, Java y Python (#346).
- 2026-12-24 a 2026-12-28: el editor Vim se parece cada vez más al de verdad: macros, registros y reemplazos (#207).
- 2026-12-28: Java suma un tercer mundo (#427) y la pista de IA un séptimo, sobre buscar en documentos (#429).
- 2026-12-28: tareas por enlace para profesores (#428), lecciones que se escuchan (#425) y exámenes que dicen
  cómo te fue en cada mundo (#421).
- 2026-12-28: Python se puede guardar en el dispositivo para jugar sin conexión (#430).

### Hecho en una rama, todavía sin fusionar
- `loop/289`: la pista de C++ (#408), en curso.
- Quedan tres ramas viejas que ya no hacen falta, porque lo suyo entró por otro lado o quedó superado:
  `claude/project-thread-vpnbfj`, `claude/loop5-2026-12-11` y `mejora/banco-vista-dividida`.

### En dev, todavía sin pasar a master
Son 1150 commits desde la promoción del 2026-12-22 (#150). Lo más importante: jugar sin conexión, la racha con amigos,
borrar la cuenta, el buscador, Misterio SQL, la pista de Java y los mundos nuevos.

### Trabado o a la espera de una decisión
- Pasar `dev` a `master`: lo decide el dueño.
- #416: si el repaso ajusta sus intervalos a cada jugador.
- #415: si habrá un panel para que un docente siga a su clase.
- #318: si los ejercicios de SQL corren la consulta de verdad.
- #240: qué hace «Reiniciar» en el modo legendario.
- #181: si la racha con amigos muestra que hoy ya jugaron los dos, y dos decisiones provisionales por confirmar.
- La directiva de `LOOP.md` sigue anotada como provisional, a la espera del visto bueno del dueño.

### Lo que sigue
- Terminar la pista de C++ (#408).
- Llevar los ejercicios de escribir la corrección a las pistas de computación que faltan (#410).
- Seguir con los detalles del editor Vim que quedan en #207.

## Hitos anteriores
- 2026-12: 18 pistas de ciencias de la computación, talleres con certificado y una animación en cada lección (#7, #12, #13).
- 2026-12: avance por rondas de dominio (#25) y pistas de React, Docker, Kubernetes y Git (#33, #37, #40, #48).
- 2026-12: rediseño Atlas (#55, #56) y primera promoción a `master` (#64), el día 11.
- 2026-11: nace el repositorio, el día 30 (#1).
