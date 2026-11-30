import type { Track } from '../core/types';

// C (C17): printf y tipos, memoria a mano con punteros y malloc, y el comportamiento indefinido.
// Los fragmentos sin main se leen como el cuerpo de un main con stdio.h, stdlib.h y string.h incluidos.
export const c: Track = {
  id: 'c',
  name: 'C',
  glyph: 'C',
  color: '#a8b9cc',
  tagline: 'Cerca de la máquina: punteros, memoria y el origen de todo.',
  syntax: 'c',
  worlds: [
    {
      id: 'fundamentos',
      title: 'Fundamentos',
      description: 'main, printf y los tipos básicos; y cómo decide y repite un programa en C.',
      levels: [
        {
          id: 'printf-y-tipos',
          title: 'printf y tipos',
          lesson: `### El esqueleto

\`\`\`c
#include <stdio.h>

int main(void) {
    int edad = 30;
    double altura = 1.75;
    char inicial = 'A';
    printf("%c tiene %d años y mide %.2f m\\n", inicial, edad, altura);
    return 0;
}
\`\`\`

Imprime \`A tiene 30 años y mide 1.75 m\`. \`main\` devuelve un \`int\`: \`0\` le dice al sistema que todo salió bien.

### printf y sus especificadores

\`printf\` no sabe qué tipos le pasas: confía en el formato. Cada \`%\` tiene que coincidir con su argumento:

- \`%d\` para \`int\` y \`%ld\` para \`long\`.
- \`%f\` para \`double\`; \`%.2f\` lo muestra con dos decimales.
- \`%c\` para un \`char\` y \`%s\` para un string.
- \`%%\` para escribir un \`%\`.

El salto de línea no es automático: lo pones tú con \`\\n\`.

### Tipos

Dividir dos enteros da un entero, sin decimales: \`7 / 2\` vale \`3\`. Si uno de los dos es \`double\`, la división es real: \`7 / 2.0\` vale \`3.5\`.

> Compila con \`gcc -Wall -Wextra programa.c\`: los avisos detectan, entre otras cosas, especificadores que no coinciden con su argumento.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `int a = 7, b = 2;
printf("%d\\n", a / b);`,
              answers: ['3'],
              explain: '`a` y `b` son `int`, así que la división es entera: el resultado se trunca a `3` y el `.5` se pierde. Para obtener `3.5` al menos uno tiene que ser `double`: `(double)a / b`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `char letra = 'A';
printf("%c %d\\n", letra, letra);`,
              options: ['A 65', 'A A', '65 A', 'A 1'],
              answer: 0,
              explain: 'Un `char` es un número pequeño: el código del carácter. Con `%c` se muestra como letra y con `%d` como número; en ASCII, la `A` es el 65.',
            },
            {
              kind: 'input',
              prompt: 'Completa el especificador para que imprima `Precio: 9.50`.',
              code: 'printf("Precio: ___\\n", 9.5);',
              answers: ['%.2f', '%.2lf'],
              explain: '`%f` es para `double`, y `.2` fija dos decimales. Sin precisión, `%f` usa seis: `9.500000`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: 'printf("%d%%\\n", 50);',
              options: ['50%', '50%%', '50', '%d%'],
              answer: 0,
              explain: 'En el formato, `%` anuncia un especificador. Para escribir un signo de porcentaje se pone doble: `%%`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea imprime basura?',
              code: [
                '#include <stdio.h>',
                '',
                'int main(void) {',
                '    int puntos = 42;',
                '    double promedio = 7.5;',
                '    printf("%d puntos\\n", puntos);',
                '    printf("promedio: %d\\n", promedio);',
                '    return 0;',
                '}',
              ],
              answer: 6,
              explain: '`promedio` es un `double`, pero el formato dice `%d`. `printf` interpreta los bytes como si fueran un `int` y el resultado es indefinido: suele salir un número sin sentido. Va `%f` (o `%.1f`). `gcc -Wall` lo avisa.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime? Ojo con el orden de las operaciones.',
              code: `double d = 7 / 2;
printf("%.1f\\n", d);`,
              answers: ['3.0'],
              explain: 'Primero se calcula `7 / 2` entre enteros, que da `3`; solo al guardarlo en `d` se convierte a `3.0`. Que la variable sea `double` no cambia cómo se hizo la división. Con `7 / 2.0` sí daría `3.5`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el programa para que imprima `área: 12`.',
              lines: [
                '#include <stdio.h>',
                'int main(void) {',
                '    int ancho = 3;',
                '    int alto = ancho + 1;',
                '    printf("área: %d\\n", ancho * alto);',
                '    return 0;',
                '}',
              ],
              explain: 'El `#include` va primero para que `printf` esté declarada. Dentro de `main`, `alto` usa `ancho`, así que `ancho` tiene que estar antes. `return 0` cierra `main`.',
            },
          ],
        },
        {
          id: 'decidir-y-repetir',
          title: 'Decidir y repetir',
          lesson: `### Verdadero y falso son números

En C, una condición es un número: \`0\` es falso y cualquier otro valor es verdadero. Las comparaciones (\`==\`, \`<\`, \`!=\`…) dan \`1\` o \`0\`, y se combinan con \`&&\`, \`||\` y \`!\`.

\`\`\`c
if (n % 2 == 0) {
    printf("par\\n");
} else {
    printf("impar\\n");
}
\`\`\`

### Tres bucles

\`\`\`c
for (int i = 0; i < 3; i++) { printf("%d ", i); }  // 0 1 2
while (n > 1) { n = n / 2; }   // se repite mientras se cumpla
do { n++; } while (n < 5);     // corre al menos una vez
\`\`\`

### switch

\`switch\` compara un entero contra constantes. Cada \`case\` necesita su \`break\`: sin él, la ejecución **sigue** en el \`case\` de abajo.

\`\`\`c
switch (opcion) {
    case 1: printf("abrir\\n"); break;
    case 2: printf("guardar\\n"); break;
    default: printf("opción inválida\\n");
}
\`\`\`

> Un clásico: \`if (x = 5)\` asigna 5 y siempre es verdadero. Querías \`==\`. \`gcc -Wall\` te avisa.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `int suma = 0;
for (int i = 1; i <= 5; i++) {
    suma += i;
}
printf("%d\\n", suma);`,
              answers: ['15'],
              explain: 'El bucle suma 1 + 2 + 3 + 4 + 5. La condición `i <= 5` incluye el 5; el `for` revisa la condición antes de cada vuelta y hace `i++` después.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuál de estos valores es **falso** en una condición de C?',
              options: ['0', '-1', "'0' (el carácter cero)", '100'],
              answer: 0,
              explain: "Solo el `0` es falso; cualquier otro número, negativo incluido, es verdadero. El carácter `'0'` es el número 48 en ASCII, así que también es verdadero.",
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `int opcion = 2;
switch (opcion) {
    case 1: printf("uno ");
    case 2: printf("dos ");
    case 3: printf("tres ");
    default: printf("otro");
}
printf("\\n");`,
              options: ['dos tres otro', 'dos', 'dos otro', 'uno dos tres otro'],
              answer: 0,
              explain: '`switch` salta al `case 2` y desde ahí sigue ejecutando hacia abajo, porque ningún `case` tiene `break`. A eso se le llama *fall-through*. Con un `break` al final de cada `case`, imprimiría solo `dos`.',
            },
            {
              kind: 'bug',
              prompt: 'Con `intentos` en 3, imprime `quedan 0`. ¿Qué línea tiene el error?',
              code: [
                'int intentos = 3;',
                'if (intentos = 0) {',
                '    printf("sin intentos\\n");',
                '} else {',
                '    printf("quedan %d\\n", intentos);',
                '}',
              ],
              answer: 1,
              explain: '`intentos = 0` no compara: **asigna** 0 y la expresión vale 0, que es falso. Así que entra al `else` con `intentos` ya en cero. La comparación es `==`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `int n = 10;
do {
    printf("%d\\n", n);
    n++;
} while (n < 5);`,
              answers: ['10'],
              explain: '`do … while` revisa la condición al **final** de cada vuelta, así que el cuerpo corre al menos una vez: imprime 10, después `n` pasa a 11, `11 < 5` es falso y termina. Con un `while` común no imprimiría nada.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que la tecla `q` no ejecute también la ayuda.',
              code: `switch (tecla) {
    case 'q': printf("salir\\n"); ___;
    case 'a': printf("ayuda\\n"); break;
}`,
              answers: ['break'],
              explain: "Sin `break`, después de imprimir `salir` la ejecución seguiría en el `case 'a'` e imprimiría `ayuda`. `break` sale del `switch`.",
            },
            {
              kind: 'order',
              prompt: 'Ordena para sumar los dígitos de 1234 e imprimir 10.',
              lines: [
                'int n = 1234, suma = 0;',
                'while (n > 0) {',
                '    suma += n % 10;',
                '    n /= 10;',
                '}',
                'printf("%d\\n", suma);',
              ],
              explain: '`n % 10` es el último dígito y `n /= 10` lo quita (división entera). El orden dentro del bucle importa: si primero dividieras, perderías el dígito antes de sumarlo.',
            },
          ],
        },
        {
          id: 'jefe-fundamentos',
          title: 'Jefe: Fundamentos',
          boss: true,
          lesson: `### Repaso del mundo

- Todo programa empieza en \`int main(void)\`, y \`return 0\` indica que terminó bien.
- \`printf\` confía en el formato: \`%d\` para \`int\`, \`%ld\` para \`long\`, \`%f\` para \`double\`, \`%c\` para \`char\`, \`%s\` para strings, \`%%\` para un \`%\`.
- Entre enteros, \`/\` descarta los decimales y \`%\` da el resto.
- \`0\` es falso y todo lo demás es verdadero. \`&&\` y \`||\` dejan de evaluar en cuanto saben el resultado.
- En un \`switch\`, cada \`case\` necesita su \`break\`.

\`\`\`c
for (int i = 1; i <= 3; i++) {
    if (i % 2 == 0) {
        printf("%d es par\\n", i);
    } else {
        printf("%d es impar\\n", i);
    }
}
\`\`\`

> Muchas trampas de C están en un carácter: un \`=\` que debía ser \`==\`, o un \`;\` donde no va.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: 'printf("%d %d\\n", 17 / 5, 17 % 5);',
              answers: ['3 2'],
              explain: '17 dividido 5 da 3 con resto 2. Entre enteros, `/` da el cociente y `%` el resto: siempre se cumple que `(a / b) * b + a % b == a`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué significa `return 0;` al final de `main`?',
              options: [
                'Que el programa terminó bien: el sistema recibe 0 como código de salida',
                'Que main no devuelve nada',
                'Que el programa vuelve a empezar desde el principio',
                'Que se libera toda la memoria con valor 0',
              ],
              answer: 0,
              explain: 'El valor que devuelve `main` es el código de salida del programa. Por convención, `0` es éxito y cualquier otro número indica un error. En la terminal lo ves con `echo $?`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `double prom = (7 + 8) / 2;
printf("%.1f\\n", prom);`,
              options: ['7.0', '7.5', '7', '8.0'],
              answer: 0,
              explain: '`(7 + 8) / 2` es `15 / 2` entre enteros, que da `7`. Después se guarda en un `double`: `7.0`. Para obtener `7.5` hay que dividir por `2.0`.',
            },
            {
              kind: 'bug',
              prompt: 'Debería imprimir 30, pero imprime 10. ¿Qué línea tiene el error?',
              code: [
                'int total = 0;',
                'for (int i = 0; i < 3; i++); {',
                '    total += 10;',
                '}',
                'printf("%d\\n", total);',
              ],
              answer: 1,
              explain: 'El `;` justo después del `for (…)` es el cuerpo del bucle: una instrucción vacía que se repite tres veces. El bloque `{ total += 10; }` queda suelto y corre una sola vez.',
            },
            {
              kind: 'input',
              prompt: 'Completa el especificador para un `long`.',
              code: `long poblacion = 8000000000L;
printf("%___\\n", poblacion);`,
              answers: ['ld', 'li'],
              explain: 'La `l` indica que el argumento es `long`. Con `%d` a secas, `printf` leería un `int`, que en muchas plataformas no alcanza para 8 mil millones.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuántos asteriscos imprime?',
              code: `int i = 0;
while (i < 10) {
    printf("*");
    i += 3;
}`,
              options: ['4', '3', '10', 'Infinitos'],
              answer: 0,
              explain: '`i` vale 0, 3, 6 y 9 en las vueltas que imprimen; al pasar a 12, la condición falla. Cuenta los valores que cumplen la condición, no los saltos.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `int x = 0;
if (x != 0 && 10 / x > 1) {
    printf("grande\\n");
} else {
    printf("pequeño\\n");
}`,
              options: ['pequeño', 'grande', 'Nada: el programa se cae por dividir por cero', 'No compila'],
              answer: 0,
              explain: '`&&` evalúa de izquierda a derecha y se detiene en cuanto el resultado es seguro. Como `x != 0` es falso, `10 / x` nunca se calcula. Por eso se pone primero la condición que protege a la otra.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `char c = 'a' + 2;
printf("%c\\n", c);`,
              answers: ['c'],
              explain: "Las letras tienen códigos consecutivos: `'a' + 2` es el código de dos letras más adelante, la `c`. Por eso en C se puede recorrer el abecedario con un `for`.",
            },
            {
              kind: 'order',
              prompt: 'Ordena el programa para que imprima `1 es impar`, `2 es par` y `3 es impar`.',
              lines: [
                '#include <stdio.h>',
                'int main(void) {',
                '    for (int i = 1; i <= 3; i++) {',
                '        if (i % 2 == 0) {',
                '            printf("%d es par\\n", i);',
                '        } else {',
                '            printf("%d es impar\\n", i);',
                '        }',
                '    }',
                '    return 0;',
                '}',
              ],
              explain: 'El `if` va dentro del `for` para decidir en cada vuelta. La rama del `if` es la que cumple `i % 2 == 0`, o sea, la de los pares; las llaves cierran en orden inverso al que se abrieron.',
            },
          ],
        },
      ],
    },
    {
      id: 'memoria',
      title: 'Memoria',
      description: 'Arreglos, strings terminados en cero, punteros y la memoria que pides y devuelves a mano.',
      levels: [
        {
          id: 'arreglos-y-strings',
          title: 'Arreglos y strings',
          lesson: `### Arreglos

Un arreglo es una fila de elementos del mismo tipo, uno pegado al otro en memoria. Su tamaño se fija al declararlo y los índices van de \`0\` a \`n - 1\`:

\`\`\`c
int notas[4] = {7, 9, 5, 8};
int n = sizeof notas / sizeof notas[0];   // 4 elementos
\`\`\`

C no revisa los límites: \`notas[4]\` compila sin quejarse y lee memoria que no es tuya.

### Strings

Un string en C es un arreglo de \`char\` que termina en el carácter nulo \`'\\0'\`. Ese terminador es la única forma de saber dónde acaba el texto:

\`\`\`c
char nombre[] = "Ana";             // 4 bytes: 'A' 'n' 'a' '\\0'
printf("%zu\\n", strlen(nombre));   // 3: no cuenta el '\\0'
\`\`\`

Por eso un texto de \`n\` letras necesita \`n + 1\` lugares. Las funciones de \`<string.h>\` (\`strlen\`, \`strcpy\`, \`strcmp\`…) avanzan hasta encontrar el \`'\\0'\`.

> Los strings no se comparan con \`==\`: eso compara direcciones de memoria. Usa \`strcmp(a, b) == 0\`.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Cuál es el último índice válido de `int v[10]`?',
              options: ['9', '10', '11', 'Depende del compilador'],
              answer: 0,
              explain: 'Los índices empiezan en 0, así que los 10 elementos van de `v[0]` a `v[9]`. `v[10]` ya está fuera del arreglo, y C no te va a avisar.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `char palabra[] = "hola";
printf("%zu %zu\\n", sizeof palabra, strlen(palabra));`,
              answers: ['5 4'],
              explain: "El arreglo ocupa 5 bytes: las 4 letras y el `'\\0'` que el compilador agrega al final del literal. `strlen` cuenta los caracteres antes del `'\\0'`: 4. `%zu` es el especificador de `size_t`.",
            },
            {
              kind: 'input',
              prompt: 'Completa para que `s` sea un string válido.',
              code: `char s[4];
s[0] = 's';
s[1] = 'o';
s[2] = 'l';
s[3] = ___;
printf("%s\\n", s);`,
              answers: ["'\\0'", '0'],
              explain: "`printf` con `%s` imprime hasta encontrar un `'\\0'`. Sin él, seguiría leyendo la memoria que haya después del arreglo. `'\\0'` y `0` son el mismo valor; `'\\0'` deja claro que es un carácter.",
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `char saludo[] = "hola mundo";
saludo[4] = '\\0';
printf("[%s]\\n", saludo);`,
              options: ['[hola]', '[hola mundo]', '[hola ]', '[holamundo]'],
              answer: 0,
              explain: "El espacio estaba en el índice 4, y ahora ahí hay un `'\\0'`. Para `printf`, el string termina en el primer `'\\0'`, así que solo ve `hola`. El resto sigue en memoria, pero nadie lo lee.",
            },
            {
              kind: 'bug',
              prompt: 'Aunque escribas `secreto`, nunca dice `bienvenido`. ¿Qué línea tiene el error?',
              code: [
                'char clave[] = "secreto";',
                'char intento[20];',
                'scanf("%19s", intento);',
                'if (intento == clave) {',
                '    printf("bienvenido\\n");',
                '}',
              ],
              answer: 3,
              explain: 'Un arreglo usado en una expresión se convierte en la dirección de su primer elemento, así que `==` compara dos direcciones, que siempre son distintas. Para comparar el contenido: `strcmp(intento, clave) == 0`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para encontrar e imprimir el mayor valor del arreglo.',
              lines: [
                'int datos[] = {4, 23, 15, 16};',
                'int max = datos[0];',
                'for (int i = 1; i < 4; i++) {',
                '    if (datos[i] > max) {',
                '        max = datos[i];',
                '    }',
                '}',
                'printf("%d\\n", max);',
              ],
              explain: '`max` empieza con el primer elemento (empezar en 0 fallaría si todos fueran negativos), y el bucle arranca en el índice 1 porque el 0 ya está considerado. Imprime 23.',
            },
          ],
        },
        {
          id: 'punteros-y-malloc',
          title: 'Punteros y memoria dinámica',
          lesson: `### Direcciones

Cada variable vive en una dirección de memoria. \`&x\` es la dirección de \`x\`, y un **puntero** es una variable que guarda una dirección. Con \`*\` sigues la dirección hasta el valor:

\`\`\`c
int x = 10;
int *p = &x;   // p apunta a x
*p = 20;       // cambia x a través de p
\`\`\`

Así una función puede modificar variables de quien la llama: recibe su dirección (\`void duplicar(int *n) { *n *= 2; }\`) y se llama con \`duplicar(&x)\`.

### Memoria a pedido

Un arreglo local tiene tamaño fijo y desaparece al salir de la función. Si el tamaño solo se conoce al ejecutar, lo pides con \`malloc\` y lo devuelves con \`free\`:

\`\`\`c
int *v = malloc(n * sizeof *v);
if (v == NULL) return 1;   // malloc puede fallar
v[0] = 42;
free(v);
\`\`\`

Cada \`malloc\` necesita exactamente un \`free\`. Si pierdes el puntero sin liberar la memoria, queda ocupada hasta que el programa termina: eso es una **fuga**.

> Después de \`free(v)\`, \`v\` sigue guardando la dirección vieja. Asignarle \`v = NULL\` evita usarla por error.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `int a = 5;
int *p = &a;
*p = *p + 3;
printf("%d\\n", a);`,
              answers: ['8'],
              explain: '`p` apunta a `a`, así que `*p` **es** `a`: leer `*p` da 5 y escribir en `*p` cambia `a`. No hay dos valores, sino dos formas de llegar al mismo.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué guarda `p` después de `int *p = &edad;`?',
              options: [
                'La dirección de memoria de edad',
                'Una copia del valor de edad',
                'Nada, hasta que se use *p',
                'El tamaño de edad en bytes',
              ],
              answer: 0,
              explain: '`&edad` es la dirección de `edad`, y eso es lo que guarda `p`. El valor de `edad` no se copia: `*p` lo lee en el momento, así que siempre ve el valor actual.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `void intercambiar(int a, int b) {
    int t = a;
    a = b;
    b = t;
}

int main(void) {
    int x = 1, y = 2;
    intercambiar(x, y);
    printf("%d %d\\n", x, y);
    return 0;
}`,
              options: ['1 2', '2 1', '2 2', 'No compila'],
              answer: 0,
              explain: 'En C los argumentos se pasan **por valor**: `a` y `b` son copias de `x` e `y`. La función intercambia sus copias, que desaparecen al volver. Para cambiar los originales tiene que recibir punteros.',
            },
            {
              kind: 'input',
              prompt: 'Completa la llamada para que intercambie `x` e `y`.',
              code: `void intercambiar(int *a, int *b) {
    int t = *a;
    *a = *b;
    *b = t;
}

int main(void) {
    int x = 1, y = 2;
    intercambiar(___, &y);
    printf("%d %d\\n", x, y);
    return 0;
}`,
              answers: ['&x'],
              explain: 'La función espera direcciones (`int *`), así que se le pasa `&x`. Con esa dirección, `*a = *b` escribe directamente en la `x` de `main`. Imprime `2 1`.',
            },
            {
              kind: 'bug',
              prompt: 'Esta función escribe fuera de la memoria que pidió. ¿En qué línea está el error?',
              code: [
                'char *copiar(const char *s) {',
                '    char *r = malloc(strlen(s));',
                '    strcpy(r, s);',
                '    return r;',
                '}',
              ],
              answer: 1,
              explain: "`strlen` no cuenta el `'\\0'`, pero `strcpy` sí lo copia. Falta un byte: `malloc(strlen(s) + 1)`. Ese byte de más escrito fuera del bloque es un error silencioso que puede romper otra cosa mucho después.",
            },
            {
              kind: 'choice',
              prompt: '¿Qué problema tiene este código?',
              code: `for (int i = 0; i < 1000; i++) {
    char *buf = malloc(1024);
    sprintf(buf, "línea %d", i);
    puts(buf);
}`,
              options: [
                'Una fuga: cada vuelta pide 1 KB y nunca lo libera',
                'Un desborde: el texto no entra en 1024 bytes',
                'No compila: buf se declara 1000 veces',
                'Ninguno: la memoria se libera al terminar cada vuelta',
              ],
              answer: 0,
              explain: 'La variable `buf` (el puntero) desaparece al cerrar el bloque, pero el bloque de memoria que pidió `malloc` no: queda ocupado y ya nadie sabe su dirección. Son mil bloques perdidos. Falta `free(buf);` al final de cada vuelta.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para pedir memoria para `n` enteros, usarla y devolverla.',
              lines: [
                'int *v = malloc(n * sizeof *v);',
                'if (v == NULL) return 1;',
                'for (int i = 0; i < n; i++) {',
                '    v[i] = i * i;',
                '}',
                'printf("%d\\n", v[n - 1]);',
                'free(v);',
              ],
              explain: 'Primero se pide la memoria y se revisa que `malloc` no haya devuelto `NULL`. Solo entonces se usa, y el `free` va al final: después de `free`, leer `v[n - 1]` sería usar memoria que ya no es tuya.',
            },
          ],
        },
        {
          id: 'jefe-memoria',
          title: 'Jefe: Memoria',
          boss: true,
          lesson: `### Repaso del mundo

- Un arreglo tiene tamaño fijo y C no revisa sus límites.
- Un string es un arreglo de \`char\` terminado en \`'\\0'\`: un texto de \`n\` letras ocupa \`n + 1\` bytes.
- \`&x\` da la dirección de \`x\`; si \`p\` apunta a \`x\`, \`*p\` es \`x\`.
- Un arreglo pasado a una función llega como un puntero a su primer elemento.
- Cada \`malloc\` tiene su \`free\`, y después del \`free\` el puntero no se usa más.

\`\`\`c
char *duplicar(const char *s) {
    char *r = malloc(strlen(s) + 1);
    if (r == NULL) return NULL;
    strcpy(r, s);
    return r;   // quien llama se encarga del free
}
\`\`\`

> Cuando una función devuelve memoria de \`malloc\`, documenta quién la libera. Es la fuente de fugas más común.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `int v[] = {10, 20, 30};
int *p = v;
printf("%d\\n", *(p + 2));`,
              answers: ['30'],
              explain: '`int *p = v` hace que `p` apunte al primer elemento. Sumarle 2 a un `int *` avanza dos **enteros**, no dos bytes, así que `*(p + 2)` es `v[2]`. De hecho, `v[i]` se define como `*(v + i)`.',
            },
            {
              kind: 'input',
              prompt: '¿Cuántos bytes pide `malloc(strlen("gato") + 1)`?',
              answers: ['5'],
              explain: '`strlen("gato")` es 4, y el `+ 1` deja lugar para el `\'\\0\'`. Es la cuenta que hay que hacer cada vez que copias un string a memoria nueva.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `void incrementar(int *n) {
    (*n)++;
}

int main(void) {
    int c = 0;
    incrementar(&c);
    incrementar(&c);
    printf("%d\\n", c);
    return 0;
}`,
              options: ['2', '0', '1', 'Una dirección de memoria'],
              answer: 0,
              explain: 'Cada llamada recibe la dirección de `c` y suma 1 en ese lugar. Los paréntesis importan: `*n++` avanzaría el puntero en vez de incrementar el valor.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `void llenar(int v[], int n) {
    for (int i = 0; i < n; i++) v[i] = 7;
}

int main(void) {
    int a[3] = {0};
    llenar(a, 3);
    printf("%d\\n", a[2]);
    return 0;
}`,
              options: ['7', '0', 'Un valor cualquiera', 'No compila'],
              answer: 0,
              explain: 'Un arreglo no se copia al pasarlo: la función recibe un puntero a su primer elemento (`int v[]` es lo mismo que `int *v`). Por eso `llenar` modifica el arreglo de `main`, a diferencia de lo que pasa con un `int`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea usa memoria que ya no es tuya?',
              code: [
                'int *datos = malloc(10 * sizeof *datos);',
                'datos[0] = 42;',
                'free(datos);',
                'printf("%d\\n", datos[0]);',
              ],
              answer: 3,
              explain: 'Después de `free`, la memoria vuelve al sistema y `datos` queda **colgando**: apunta a un lugar que puede usarse para otra cosa. Leerlo es comportamiento indefinido, aunque a veces parezca funcionar. Se imprime antes del `free`.',
            },
            {
              kind: 'input',
              prompt: 'Completa el tamaño para pedir lugar para `n` enteros.',
              code: 'int *v = malloc(n * ___);',
              answers: ['sizeof *v', 'sizeof(*v)', 'sizeof(int)'],
              explain: '`malloc` cuenta en bytes, así que hay que multiplicar por el tamaño de cada elemento. `sizeof *v` es el tamaño de lo que apunta `v`: si mañana cambias el tipo, la cuenta se ajusta sola.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué problema tiene este código?',
              code: `char s[4] = "hola";
printf("%s\\n", s);`,
              options: [
                "No queda lugar para el '\\0': printf sigue leyendo más allá del arreglo",
                'No compila: el texto no entra',
                'Ninguno: el compilador agrega el espacio que falta',
                'Imprime hol',
              ],
              answer: 0,
              explain: 'C permite justo este caso: si el arreglo tiene el tamaño exacto de las letras, copia las letras y **no** agrega el `\'\\0\'`. Ya no es un string, y `printf` sigue leyendo memoria ajena hasta toparse con un cero. Con `char s[] = "hola"` el compilador calcula 5.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la función que devuelve una copia nueva de un string.',
              lines: [
                'char *duplicar(const char *s) {',
                '    char *r = malloc(strlen(s) + 1);',
                '    if (r == NULL) return NULL;',
                '    strcpy(r, s);',
                '    return r;',
                '}',
              ],
              explain: "Se pide lugar para las letras y el `'\\0'`, se revisa que haya memoria y solo entonces se copia. La función devuelve memoria de `malloc`: quien la llama tiene que hacer el `free`.",
            },
            {
              kind: 'bug',
              prompt: '¿En qué línea se pierde memoria sin liberar?',
              code: [
                'char *texto = malloc(100);',
                'strcpy(texto, "primera versión");',
                'texto = malloc(200);',
                'strcpy(texto, "segunda versión, más larga");',
                'free(texto);',
              ],
              answer: 2,
              explain: 'Al asignar el segundo `malloc`, se pierde la única dirección del primer bloque, que ya no se puede liberar: es una fuga. Antes había que hacer `free(texto)`, o usar `realloc(texto, 200)`, que agranda el bloque y conserva su contenido.',
            },
          ],
        },
      ],
    },
    {
      id: 'mas-alla',
      title: 'Más allá',
      description: 'Structs y typedef, el preprocesador y los headers, y el lado oscuro: el comportamiento indefinido.',
      levels: [
        {
          id: 'structs-y-headers',
          title: 'Structs, typedef y headers',
          lesson: `### Structs y typedef

Un \`struct\` agrupa datos relacionados. Con \`typedef\` le das un nombre corto:

\`\`\`c
typedef struct {
    char nombre[32];
    int edad;
} Persona;

Persona p = {"Ana", 30};
Persona *q = &p;
q->edad++;   // lo mismo que (*q).edad++
\`\`\`

Se accede a un campo con \`.\` desde la variable y con \`->\` desde un puntero.

### El preprocesador

Antes de compilar, el preprocesador reescribe el texto siguiendo las líneas que empiezan con \`#\`:

- \`#include <stdio.h>\` pega ahí el contenido del header. Con \`<>\` lo busca en las carpetas del sistema; con comillas, primero junto a tu archivo.
- \`#define MAX 100\` reemplaza \`MAX\` por \`100\` en el resto del archivo. Es reemplazo de texto, no una variable.

Un **header** (\`.h\`) declara los tipos y funciones que otro archivo \`.c\` define. Para que incluirlo dos veces no repita nada, se protege con una **guarda**:

\`\`\`c
#ifndef PERSONA_H
#define PERSONA_H
typedef struct { char nombre[32]; int edad; } Persona;
void cumplir_anios(Persona *p);
#endif
\`\`\`

> Como \`#define\` reemplaza texto, encierra entre paréntesis los parámetros de una macro: \`#define DOBLE(x) ((x) * 2)\`.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `typedef struct {
    int x, y;
} Punto;

int main(void) {
    Punto p = {3, 4};
    Punto *q = &p;
    q->x = 10;
    printf("%d %d\\n", p.x, p.y);
    return 0;
}`,
              answers: ['10 4'],
              explain: '`q` apunta a `p`, así que `q->x = 10` cambia el campo `x` de `p`. `y` no se toca y sigue en 4.',
            },
            {
              kind: 'choice',
              prompt: 'Si `c` es un `Cuenta *`, ¿cómo lees su campo `saldo`?',
              options: ['c->saldo', 'c.saldo', '*c.saldo', '&c.saldo'],
              answer: 0,
              explain: '`c->saldo` es la abreviatura de `(*c).saldo`. Sin paréntesis, `*c.saldo` se lee como `*(c.saldo)`, porque `.` se aplica antes que `*`: por eso existe `->`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `#include <stdio.h>
#define CUADRADO(x) x * x

int main(void) {
    printf("%d\\n", CUADRADO(2 + 3));
    return 0;
}`,
              options: ['11', '25', '13', 'No compila'],
              answer: 0,
              explain: 'El preprocesador pega el texto tal cual: `2 + 3 * 2 + 3`, y la multiplicación va primero, así que da 11. Con `#define CUADRADO(x) ((x) * (x))` daría 25.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea hace que este archivo no compile?',
              code: [
                '#include <stdio.h>',
                '',
                'struct Libro {',
                '    char titulo[64];',
                '    int paginas;',
                '}',
                '',
                'int main(void) {',
                '    struct Libro l = {"Rayuela", 600};',
                '    printf("%s\\n", l.titulo);',
                '    return 0;',
                '}',
              ],
              answer: 5,
              explain: 'La definición de un `struct` termina con `;` después de la llave de cierre. Sin él, el compilador espera nombres de variables de ese tipo (como en `struct Libro { … } l;`), se encuentra con `int` y protesta en la línea de abajo. Cuando un error no tiene sentido, mira también la línea anterior.',
            },
            {
              kind: 'input',
              prompt: 'Completa la guarda del header.',
              code: `#ifndef CONFIG_H
#define ___
#define MAX_USUARIOS 50
#endif`,
              answers: ['CONFIG_H'],
              explain: 'La primera vez, `CONFIG_H` no está definido: se define y se procesa el archivo. Si alguien lo incluye otra vez, `#ifndef CONFIG_H` es falso y todo se salta hasta `#endif`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el header `pila.h` con su guarda.',
              lines: [
                '#ifndef PILA_H',
                '#define PILA_H',
                'typedef struct { int datos[100]; int tope; } Pila;',
                'void apilar(Pila *p, int v);',
                '#endif',
              ],
              explain: 'La guarda envuelve todo el archivo: `#ifndef` y `#define` al principio, `#endif` al final. El `typedef` va antes del prototipo porque `apilar` usa el tipo `Pila`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué cambia entre `#include "lista.h"` y `#include <lista.h>`?',
              options: [
                'Con comillas busca primero junto a tu archivo; con <> solo en las carpetas del sistema',
                'Nada: son sinónimos',
                'Con comillas copia el archivo y con <> lo enlaza',
                'Con <> se incluye solo una vez',
              ],
              answer: 0,
              explain: 'Ambas formas pegan el contenido del archivo. La diferencia es dónde lo buscan: las comillas son para tus propios headers y los `<>` para los de la biblioteca estándar o del sistema.',
            },
          ],
        },
        {
          id: 'comportamiento-indefinido',
          title: 'Comportamiento indefinido',
          lesson: `### Cuando C no promete nada

El estándar de C deja algunas situaciones **indefinidas**: si tu programa cae en una, no hay ninguna garantía. Puede funcionar bien, imprimir basura, caerse o portarse distinto con otras opciones de compilación. Lo peor es que a menudo *parece* funcionar.

Las tres más comunes:

- **Salirse de un arreglo**: en un \`int v[5]\`, \`v[5]\` lee o escribe memoria ajena.
- **Punteros colgantes**: usar memoria después de \`free\`, o devolver la dirección de una variable local, que deja de existir al salir de la función.
- **Variables sin inicializar**: una variable local sin valor inicial contiene lo que haya quedado en esa memoria.

\`\`\`c
int *crear(void) {
    int n = 42;
    return &n;   // n muere al volver: el puntero queda colgando
}

int contar(void) {
    int total;   // sin inicializar
    total += 1;  // indefinido: ¿1 más qué?
    return total;
}
\`\`\`

> Mientras desarrollas, compila con \`-fsanitize=address,undefined\`: el programa se detiene y te muestra la línea exacta donde entró en terreno indefinido.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué pasa con este código?',
              code: `int v[3] = {1, 2, 3};
v[3] = 99;`,
              options: [
                'Comportamiento indefinido: escribe fuera del arreglo',
                'Error de compilación',
                'El arreglo crece a 4 elementos',
                'Un error al ejecutar, siempre en esa línea',
              ],
              answer: 0,
              explain: '`v` tiene los índices 0, 1 y 2. `v[3]` está fuera, y C no lo revisa: escribe 99 sobre lo que haya después, quizás otra variable. Puede no pasar nada visible, que es lo más peligroso.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea hace que el bucle se salga del arreglo?',
              code: [
                'int notas[5] = {7, 8, 6, 9, 10};',
                'int suma = 0;',
                'for (int i = 0; i <= 5; i++) {',
                '    suma += notas[i];',
                '}',
              ],
              answer: 2,
              explain: 'Con `<=` el bucle hace seis vueltas, de 0 a 5, y `notas[5]` no existe. Para un arreglo de `n` elementos, la condición es `i < n`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `int contador;
for (int i = 0; i < 3; i++) {
    contador++;
}
printf("%d\\n", contador);`,
              options: ['Cualquier cosa: contador empieza sin un valor definido', '3', '0', 'No compila'],
              answer: 0,
              explain: 'Una variable local sin inicializar no empieza en 0: tiene lo que hubiera en esa memoria, y leerla es indefinido. Muchas veces imprime 3 por casualidad, y eso hace que el error sobreviva. La solución es `int contador = 0;`.',
            },
            {
              kind: 'input',
              prompt: 'Completa la condición para recorrer `int v[5]` sin salirte.',
              code: `for (int i = 0; i ___ 5; i++) {
    printf("%d\\n", v[i]);
}`,
              answers: ['<', '<= 4'],
              explain: 'Los índices válidos van de 0 a 4. `i < 5` es la forma habitual: el número que aparece es el tamaño del arreglo.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea deja un puntero colgando?',
              code: ['char *saludo(void) {', '    char texto[] = "hola";', '    return texto;', '}'],
              answer: 2,
              explain: '`texto` es un arreglo local: vive en la memoria de la función y desaparece al volver. La dirección que se devuelve ya no apunta a nada válido. Se arregla devolviendo un literal (`return "hola";` con tipo `const char *`) o memoria de `malloc`.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuáles de estas variables empiezan en 0 sin que lo escribas?',
              code: `int global;

int main(void) {
    static int s;
    int local;
    int *p = malloc(sizeof *p);
    ...
}`,
              options: ['global y s', 'Las cuatro: global, s, local y *p', 'Solo global', 'global, s y *p'],
              answer: 0,
              explain: 'Las variables globales y las `static` viven todo el programa, y C las inicializa en 0. Las locales comunes y la memoria de `malloc` empiezan con lo que haya. Si necesitas memoria dinámica en cero, usa `calloc`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué opción de `gcc` detiene el programa justo cuando lee fuera de un arreglo?',
              options: ['-fsanitize=address', '-Wall', '-O2', '-std=c17'],
              answer: 0,
              explain: '`-Wall` avisa de lo que se ve al compilar, pero un índice que se calcula al ejecutar solo se puede atrapar al ejecutar. `-fsanitize=address` agrega esos controles y, al primer acceso inválido, muestra la línea y la pila de llamadas.',
            },
          ],
        },
        {
          id: 'jefe-mas-alla',
          title: 'Jefe: Más allá',
          boss: true,
          lesson: `### Repaso del mundo

- \`typedef struct { … } Nombre;\` define un tipo; \`.\` accede a un campo desde la variable y \`->\` desde un puntero.
- El preprocesador trabaja con texto: \`#include\` pega archivos, \`#define\` reemplaza palabras, y las guardas \`#ifndef\`/\`#define\`/\`#endif\` evitan incluir dos veces lo mismo.
- El comportamiento indefinido no avisa: índices fuera de rango, punteros colgantes y variables sin inicializar pueden «funcionar» en tus pruebas y fallar más tarde.

\`\`\`c
typedef struct {
    double saldo;
} Cuenta;

void depositar(Cuenta *c, double monto) {
    c->saldo += monto;
}
\`\`\`

> Un puntero válido apunta a algo que existe y te pertenece. Si no estás seguro, asígnale \`NULL\` y pregunta antes de usarlo.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `typedef struct {
    char nombre[16];
    int stock;
} Producto;

int main(void) {
    Producto inv[] = {{"lápiz", 10}, {"goma", 0}, {"regla", 5}};
    int total = 0;
    for (int i = 0; i < 3; i++) {
        total += inv[i].stock;
    }
    printf("%d\\n", total);
    return 0;
}`,
              answers: ['15'],
              explain: '`inv` es un arreglo de structs: `inv[i]` es un `Producto` y `inv[i].stock` su campo. La suma es 10 + 0 + 5.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `#include <stdio.h>
#define DOBLE(x) x + x

int main(void) {
    printf("%d\\n", DOBLE(3) * 2);
    return 0;
}`,
              options: ['9', '12', '18', 'No compila'],
              answer: 0,
              explain: 'La macro se expande a `3 + 3 * 2`, que da 9. El paréntesis que tú imaginas no está en el texto. Con `#define DOBLE(x) ((x) + (x))` daría 12.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea no compila?',
              code: [
                'typedef struct {',
                '    char nombre[32];',
                '    int edad;',
                '} Persona;',
                '',
                'void cumplir_anios(Persona *p) {',
                '    p.edad++;',
                '}',
              ],
              answer: 6,
              explain: '`p` es un puntero, no un struct, así que no tiene campos a los que llegar con `.`. Va `p->edad++`, que es lo mismo que `(*p).edad++`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para mover el punto a través del puntero.',
              code: `void mover(Punto *p, int dx) {
    p___x += dx;
}`,
              answers: ['->'],
              explain: 'Desde un puntero a struct, los campos se acceden con `->`. Como `p` apunta al `Punto` de quien llama, el cambio se ve afuera.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `int *p = malloc(sizeof *p);
*p = 5;
free(p);
p = NULL;
if (p != NULL) {
    printf("%d\\n", *p);
} else {
    printf("liberado\\n");
}`,
              options: ['liberado', '5', 'Un valor cualquiera', 'Nada: el programa se cae'],
              answer: 0,
              explain: 'Después de `free`, `p = NULL` deja constancia de que ya no apunta a nada. Así la pregunta `p != NULL` tiene sentido; sin esa línea, `p` seguiría con la dirección vieja y el `if` entraría a leer memoria liberada.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué pasa con este código?',
              code: `int *p;
*p = 10;`,
              options: [
                'Comportamiento indefinido: p apunta a una dirección cualquiera',
                'Guarda 10 en un entero nuevo',
                'Error de compilación: p no tiene memoria',
                'p pasa a valer 10',
              ],
              answer: 0,
              explain: '`p` es un puntero sin inicializar: guarda una dirección cualquiera. `*p = 10` escribe en ese lugar desconocido. Un puntero tiene que apuntar a algo antes de usarse: `&x`, memoria de `malloc` o `NULL` para dejar claro que no apunta a nada.',
            },
            {
              kind: 'order',
              prompt: 'Ordena para definir el tipo `Cuenta` y una función que deposita en ella.',
              lines: [
                'typedef struct {',
                '    double saldo;',
                '} Cuenta;',
                'void depositar(Cuenta *c, double monto) {',
                '    c->saldo += monto;',
                '}',
              ],
              explain: 'El tipo tiene que estar definido antes de la función que lo usa. La función recibe un puntero para modificar la cuenta de quien llama, y por eso accede con `->`.',
            },
            {
              kind: 'choice',
              prompt: '¿Para qué sirven las líneas `#ifndef LISTA_H`, `#define LISTA_H` y `#endif` en `lista.h`?',
              options: [
                'Para que incluir lista.h dos veces no repita sus declaraciones',
                'Para que lista.h compile más rápido',
                'Para declarar una constante llamada LISTA_H que usa el programa',
                'Para que lista.h solo se pueda usar desde un archivo',
              ],
              answer: 0,
              explain: 'Si dos headers incluyen `lista.h`, sin guarda el `typedef` aparecería dos veces y no compilaría. Con la guarda, la segunda vez `LISTA_H` ya está definido y el preprocesador salta todo hasta `#endif`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea escribe fuera del struct?',
              code: [
                'typedef struct {',
                '    char codigo[4];',
                '    int asientos;',
                '} Vuelo;',
                '',
                'int main(void) {',
                '    Vuelo v;',
                '    strcpy(v.codigo, "AR1234");',
                '    v.asientos = 180;',
                '    return 0;',
                '}',
              ],
              answer: 7,
              explain: '`"AR1234"` necesita 7 bytes (6 caracteres y el `\'\\0\'`), pero `codigo` tiene 4. `strcpy` no sabe el tamaño del destino y escribe de más, encima de `asientos` o más allá. Hace falta `char codigo[7]`, o una copia que respete el tamaño, como `snprintf(v.codigo, sizeof v.codigo, "%s", origen)`.',
            },
          ],
        },
      ],
    },
  ],
};
