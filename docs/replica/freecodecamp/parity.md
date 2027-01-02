# Paridad con freeCodeCamp

Hecho con `replica-diff` (`python3 skills/replica-diff/parity.py docs/replica/freecodecamp/features.csv`, de
skillsf99). Solo la paridad de **funciones**: no se comparó el diseño contra capturas, porque Políglota tiene su propia
marca y no tiene que parecerse a freeCodeCamp.

**Veredicto: listo para usar.** Las 14 funciones imprescindibles están hechas y el puntaje es 97,3 (el umbral es 80).
Lo que falta es opcional:

- **Un reto de código del día** (`should`, a medias): el reto del día de Políglota tiene Vim, mecanografía y un
  ejercicio, pero no una función que escribir. Con el corredor de los talleres se puede sumar una cuarta parte: una
  función corta con cinco pruebas, en JavaScript o Python. Es lo que conviene hacer después.
- El archivo del reto del día ya está: «Días anteriores», en el reto de código (#313); y la línea de tiempo de lo
  completado, «Lo que terminaste», en el perfil (#314).

Lo dejado fuera a propósito está en `features.csv` con su motivo (`skip`): el perfil público, los talleres de HTML y CSS
dibujados en la página, el examen vigilado en una aplicación aparte, los videos y el foro, las donaciones, los cursos de
idiomas y el botón de LinkedIn.

## Diferencias de comportamiento

| flujo | freeCodeCamp | Políglota | ¿se arregla o se queda? |
| --- | --- | --- | --- |
| F01 Taller | un paso abre con el código de partida del currículo | igual (la solución de referencia del paso anterior), y lo escrito en cada paso queda como borrador | se queda |
| F01 Taller | se puede saltar a cualquier paso | se avanza en orden; los pasos aprobados se pueden repasar | se queda: un paso supone el anterior |
| F01 Taller | sin puntos por paso | 5 XP por paso nuevo y un premio al terminar; sostiene la racha | se queda: es el juego de Políglota |
| F02 Lab | quince pruebas numeradas, todas «esperando» | igual, con ✓ ✗ · y la pista de la primera que falla | se queda |
| F03 Certificación | cinco proyectos por certificación, y un examen en una aplicación aparte | los talleres y labs de la pista (en JavaScript, TypeScript, Python, SQL, y HTML y CSS) y un examen en la app, con un compromiso de honestidad | se queda: Políglota no vigila a nadie |
| F03 Certificación | el examen se vuelve a rendir después de una espera | otro intento al día siguiente | se queda |
| F04 Comprobar | el certificado vive en el perfil público, con el nombre de usuario en la dirección | un código propio por certificado; la página muestra el nombre elegido, la pista y la fecha | se queda: el perfil de Políglota no es público |

## Revisión en el navegador

Chromium con el build de producción y las cabeceras de nginx (`frontend/e2e/`):

- `estatico/talleres.e2e.ts`: un paso de JavaScript que falla con su pista, pasa y sigue con Enter; el lab de Python
  «Turnos de guardia» corre en el worker con Pyodide y se termina; un bucle sin fin se corta a los 8 s y lo siguiente
  corre igual; en 390 px, el índice y un taller con una prueba que falla no se desbordan.
- `django/certificados.e2e.ts`: con una cuenta, el certificado reclamado recibe su código de Django y otro navegador,
  sin cuenta, lo comprueba con el enlace. La primera versión pedía el código antes de que el progreso con el reclamo
  llegara al servidor y dejaba un 409 en la consola; ahora la pantalla espera a que el progreso guardado lo tenga
  (`serverProgress` en `state.tsx`).
- Capturas a mano en 1440 y 390 px, en claro y en oscuro: encontraron dos cosas que jsdom no ve, y se arreglaron. Un
  bloque de código ancho ensanchaba la columna de las instrucciones y cortaba el texto (ahora se desplaza en su caja),
  y el texto de cada prueba se partía en una línea por cada trozo de código (la prueba era una grilla).
