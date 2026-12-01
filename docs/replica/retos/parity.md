# Paridad con los sitios de práctica

Hecho con `replica-diff` (`python3 skills/replica-diff/parity.py docs/replica/retos/features.csv`, de skillsf99). Solo
la paridad de **funciones**: no se comparó el diseño contra capturas de los sitios, porque Políglota tiene su propia
marca y no tiene que parecerse a ninguno.

**Veredicto: listo para usar.** Las 15 funciones imprescindibles están hechas, el puntaje es 96,2 (el umbral es 80) y
no hay fallas abiertas (`test-plan.md`). Lo que falta es opcional y queda anotado en `docs/DISEÑO.md`: una ronda
contra el reloj en solitario (de Codeforces y AtCoder) y diseños para replicar en HTML y CSS (de Frontend Mentor).

Lo que conviene decidir primero: **la ronda contra el reloj**. Se puede armar con las katas del banco (tres katas, un
reloj y una penalización por envío fallido) sin tocar el backend; la duda es si un reloj cabe en una app que evita
presionar (no-metas de `docs/DISEÑO.md`). Como modo aparte y sin ranking entre personas, no debería.

## Diferencias de comportamiento

| flujo | los sitios | Políglota | ¿se arregla o se queda? |
| --- | --- | --- | --- |
| F01 Kata | el código corre en un servidor del sitio | corre en el navegador, en un worker (JavaScript, TypeScript, Python) | se queda: el backend no corre código de nadie |
| F01 Kata | el tiempo límite es por prueba y por lenguaje | una prueba grande aparte con 4 s, la misma para todos los lenguajes | se queda: los tamaños hacen que una solución cuadrática tarde decenas de segundos en cualquiera |
| F02 Rendirse | se ven las soluciones de otras personas, con votos | dos o tres soluciones de referencia con su etiqueta y su idea | se queda: no hay comunidad (no-meta) |
| F02 Rendirse | desbloquear renuncia a todo lo de la kata | deja una estrella (y su XP) | se queda: igual vale la pena resolverla |
| F03 Acertijo | la entrada es de la cuenta | la entrada es del dispositivo (una semilla en el navegador) | se queda: no hace falta servidor; cambiar de dispositivo cambia la entrada |
| F03 Acertijo | después de una respuesta equivocada hay que esperar | cuesta una estrella, sin espera | se queda: la espera existe contra el que adivina, y aquí adivinar no rinde |
| F03 Acertijo | dos estrellas por día, una por parte | el día queda resuelto con las dos partes; 1 a 3 estrellas según las respuestas equivocadas | se queda: las estrellas de Políglota miden lo mismo en todos los puzzles |

## Revisión en el navegador

Chromium con el build de producción y las cabeceras de nginx (`e2e/estatico/`):

- `banco.e2e.ts`: Python corre en el worker de verdad y la solución clara pasa las ocultas y la prueba grande; una
  solución cuadrática de «Par de combustible» pasa las chicas y la grande se corta a los 4 s con «Tiempo límite», y
  cuenta como envío fallido; un bucle sin fin al probar se corta a los 8 s y no cuenta; en 390 px nada se desborda.
- `transmisiones.e2e.ts`: un programa de Python que lee la entrada estándar resuelve la primera parte y abre la
  segunda; la entrada se descarga como `entrada-01.txt` y es la misma que se ve; en 390 px, el índice con los días
  por llegar y la entrada desplegada no se desbordan (lo hacían: la entrada medía 457 px, y se arregló).
- `puzzles.e2e.ts`: el primer puzzle de cada uno de los ocho tipos, con el teclado, da su XP y «Todo terreno»; en 360
  y 390 px, ninguno se desborda.
- La tanda completa (`--project estatico`, 39 pruebas) encontró algo que las pruebas en Node no veían con entradas
  chicas: Pyodide cortaba en 8 KB el texto que devolvía `stdin` de una vez, y `sys.stdin.read()` veía 334 de 347
  líneas. La entrada ahora se entrega con `read(buffer)`, de a un búfer, y una prueba con 1000 líneas y letras de dos
  bytes lo cubre (`codigo/script.test.ts`). Después, las pruebas de los juegos de programar pasaron dos veces seguidas.

Capturas revisadas a mano (1280 px en los dos temas y 390 px): el índice con las casillas por llegar, una kata con un
envío fallido y una Transmisión con su entrada. Así apareció también un error que ya estaba en `dev`: el editor de
código de los juegos de programar usaba una clase sin estilo (`inv-editor` en vez de `prg-editor`) y se veía como un
campo de texto de dos líneas; ahora es la pantalla oscura que describe `programa.css`, en los cuatro juegos.

### Puntaje: 96.2 / 100

features 96.2  (27 counted, must-haves 15 of 15 done)

### By area, weakest first
- ronda                          0.0  (1 features)
- maquetas                       0.0  (1 features)
- calendario                    97.6  (8 features)
- banco                        100.0  (16 features)
- bots                         100.0  (1 features)

### Missing, in build order
- [could] maquetas: Diseños para replicar en HTML y CSS, no  (Frontend Mentor: queda abierto (DISEÑO.md))
- [could] ronda: Ronda cronometrada con penalización, no  (Codeforces, AtCoder: queda abierta (DISEÑO.md))
- [could] calendario: Acertijos matemáticos sin entrada, partial  (los días de la órbita y de la escalera son de matemática; todos tienen entrada)

### Left out on purpose (not scored)
- Respuesta equivocada con espera: aquí cuesta una estrella
- Rating entre personas: no-meta de DISEÑO.md: nada que presione
- Mentoría humana: pide una comunidad y moderación
- Foros y soluciones de otras personas con votos: pide una comunidad y moderación
- Etiquetas por empresa y planes pagos: datos ajenos y pagos (no-meta)
- Certificaciones: HackerRank: no aplica

### Yours, not in the original (not scored)
- Resolver en el navegador sin salir
- Probar el programa con el ejemplo
- Estrellas y XP y logros de Políglota
