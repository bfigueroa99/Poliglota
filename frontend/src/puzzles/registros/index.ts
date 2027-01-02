// Registros, el tipo de puzzle de arquitectura del computador (ver ../types.ts): escribir un programa en un ensamblador
// tipo RISC-V, para un procesador de juguete, que transforme la entrada en la salida pedida. La máquina está en
// machine.ts, sin DOM, y una referencia en Python (casos_registros.py) la compara.

import type { PuzzleKind } from '../types';
import { REGISTROS, type RegistrosDef } from './puzzles';
import { Registros } from './Registros';

export type { RegistrosDef } from './puzzles';

export const registros: PuzzleKind<RegistrosDef> = {
  id: 'registros',
  name: 'Registros',
  tagline: 'Programa un procesador de juguete en ensamblador tipo RISC-V: lee la entrada, calcula en registros y escribe la salida.',
  howTo: [
    'Cada puzzle pide convertir una **entrada** (una fila de números) en una **salida**. Escribe el programa, una instrucción por línea, para un procesador de juguete con 32 registros de 32 bits, de `x0` a `x31`; `x0` vale siempre 0. Todos los registros y la memoria empiezan en 0.',
    '',
    '- `in x5` lee el siguiente número de la entrada en `x5`. Si ya no quedan, el programa **termina** ahí. `out x5` escribe `x5` en la salida. Estas dos son del juguete, no de RISC-V.',
    '- `li x5, 7` pone 7. `add x5, x6, x7` hace x5 ← x6 + x7; `sub`, la resta. `addi x5, x6, -1` suma un número (de -2048 a 2047). El destino va primero.',
    '- `lw x5, 0(x10)` lee la memoria en la dirección x10 + 0, y `sw x5, 0(x10)` guarda ahí. La memoria tiene 16 palabras de 4 bytes: las direcciones son 0, 4, 8… 60.',
    '- `beq x5, x6, fin` salta a la etiqueta `fin` si son iguales, `bne` si son distintos y `blt` si el primero es menor (con signo). `j fin` salta siempre. Una etiqueta se pone al comienzo de una línea: `fin:`. Una al final del programa sirve para terminar.',
    '- Lo que va después de `#` es un comentario. Las instrucciones y los registros se pueden escribir con mayúsculas; las etiquetas distinguen entre `Fin` y `fin`. Los operandos van separados por comas.',
    '- El programa también termina al pasar de su última instrucción. Lo cortan los 5000 pasos, o escribir más de 64 números.',
    '',
    '**Probar** corre la entrada de ejemplo; **Un paso** la corre de a una instrucción, con los registros, la memoria y la instrucción que sigue a la vista. **Enviar** corre también otras entradas, y si alguna falla, dice cuál. Probar no cuesta nada.',
    '',
    '> Dos pares: las **instrucciones** del programa (sin contar etiquetas ni comentarios) y los **pasos** que corre en la entrada que más pide. Tres estrellas dentro de los dos; dos dentro de uno. Aquí no hay multiplicación, segmentación, cachés ni interrupciones.',
  ].join('\n'),
  puzzles: REGISTROS,
  Component: Registros,
};

export default registros;
