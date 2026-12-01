# Componentes del Invernadero

Paso 3 del proceso `replica-*` (skill `replica-design`). No hay sistema de diseño nuevo: el Invernadero usa los tokens
y las piezas de la identidad Holograma (`frontend/src/styles.css`, `docs/DISEÑO.md`). Los pares de color que agrega
están medidos en `tokens.json` (`python3 contrast.py tokens.json`: 10 pares, ninguno bajo AA).

```
Bahía (Board.tsx)
  qué       grilla de casillas cuadradas sobre la pantalla oscura (--vim-bg), igual en los dos temas
  casillas  bandeja con luz (lisa), sombra (rayada, no solo más oscura), pilar (bloque con borde), muelle (esquina cian)
  plantas   lechuga, tomate y hongo con forma propia (no solo color); brote chico que crece hasta madurar;
            madura = llena y con brillo; plaga = puntos magenta y borde punteado de la casilla
  bot       un monitor con ojos, cian, encima de su casilla
  a11y      role="img" con la bahía en palabras (tamaño, dónde está el bot, maduras, creciendo, con plaga)
  usado en  S01, S02

Marcador (Hud)
  qué       batería (barra con la marca del par; dorada si ya se pasó del par), una ficha por cultivo de la meta,
            tanque si hay riego, plantas perdidas si hubo
  a11y      la batería es un progressbar con su valor; las fichas son texto

Reproducción
  qué       Pausa/Seguir, Un paso, Al final, Reiniciar la bahía, Velocidad (lenta, normal, rápida, al instante)
  estados   deshabilitados sin una corrida cargada

Lenguaje
  qué       radios con aspecto de pestañas: JavaScript, TypeScript, Python, Otro lenguaje
  a11y      fieldset con su legend; el foco se ve en la etiqueta

Editor (CodeEditor.tsx)
  qué       textarea monoespaciado; Tab indenta, Mayús+Tab quita, Enter mantiene la sangría, Ctrl+Enter corre
  a11y      Esc y después Tab sale del editor (lo dice la ayuda, enlazada con aria-describedby)

Consola
  qué       lo que imprime el programa, sus errores (rojo), los avisos del bot (apagados) y el resultado (verde o rojo)
  a11y      el resultado también va a un role="status"

Panel del puente (Otro lenguaje)
  qué       cuatro pasos: descargar el puente, tomar un iniciador (código, copiar, descargar), el comando, pegar o subir
            el código de repetición
  estados   código de otro puzzle o cortado: role="alert" con el motivo

Comandos del bot
  qué       details con una tabla: la orden en el formato del lenguaje elegido, qué hace y si gasta batería; las
            nuevas del puzzle, marcadas
```
