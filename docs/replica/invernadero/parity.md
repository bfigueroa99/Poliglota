# Paridad

Paso 6 del proceso `replica-*` (skill `replica-diff`): `python3 parity.py docs/replica/invernadero/features.csv`.

**Funciones: 89,6 / 100. Las 11 imprescindibles, hechas.** Veredicto: **mejor que la referencia** en lo que se pidió
(cualquier lenguaje) y en sus quejas (errores explicados, documentación completa, borrador que no se pierde, agua que
importa).

| área | puntaje |
| --- | --- |
| progresión | 50,0 (las órdenes aparecen de a poco, pero funcionan todas desde el primero) |
| depuración | 73,1 (sin puntos de quiebre ni valores al pasar el mouse; pausa y paso sobre la reproducción) |
| juego | 85,7 (sin varios robots) |
| órdenes, mundo, reglas, lenguajes, ayuda, editor | 100 |

**Diseño**: no se mide. `imgdiff.py` compara estructura de pantallas, y aquí no hay nada que comparar a propósito: la
referencia es un juego 3D de escritorio y el Invernadero es un puzzle dentro de Políglota, con su identidad.

**Comportamiento** (paso 3 de `replica-diff`):

| flujo | la referencia | el nuestro | queda |
| --- | --- | --- | --- |
| F01 primer programa | escribir y Ejecutar | escribir y Ejecutar (o Ctrl+Enter) | igual |
| F01 con un error | a veces lo calla | lo explica con su línea | mejor |
| F05 depurar | puntos de quiebre, paso en el código | print, pausa y paso sobre la reproducción, avisos del bot | distinto |
| F07 otro editor | recarga el archivo `.py` | cualquier editor y cualquier lenguaje, con el puente | mejor |

Lo próximo, en orden: varios robots a la vez; puntos de quiebre (necesitan correr el programa paso a paso en el
worker, para los tres lenguajes); un puzzle libre (una bahía grande, sin meta, para experimentar).
