import type { Track, World } from '../core/types';

// La pista de Mecanografía: cinco mundos, de la fila base al código. Casi todo son ejercicios `typing`, con alguna
// pregunta de técnica entre medio. Cada carácter de los textos se puede escribir en el teclado de la pantalla
// (Español, Latinoamérica, `ui/Keyboard.tsx`): letras, ñ, vocales con tilde por la tecla muerta, dígitos y los
// signos que ese teclado tiene; nada de comillas tipográficas, rayas ni tabulaciones. Un mundo solo usa las teclas
// ya vistas: el 1 se queda en la fila base, el 2 suma la de arriba, el 3 la de abajo y las mayúsculas, y hasta el 4
// no hay tildes, números ni signos de pregunta. La meta de velocidad sube de a poco: 8 PPM en el primer ejercicio,
// alrededor de 25 en los párrafos del mundo 4 y menos en el código, porque los signos son lentos.

const posturaYFilaBase: World = {
  id: 'postura-y-fila-base',
  title: 'Postura y fila base',
  description: 'Cómo sentarte, dónde van los dedos y tus primeras palabras sin mirar el teclado.',
  levels: [
    {
      id: 'postura',
      title: 'Postura y posición base',
      lesson: `### Antes de la primera tecla

Siéntate con la espalda apoyada, los pies en el suelo y los codos doblados en ángulo recto, a la altura del teclado. Las muñecas van rectas y en el aire: no se apoyan en el borde de la mesa.

Busca con los dedos las teclas [[F]] y [[J]]: tienen un pequeño **relieve**. Ahí van los índices, el izquierdo en la F y el derecho en la J. Los pulgares descansan sobre la barra espaciadora. Esa es la **posición base**: después de cada tecla, el dedo vuelve a ella.

- No mires las manos: mira el texto. El teclado de la pantalla te muestra la tecla que sigue, pintada del color del dedo que la pulsa.
- Primero la precisión, después la velocidad. La velocidad llega sola.

El teclado de la pantalla es el Español (Latinoamérica). Si el tuyo es de España o de EE. UU., las letras están en el mismo lugar (el de EE. UU. no tiene ñ), pero la tilde y varios signos viven en otras teclas.

> Practica diez minutos al día: rinde más que una hora seguida el fin de semana.`,
      exercises: [
        {
          kind: 'choice',
          prompt: '¿Sobre qué teclas descansan los dedos índices en la posición base?',
          options: ['F y J', 'A y Ñ', 'G y H', 'D y K'],
          answer: 0,
          explain:
            'El índice izquierdo va en la F y el derecho en la J. Las dos tienen un relieve para que las encuentres al tacto, sin mirar. La G y la H quedan libres en el medio: los índices se estiran hacia ellas y vuelven.',
        },
        {
          kind: 'typing',
          prompt: 'Apoya los índices en la F y la J. Pulsa la f con el índice izquierdo, la j con el derecho y el espacio con el pulgar.',
          text: 'fff jjj fff jjj fjf jfj',
          targetWpm: 8,
          minAccuracy: 0.9,
          hint: 'El espacio va con el pulgar, sin levantar los índices de sus teclas.',
          explain:
            'Cada dedo tiene sus teclas. Hoy los índices solo bajan y suben sobre la suya: así el gesto se graba en la mano antes de que tengas que salir a buscar otras.',
        },
        {
          kind: 'choice',
          prompt: '¿Dónde van los pulgares mientras tipeas?',
          options: [
            'Sobre la barra espaciadora',
            'Debajo del teclado, sin tocar nada',
            'Sobre las teclas Alt',
            'Sobre la B y la N',
          ],
          answer: 0,
          explain:
            'Los pulgares descansan sobre la barra espaciadora y la pulsan sin que el resto de la mano se mueva. Basta con uno: muchos usan el de la mano que no escribió la última letra.',
        },
        {
          kind: 'typing',
          prompt: 'Alterna las manos: f con la izquierda, j con la derecha.',
          text: 'fj fj jf jf fjf jfj ffj jjf',
          targetWpm: 8,
          minAccuracy: 0.9,
          explain:
            'Alternar las manos es lo más rápido que hay en un teclado: mientras un índice pulsa, el otro ya está listo. Por eso las palabras que reparten sus letras entre las dos manos salen con más ritmo.',
        },
        {
          kind: 'typing',
          prompt: 'Ahora con un espacio entre cada letra: el pulgar entra en el juego.',
          text: 'f j f j ff jj ff jj fff jjj',
          targetWpm: 9,
          minAccuracy: 0.9,
          explain:
            'El espacio es la tecla que más se pulsa al escribir: más o menos una de cada seis. El pulgar la toca sin que los índices se despeguen de la F y la J.',
        },
        {
          kind: 'choice',
          prompt: 'No sabes dónde está la tecla que sigue. ¿Qué haces?',
          options: [
            'Miro el teclado de la pantalla, no mis manos',
            'Bajo la vista a mis manos para buscarla',
            'Pulso cualquier tecla y sigo',
            'Levanto las manos para ver mejor',
          ],
          answer: 0,
          explain:
            'Mirar las manos sirve hoy, pero frena el aprendizaje: la cabeza nunca llega a guardar dónde está cada tecla. El teclado de la pantalla te dice la tecla y el dedo sin que pierdas el hilo del texto.',
        },
        {
          kind: 'typing',
          prompt: 'Un último repaso con los índices, a ritmo parejo.',
          text: 'fjjf jffj fjfj jfjf ffjj jjff',
          targetWpm: 10,
          minAccuracy: 0.9,
          explain:
            'Mantén un ritmo parejo, como un metrónomo: tecla, tecla, tecla. Si dudas de dónde están los dedos, toca los relieves de la F y la J: es la forma de volver a ubicarte sin mirar.',
        },
      ],
    },
    {
      id: 'fila-base',
      title: 'La fila base completa',
      lesson: `### Cuatro dedos por mano

Con los índices en la F y la J, los demás dedos caen solos en su lugar:

- Mano izquierda: meñique en [[A]], anular en [[S]], medio en [[D]] e índice en [[F]].
- Mano derecha: índice en [[J]], medio en [[K]], anular en [[L]] y meñique en [[Ñ]].

Esa es la **fila base**, la del medio. Desde ella cada dedo sale a buscar sus teclas de arriba y de abajo, y vuelve. Fíjate en los colores del teclado de la pantalla: cada color es un dedo, y cada dedo tiene su columna.

Los meñiques y los anulares son los dedos más débiles, y al principio se equivocan más. Es normal. No subas la velocidad para compensar: baja el ritmo hasta que cada tecla salga limpia.

> Tres teclas lentas y seguras valen más que una rápida y equivocada. Ve despacio y sin errores: la velocidad viene después.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Recorre la fila base: de meñique a índice con la izquierda, de índice a meñique con la derecha.',
          text: 'asdf jklñ asdf jklñ asdf jklñ',
          targetWpm: 10,
          minAccuracy: 0.9,
          explain:
            'Es el recorrido completo de la fila base. Si los dedos están bien puestos, ninguno tiene que moverse de lado: cada uno baja sobre la tecla que ya tiene debajo.',
        },
        {
          kind: 'typing',
          prompt: 'Cada dedo pulsa su tecla tres veces.',
          text: 'aaa sss ddd fff jjj kkk lll ñññ',
          targetWpm: 10,
          minAccuracy: 0.9,
          hint: 'Solo baja el dedo que trabaja; el resto de la mano se queda quieta.',
          explain:
            'Repetir la misma tecla aísla a cada dedo. Fíjate en que la mano no se mueva: si el meñique arrastra a toda la mano para llegar a la A, la muñeca está demasiado baja.',
        },
        {
          kind: 'choice',
          prompt: '¿Con qué dedo se pulsa la L?',
          options: ['Anular derecho', 'Medio derecho', 'Meñique derecho', 'Índice derecho'],
          answer: 0,
          explain:
            'Desde la J hacia la derecha: índice en J, medio en K, anular en L y meñique en Ñ. Es la fila de la mano izquierda (A, S, D, F) en espejo.',
        },
        {
          kind: 'typing',
          prompt: 'Al revés que antes, y después sílabas cortas.',
          text: 'fdsa ñlkj fdsa ñlkj da fa sa la ja ña',
          targetWpm: 11,
          minAccuracy: 0.9,
          explain:
            'Practicar las dos direcciones evita que los dedos aprendan una sola secuencia de memoria. Las sílabas terminadas en a ya son pedacitos de palabras: el meñique izquierdo pone la a después de cada consonante.',
        },
        {
          kind: 'input',
          prompt: '¿Qué letra pulsa el meñique derecho en la fila base?',
          answers: ['ñ', 'la ñ'],
          hint: 'Es una letra que el teclado inglés no tiene.',
          explain:
            'El meñique derecho descansa en la Ñ, junto a la L. Es una ventaja del teclado en español: la ñ está en la fila base, sin combinaciones de teclas.',
        },
        {
          kind: 'typing',
          prompt: 'Tus primeras palabras, solo con la fila base.',
          text: 'sal las ala da la sala',
          targetWpm: 11,
          minAccuracy: 0.9,
          explain:
            'Entre palabra y palabra, el pulgar pulsa el espacio sin que las otras manos se levanten. "Sala" y "las" usan casi las mismas teclas en otro orden: escucha cómo cambia el ritmo.',
        },
        {
          kind: 'typing',
          prompt: 'Los dedos más débiles: anulares y meñiques.',
          text: 'lñl ñlñ sas asa lñl ñlñ sas asa',
          targetWpm: 11,
          minAccuracy: 0.9,
          explain:
            'Anulares y meñiques son los que más fallan al principio, porque casi nunca trabajan solos fuera del teclado. Ejercitarlos aparte los afirma: en pocos días, la a y la ñ dejan de ser las teclas que te frenan.',
        },
      ],
    },
    {
      id: 'primeras-palabras',
      title: 'G, H y primeras palabras',
      lesson: `### Los índices se estiran

Entre la F y la J quedan dos teclas sin dueño fijo: [[G]] y [[H]]. Las pulsan los índices estirándose hacia el centro: la G el izquierdo y la H el derecho. Después de pulsarlas, el índice vuelve a su relieve.

Con las diez teclas de la fila base ya se escriben palabras de verdad:

- \`las alas\`, \`la falda\`, \`la salsa\`
- \`las hadas\`, \`la daga\`, \`la lasaña\`

Al escribir palabras, piensa en la palabra entera y no letra por letra. Las palabras cortas que se repiten mucho (\`la\`, \`las\`, \`da\`) terminan saliendo como un solo gesto, sin que tengas que pensar en cada tecla.

> Si te equivocas, no te detengas a lamentarlo: pulsa la tecla correcta y sigue. El ritmo importa más que un error aislado.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Estira los índices hacia el centro y vuelve a la F y la J.',
          text: 'fgf jhj fgf jhj gh hg gh hg',
          targetWpm: 10,
          minAccuracy: 0.9,
          explain:
            'El índice sale, pulsa la G o la H y vuelve. El regreso es la mitad del ejercicio: si el índice se queda en la G, la siguiente f saldrá como g.',
        },
        {
          kind: 'typing',
          prompt: 'Tres palabras con su artículo.',
          text: 'las alas la falda la salsa',
          targetWpm: 12,
          minAccuracy: 0.9,
          explain:
            'La s la pone el anular izquierdo y la l el anular derecho: dos dedos simétricos que trabajan en equipo en casi cada palabra de este ejercicio.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué dedo pulsa la G?',
          options: ['Índice izquierdo, estirándose', 'Índice derecho, estirándose', 'Medio izquierdo', 'Cualquiera de los dos índices'],
          answer: 0,
          explain:
            'La G es del índice izquierdo y la H del derecho. Cada índice se ocupa de dos columnas: la suya (F o J) y la de al lado, hacia el centro.',
        },
        {
          kind: 'typing',
          prompt: 'Ahora con la H.',
          text: 'las hadas halla la daga',
          targetWpm: 12,
          minAccuracy: 0.9,
          explain:
            '"Hadas" y "halla" estiran el índice derecho hasta la H. En la ll de "halla" la misma tecla va dos veces: el dedo rebota sin levantar la mano.',
        },
        {
          kind: 'typing',
          prompt: 'Con la ñ del meñique derecho.',
          text: 'halla la lasaña salada',
          targetWpm: 13,
          minAccuracy: 0.9,
          explain:
            'La ñ sale con el meñique derecho sin moverse de la fila base. "Lasaña" alterna las dos manos en casi cada letra, por eso tiene buen ritmo.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase completa.',
          text: 'da la salsa a las hadas',
          targetWpm: 13,
          minAccuracy: 0.9,
          explain:
            'Fíjate en la a suelta: es una palabra de una sola letra, entre dos espacios. Esas palabras mínimas son las que más se saltan cuando se tipea con apuro.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase un poco más larga.',
          text: 'da las alhajas a las hadas',
          targetWpm: 14,
          minAccuracy: 0.9,
          explain:
            'En "alhajas" la h y la j van seguidas, y las dos son del índice derecho: el dedo se estira a la H y vuelve a su relieve en la J. La h no suena, pero se tipea igual.',
        },
      ],
    },
    {
      id: 'jefe-fila-base',
      title: 'Jefe: la fila base',
      boss: true,
      lesson: `### Repaso de la fila base

Este jefe mezcla todo lo del mundo: la posición base, los ocho dedos sobre su tecla, la G y la H, y palabras completas. Los textos son más largos que antes, así que el reto es mantener la postura de principio a fin.

- Antes de empezar, toca los relieves de la F y la J.
- Mira el texto, no las manos.
- Si un dedo se pierde, vuelve a la posición base y sigue.

La meta de velocidad es modesta a propósito. Lo que se pide es **precisión**: nueve de cada diez teclas bien a la primera.

> Respira y suelta los hombros. La tensión en los hombros baja hasta los dedos y los vuelve torpes.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Calienta con la fila base, de ida y de vuelta.',
          text: 'fjf jfj asdf jklñ ñlkj fdsa',
          targetWpm: 11,
          minAccuracy: 0.9,
          explain:
            'Un calentamiento corto antes de las palabras despierta a los ocho dedos. Muchos mecanógrafos hacen algo así antes de cada sesión.',
        },
        {
          kind: 'typing',
          prompt: 'Los índices se estiran, y después cuatro palabras.',
          text: 'fgf jhj dad hada gala daga',
          targetWpm: 12,
          minAccuracy: 0.9,
          explain:
            '"Hada", "gala" y "daga" llevan una tecla del centro cada una. Si el índice vuelve a su relieve después de la G o la H, la letra siguiente sale sola.',
        },
        {
          kind: 'choice',
          prompt: '¿Cómo van las muñecas mientras tipeas?',
          options: [
            'Rectas y un poco elevadas, sin apoyarse',
            'Apoyadas en el borde de la mesa',
            'Dobladas hacia arriba, con los dedos en garra',
            'Giradas hacia afuera',
          ],
          answer: 0,
          explain:
            'Con las muñecas rectas y en el aire, los dedos llegan a todas las teclas moviéndose poco. Apoyarlas obliga a doblarlas, y tras horas de trabajo eso termina en dolor.',
        },
        {
          kind: 'typing',
          prompt: 'Palabras con artículo.',
          text: 'la falda las alas la salsa la gala',
          targetWpm: 13,
          minAccuracy: 0.9,
          explain:
            'La l y la a se repiten en cada palabra: anular derecho y meñique izquierdo, uno en cada mano. Cuando ese par sale sin pensar, ya tienes la mitad de la fila base.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con ñ.',
          text: 'las hadas da la lasaña salada',
          targetWpm: 13,
          minAccuracy: 0.9,
          explain:
            'En "lasaña" la ñ llega justo después de una a: meñique izquierdo y meñique derecho seguidos. Los dos dedos más débiles, uno detrás del otro: por eso cuesta un poco más.',
        },
        {
          kind: 'input',
          prompt: '¿Sobre qué tecla descansa el índice izquierdo?',
          answers: ['f', 'la f'],
          explain:
            'El índice izquierdo descansa en la F y el derecho en la J, las dos teclas con relieve. Todo lo demás se ubica a partir de ellas.',
        },
        {
          kind: 'typing',
          prompt: 'Una lista de verbos.',
          text: 'jala halla daña salga falla',
          targetWpm: 14,
          minAccuracy: 0.9,
          explain:
            '"Jala" y "halla" llevan la j y la h, las dos teclas del índice derecho: el dedo va y vuelve entre su relieve y la columna del centro. En "salga" pasa lo mismo con la g y el índice izquierdo.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase más larga.',
          text: 'da la lasaña salada a las hadas',
          targetWpm: 14,
          minAccuracy: 0.9,
          explain:
            'Treinta y una teclas seguidas, espacios incluidos. En los textos largos lo que cuenta es no perder la posición: si notas que un dedo se desvía, vuelve a tocar los relieves entre palabra y palabra.',
        },
        {
          kind: 'typing',
          prompt: 'El cierre: una lista de palabras de la fila base.',
          text: 'falda salsa lasaña hada daga alga gala alhaja faja saga sala',
          targetWpm: 15,
          minAccuracy: 0.9,
          explain:
            'Once palabras con solo diez teclas. Si llegaste aquí sin mirar las manos, tus dedos ya saben dónde vive cada letra de la fila base, y desde ahí se alcanza todo lo demás.',
        },
      ],
    },
  ],
};

const filaSuperior: World = {
  id: 'fila-superior',
  title: 'Fila superior',
  description: 'Las teclas de arriba, de la E a la P: con ellas llegan las vocales que faltaban y las primeras frases.',
  levels: [
    {
      id: 'e-i-r-u',
      title: 'E, I, R y U',
      lesson: `### Subir y volver

La fila de arriba se alcanza estirando cada dedo un poco hacia adelante, sin mover la mano. Empezamos por cuatro de las teclas que más se usan en español:

- [[E]]: medio izquierdo, que sube desde la D.
- [[R]]: índice izquierdo, desde la F.
- [[U]]: índice derecho, desde la J.
- [[I]]: medio derecho, desde la K.

El dedo sube, pulsa y **vuelve a la fila base**. Si se queda arriba, la tecla siguiente sale corrida. Con la E, la I y la U ya tienes cuatro vocales; la O llega en el próximo nivel.

Con estas teclas aparecen palabras como \`seda\`, \`rueda\`, \`fresa\` o \`jefe\`.

> Si un dedo duda, vuelve a la fila base y toca los relieves. Es mejor una pausa corta que una tecla equivocada.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Cada tecla nueva entre dos pulsaciones de su tecla base.',
          text: 'ded kik ded kik frf juj frf juj',
          targetWpm: 12,
          minAccuracy: 0.93,
          explain:
            'El dedo sale de su tecla base, pulsa la nueva y vuelve: ded, kik, frf, juj. Es la forma clásica de aprender una tecla, porque entrena la ida y la vuelta a la vez.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué dedo pulsa la E?',
          options: ['Medio izquierdo', 'Índice izquierdo', 'Anular izquierdo', 'Medio derecho'],
          answer: 0,
          explain:
            'La E queda sobre la D, que es del medio izquierdo. Cada dedo cubre una columna, un poco inclinada: la de su tecla base y las que quedan arriba y abajo.',
        },
        {
          kind: 'typing',
          prompt: 'Palabras con las teclas nuevas.',
          text: 'ser sed red seda rueda risa',
          targetWpm: 14,
          minAccuracy: 0.93,
          explain:
            '"Rueda" encadena r, u y e: tres teclas de arriba seguidas, repartidas entre las dos manos. Cuando las tres salen sin volver a mirar, la fila superior empieza a ser tuya.',
        },
        {
          kind: 'typing',
          prompt: 'Con dobles letras.',
          text: 'la fresa el jefe la sierra',
          targetWpm: 15,
          minAccuracy: 0.93,
          explain:
            'En la rr de "sierra" el índice izquierdo pulsa la R dos veces sin bajar a la F entre medio. En "jefe", en cambio, la j y la f son de manos distintas: una de cada lado.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase.',
          text: 'ir a la feria a las seis',
          targetWpm: 16,
          minAccuracy: 0.93,
          explain:
            '"Seis" alterna mano izquierda, izquierda, derecha, izquierda. Las palabras que reparten letras entre las dos manos son más fáciles de tipear rápido que las que cargan todo en una.',
        },
        {
          kind: 'typing',
          prompt: 'Otra frase, un poco más larga.',
          text: 'el aire de la sierra da sed',
          targetWpm: 16,
          minAccuracy: 0.93,
          explain:
            'Fíjate en "aire": a, i, r, e salen de cuatro dedos distintos. Cuando cada letra tiene su dedo, nadie se pisa con nadie y el ritmo fluye.',
        },
      ],
    },
    {
      id: 't-y-o-p-q-w',
      title: 'T, Y, O, P, Q y W',
      lesson: `### El resto de la fila superior

Los índices se estiran en diagonal hacia el centro, como hacían con la G y la H:

- [[T]]: índice izquierdo. [[Y]]: índice derecho.

Las teclas de los costados son de los dedos de afuera:

- [[W]]: anular izquierdo, sobre la S. [[O]]: anular derecho, sobre la L.
- [[Q]]: meñique izquierdo, sobre la A. [[P]]: meñique derecho, sobre la Ñ.

Con la O ya tienes las cinco vocales. La Q casi siempre va seguida de U (\`que\`, \`queso\`, \`parque\`), y la W aparece en palabras prestadas como \`wifi\` o \`kiwi\`.

> Los meñiques se cansan antes que los demás dedos. Si sientes la mano tensa, para un momento, sacúdela y vuelve. Cinco minutos bien hechos valen más que veinte apretados.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Índices en diagonal, anulares hacia arriba.',
          text: 'ftf jyj ftf jyj sws lol sws lol',
          targetWpm: 12,
          minAccuracy: 0.93,
          explain:
            'La T y la Y quedan en diagonal: el índice se estira hacia arriba y hacia el centro. La W y la O son de los anulares, que suben desde la S y la L.',
        },
        {
          kind: 'typing',
          prompt: 'Los meñiques suben, y salen palabras cortas.',
          text: 'aqa ñpñ aqa ñpñ yo ya hoy ley rey',
          targetWpm: 13,
          minAccuracy: 0.93,
          explain:
            'La Q y la P son de los meñiques, los dedos más cortos: les cuesta llegar. Si la mano entera sube para alcanzarlas, intenta que solo se estire el dedo y que los índices sigan cerca de su relieve.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué dedo pulsa la P?',
          options: ['Meñique derecho', 'Anular derecho', 'Índice derecho', 'Meñique izquierdo'],
          answer: 0,
          explain:
            'La P está sobre la Ñ, en la columna del meñique derecho. Ese meñique también se ocupa de todo lo que queda a su derecha: la tilde, el Enter y varios signos.',
        },
        {
          kind: 'typing',
          prompt: 'Palabras con la O.',
          text: 'todo papa sopa ropa otro tuyo',
          targetWpm: 15,
          minAccuracy: 0.93,
          explain:
            '"Sopa" y "ropa" solo cambian la primera letra. Las palabras parecidas son una trampa típica: los dedos tienden a repetir la que acaban de escribir.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con Q.',
          text: 'yo quiero queso y sopa de papa',
          targetWpm: 16,
          minAccuracy: 0.93,
          explain:
            'Q y U van casi siempre juntas en español. El meñique izquierdo pulsa la Q mientras el índice derecho ya espera en la U: un movimiento de las dos manos que pronto sale como uno solo.',
        },
        {
          kind: 'typing',
          prompt: 'Con la W de las palabras prestadas.',
          text: 'hoy quiero kiwi y papaya',
          targetWpm: 16,
          minAccuracy: 0.93,
          explain:
            'La W es de las teclas menos usadas en español, y por eso de las que más se buscan con la vista. En "kiwi", el anular izquierdo sube desde la S, pulsa y vuelve.',
        },
      ],
    },
    {
      id: 'frases-fila-superior',
      title: 'Frases con dos filas',
      lesson: `### Palabras enteras

Ya tienes dos filas completas: la base y la de arriba. Con ellas se escribe buena parte del español, aunque todavía sin la n, la m ni la c, que llegan en el próximo mundo.

Ahora el reto cambia: no se trata de encontrar cada tecla sino de **encadenarlas**. Las sílabas que se repiten mucho (\`que\`, \`de\`, \`la\`, \`es\`, \`ar\`) empiezan a salir como un solo movimiento. Para que pase, tipea a un ritmo parejo, sin acelerones en las palabras fáciles ni frenazos en las difíciles.

- Mira una o dos letras más adelante de la que estás tipeando.
- Si una palabra te cuesta, no aceleres después para recuperar el tiempo.

> Un ritmo parejo, como el tictac de un reloj, es lo que separa a quien tipea rápido de quien tipea a tirones.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Una frase de todos los días.',
          text: 'salgo a pasear al perro',
          targetWpm: 17,
          minAccuracy: 0.93,
          explain:
            '"Pasear" lleva tres teclas de arriba (p, e, r) y tres de la fila base. Cambiar de fila sin mirar es la habilidad nueva de este nivel.',
        },
        {
          kind: 'typing',
          prompt: 'Otra frase.',
          text: 'quiero ir a la playa',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'En "playa" la y llega entre dos a: índice derecho estirado entre dos pulsaciones del meñique izquierdo. Una mano descansa mientras la otra trabaja.',
        },
        {
          kind: 'typing',
          prompt: 'Frase con la T y la G.',
          text: 'a ella le gusta la fruta',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'La g y la t son del índice izquierdo, una en la fila base y otra arriba. En "gusta" el mismo dedo hace las dos, con la u y la s de por medio para darle tiempo.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué conviene más mientras aprendes?',
          options: [
            'Un ritmo parejo, aunque sea lento',
            'Ir lo más rápido posible y aceptar los errores',
            'Acelerar en las palabras fáciles para ganar tiempo',
            'Tipear con dos dedos hasta tener más práctica',
          ],
          answer: 0,
          explain:
            'El ritmo parejo deja que cada dedo llegue a su tecla con tiempo. Los acelerones traen errores, y cada error cuesta más que el tiempo que ahorraste. La velocidad sube sola cuando el ritmo es estable.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con muchas P.',
          text: 'pela las papas y pide otra sopa',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'Cinco p en una frase: el meñique derecho sube y baja de la Ñ cada vez. Si termina cansado, es señal de que está trabajando bien, no de que lo haces mal.',
        },
        {
          kind: 'typing',
          prompt: 'Otra frase de paseo.',
          text: 'hoy salgo de paseo por la tarde',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'Las palabras cortas y frecuentes (de, por, la) son las que antes salen solas. Pronto vas a notar que las tipeas sin pensar letra por letra.',
        },
        {
          kind: 'typing',
          prompt: 'La última frase del nivel.',
          text: 'sigue la ruta hasta el lago',
          targetWpm: 20,
          minAccuracy: 0.93,
          explain:
            'Veinte palabras por minuto es más o menos la velocidad de alguien que escribe a mano rápido. Si llegaste, ya tipeas como se escribe en un cuaderno, y sin mirar.',
        },
      ],
    },
    {
      id: 'jefe-fila-superior',
      title: 'Jefe: dos filas',
      boss: true,
      lesson: `### Repaso de la fila superior

Este jefe junta las dos filas que ya dominas: teclas sueltas para calentar y frases cada vez más largas para terminar.

Revisa estas tres cosas antes de cada ejercicio:

- Los índices sobre los relieves de la F y la J.
- La vista en el texto, no en las manos.
- Los hombros sueltos y las muñecas en el aire.

En las frases largas, el cansancio aparece hacia el final, y con él los errores. Si notas que fallas más, **baja el ritmo** en lugar de forzar: la precisión mínima pesa tanto como la velocidad.

> Cuando termines, compara tu precisión con la del primer mundo. Si subió, vas por buen camino aunque la velocidad todavía no se note.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Calienta con cada tecla de arriba entre dos de la base.',
          text: 'ded kik frf juj ftf jyj lol sws aqa ñpñ',
          targetWpm: 14,
          minAccuracy: 0.93,
          explain:
            'Diez teclas de la fila superior, cada una con su dedo. Si alguna te hizo dudar, esa es la que conviene practicar sola unos minutos mañana.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué dedo pulsa la Y?',
          options: ['Índice derecho', 'Índice izquierdo', 'Medio derecho', 'Meñique derecho'],
          answer: 0,
          explain:
            'La Y queda a la izquierda de la U y la pulsa el índice derecho, estirándose hacia el centro. La T, su vecina, es del índice izquierdo: entre las dos pasa la línea que divide el trabajo de cada mano.',
        },
        {
          kind: 'typing',
          prompt: 'Algunas de las palabras más frecuentes del español.',
          text: 'que de la el es del los por para',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'Estas palabras aparecen en casi cada frase. Practicarlas sueltas hace que en un texto salgan sin pensar, y eso libera la cabeza para las palabras difíciles.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase de playa.',
          text: 'el perro de la playa salta las olas',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            '"Salta" y "las" repiten s, a y l en otro orden. Los dedos no memorizan palabras sino recorridos, y por eso conviene variar los textos en vez de repetir siempre el mismo.',
        },
        {
          kind: 'typing',
          prompt: 'Un pedido completo.',
          text: 'quiero sopa de papa y pollo asado',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'En "pollo", la o y la l son del anular derecho: cuatro pulsaciones seguidas del mismo dedo, entre la fila de arriba y la base. Cuesta, y por eso aparece en el jefe.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase más larga.',
          text: 'a ella le gusta salir a pasear por la sierra',
          targetWpm: 20,
          minAccuracy: 0.93,
          explain:
            'Cuarenta y cuatro caracteres sin parar. Si el ritmo se te cayó hacia el final, no es falta de dedos sino de aire: suelta los hombros antes del próximo ejercicio.',
        },
        {
          kind: 'input',
          prompt: '¿Qué letra queda justo encima de la D?',
          answers: ['e', 'la e'],
          explain:
            'Cada dedo sube por su columna: el medio izquierdo pasa de la D a la E. Encima de la K, en la columna del medio derecho, está la I.',
        },
        {
          kind: 'typing',
          prompt: 'Una invitación.',
          text: 'la fiesta es hoy a las seis de la tarde',
          targetWpm: 20,
          minAccuracy: 0.93,
          explain:
            '"Fiesta" usa cinco dedos distintos en seis letras. Las palabras así salen rápido porque nunca un dedo tiene que hacer dos cosas seguidas.',
        },
        {
          kind: 'typing',
          prompt: 'El cierre: una frase larga con las dos filas.',
          text: 'hoy salgo a pasear al perro por la playa y luego le doy agua',
          targetWpm: 20,
          minAccuracy: 0.93,
          explain:
            'Sesenta caracteres con todas las teclas de las dos filas. En el próximo mundo llega la fila de abajo, y con ella la n, la m y la c: casi cualquier palabra del español.',
        },
      ],
    },
  ],
};

const filaInferiorYMayusculas: World = {
  id: 'fila-inferior-y-mayusculas',
  title: 'Fila inferior y mayúsculas',
  description: 'De la Z a la M, coma, punto y guion, y las mayúsculas con Shift en la mano contraria.',
  levels: [
    {
      id: 'fila-inferior',
      title: 'La fila inferior',
      lesson: `### Bajar y volver

La fila de abajo se alcanza doblando un poco los dedos hacia la palma, otra vez sin mover la mano:

- [[C]]: medio izquierdo, bajo la D.
- [[V]] y [[B]]: índice izquierdo. La B queda en diagonal, hacia el centro.
- [[N]] y [[M]]: índice derecho. La N queda en diagonal, hacia el centro.
- [[Z]]: meñique izquierdo. [[X]]: anular izquierdo.

Con la N y la M se abre medio idioma: \`mano\`, \`cama\`, \`nube\`, \`verano\`, \`comida\`. Ojo con la B y la N: están juntas, pero cada una es de una mano distinta. Pulsar la B con el índice derecho es un error muy común.

> Al bajar, el dedo se encoge; no es la mano la que baja. Si sientes que toda la mano se desliza hacia ti, vuelve a apoyar los índices en los relieves.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Cada tecla de abajo entre dos pulsaciones de su tecla base.',
          text: 'fvf jmj fvf jmj dcd jnj fbf jnj',
          targetWpm: 13,
          minAccuracy: 0.93,
          explain:
            'El mismo método que con la fila de arriba: salir, pulsar y volver. Para la B y la N el índice baja en diagonal hacia el centro, como subía hacia la T y la Y.',
        },
        {
          kind: 'choice',
          prompt: '¿Con qué dedo se pulsa la B?',
          options: ['Índice izquierdo', 'Índice derecho', 'Medio izquierdo', 'Pulgar'],
          answer: 0,
          explain:
            'La B queda a la izquierda de la N y es del índice izquierdo, que se estira hacia el centro como hacía con la G y la T. Mucha gente la pulsa con el derecho por costumbre: si te pasa, ve más lento en las palabras que la llevan.',
        },
        {
          kind: 'typing',
          prompt: 'Palabras con la fila de abajo.',
          text: 'mano cama nube boca mesa',
          targetWpm: 16,
          minAccuracy: 0.93,
          explain:
            'Con cinco teclas nuevas ya salen palabras de todos los días. "Mano" lleva la m y la n, las dos del índice derecho: la m justo debajo de la J y la n en diagonal, hacia el centro.',
        },
        {
          kind: 'typing',
          prompt: 'Los extremos: Z y X.',
          text: 'aza sxs zapato examen taxi luz',
          targetWpm: 15,
          minAccuracy: 0.93,
          explain:
            'La Z es del meñique izquierdo y la X del anular izquierdo. Son de las letras menos frecuentes, y por eso las que más tardan en salir sin mirar: no te preocupes si aquí fuiste más lento.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase de campo.',
          text: 'una vaca come pasto en el campo',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'Por fin una frase sin restricciones de letras. Fíjate en la c de "vaca", "come" y "campo": el medio izquierdo baja desde la D, pulsa y vuelve.',
        },
        {
          kind: 'typing',
          prompt: 'Otra frase.',
          text: 'el verano trae buena comida',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'La v y la b, vecinas en el teclado y en el sonido, son del mismo dedo: el índice izquierdo. Tipear sin mirar también ayuda con la ortografía, porque cada palabra se graba como un recorrido.',
        },
        {
          kind: 'typing',
          prompt: 'La última del nivel.',
          text: 'cada noche miro la luna',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'Ya usas tres filas enteras. Lo que falta son signos, números y mayúsculas: el resto del curso trata de eso.',
        },
      ],
    },
    {
      id: 'coma-punto-guion',
      title: 'Coma, punto y guion',
      lesson: `### Los signos de la fila inferior

A la derecha de la M siguen tres signos, cada uno de un dedo:

- [[,]] (coma): medio derecho, bajo la K.
- [[.]] (punto): anular derecho, bajo la L.
- [[-]] (guion): meñique derecho, bajo la Ñ.

Después de la coma y del punto va un espacio, como en un texto escrito a mano. El guion, en cambio, va pegado a las palabras que une: \`la frontera chileno-argentina\`, \`el vuelo Lima-Bogotá\`.

Los signos frenan al principio porque cortan el ritmo de las palabras. Trátalos como una letra más: el dedo baja, pulsa y vuelve, sin una pausa extra.

> Fuera de este juego, una coma puede cambiar el sentido de una frase. Tipear bien los signos es parte de escribir bien, no un detalle.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Cada signo entre dos pulsaciones de su tecla base.',
          text: 'k,k l.l ñ-ñ k,k l.l ñ-ñ',
          targetWpm: 12,
          minAccuracy: 0.93,
          explain:
            'La coma es del medio derecho, el punto del anular y el guion del meñique: cada uno, bajo su tecla de la fila base. Es la misma lógica de columnas de todo el teclado.',
        },
        {
          kind: 'typing',
          prompt: 'Una lista con comas.',
          text: 'pan, queso, aceitunas y vino.',
          targetWpm: 16,
          minAccuracy: 0.93,
          explain:
            'La coma va pegada a la palabra de antes y el espacio después. Antes de la "y" final no hay coma: en español la enumeración se cierra con "y" sola.',
        },
        {
          kind: 'choice',
          prompt: '¿Con qué dedo se pulsa el punto?',
          options: ['Anular derecho', 'Medio derecho', 'Meñique derecho', 'Índice derecho'],
          answer: 0,
          explain:
            'El punto está bajo la L, en la columna del anular derecho. La coma, a su izquierda, es del medio, y el guion, a su derecha, del meñique.',
        },
        {
          kind: 'typing',
          prompt: 'A contar.',
          text: 'uno, dos, tres, cuatro y cinco.',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'Coma, espacio, palabra: el patrón se repite y los dedos lo aprenden enseguida. Lo difícil es el final, donde la coma cambia por una "y" y la frase se cierra con punto.',
        },
        {
          kind: 'typing',
          prompt: 'Con un guion entre dos palabras.',
          text: 'la frontera chileno-argentina es muy larga.',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'El guion une las dos palabras sin espacios. Es la misma tecla que, con Shift, da el guion bajo, muy usado en programación: lo vas a ver en el último mundo.',
        },
        {
          kind: 'typing',
          prompt: 'Una lista de compras.',
          text: 'compra pan, leche, huevos y fruta.',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'En "leche" y "huevos" aparecen la c y la v, dos teclas de abajo de la mano izquierda. Bajar con la izquierda y poner la coma con la derecha es un buen ejercicio de coordinación.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con coma en el medio.',
          text: 'el tren sale temprano, a la hora de siempre.',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'La coma marca una pausa al leer, pero al tipear no hace falta detenerse: es una tecla más. Si tu ritmo se cortó en la coma, intenta la próxima vez seguir de largo.',
        },
      ],
    },
    {
      id: 'mayusculas',
      title: 'Mayúsculas con Shift',
      lesson: `### La mano contraria

Para una mayúscula se mantiene pulsado [[Shift]] y se pulsa la letra. La regla de oro: **Shift con la mano contraria** a la de la letra.

- \`A\`, \`S\`, \`T\`, \`B\` son de la mano izquierda: Shift derecho, con el meñique derecho.
- \`J\`, \`L\`, \`M\`, \`P\` son de la mano derecha: Shift izquierdo, con el meñique izquierdo.

Así una mano sostiene Shift y la otra queda libre para pulsar la letra sin retorcerse. El teclado de la pantalla te enciende el Shift que corresponde.

El orden importa: primero baja Shift, después la letra, y suelta Shift enseguida. Si lo sueltas tarde, la letra siguiente también sale en mayúscula.

La tecla Mayús (Bloq Mayús) no sirve para una sola letra: es para escribir varias palabras seguidas en mayúsculas.

> Las mayúsculas cuestan más que las minúsculas. Cuenta con eso y baja apenas el ritmo en la letra que la lleva.`,
      exercises: [
        {
          kind: 'choice',
          prompt: 'Vas a escribir una L mayúscula. ¿Qué Shift usas?',
          options: [
            'El izquierdo, con el meñique izquierdo',
            'El derecho, con el meñique derecho',
            'Cualquiera, da lo mismo',
            'Ninguno: activo Bloq Mayús',
          ],
          answer: 0,
          explain:
            'La L es de la mano derecha (anular), así que Shift va con la izquierda. Con el Shift derecho, el meñique y el anular de la misma mano tendrían que trabajar a la vez, y la mano se tuerce.',
        },
        {
          kind: 'typing',
          prompt: 'Nombres propios: fíjate qué Shift se enciende en cada uno.',
          text: 'Ana Luis Pedro Marta Juan Elena',
          targetWpm: 15,
          minAccuracy: 0.93,
          explain:
            'A y E son de la mano izquierda: Shift derecho. L, P, M y J son de la derecha: Shift izquierdo. Alternar el Shift según la letra parece raro al principio y después sale solo.',
        },
        {
          kind: 'typing',
          prompt: 'Capitales de América.',
          text: 'Lima, Quito, Caracas y Santiago.',
          targetWpm: 17,
          minAccuracy: 0.93,
          explain:
            'La Q, la C y la S son de la mano izquierda: Shift derecho. La L, de la derecha: Shift izquierdo. Cuatro mayúsculas, tres con un Shift y una con el otro.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con nombre y lugar.',
          text: 'Ana vive en Buenos Aires.',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'Las tres mayúsculas (A, B, A) son de la mano izquierda, así que las tres llevan Shift derecho. Fíjate en soltarlo enseguida: "BUenos" es el error típico de un Shift que se queda pulsado.',
        },
        {
          kind: 'typing',
          prompt: 'Un viaje.',
          text: 'Pablo y Laura viajan a Costa Rica en mayo.',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'Los meses van en minúscula en español: "mayo", no "Mayo". Al tipear sin mirar, conviene saber de antemano qué palabras llevan mayúscula para no dudar a mitad de camino.',
        },
        {
          kind: 'typing',
          prompt: 'Dos oraciones: mayúscula después del punto.',
          text: 'Hoy es lunes. Mañana empieza el curso.',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'Después del punto, espacio y mayúscula. La H es de la mano derecha y la M también: las dos con Shift izquierdo. Los días de la semana, como los meses, van en minúscula.',
        },
        {
          kind: 'input',
          prompt: 'Vas a escribir "Quito". La Q es del meñique izquierdo. ¿Qué Shift usas: el izquierdo o el derecho?',
          answers: ['derecho', 'el derecho', 'shift derecho', 'el shift derecho'],
          explain:
            'La Q es de la mano izquierda, así que Shift va con la derecha. Si usaras el izquierdo, el mismo meñique tendría que sostener Shift y pulsar la Q a la vez.',
        },
      ],
    },
    {
      id: 'jefe-fila-inferior',
      title: 'Jefe: todo el alfabeto',
      boss: true,
      lesson: `### Todas las letras

Con la fila inferior y Shift ya tienes el alfabeto completo, las mayúsculas, la coma, el punto y el guion. Faltan los números, las tildes y los signos de pregunta, que llegan en el próximo mundo; por eso estos textos no llevan tildes.

El jefe mezcla todo: teclas sueltas para calentar, nombres propios, frases con comas y un párrafo corto para terminar. En los textos largos:

- Mantén el mismo ritmo de la primera palabra a la última.
- En cada mayúscula, Shift con la mano contraria.
- Después de la coma y del punto, un espacio.

> Si la precisión baja del 93 %, no es falta de talento: es velocidad de más. Baja un cambio y vuelve a intentarlo.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Calienta con la fila de abajo.',
          text: 'fvf jmj dcd jnj fbf aza sxs k,k l.l ñ-ñ',
          targetWpm: 15,
          minAccuracy: 0.93,
          explain:
            'Toda la fila inferior, de la Z al guion, con cada tecla entre dos de la base. Si alguna salió dudosa, practícala sola antes de las frases.',
        },
        {
          kind: 'typing',
          prompt: 'Animales.',
          text: 'zorro, ballena, cebra y caballo.',
          targetWpm: 18,
          minAccuracy: 0.93,
          explain:
            'La z, la b y la c, tres teclas de abajo de la mano izquierda, en cuatro palabras. La mano derecha descansa en la coma y el punto.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué dedo pulsa la C?',
          options: ['Medio izquierdo', 'Índice izquierdo', 'Anular izquierdo', 'Índice derecho'],
          answer: 0,
          explain:
            'La C está bajo la D, en la columna del medio izquierdo: E arriba, D en la base, C abajo. Cada dedo recorre su columna y siempre vuelve a la base.',
        },
        {
          kind: 'typing',
          prompt: 'Nombres y una ciudad.',
          text: 'Carmen y Diego viven en Montevideo.',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'C y D son de la mano izquierda (Shift derecho) y M de la derecha (Shift izquierdo). Tres mayúsculas, dos Shift distintos.',
        },
        {
          kind: 'typing',
          prompt: 'Con un guion entre dos ciudades.',
          text: 'El vuelo Lima-Quito sale temprano.',
          targetWpm: 19,
          minAccuracy: 0.93,
          explain:
            'Justo después del guion viene una mayúscula: el meñique derecho pulsa el guion y enseguida el Shift derecho, porque la Q es de la izquierda. Un cambio rápido para el mismo dedo.',
        },
        {
          kind: 'choice',
          prompt: '¿Cuándo conviene usar Bloq Mayús?',
          options: [
            'Para escribir varias palabras seguidas en mayúsculas',
            'Para la mayúscula al principio de cada oración',
            'Para los nombres propios',
            'Nunca: el teclado latinoamericano no lo tiene',
          ],
          answer: 0,
          explain:
            'Bloq Mayús deja fijas las mayúsculas hasta que lo vuelves a pulsar: sirve para una sigla larga o un título en mayúsculas. Para una sola letra son dos teclas de más (activarlo y apagarlo) y un riesgo de seguir en mayúsculas sin querer.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con la X mayúscula.',
          text: 'Ximena llega el lunes y Bruno, el martes.',
          targetWpm: 20,
          minAccuracy: 0.93,
          explain:
            'La coma después de "Bruno" reemplaza al verbo que no se repite ("llega"). Tipear con atención también es leer con atención: los signos dicen cosas.',
        },
        {
          kind: 'typing',
          prompt: 'Una compra para la cena.',
          text: 'Valentina compra pan, queso y miel para la cena.',
          targetWpm: 21,
          minAccuracy: 0.93,
          explain:
            'Casi cincuenta caracteres con letras de las tres filas. Ya no hay una fila "fácil": los dedos van y vuelven sin pensar en dónde están.',
        },
        {
          kind: 'typing',
          prompt: 'El cierre: un párrafo corto.',
          text: 'El domingo salimos temprano hacia el lago. Llevamos pan, queso, fruta y agua. Mateo y Lucas armaron la carpa, y Camila hizo una fogata chica junto a la orilla.',
          targetWpm: 22,
          minAccuracy: 0.93,
          explain:
            'Un párrafo de verdad, con tres oraciones, mayúsculas y comas. Lo único que falta para escribir cualquier texto en español son las tildes, los números y los signos: eso es el próximo mundo.',
        },
      ],
    },
  ],
};

const numerosTildesYSignos: World = {
  id: 'numeros-tildes-y-signos',
  title: 'Números, tildes y signos',
  description: 'La fila de los números, la tilde con su tecla muerta, la ü, los signos de apertura y textos completos.',
  levels: [
    {
      id: 'numeros',
      title: 'La fila de los números',
      lesson: `### La fila más lejana

Los números están en la fila de arriba de todo, y cada dedo sigue su columna, ahora estirándose el doble:

- [[1]] meñique izquierdo, [[2]] anular, [[3]] medio, [[4]] y [[5]] índice izquierdo.
- [[6]] y [[7]] índice derecho, [[8]] medio, [[9]] anular, [[0]] meñique derecho.

Es la fila más difícil de tipear sin mirar, porque los dedos se alejan mucho de su relieve. El truco es pensar en el camino desde la fila base: el 3 está dos pisos arriba de la D, y el 8, dos pisos arriba de la K.

Con las cifras, ve dígito por dígito y sin apuro: un número equivocado no se nota a simple vista, y en una fecha, un teléfono o un precio es el peor error posible.

> Si tu teclado tiene teclado numérico a la derecha, sirve para cifras largas. Pero aprende esta fila: es la que está en todos los teclados, incluidos los de los portátiles.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Cada número con el dedo de su columna, volviendo a la fila base.',
          text: 'a1a s2s d3d f4f f5f j6j j7j k8k l9l ñ0ñ',
          targetWpm: 14,
          minAccuracy: 0.94,
          explain:
            'Cada dedo sube dos filas por su columna y vuelve. El índice izquierdo tiene dos números (4 y 5) y el derecho otros dos (6 y 7), igual que en las filas de letras.',
        },
        {
          kind: 'choice',
          prompt: '¿Qué dedo pulsa el 7?',
          options: ['Índice derecho', 'Índice izquierdo', 'Medio derecho', 'Anular derecho'],
          answer: 0,
          explain:
            'El 7 queda sobre la U y la J: es del índice derecho, igual que el 6. El índice izquierdo se encarga del 4 y del 5, y el medio derecho, del 8.',
        },
        {
          kind: 'typing',
          prompt: 'Las decenas.',
          text: '10 20 30 40 50 60 70 80 90 100',
          targetWpm: 16,
          minAccuracy: 0.94,
          explain:
            'El 0 se repite en cada número: el meñique derecho trabaja en todos. Las cifras redondas son un buen primer paso porque solo cambia el primer dígito.',
        },
        {
          kind: 'typing',
          prompt: 'Números dentro de una frase.',
          text: 'Tengo 28 años y mi hermana, 31.',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            'El 2 y el 8 son de manos distintas (anular izquierdo y medio derecho), y el 3 y el 1, de la misma (medio y meñique izquierdos). Las cifras también tienen recorridos fáciles y difíciles.',
        },
        {
          kind: 'typing',
          prompt: 'Una lista de compras con cantidades.',
          text: 'Compra 6 huevos, 2 litros de leche y 1 kilo de pan.',
          targetWpm: 19,
          minAccuracy: 0.94,
          explain:
            'Pasar de letra a número y de vuelta es lo que más frena en un texto real. Si el ritmo se cayó en cada cifra, es normal: la fila de los números es la última en automatizarse.',
        },
        {
          kind: 'typing',
          prompt: 'Horarios.',
          text: 'El tren sale a las 7 y 45 y llega a las 10 y 15.',
          targetWpm: 19,
          minAccuracy: 0.94,
          explain:
            'En una hora, un dígito equivocado manda a alguien a la estación a la hora que no es. Por eso la meta de precisión sube en este mundo: con los números, la exactitud importa más que nunca.',
        },
        {
          kind: 'typing',
          prompt: 'Una fecha completa.',
          text: 'El 25 de mayo de 2026 fue lunes.',
          targetWpm: 19,
          minAccuracy: 0.94,
          explain:
            'En "2026" el 2 y el 0 quedan lejos uno del otro: anular izquierdo y meñique derecho, y el 6 lo pone el índice derecho. Los años son cifras que tipearás mil veces: vale la pena que salgan sin mirar.',
        },
      ],
    },
    {
      id: 'tildes',
      title: 'Tildes, ü y ñ',
      lesson: `### La tecla muerta

En el teclado latinoamericano la tilde tiene su propia tecla, [[´]], a la derecha de la P. Es una **tecla muerta**: al pulsarla no aparece nada; la tilde espera a la vocal siguiente y se monta sobre ella.

- \`á\`: primero [[´]], después [[a]].
- \`É\`: primero [[´]], después Shift + [[e]].
- \`ü\`: Shift + [[´]] (que da la diéresis) y después [[u]]. Se usa en \`pingüino\` o \`vergüenza\`.

La tecla de la tilde es del meñique derecho, como la P y la Ñ. La secuencia tiene dos tiempos, tilde y vocal, sin pausa entre medio, como si fuera una sola letra. La ñ, en cambio, tiene su propia tecla en la fila base: no necesita nada más.

> Las palabras con tilde más frecuentes (\`está\`, \`más\`, \`qué\`, \`también\`) vale la pena repetirlas hasta que salgan sin pensar.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Las cinco vocales con tilde: la tecla de la tilde y después la vocal.',
          text: 'á é í ó ú á é í ó ú',
          targetWpm: 10,
          minAccuracy: 0.94,
          hint: 'La tilde está a la derecha de la P. Se pulsa sola y no aparece nada hasta la vocal.',
          explain:
            'Cada vocal con tilde son dos teclas: la tilde y la vocal. Por eso la meta es más baja que en los otros ejercicios: en realidad estás pulsando casi el doble de teclas por carácter.',
        },
        {
          kind: 'typing',
          prompt: 'Palabras frecuentes con tilde.',
          text: 'más café está aquí también',
          targetWpm: 16,
          minAccuracy: 0.94,
          explain:
            'La tilde la pone siempre el meñique derecho. En "más", "café", "está" y "también" la vocal es de la mano izquierda y las manos se turnan; en "aquí", la i es de la derecha y la misma mano hace las dos teclas.',
        },
        {
          kind: 'choice',
          prompt: '¿Cómo se escribe la é?',
          options: [
            'Primero la tecla de la tilde, después la e',
            'Primero la e, después la tecla de la tilde',
            'Shift + e',
            'AltGr + e',
          ],
          answer: 0,
          explain:
            'La tilde es una tecla muerta: se pulsa antes que la vocal y queda esperando. Al revés no funciona: la e sale sola, sin tilde, y la tilde queda esperando a la letra siguiente.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con tildes.',
          text: 'El camión llegó tarde, pero el café estaba rico.',
          targetWpm: 20,
          minAccuracy: 0.95,
          explain:
            'Tres tildes en una frase: camión, llegó, café. Si la tilde salió suelta o sobre otra letra, es que entre la tilde y la vocal se coló otra tecla: la tilde tiene que ir justo antes de la vocal.',
        },
        {
          kind: 'typing',
          prompt: 'Palabras con ü: Shift + tilde da la diéresis, y después la u.',
          text: 'pingüino, cigüeña, vergüenza, lingüística',
          targetWpm: 15,
          minAccuracy: 0.94,
          explain:
            'La diéresis (¨) está en la misma tecla que la tilde, con Shift. Va sobre la u en gue y gui cuando la u se pronuncia: pingüino, no "pinguino". "Lingüística" tiene las dos: diéresis y tilde.',
        },
        {
          kind: 'typing',
          prompt: 'Mayúsculas con tilde: la tilde y después Shift con la vocal.',
          text: 'Ángel y Óscar están en el jardín.',
          targetWpm: 18,
          minAccuracy: 0.95,
          explain:
            'La tilde va sin Shift; el Shift, con la vocal. Si pulsas Shift sobre la tecla de la tilde, sale la diéresis: Ängel. Las mayúsculas llevan tilde igual que las minúsculas.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con ñ y tildes.',
          text: 'El niño pequeño soñó con una montaña de caña de azúcar.',
          targetWpm: 20,
          minAccuracy: 0.95,
          explain:
            'La ñ va directo, sin tecla muerta: es una letra propia, en la fila base. Lo difícil aquí son "soñó", con ñ y tilde seguidas, y "azúcar", donde la tilde cae en la u.',
        },
      ],
    },
    {
      id: 'signos',
      title: 'Preguntas, exclamaciones y otros signos',
      lesson: `### Signos de apertura y cierre

El español abre las preguntas y las exclamaciones, no solo las cierra. En el teclado latinoamericano:

- [[¿]]: tecla propia, a la derecha del apóstrofo ('). Con Shift da [[¡]].
- [[?]]: Shift + la tecla del apóstrofo, a la derecha del 0.
- [[!]]: Shift + [[1]].

¿, ¡ y ? son del meñique derecho, con Shift en el meñique izquierdo cuando hace falta. Para !, el meñique izquierdo pulsa el 1 y el Shift va con el meñique derecho.

Otros signos de todos los días:

- \`;\` es Shift + coma, y \`:\` es Shift + punto.
- Las comillas \`"\` son Shift + [[2]]; los paréntesis, Shift + [[8]] y Shift + [[9]].

> Piensa la frase entera antes de empezar: si es una pregunta, el ¿ va primero. Olvidarlo es el error más común al escribir en español con apuro.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Abrir y cerrar.',
          text: '¿qué? ¿cómo? ¡sí! ¡ya!',
          targetWpm: 12,
          minAccuracy: 0.94,
          explain:
            'El ¿ y el ? están en teclas vecinas del meñique derecho: el de apertura solo y el de cierre con Shift en otra tecla. El ¡ es Shift + ¿, y el ! está lejos, en el 1, del meñique izquierdo.',
        },
        {
          kind: 'choice',
          prompt: '¿Cómo se escribe el signo ¡ en este teclado?',
          options: ['Shift + ¿', 'Shift + 1', 'AltGr + 1', 'Tiene su propia tecla'],
          answer: 0,
          explain:
            'El ¡ comparte tecla con el ¿, a la derecha del apóstrofo: se escribe con Shift. Shift + 1 da el signo de cierre, !. Apertura y cierre viven en teclas distintas.',
        },
        {
          kind: 'typing',
          prompt: 'Un saludo con pregunta y exclamación.',
          text: '¿Cómo estás? ¡Qué bueno verte!',
          targetWpm: 18,
          minAccuracy: 0.95,
          explain:
            'Después del ¿ y del ¡, la primera letra va en mayúscula si empieza la oración. Son cuatro signos y dos mayúsculas en treinta caracteres: el meñique derecho casi no descansa.',
        },
        {
          kind: 'typing',
          prompt: 'Dos puntos antes de una lista.',
          text: 'Trae tres cosas: pan, queso y uvas.',
          targetWpm: 20,
          minAccuracy: 0.95,
          explain:
            'Los dos puntos son Shift + punto: anular derecho con Shift izquierdo. Después de ellos va un espacio y, en una lista, minúscula.',
        },
        {
          kind: 'typing',
          prompt: 'Una cita entre comillas.',
          text: 'Me dijo: "vuelvo en cinco minutos".',
          targetWpm: 19,
          minAccuracy: 0.95,
          explain:
            'Las comillas son Shift + 2 (anular izquierdo, con Shift derecho). En español, el punto que cierra la oración va después de las comillas de cierre, no antes.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con paréntesis.',
          text: 'El Amazonas (el río más caudaloso del mundo) cruza varios países.',
          targetWpm: 20,
          minAccuracy: 0.95,
          explain:
            'Los paréntesis son Shift + 8 y Shift + 9: medio y anular derechos, con Shift izquierdo. El de apertura va pegado a la palabra que sigue y el de cierre, a la que va antes.',
        },
        {
          kind: 'typing',
          prompt: 'Punto y coma, y una pregunta.',
          text: 'Llegué tarde; el tren no pasaba. ¿Me esperas mañana a las 9?',
          targetWpm: 21,
          minAccuracy: 0.95,
          explain:
            'El punto y coma (Shift + coma) separa dos oraciones muy relacionadas, con una pausa mayor que la coma. Fíjate en la pregunta final: ¿ al empezar, número y ? al cerrar.',
        },
      ],
    },
    {
      id: 'jefe-numeros-tildes',
      title: 'Jefe: el español completo',
      boss: true,
      lesson: `### Todo el español

Ya escribes cualquier texto en español: letras, mayúsculas, tildes, ñ, ü, números y signos. Este jefe lo pone a prueba con frases completas y un párrafo para terminar.

Lo difícil de un texto real no es ninguna tecla en particular sino los **cambios**: de minúscula a mayúscula, de letra a número, de palabra a signo. Cada cambio es una oportunidad de error, así que:

- Anticipa: mira un poco más adelante para ver venir la tilde o el número.
- No frenes del todo en lo difícil; baja apenas el ritmo y vuelve a subirlo.
- Si te equivocas, pulsa la tecla correcta y sigue. Detenerte a pensar en el error cuesta más que el error.

> Con estos textos ya puedes medirte de verdad. Anota tus PPM de hoy y compáralos después de dos semanas de práctica diaria.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Calienta con las teclas especiales del español.',
          text: 'ñandú, pingüino, acción, también, ¿por qué?',
          targetWpm: 17,
          minAccuracy: 0.95,
          explain:
            'Ñ, ü, tildes y signos de apertura en una sola línea: todo lo que un teclado en inglés no tiene. Si salió limpio, el resto del jefe es cuestión de ritmo.',
        },
        {
          kind: 'typing',
          prompt: 'Una fecha y una hora.',
          text: 'El 12 de octubre, a las 19:30, empieza la función.',
          targetWpm: 20,
          minAccuracy: 0.95,
          explain:
            'En "19:30" los dos puntos van pegados a los números. Es la forma habitual de escribir la hora en formato de 24 horas.',
        },
        {
          kind: 'choice',
          prompt: '¿Cómo se escribe la Ú, mayúscula y con tilde?',
          options: [
            'La tecla de la tilde y después Shift + u',
            'Shift + la tecla de la tilde y después u',
            'Shift + u y después la tecla de la tilde',
            'AltGr + u',
          ],
          answer: 0,
          explain:
            'La tilde primero, sin Shift; la mayúscula, en la vocal. Shift sobre la tecla de la tilde da otra cosa: la diéresis, la de la ü.',
        },
        {
          kind: 'typing',
          prompt: 'Una pregunta y una exclamación.',
          text: '¿Cuántos años tiene tu abuela? ¡Cumple 90 en junio!',
          targetWpm: 22,
          minAccuracy: 0.95,
          explain:
            'Las palabras interrogativas llevan tilde: cuántos, qué, cómo, dónde. "Cuántos" junta en una palabra la tilde y la mayúscula después del ¿.',
        },
        {
          kind: 'typing',
          prompt: 'Precios.',
          text: 'La entrada cuesta $3.500 y el estacionamiento, $1.200.',
          targetWpm: 20,
          minAccuracy: 0.95,
          explain:
            'El signo $ es Shift + 4. En buena parte de América Latina el punto separa los miles y la coma, los decimales; en otros países es al revés. Al tipear cifras de dinero, mira el formato del texto.',
        },
        {
          kind: 'typing',
          prompt: 'Una frase con varias tildes.',
          text: 'Según el pronóstico, mañana habrá lluvia por la tarde.',
          targetWpm: 23,
          minAccuracy: 0.95,
          explain:
            'Tres tildes en tres vocales distintas (ú, ó, á) y una ñ. Si ya no piensas en la tecla muerta, la tilde se volvió parte de la letra, que es justo la meta.',
        },
        {
          kind: 'input',
          prompt: 'Con Shift, ¿qué tecla da los dos puntos (:)?',
          answers: ['.', 'punto', 'el punto', 'la del punto', 'la tecla del punto'],
          explain:
            'Los dos puntos comparten tecla con el punto, y el punto y coma con la coma. Por eso : y ; son del anular y del medio derechos, con Shift en el meñique izquierdo.',
        },
        {
          kind: 'typing',
          prompt: 'Una cita con pregunta.',
          text: 'Él dijo: "¿Vienes el sábado?". Yo le respondí que sí.',
          targetWpm: 22,
          minAccuracy: 0.95,
          explain:
            '"Él" lleva tilde cuando es pronombre, para distinguirlo del artículo "el". La pregunta va entera dentro de las comillas, y el punto de la oración, fuera.',
        },
        {
          kind: 'typing',
          prompt: 'Una historia corta con fechas.',
          text: 'Mi abuela nació en 1948 en un pueblo de montaña. A los 20 años se mudó a la ciudad, aprendió a manejar un camión y nunca dejó de viajar.',
          targetWpm: 24,
          minAccuracy: 0.95,
          explain:
            'Más de ciento treinta caracteres con números, tildes y ñ. Los verbos en pasado (nació, mudó, aprendió, dejó) llevan tilde en la última sílaba: un patrón que los dedos aprenden rápido.',
        },
        {
          kind: 'typing',
          prompt: 'El cierre: un párrafo completo.',
          text: 'El mercado abre a las 7:00. Doña Inés vende café, pan dulce y empanadas; su hijo Martín cobra y da el vuelto. ¿El secreto? Llegar temprano, saludar a todos por su nombre y no subir los precios más de un 5 % al año.',
          targetWpm: 25,
          minAccuracy: 0.95,
          explain:
            'Un párrafo real, con todo lo del mundo: hora, tildes, ñ, punto y coma, pregunta y porcentaje. El % es Shift + 5, y en español va separado del número por un espacio.',
        },
      ],
    },
  ],
};

const paraProgramadores: World = {
  id: 'para-programadores',
  title: 'Mecanografía para programadores',
  description: 'Llaves, corchetes y signos del código; líneas reales de Python, JavaScript, Rust y SQL, la terminal y Vim.',
  levels: [
    {
      id: 'simbolos',
      title: 'Llaves, corchetes y compañía',
      lesson: `### Los signos del código

El código usa signos que en un texto casi no aparecen. Así se escriben en el teclado latinoamericano:

- \`( )\`: Shift + [[8]] y Shift + [[9]].
- \`{ }\`: teclas propias, a la derecha de la Ñ, del meñique derecho.
- \`[ ]\`: Shift + [[{]] y Shift + [[}]].
- \`=\`: Shift + [[0]]. El \`+\` tiene tecla propia y el \`*\` es Shift + [[+]].
- \`;\` y \`:\`: Shift + coma y Shift + punto.
- \`'\`: tecla propia, junto al 0. \`"\`: Shift + [[2]].
- \`<\`: tecla propia, junto a la Z. \`>\`: Shift + [[<]].
- \`-\`: tecla propia. \`_\`: Shift + [[-]].

Casi todos caen en el meñique derecho, que en programación trabaja el doble. Por eso conviene practicarlos aparte, despacio, hasta que dejes de buscarlos.

> En el código, un carácter equivocado no es una errata: es un error de sintaxis. Aquí la meta de velocidad es baja a propósito.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Paréntesis, llaves y corchetes.',
          text: '( ) { } [ ] ( ) { } [ ]',
          targetWpm: 10,
          minAccuracy: 0.93,
          explain:
            'Los paréntesis son de los dedos medio y anular derechos, con Shift izquierdo. Llaves y corchetes comparten teclas, del meñique derecho: sin Shift, llaves; con Shift, corchetes.',
        },
        {
          kind: 'choice',
          prompt: '¿Cómo se escribe el corchete [ en el teclado latinoamericano?',
          options: ['Shift + {', 'AltGr + {', 'Shift + 8', 'Tiene su propia tecla'],
          answer: 0,
          explain:
            'Las llaves tienen tecla propia, a la derecha de la Ñ, y los corchetes son esas mismas teclas con Shift: [ con Shift + { y ] con Shift + }. Shift + 8 da el paréntesis, y AltGr + { da el ^.',
        },
        {
          kind: 'typing',
          prompt: 'Asignaciones con los dos tipos de comillas.',
          text: `a = 1; b = "dos"; c = 'tres';`,
          targetWpm: 13,
          minAccuracy: 0.93,
          explain:
            'El = y la comilla doble llevan Shift (Shift + 0 y Shift + 2); la comilla simple, no: tiene tecla propia, junto al 0. Un detalle que conviene tener en los dedos.',
        },
        {
          kind: 'typing',
          prompt: 'Comparaciones, guion y guion bajo.',
          text: 'x < 10 && y > 0; user_name; max-width',
          targetWpm: 12,
          minAccuracy: 0.93,
          explain:
            'El < tiene tecla propia, a la izquierda de la Z (meñique izquierdo), y el > es la misma con Shift. El & es Shift + 6, y el guion bajo, Shift + guion: dos formas de unir palabras en los nombres del código.',
        },
        {
          kind: 'typing',
          prompt: 'Corchetes y llaves juntos.',
          text: 'items[0] = {"id": 1, "ok": true}',
          targetWpm: 12,
          minAccuracy: 0.93,
          explain:
            'Un índice entre corchetes y un objeto entre llaves: los dos pares que más se usan en JavaScript y Python. Cada par que abres, ciérralo en la cabeza antes de seguir.',
        },
        {
          kind: 'input',
          prompt: '¿Qué tecla, junto con Shift, da el signo = ?',
          answers: ['0', 'cero', 'el 0', 'el cero'],
          explain:
            'El = es Shift + 0: meñique derecho en el 0 y meñique izquierdo en el Shift. Con lo seguido que aparece en el código, es de las combinaciones que más vale automatizar.',
        },
        {
          kind: 'typing',
          prompt: 'Operadores de aritmética.',
          text: '(a + b) * c / 2 - d % 3',
          targetWpm: 14,
          minAccuracy: 0.93,
          explain:
            'El + tiene tecla propia y el * es Shift + +; la / es Shift + 7 y el % es Shift + 5. Los espacios alrededor de los operadores no son obligatorios, pero hacen el código más fácil de leer.',
        },
      ],
    },
    {
      id: 'lineas-de-codigo',
      title: 'Líneas de código',
      lesson: `### Código de verdad

Tipear código no es como tipear prosa: hay más signos, mayúsculas en medio de las palabras (\`getElementById\`) y espacios que importan. Unas pautas:

- La **sangría** se tipea con espacios: en estos ejercicios, cuatro espacios con el pulgar. Cuéntalos mientras los pulsas.
- Los pares se cierran en la cabeza: si abres \`(\`, \`[\` o \`{\`, ya sabes que viene su cierre.
- Lee la línea entera antes de empezar: entender qué hace ayuda a no saltarse un signo.

Los saltos de línea se tipean con [[Enter]], que es del meñique derecho.

\`\`\`python
def double(x):
    return x * 2
\`\`\`

> En un editor de verdad, la sangría y los cierres suelen ponerse solos. Aquí se tipea todo a propósito: así entrenas los dedos para cuando el editor no ayude.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Python: el primer programa de siempre.',
          text: 'print("Hola, mundo")',
          targetWpm: 14,
          minAccuracy: 0.94,
          explain:
            'Un paréntesis que abre y cierra, y comillas dobles dentro. Fíjate en que el ) va al final, después de la comilla de cierre: el orden de cierre es el inverso del de apertura.',
        },
        {
          kind: 'typing',
          prompt: 'JavaScript: una constante.',
          text: 'const total = price * quantity;',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            'Casi todo son letras: por eso la meta es más alta. El punto y coma final (Shift + coma) cierra la instrucción en JavaScript.',
        },
        {
          kind: 'typing',
          prompt: 'Python en dos líneas: Enter y cuatro espacios de sangría.',
          text: 'for i in range(10):\n    print(i)',
          targetWpm: 15,
          minAccuracy: 0.94,
          hint: 'Después de los dos puntos, Enter; luego cuatro espacios con el pulgar.',
          explain:
            'En Python la sangría no es decoración: define qué líneas están dentro del for. Cuatro espacios es la convención, y aquí se tipean uno por uno.',
        },
        {
          kind: 'choice',
          prompt: '¿Cómo se tipea la sangría en estos ejercicios?',
          options: [
            'Con espacios, pulsados con el pulgar',
            'Con la tecla Tab',
            'No hace falta: se pone sola',
            'Con el guion bajo',
          ],
          answer: 0,
          explain:
            'Los textos de este curso no tienen tabulaciones: la sangría son espacios, que se tipean con el pulgar. En tu editor puedes configurar Tab para que inserte espacios, y es lo que hace casi todo el mundo.',
        },
        {
          kind: 'typing',
          prompt: 'Rust: un vector con su tipo.',
          text: 'let scores: Vec<u32> = vec![90, 75, 82];',
          targetWpm: 15,
          minAccuracy: 0.94,
          explain:
            'Hay de todo: dos puntos para el tipo, < y > para el genérico, ! de macro, corchetes y números. En Rust, `vec!` es una macro que arma el vector con esos valores.',
        },
        {
          kind: 'typing',
          prompt: 'SQL: una consulta.',
          text: 'SELECT name, age FROM users WHERE age >= 18;',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            'Las palabras clave de SQL se escriben en mayúsculas por costumbre. Para una palabra corta basta con Shift en la mano contraria; Bloq Mayús conviene cuando vienen varias palabras seguidas en mayúsculas.',
        },
        {
          kind: 'typing',
          prompt: 'JavaScript en dos líneas: una función flecha y su uso.',
          text: 'const double = (x) => x * 2;\nconsole.log(double(21));',
          targetWpm: 16,
          minAccuracy: 0.94,
          explain:
            'La flecha => se tipea como = y > seguidos: Shift + 0 y Shift + <. Al final de la segunda línea hay dos paréntesis de cierre: uno por cada llamada que abriste.',
        },
      ],
    },
    {
      id: 'terminal-y-vim',
      title: 'Terminal y Vim',
      lesson: `### Comandos cortos, signos raros

En la terminal y en Vim los textos son cortos pero densos: guiones, barras, puntos y comillas en casi cada línea.

- La barra \`/\` es Shift + [[7]]; la barra invertida \`\\\` es AltGr + la tecla del apóstrofo.
- El guion de las opciones (\`ls -la\`) tiene tecla propia, junto al punto; dos guiones (\`--help\`) son la misma tecla dos veces.
- La barra vertical \`|\` (la tubería) tiene tecla propia, a la izquierda del 1.
- \`$\` es Shift + [[4]] y \`%\`, Shift + [[5]].

En Vim, \`:w\` guarda, \`:q\` sale, \`dd\` borra una línea y \`:%s/viejo/nuevo/g\` reemplaza en todo el archivo. Son comandos que se repiten cien veces al día: tipearlos sin mirar es tiempo ganado.

> Un comando mal tipeado en la terminal puede borrar lo que no querías. Precisión primero, siempre, y aquí más que nunca.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Entrar a una carpeta y listar lo que hay.',
          text: 'cd proyectos/web && ls -la',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            '`&&` encadena dos comandos: el segundo corre solo si el primero salió bien. La barra de la ruta es Shift + 7 y el & es Shift + 6, los dos del índice derecho.',
        },
        {
          kind: 'typing',
          prompt: 'Git: agregar y confirmar los cambios.',
          text: 'git add . && git commit -m "Primer commit"',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            'El punto de `git add .` significa "esta carpeta". Es un carácter fácil de olvidar y cambia todo: sin él, git no sabe qué agregar.',
        },
        {
          kind: 'typing',
          prompt: 'Buscar y contar con una tubería.',
          text: 'grep -rn "TODO" src | wc -l',
          targetWpm: 16,
          minAccuracy: 0.94,
          explain:
            'La | pasa la salida de grep a wc, que cuenta las líneas. Está arriba a la izquierda, del meñique izquierdo, sin Shift: lejos del resto, por eso cuesta.',
        },
        {
          kind: 'choice',
          prompt: '¿Dónde está la barra vertical | en el teclado latinoamericano?',
          options: ['Tecla propia, a la izquierda del 1', 'Shift + 7', 'Shift + +', 'Shift + ¿'],
          answer: 0,
          explain:
            'La | tiene tecla propia, arriba a la izquierda, y la pulsa el meñique izquierdo. Shift + 7 da la barra /, que se usa en las rutas; Shift + + da el *, y Shift + ¿ da el ¡.',
        },
        {
          kind: 'typing',
          prompt: 'Python: crear un entorno virtual y activarlo.',
          text: 'python3 -m venv .venv && source .venv/bin/activate',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            'Las carpetas que empiezan con punto, como `.venv`, quedan ocultas en la terminal. El punto va pegado al nombre: un espacio de más ahí rompe el comando.',
        },
        {
          kind: 'typing',
          prompt: 'Vim: los comandos de todos los días.',
          text: ':w :q! :wq dd yy p u',
          targetWpm: 14,
          minAccuracy: 0.94,
          explain:
            '`:w` guarda, `:q!` sale sin guardar, `:wq` guarda y sale, `dd` borra la línea, `yy` la copia, `p` la pega y `u` deshace. Los dos puntos (Shift + punto) abren la línea de comandos.',
        },
        {
          kind: 'typing',
          prompt: 'Vim: reemplazar en todo el archivo y borrar las líneas de depuración.',
          text: ':%s/viejo/nuevo/g :g/DEBUG/d',
          targetWpm: 14,
          minAccuracy: 0.94,
          explain:
            '`%` es todo el archivo, `s` sustituye y `g` reemplaza todas las veces en cada línea. `:g/DEBUG/d` borra cada línea que contiene DEBUG. La barra (Shift + 7) aparece cinco veces: ya debería salir sola.',
        },
      ],
    },
    {
      id: 'jefe-programadores',
      title: 'Jefe: el teclado del programador',
      boss: true,
      lesson: `### El repaso final

Este último jefe junta todo el curso en el terreno del programador: signos sueltos, líneas de varios lenguajes, comandos de terminal y de Vim, y un bloque de código de varias líneas para cerrar.

El código premia la **precisión** más que la velocidad: un solo carácter equivocado rompe el programa. Fíjate en los pares de signos, en los espacios alrededor del \`=\` y en la sangría.

Cuando termines, no dejes la práctica: diez minutos al día con textos que te importen (tu propio código, tus correos, tus notas) mantienen y suben la velocidad. Y en el editor, deja que los dedos hagan su trabajo sin mirar.

> Repite este jefe dentro de un mes y compara: la diferencia te va a sorprender.`,
      exercises: [
        {
          kind: 'typing',
          prompt: 'Calienta con todos los signos del código.',
          text: `{ } [ ] ( ) < > = ; : " ' _ - | / \\`,
          targetWpm: 10,
          minAccuracy: 0.93,
          explain:
            'Todos los signos del mundo en una línea. La barra invertida, al final, es AltGr + la tecla del apóstrofo: la única de la lista que pide AltGr.',
        },
        {
          kind: 'typing',
          prompt: 'Python: una lista por comprensión.',
          text: 'names = [n.upper() for n in names if n]',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            'Corchetes de lista, paréntesis vacíos de llamada y un punto de método. Los paréntesis vacíos son un tropiezo típico: abrir y cerrar enseguida, con dedos vecinos (medio y anular derechos).',
        },
        {
          kind: 'typing',
          prompt: 'JavaScript: una condición con llaves.',
          text: 'if (user && user.age >= 18) { allow(user); }',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            'Paréntesis para la condición, llaves para el bloque y punto y coma dentro. Contar los pares mientras tipeas (abre uno, cierra uno) evita el error más común: un cierre de menos.',
        },
        {
          kind: 'choice',
          prompt: '¿Cómo se escribe el guion bajo _ ?',
          options: ['Shift + -', 'Shift + 0', 'AltGr + -', 'Tiene su propia tecla'],
          answer: 0,
          explain:
            'El guion bajo es Shift + guion, la tecla del meñique derecho junto al punto. Shift + 0 da el =. Es el signo de los nombres en snake_case, la convención de Python y de Rust.',
        },
        {
          kind: 'typing',
          prompt: 'Rust: un programa entero, con sangría de cuatro espacios.',
          text: 'fn main() {\n    let name = "Ada";\n    println!("Hola, {name}!");\n}',
          targetWpm: 16,
          minAccuracy: 0.94,
          explain:
            'Cuatro líneas, dos con sangría. `{name}` dentro del texto pone el valor de la variable: las llaves aparecen dos veces con significados distintos, bloque y formato.',
        },
        {
          kind: 'typing',
          prompt: 'SQL: actualizar una fila.',
          text: 'UPDATE tasks SET done = true WHERE id = 42;',
          targetWpm: 20,
          minAccuracy: 0.94,
          explain:
            'Un UPDATE sin WHERE cambia todas las filas de la tabla. En SQL, como en la terminal, tipear con precisión no es solo cuestión de estilo.',
        },
        {
          kind: 'typing',
          prompt: 'Terminal: crear carpetas y un archivo.',
          text: 'mkdir -p src/utils && touch src/utils/date.ts',
          targetWpm: 20,
          minAccuracy: 0.94,
          explain:
            '`-p` crea las carpetas intermedias si no existen. La misma ruta aparece dos veces: la segunda debería salir más rápido que la primera, porque los dedos ya la recorrieron.',
        },
        {
          kind: 'input',
          prompt: 'En Vim, ¿qué comando guarda el archivo y sale? Escríbelo tal cual.',
          answers: [':wq', ':x', 'ZZ'],
          caseSensitive: true,
          explain:
            '`:wq` es "write" y "quit": guardar y salir. `:x` y `ZZ` hacen casi lo mismo, pero solo guardan si hubo cambios. Los tres empiezan con Shift: los dos puntos o la Z mayúscula.',
        },
        {
          kind: 'typing',
          prompt: 'Vim: comandos de edición.',
          text: 'ciw dw 3j gg G :set number',
          targetWpm: 15,
          minAccuracy: 0.94,
          explain:
            '`ciw` cambia la palabra, `dw` borra hasta la siguiente, `3j` baja tres líneas, `gg` y `G` van al principio y al final, y `:set number` muestra los números de línea. La G mayúscula lleva Shift derecho, porque es de la mano izquierda.',
        },
        {
          kind: 'typing',
          prompt: 'El cierre: una función de Python completa.',
          text: 'def average(values):\n    total = sum(values)\n    return total / len(values)\nprint(average([7, 8, 10]))',
          targetWpm: 18,
          minAccuracy: 0.94,
          explain:
            'Cuatro líneas, sangría, paréntesis anidados y una lista dentro de la llamada. Si llegaste hasta aquí, ya tipeas sin mirar letras, tildes, números y los signos del código: el resto es práctica diaria.',
        },
      ],
    },
  ],
};

export const mecanografia: Track = {
  id: 'mecanografia',
  name: 'Mecanografía',
  glyph: 'Aa',
  color: '#ec4899',
  tagline: 'Escribe sin mirar el teclado: más rápido y con menos errores.',
  syntax: 'plain',
  worlds: [posturaYFilaBase, filaSuperior, filaInferiorYMayusculas, numerosTildesYSignos, paraProgramadores],
};
