import type { Track } from '../core/types';

// Bash: moverse en la terminal, tuberías y redirecciones, y scripts con variables, condiciones y funciones.
// Los ejemplos suponen GNU/Linux (coreutils y grep de GNU) y Bash 4 o posterior.
export const bash: Track = {
  id: 'bash',
  name: 'Bash',
  glyph: '$_',
  color: '#4eaa25',
  tagline: 'Automatiza la terminal: comandos, tuberías y scripts.',
  syntax: 'bash',
  worlds: [
    {
      id: 'la-terminal',
      title: 'La terminal',
      description: 'Moverte entre carpetas y manejar archivos sin salir del teclado.',
      levels: [
        {
          id: 'moverse',
          title: 'Moverse',
          lesson: `### Dónde estás

La terminal siempre trabaja en una carpeta: el **directorio actual**. \`pwd\` te dice cuál es, \`ls\` lista lo que contiene y \`cd\` te mueve.

\`\`\`bash
pwd               # /home/ana
ls                # documentos  fotos  notas.txt
ls -l documentos  # en detalle: permisos, tamaño y fecha
cd documentos
pwd               # /home/ana/documentos
\`\`\`

### Rutas absolutas y relativas

- Una ruta **absoluta** empieza en la raíz, \`/\`: \`/home/ana/fotos\` vale desde cualquier lugar.
- Una ruta **relativa** parte del directorio actual: \`fotos/2024\`.
- \`.\` es el directorio actual y \`..\` el de arriba: \`cd ..\` sube un nivel y \`cd ../fotos\` sube y entra en \`fotos\`.
- \`~\` es tu carpeta personal, y \`cd\` solo, sin nada, te lleva a ella.

\`ls -a\` muestra también los archivos ocultos, que son los que empiezan con un punto, como \`.bashrc\`.

> [[Tab]] completa nombres de archivos y carpetas. Úsalo siempre: es más rápido y evita errores al escribir rutas.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Qué comando te dice en qué carpeta estás?',
              options: ['pwd', 'ls', 'cd', 'whoami'],
              answer: 0,
              explain: '`pwd` (*print working directory*) imprime la ruta absoluta del directorio actual. `ls` muestra lo que hay adentro, `cd` te mueve y `whoami` dice tu nombre de usuario.',
            },
            {
              kind: 'input',
              prompt: 'Estás en `/home/ana/documentos`. ¿Qué imprime `pwd` después de `cd ..`?',
              answers: ['/home/ana', '/home/ana/'],
              placeholder: 'Escribe la ruta',
              explain: '`..` es la carpeta de arriba. Desde `/home/ana/documentos`, subir un nivel deja en `/home/ana`.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuál de estas rutas lleva a la carpeta `viaje` de Ana desde **cualquier** carpeta en la que estés?',
              options: ['/home/ana/fotos/viaje', 'fotos/viaje', './fotos/viaje', '../ana/fotos/viaje'],
              answer: 0,
              explain: 'Solo la ruta absoluta, la que empieza con `/`, no depende de dónde estés. Las otras son relativas: funcionan desde `/home/ana` (o desde `/home/algo`, la última), pero no desde cualquier lugar.',
            },
            {
              kind: 'input',
              prompt: 'Estás en `/home/ana/fotos`. Completa con una ruta **relativa** para ir a `/home/ana/documentos`.',
              code: 'cd ___',
              answers: ['../documentos', '../documentos/'],
              explain: '`..` sube a `/home/ana` y desde ahí `documentos` entra en la carpeta hermana. Las rutas relativas son cortas cuando el destino está cerca.',
            },
            {
              kind: 'input',
              prompt: 'Estás en `/home/ana/fotos/viaje`. ¿En qué carpeta quedas después de `cd ../../documentos`?',
              answers: ['/home/ana/documentos', '/home/ana/documentos/'],
              placeholder: 'Escribe la ruta',
              explain: 'Cada `..` sube un nivel: el primero lleva a `/home/ana/fotos` y el segundo a `/home/ana`. Desde ahí se entra en `documentos`.',
            },
            {
              kind: 'choice',
              prompt: '`ls` no muestra el archivo `.bashrc`, pero sabes que está. ¿Por qué?',
              options: [
                'Empieza con un punto, así que es oculto: se ve con ls -a',
                'Solo el administrador puede verlo',
                'ls no muestra archivos de configuración',
                'Está en otra carpeta',
              ],
              answer: 0,
              explain: 'Por convención, los archivos y carpetas que empiezan con `.` son ocultos: `ls` no los muestra para no llenar la lista de configuraciones. `ls -a` (*all*) muestra todo, incluidos `.` y `..`.',
            },
            {
              kind: 'bug',
              prompt: 'Querías terminar en `/home/ana/fotos/viaje`. ¿Qué línea falla?',
              code: ['cd /home/ana', 'cd fotos', 'cd /viaje', 'pwd'],
              answer: 2,
              hint: '¿Desde dónde empieza a buscar una ruta que arranca con `/`?',
              explain: '`/viaje` empieza con `/`, así que es una ruta absoluta: busca `viaje` en la raíz del sistema, no dentro de `fotos`. Desde `/home/ana/fotos` va `cd viaje`, sin barra.',
            },
          ],
        },
        {
          id: 'archivos',
          title: 'Archivos',
          lesson: `### Crear, copiar, mover y borrar

\`\`\`bash
mkdir -p proyectos/web     # crea la carpeta, y las que falten en el camino
cp notas.txt copia.txt     # copia un archivo
cp -r proyectos respaldo   # -r copia una carpeta con todo su contenido
mv copia.txt vieja.txt     # mover también sirve para renombrar
rm vieja.txt               # borra: no hay papelera
rm -r respaldo             # borra una carpeta y todo lo que contiene
\`\`\`

\`cp\` y \`mv\` reciben primero el origen y después el destino. Si el destino es una carpeta que ya existe, el archivo va adentro con su mismo nombre.

### Mirar archivos

- \`cat archivo\` lo muestra entero.
- \`head -n 5 archivo\` muestra las primeras 5 líneas y \`tail -n 5\` las últimas. Sin \`-n\`, son 10.
- \`tail -f registro.log\` se queda mirando el archivo y muestra las líneas nuevas a medida que llegan.
- \`less archivo\` lo abre para recorrerlo con las flechas; sales con [[q]].

> \`rm\` no pide confirmación ni se puede deshacer. Con \`rm -i\`, pregunta antes de borrar cada archivo.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Cómo cambias el nombre de `borrador.txt` a `final.txt`?',
              options: [
                'mv borrador.txt final.txt',
                'ren borrador.txt final.txt',
                'cp final.txt borrador.txt',
                'mv final.txt borrador.txt',
              ],
              answer: 0,
              explain: 'En la terminal, renombrar es mover a otro nombre: `mv origen destino`. `ren` es de la consola de Windows, y el orden importa: primero el archivo que existe.',
            },
            {
              kind: 'input',
              prompt: 'Escribe el comando que muestra las primeras 3 líneas de `lista.txt`.',
              answers: ['head -n 3 lista.txt', 'head -3 lista.txt', 'head -n3 lista.txt', 'head --lines=3 lista.txt'],
              placeholder: 'Escribe el comando',
              explain: '`head` muestra el principio de un archivo y `-n 3` dice cuántas líneas. Sin `-n` mostraría 10.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué hace `mkdir -p a/b/c` si no existe ninguna de las tres carpetas?',
              options: [
                'Crea a, después a/b y después a/b/c',
                'Falla, porque la carpeta a no existe',
                'Crea una sola carpeta llamada a/b/c',
                'Crea solo la carpeta c',
              ],
              answer: 0,
              explain: '`-p` (*parents*) crea las carpetas intermedias que falten, y no se queja si alguna ya existe. Sin `-p`, `mkdir a/b/c` falla porque no encuentra `a/b`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea falla?',
              code: ['mkdir -p respaldo', 'cp notas.txt respaldo/', 'cp fotos respaldo/', 'ls respaldo'],
              answer: 2,
              explain: "`fotos` es una carpeta, y `cp` sin `-r` no copia carpetas: dice `-r not specified; omitting directory 'fotos'`. Con `cp -r fotos respaldo/` copia la carpeta y todo lo que tiene adentro.",
            },
            {
              kind: 'input',
              prompt: 'Completa para ver en vivo las líneas nuevas que se agregan al registro del servidor.',
              code: 'tail ___ servidor.log',
              answers: ['-f', '--follow'],
              explain: '`tail -f` (*follow*) muestra el final del archivo y se queda esperando: cada línea nueva aparece en cuanto se escribe. Sales con [[Ctrl]][[C]].',
            },
            {
              kind: 'order',
              prompt: 'Ordena los comandos: crea la carpeta `informes`, copia `datos.csv` adentro y renombra la copia a `enero.csv`.',
              lines: ['mkdir informes', 'cp datos.csv informes/', 'cd informes', 'mv datos.csv enero.csv'],
              explain: 'La carpeta tiene que existir antes de copiar en ella. El `cd` va después del `cp`: si entraras antes, `datos.csv` ya no estaría en el directorio actual. Y el `mv` renombra la copia, la que está dentro de `informes`.',
            },
            {
              kind: 'choice',
              prompt: '`fotos` es una carpeta que ya existe. ¿Qué hace `mv playa.jpg fotos`?',
              options: [
                'Mueve el archivo adentro de la carpeta: queda como fotos/playa.jpg',
                'Renombra playa.jpg como fotos',
                'Falla porque fotos ya existe',
                'Reemplaza la carpeta fotos por el archivo',
              ],
              answer: 0,
              explain: 'Si el destino es una carpeta existente, `mv` (y también `cp`) deja el archivo adentro con su mismo nombre. Solo renombra cuando el destino no existe o es un archivo.',
            },
          ],
        },
        {
          id: 'jefe-terminal',
          title: 'Jefe: La terminal',
          boss: true,
          lesson: `### Repaso del mundo

- \`pwd\` dice dónde estás, \`ls\` qué hay y \`cd\` te mueve. \`ls -a\` muestra los ocultos.
- Las rutas absolutas empiezan con \`/\`; las relativas parten de donde estás. \`..\` es la carpeta de arriba y \`~\` tu carpeta personal.
- \`mkdir -p\`, \`cp\` (con \`-r\` para carpetas), \`mv\` (mover o renombrar) y \`rm\` (con \`-r\` para carpetas, y sin papelera).
- \`cat\`, \`head\`, \`tail\` (\`-f\` para seguir un archivo) y \`less\` (sales con [[q]]) para mirar archivos.

\`\`\`bash
cd ~/proyectos
mkdir -p respaldo/2024
cp -r web respaldo/2024/
ls respaldo/2024
tail -n 20 web/error.log
\`\`\`

> Antes de un \`rm -r\`, haz un \`ls\` de lo mismo que vas a borrar. Cuesta un segundo y te puede ahorrar un día.`,
          exercises: [
            {
              kind: 'input',
              prompt: 'Estás en `/srv/app/logs`. ¿En qué carpeta quedas después de `cd ../config`?',
              answers: ['/srv/app/config', '/srv/app/config/'],
              placeholder: 'Escribe la ruta',
              explain: '`..` sube a `/srv/app` y desde ahí se entra en `config`. Es la carpeta «hermana» de `logs`.',
            },
            {
              kind: 'choice',
              prompt: 'Estás en `/home/ana`. ¿Cuál de estos comandos **no** te lleva a `/home/ana/fotos`?',
              options: ['cd /fotos', 'cd fotos', 'cd ./fotos', 'cd ~/fotos'],
              answer: 0,
              explain: '`/fotos` empieza con `/`, así que es una ruta absoluta: busca una carpeta `fotos` en la raíz del sistema, no en tu carpeta. Las otras tres llegan a `/home/ana/fotos`.',
            },
            {
              kind: 'input',
              prompt: 'Escribe el comando que muestra las últimas 20 líneas de `error.log`.',
              answers: [
                'tail -n 20 error.log',
                'tail -20 error.log',
                'tail -n20 error.log',
                'tail --lines=20 error.log',
              ],
              placeholder: 'Escribe el comando',
              explain: '`tail` muestra el final de un archivo, que en un registro es lo más reciente. `-n 20` cambia las 10 líneas que muestra por omisión.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué hace `rm -r viejo/`?',
              options: [
                'Borra la carpeta viejo y todo su contenido, sin pedir confirmación',
                'Mueve la carpeta viejo a la papelera',
                'Borra solo los archivos de viejo, pero deja la carpeta',
                'Falla si la carpeta tiene archivos',
              ],
              answer: 0,
              explain: '`-r` (*recursive*) borra la carpeta y todo lo que tiene adentro, sin papelera y sin preguntar. Por eso conviene mirar antes con `ls viejo/`, o usar `rm -ri` para que pregunte.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea falla?',
              code: ['cd ~', 'mkdir proyectos', 'cd proyectos', 'mkdir web/css'],
              answer: 3,
              explain: "`web` todavía no existe, y `mkdir` sin `-p` no crea carpetas intermedias: `cannot create directory 'web/css': No such file or directory`. Con `mkdir -p web/css` se crean las dos.",
            },
            {
              kind: 'input',
              prompt: 'Abriste un archivo largo con `less`. ¿Qué tecla escribes para salir?',
              answers: ['q', ':q'],
              placeholder: 'La tecla',
              explain: 'En `less`, [[q]] sale (*quit*). Mientras tanto, [[Espacio]] avanza una página, [[b]] retrocede y [[/]] busca un texto.',
            },
            {
              kind: 'order',
              prompt: 'Ordena: respalda `documentos` en `respaldo/2024`, revisa la copia y solo después borra el original.',
              lines: [
                'mkdir -p respaldo/2024',
                'cp -r documentos respaldo/2024/',
                'ls respaldo/2024/documentos',
                'rm -r documentos',
              ],
              explain: 'La carpeta de destino tiene que existir antes de copiar (`-p` crea también `respaldo`). Revisar la copia antes del `rm -r` es lo que hace seguro el respaldo: si la copia falló, todavía tienes el original.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuántas líneas muestra `head informe.txt`, sin opciones, si el archivo tiene 200?',
              options: ['10', '5', '200', '1'],
              answer: 0,
              explain: 'Sin `-n`, `head` y `tail` muestran 10 líneas. Alcanza para ver de qué se trata un archivo sin llenar la pantalla.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué hace `cat enero.txt febrero.txt`?',
              options: [
                'Muestra enero.txt y, a continuación, febrero.txt',
                'Copia enero.txt en febrero.txt',
                'Compara los dos archivos',
                'Falla: cat recibe un solo archivo',
              ],
              answer: 0,
              explain: '`cat` viene de *concatenate*: muestra los archivos uno detrás del otro. Con una redirección, que verás en el próximo mundo, sirve para unirlos en uno nuevo.',
            },
          ],
        },
      ],
    },
    {
      id: 'tuberias',
      title: 'Tuberías',
      description: 'Redirigir la salida de los comandos y encadenarlos para que trabajen juntos.',
      levels: [
        {
          id: 'redirecciones',
          title: 'Redirecciones',
          lesson: `### Entrada, salida y errores

Cada comando tiene tres canales: la **entrada estándar** (lo que lee), la **salida estándar** (lo que imprime) y la **salida de errores**, aparte. Las redirecciones los conectan con archivos:

\`\`\`bash
echo "hola" > saludo.txt     # crea o REEMPLAZA saludo.txt
echo "adiós" >> saludo.txt   # agrega al final
wc -l < saludo.txt           # wc lee el archivo por su entrada: 2
ls noexiste 2> errores.txt   # solo los errores van al archivo
\`\`\`

- \`>\` sobrescribe sin preguntar; \`>>\` agrega al final.
- \`<\` hace que el comando lea de un archivo.
- \`2>\` redirige los errores (el canal número 2), y \`2>&1\` los manda al mismo lugar que la salida.
- \`/dev/null\` es un agujero negro: \`2> /dev/null\` descarta los errores.

\`\`\`bash
./instalar.sh > registro.txt 2>&1   # salida y errores al mismo archivo
\`\`\`

> El orden importa: \`> registro.txt 2>&1\` funciona, pero \`2>&1 > registro.txt\` deja los errores en la pantalla, porque \`2>&1\` copia adónde apuntaba la salida en ese momento.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `echo "uno" > lista.txt
echo "dos" > lista.txt
cat lista.txt`,
              answers: ['dos'],
              explain: '`>` vacía el archivo antes de escribir. El segundo `echo` reemplazó lo que había dejado el primero. Para agregar sin borrar se usa `>>`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `echo "uno" > lista.txt
echo "dos" >> lista.txt
echo "tres" >> lista.txt
wc -l < lista.txt`,
              options: ['3', '1', '3 lista.txt', '0'],
              answer: 0,
              explain: 'El primer `>` crea el archivo y los dos `>>` agregan líneas: quedan 3. Con `<`, `wc` lee por su entrada estándar y no conoce el nombre del archivo, así que imprime solo el número.',
            },
            {
              kind: 'input',
              prompt: 'Completa para guardar en `errores.txt` solo los mensajes de error.',
              code: 'find / -name "*.conf" ___ errores.txt',
              answers: ['2>'],
              explain: '`2>` redirige el canal 2, la salida de errores. Los archivos encontrados siguen saliendo por la pantalla, y los «Permiso denegado» van a `errores.txt`.',
            },
            {
              kind: 'bug',
              prompt: 'Al final, `nombres.txt` quedó vacío. ¿Qué línea lo vació?',
              code: [
                'echo "carla" > nombres.txt',
                'echo "ana" >> nombres.txt',
                'sort nombres.txt > nombres.txt',
                'cat nombres.txt',
              ],
              answer: 2,
              explain: 'Bash prepara las redirecciones **antes** de correr el comando: `> nombres.txt` vacía el archivo, y solo después `sort` lo lee, ya vacío. Se escribe a otro archivo (`sort nombres.txt > ordenados.txt`) o se usa `sort -o nombres.txt nombres.txt`.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué hace `./instalar.sh > registro.txt 2>&1`?',
              options: [
                'Guarda la salida y los errores en registro.txt',
                'Guarda solo los errores en registro.txt',
                'Guarda la salida en registro.txt y muestra los errores en pantalla',
                'Guarda la salida en un archivo llamado 2',
              ],
              answer: 0,
              explain: 'Primero `> registro.txt` manda la salida al archivo, y después `2>&1` manda los errores adonde apunta la salida: el mismo archivo. Así queda todo junto y en orden.',
            },
            {
              kind: 'choice',
              prompt: 'En `grep -r "TODO" / 2> /dev/null`, ¿qué pasa con los mensajes de «Permiso denegado»?',
              options: [
                'Se descartan, y los resultados siguen saliendo en pantalla',
                'Se descartan junto con los resultados',
                'Se guardan en /dev/null para verlos después',
                'Se muestran dos veces',
              ],
              answer: 0,
              explain: '`2>` redirige solo los errores, y `/dev/null` descarta todo lo que recibe. La salida normal no se toca. Es la forma habitual de buscar en todo el sistema sin ahogarte en avisos.',
            },
            {
              kind: 'order',
              prompt: 'Ordena los comandos para que `compras.md` tenga el título, después `- pan`, después `- leche`, y mostrarlo.',
              lines: [
                'echo "# Compras" > compras.md',
                'echo "- pan" >> compras.md',
                'echo "- leche" >> compras.md',
                'cat compras.md',
              ],
              explain: 'El primero usa `>` para empezar el archivo desde cero; los siguientes, `>>` para agregar. Si el título usara `>>`, cada vez que corras los comandos el archivo crecería con una lista repetida.',
            },
          ],
        },
        {
          id: 'pipes-y-filtros',
          title: 'Pipes y filtros',
          lesson: `### Encadenar comandos

Una tubería, \`|\`, conecta la salida de un comando con la entrada del siguiente. Cada comando hace una sola cosa, y juntos resuelven problemas grandes:

\`\`\`bash
cut -d' ' -f1 acceso.log | sort | uniq -c | sort -rn | head -n 3
\`\`\`

Eso lista las 3 direcciones IP que más visitas hicieron: toma la primera columna, ordena, cuenta los repetidos, ordena por cantidad de mayor a menor y se queda con las primeras.

### Los filtros más usados

- \`grep patrón\`: deja las líneas que contienen el patrón (\`-i\` ignora mayúsculas, \`-v\` invierte, \`-c\` cuenta).
- \`sort\`: ordena líneas (\`-n\` como números, \`-r\` al revés).
- \`uniq\`: junta líneas repetidas **consecutivas**; por eso casi siempre va después de \`sort\`. Con \`-c\` antepone cuántas había.
- \`wc -l\`: cuenta líneas (\`-w\`, palabras).
- \`cut -d, -f2\`: corta cada línea en un separador y se queda con un campo.

> \`grep error app.log\` ya lee el archivo: no hace falta \`cat app.log | grep error\`.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: 'printf "ana\\nbeto\\nana\\ncarla\\n" | sort | uniq | wc -l',
              answers: ['3'],
              explain: '`sort` deja juntas las dos `ana`, `uniq` las une en una y quedan tres nombres distintos: `ana`, `beto` y `carla`. `wc -l` cuenta esas tres líneas.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: 'printf "rojo\\nazul\\nrojo\\n" | uniq',
              options: ['rojo, azul y rojo: los repetidos no están juntos', 'rojo y azul', 'azul y rojo', 'rojo'],
              answer: 0,
              explain: '`uniq` solo compara cada línea con la anterior. Los dos `rojo` están separados por `azul`, así que no los junta. Por eso se usa `sort | uniq`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para obtener solo las notas.',
              code: `# notas.csv
# ana,9
# beto,7
cut -d, -f___ notas.csv`,
              answers: ['2'],
              explain: '`-d,` dice que el separador es la coma y `-f2` elige el segundo campo. Los campos se cuentan desde 1.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: 'printf "Error grave\\nerror leve\\nTodo bien\\n" | grep -ic error',
              answers: ['2'],
              explain: '`-i` ignora mayúsculas, así que `Error` y `error` coinciden, y `-c` imprime cuántas líneas coincidieron en vez de mostrarlas.',
            },
            {
              kind: 'choice',
              prompt: '¿En qué orden quedan las líneas?',
              code: 'printf "10\\n9\\n100\\n" | sort',
              options: ['10, 100 y 9', '9, 10 y 100', '100, 10 y 9', '9, 100 y 10'],
              answer: 0,
              explain: 'Sin opciones, `sort` compara texto carácter por carácter, como en un diccionario: `1` va antes que `9`, así que `10` y `100` quedan antes que `9`. Para ordenar como números se usa `sort -n`.',
            },
            {
              kind: 'bug',
              prompt: 'El objetivo es guardar en `disco.txt` las líneas que dicen «error de disco». ¿Qué línea falla?',
              code: ['cd /var/log', 'grep error de disco sistema.log > disco.txt', 'wc -l < disco.txt'],
              answer: 1,
              explain: 'Sin comillas, Bash separa por espacios: `grep` recibe el patrón `error` y trata `de`, `disco` y `sistema.log` como archivos donde buscar. Un patrón con espacios va entre comillas: `grep "error de disco" sistema.log`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la tubería para obtener el producto más vendido según la columna 1 de `ventas.csv`.',
              lines: ['cut -d, -f1 ventas.csv |', '    sort |', '    uniq -c |', '    sort -rn |', '    head -n 1'],
              explain: 'Primero se aísla la columna, después se ordena para que `uniq -c` cuente los repetidos, luego se ordena por esa cuenta de mayor a menor y `head` se queda con el primero. Una línea que termina en `|` sigue en la de abajo.',
            },
          ],
        },
        {
          id: 'jefe-tuberias',
          title: 'Jefe: Tuberías',
          boss: true,
          lesson: `### Repaso del mundo

- \`>\` crea o reemplaza, \`>>\` agrega, \`<\` lee de un archivo.
- \`2>\` redirige los errores; \`> archivo 2>&1\` junta salida y errores; \`2> /dev/null\` los descarta.
- \`|\` conecta la salida de un comando con la entrada del siguiente.
- \`grep\` (\`-i\`, \`-v\`, \`-c\`), \`sort\` (\`-n\`, \`-r\`), \`uniq\` (\`-c\`, después de \`sort\`), \`wc -l\` y \`cut -d -f\`.

\`\`\`bash
grep -i error app.log |
    cut -d' ' -f3 |
    sort |
    uniq -c |
    sort -rn > resumen.txt
\`\`\`

> Arma las tuberías paso a paso: agrega un comando, mira la salida y solo entonces agrega el siguiente.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime? (Escribe la línea tal como sale, sin preocuparte por los espacios del principio.)',
              code: 'printf "b\\na\\nb\\nc\\nb\\n" | sort | uniq -c | sort -rn | head -n 1',
              answers: ['3 b'],
              explain: '`sort | uniq -c` da `1 a`, `3 b` y `1 c`; `sort -rn` ordena por ese número de mayor a menor y `head -n 1` deja la primera línea. Es la receta clásica para encontrar lo más repetido.',
            },
            {
              kind: 'choice',
              prompt: 'Quieres que cada ejecución agregue la fecha a `historial.log` sin borrar las anteriores. ¿Qué comando usas?',
              options: [
                'date >> historial.log',
                'date > historial.log',
                'date < historial.log',
                'date 2> historial.log',
              ],
              answer: 0,
              explain: '`>>` agrega al final. Con `>`, cada ejecución borraría el historial y dejaría solo la última fecha. `<` haría que `date` leyera el archivo, y `2>` guardaría solo los errores.',
            },
            {
              kind: 'input',
              prompt: 'Completa para que la salida **y** los errores vayan a `salida.txt`.',
              code: './respaldar.sh > salida.txt ___',
              answers: ['2>&1'],
              explain: '`2>&1` manda el canal 2 (errores) al mismo lugar que el canal 1 (salida), que en ese momento ya apunta a `salida.txt`.',
            },
            {
              kind: 'bug',
              prompt: 'Los errores de la compilación siguen apareciendo en pantalla en vez de ir a `build.log`. ¿Qué línea está mal?',
              code: [
                '# guardar salida y errores de la compilación',
                './compilar.sh 2>&1 > build.log',
                'grep -c warning build.log',
              ],
              answer: 1,
              explain: 'Las redirecciones se aplican de izquierda a derecha. `2>&1` copia adónde apunta la salida en ese momento, que todavía es la pantalla; después `> build.log` mueve solo la salida. El orden correcto es `> build.log 2>&1`.',
            },
            {
              kind: 'choice',
              prompt: '`notas.txt` tiene 3 líneas. ¿Qué imprime `wc -l notas.txt`?',
              options: ['3 notas.txt', '3', 'notas.txt: 3', '3 líneas'],
              answer: 0,
              explain: 'Cuando recibe el nombre del archivo, `wc` lo muestra junto al número. Si quieres solo el número, haz que lea por su entrada: `wc -l < notas.txt`.',
            },
            {
              kind: 'order',
              prompt: 'Ordena la tubería: cuenta cuántos errores da cada módulo (columna 3) y guarda el resumen, empezando por el que más falla.',
              lines: [
                'grep -i error app.log |',
                "    cut -d' ' -f3 |",
                '    sort |',
                '    uniq -c |',
                '    sort -rn > resumen.txt',
              ],
              explain: 'Primero se filtran las líneas con errores, después se toma el módulo, se ordena para que `uniq -c` pueda contar y se ordena por la cuenta. La redirección va al final: es lo último que sale de la tubería lo que se guarda.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: 'echo "2024-05-17" | cut -d- -f2',
              answers: ['05'],
              explain: 'Con `-d-` el separador es el guion, así que los campos son `2024`, `05` y `17`. `-f2` se queda con el segundo, tal cual, con su cero adelante.',
            },
            {
              kind: 'choice',
              prompt: '`existe.txt` está y `noexiste.txt` no. ¿Qué ves en pantalla con `cat existe.txt noexiste.txt > salida.txt`?',
              options: [
                'Solo el error sobre noexiste.txt: el contenido de existe.txt fue al archivo',
                'Nada: todo fue a salida.txt',
                'El contenido de existe.txt y el error',
                'Solo el contenido de existe.txt',
              ],
              answer: 0,
              explain: '`>` redirige solo la salida estándar. El mensaje de error sale por el canal 2, que sigue conectado a la pantalla. Por eso los errores se ven aunque redirijas la salida.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: 'printf "ok\\nfallo\\nok\\nok\\n" | grep -vc ok',
              options: ['1', '3', 'fallo', '4'],
              answer: 0,
              explain: '`-v` invierte el filtro (las líneas que **no** contienen `ok`) y `-c` las cuenta en vez de mostrarlas. Solo `fallo` cumple.',
            },
          ],
        },
      ],
    },
    {
      id: 'scripts',
      title: 'Scripts',
      description: 'Guardar comandos en un archivo y hacerlos pensar: variables, condiciones, bucles y funciones.',
      levels: [
        {
          id: 'primer-script',
          title: 'Tu primer script',
          lesson: `### Un archivo que se ejecuta

\`\`\`bash
#!/usr/bin/env bash
nombre="mundo"
echo "Hola, $nombre"
echo 'Hola, $nombre'
echo "Recibí $# argumentos; el primero es $1"
\`\`\`

La primera línea, el **shebang**, dice qué programa interpreta el archivo. Para correrlo como un comando, dale permiso de ejecución con \`chmod +x saludo.sh\` y después llámalo: \`./saludo.sh uno dos\`.

### Variables y comillas

- Se asigna **sin espacios**: \`nombre="Ana"\`. Con espacios (\`nombre = "Ana"\`), Bash cree que \`nombre\` es un comando.
- Se lee con \`$\`: \`$nombre\` o \`\${nombre}\`.
- Entre comillas **dobles**, Bash reemplaza las variables: \`"Hola, $nombre"\` da \`Hola, mundo\`.
- Entre comillas **simples**, todo queda literal: \`'Hola, $nombre'\` da \`Hola, $nombre\`.
- \`$(comando)\` pone la salida de un comando en su lugar: \`hoy=$(date +%F)\`.

### Argumentos

\`$1\`, \`$2\`… son los argumentos del script; \`$#\` dice cuántos son y \`"$@"\` los trae a todos, cada uno por separado.

> Pon las variables entre comillas dobles: \`"$archivo"\`. Sin comillas, un nombre con espacios se parte en varios argumentos.`,
          exercises: [
            {
              kind: 'choice',
              prompt: '¿Para qué sirve `#!/usr/bin/env bash` en la primera línea de un script?',
              options: [
                'Indica qué programa tiene que interpretar el archivo',
                'Es un comentario sin ningún efecto',
                'Le da permiso de ejecución al archivo',
                'Carga las funciones de Bash',
              ],
              answer: 0,
              explain: 'Al ejecutar `./script.sh`, el sistema lee esa línea y le pasa el archivo a `bash`. `env` busca `bash` en tu `PATH`, así el script funciona aunque Bash esté instalado en otra carpeta. Para Bash es un comentario, pero el sistema operativo sí lo lee.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `nombre="Ana"
echo 'Hola, $nombre'`,
              answers: ['Hola, $nombre'],
              explain: 'Las comillas simples no reemplazan nada: lo que está adentro sale tal cual, signo `$` incluido. Con comillas dobles imprimiría `Hola, Ana`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea da el error `saludo: command not found`?',
              code: ['#!/usr/bin/env bash', 'saludo = "hola"', 'echo "$saludo"'],
              answer: 1,
              explain: 'Con espacios alrededor del `=`, Bash lee `saludo` como un comando y `=` y `"hola"` como sus argumentos. Una asignación va pegada: `saludo="hola"`.',
            },
            {
              kind: 'input',
              prompt: 'Completa para poder ejecutar el script con `./respaldo.sh`.',
              code: 'chmod ___ respaldo.sh',
              answers: ['+x', 'u+x', 'a+x', '755', '744', '700', '775'],
              explain: '`+x` agrega el permiso de ejecución. Sin él, `./respaldo.sh` responde `Permission denied`, aunque el archivo tenga shebang. En números, `755` significa lectura, escritura y ejecución para ti, y lectura y ejecución para los demás.',
            },
            {
              kind: 'choice',
              prompt: 'Este es `saludar.sh`. ¿Qué imprime `./saludar.sh Ana Luis`?',
              code: `#!/usr/bin/env bash
echo "$# $2"`,
              options: ['2 Luis', '2 Ana', '3 Luis', '1 Ana'],
              answer: 0,
              explain: '`$#` es la cantidad de argumentos (2) y `$2` el segundo (`Luis`). El nombre del script no cuenta: está aparte, en `$0`.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `cantidad=$(printf "a\\nb\\nc\\n" | wc -l)
echo "Hay $cantidad archivos"`,
              answers: ['Hay 3 archivos'],
              explain: '`$(…)` corre el comando y pone su salida en ese lugar, sin el salto de línea final. Así se guarda en una variable el resultado de una tubería.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el script que copia la carpeta del primer argumento en una carpeta de respaldo con la fecha de hoy.',
              lines: [
                '#!/usr/bin/env bash',
                'destino="respaldo-$(date +%F)"',
                'mkdir -p "$destino"',
                'cp -r "$1" "$destino"',
                'echo "Copiado $1 en $destino"',
              ],
              explain: 'El shebang va siempre primero. `destino` tiene que tener valor antes de crear la carpeta, y la carpeta tiene que existir antes de copiar. El mensaje va al final, cuando ya está hecho.',
            },
          ],
        },
        {
          id: 'condiciones-y-bucles',
          title: 'Condiciones, bucles y funciones',
          lesson: `### \`$?\`: cómo le fue al último comando

Todo comando termina con un **código de salida**: \`0\` si salió bien y otro número si falló. \`$?\` guarda el del último, y \`if\` decide justamente con eso.

### Condiciones con \`[[ ]]\`

\`[[ … ]]\` (o el clásico \`test\`, que también se escribe \`[ … ]\`) es un comando que evalúa una condición. Los espacios junto a los corchetes son obligatorios.

- Números: \`-eq\`, \`-ne\`, \`-lt\`, \`-le\`, \`-gt\`, \`-ge\`.
- Textos: \`==\` y \`!=\`.
- Archivos: \`-f\` (existe un archivo) y \`-d\` (existe una carpeta).

\`\`\`bash
if [[ $# -eq 0 ]]; then
    echo "falta el archivo" >&2
    exit 1
elif [[ -f "$1" ]]; then
    echo "$1 existe"
fi
\`\`\`

\`>&2\` manda el mensaje a la salida de errores, y \`exit 1\` termina el script con un código de error.

### Bucles y funciones

\`\`\`bash
saludar() {
    echo "Hola, $1"
}

for nombre in "$@"; do
    saludar "$nombre"
done
\`\`\`

\`while\` repite mientras su condición salga bien. Una función recibe sus propios \`$1\`, \`$2\`…, y \`return\` fija su código de salida. \`$((n - 1))\` hace cuentas con enteros.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `echo "verde azul" | grep -q rojo
echo $?`,
              answers: ['1'],
              explain: '`grep` termina con `1` cuando no encuentra el patrón (y `-q` hace que no imprima nada). Así un `if grep -q …` decide sin mirar la salida: solo el código de salida.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea da el error `[[20: command not found`?',
              code: ['edad=20', 'if [[$edad -ge 18]]; then', '    echo "mayor de edad"', 'fi'],
              answer: 1,
              explain: '`[[` es una palabra más, y tiene que ir separada por espacios: `if [[ $edad -ge 18 ]]; then`. Sin el espacio, Bash ve una sola palabra, `[[20`, y la busca como comando.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `a=10
b=9
if [[ $a > $b ]]; then
    echo "mayor"
else
    echo "menor"
fi`,
              options: ['menor', 'mayor', 'Un error de sintaxis', 'Nada: crea un archivo llamado 9'],
              answer: 0,
              explain: 'Dentro de `[[ ]]`, `>` compara **textos** en orden alfabético, y `"10"` va antes que `"9"` porque `1` va antes que `9`. Para números se usa `-gt`: `[[ $a -gt $b ]]`. (Con un solo corchete, `[ $a > $b ]` crearía un archivo llamado `9`.)',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `total=0
for n in 3 5 7; do
    total=$((total + n))
done
echo "$total"`,
              answers: ['15'],
              explain: '`for` recorre la lista `3 5 7` y en cada vuelta suma a `total`. Dentro de `$((…))` las variables se pueden escribir sin `$`.',
            },
            {
              kind: 'input',
              prompt: 'Completa el bucle.',
              code: `for archivo in *.txt; ___
    wc -l "$archivo"
done`,
              answers: ['do'],
              explain: 'Un `for` en Bash es `for variable in lista; do … done`. `*.txt` se expande a los archivos que terminan en `.txt` de la carpeta actual.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el script: define `es_par` y úsala para imprimir los pares del 1 al 4.',
              lines: [
                'es_par() {',
                '    [[ $(( $1 % 2 )) -eq 0 ]]',
                '}',
                'for n in 1 2 3 4; do',
                '    if es_par "$n"; then',
                '        echo "$n es par"',
                '    fi',
                'done',
              ],
              explain: 'La función tiene que estar definida antes de usarla. No necesita `return`: su código de salida es el del último comando, el `[[ ]]`, y `if` decide con él.',
            },
            {
              kind: 'choice',
              prompt: 'Este es `args.sh`. ¿Qué imprime `./args.sh "hola mundo" adiós`?',
              code: `#!/usr/bin/env bash
for arg in "$@"; do
    echo "[$arg]"
done`,
              options: [
                'Dos líneas: [hola mundo] y [adiós]',
                'Tres líneas: [hola], [mundo] y [adiós]',
                'Una línea: [hola mundo adiós]',
                'Una línea: [$@]',
              ],
              answer: 0,
              explain: '`"$@"` entre comillas entrega cada argumento por separado y tal como llegó: `hola mundo` es uno solo porque se escribió entre comillas. Sin las comillas, `$@` se partiría en los espacios y daría tres.',
            },
          ],
        },
        {
          id: 'jefe-scripts',
          title: 'Jefe: Scripts',
          boss: true,
          lesson: `### Repaso del mundo

\`\`\`bash
#!/usr/bin/env bash
if [[ $# -eq 0 ]]; then
    echo "uso: $0 archivo..." >&2
    exit 1
fi

contar() {
    wc -l < "$1"
}

for f in "$@"; do
    echo "$f: $(contar "$f") líneas"
done
\`\`\`

- Shebang en la primera línea y \`chmod +x\` para ejecutar.
- Variables sin espacios al asignar; comillas dobles para reemplazar, simples para dejar literal.
- \`$1\`, \`$#\`, \`"$@"\` para los argumentos y \`$?\` para el código de salida.
- \`[[ ]]\` con \`-eq\`/\`-lt\`/\`-gt\` para números, \`==\` para textos y \`-f\`/\`-d\` para archivos.
- \`for … in …; do … done\`, \`while …; do … done\` y funciones con \`nombre() { … }\`.

> Si un script se porta raro, córrelo con \`bash -x script.sh\`: muestra cada comando, ya con las variables reemplazadas, antes de ejecutarlo.`,
          exercises: [
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `n=5
while [[ $n -gt 1 ]]; do
    n=$((n - 2))
done
echo "$n"`,
              answers: ['1'],
              explain: '`n` pasa por 5, 3 y 1. Con 1, `1 -gt 1` es falso y el `while` termina. La condición se revisa antes de cada vuelta.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: "echo 'Total: $((2 + 3))'",
              options: ['Total: $((2 + 3))', 'Total: 5', 'Total: 2 + 3', 'Un error de sintaxis'],
              answer: 0,
              explain: 'Entre comillas simples no se expande nada: ni variables ni `$((…))`. Con comillas dobles, `"Total: $((2 + 3))"` imprimiría `Total: 5`.',
            },
            {
              kind: 'bug',
              prompt: '¿Qué línea da un error de sintaxis?',
              code: ['saludar() {', '    echo "Hola, $1"', '}', 'saludar("Ana")'],
              answer: 3,
              explain: 'En Bash, una función se llama como cualquier comando: el nombre y los argumentos separados por espacios, `saludar "Ana"`. Los paréntesis solo van al definirla.',
            },
            {
              kind: 'input',
              prompt: 'Completa para preguntar si existe el archivo guardado en `config`.',
              code: `if [[ ___ "$config" ]]; then
    echo "uso $config"
fi`,
              answers: ['-f', '-e'],
              explain: '`-f` es verdadero si existe y es un archivo común; `-e`, si existe cualquier cosa con ese nombre, carpeta incluida. Las comillas en `"$config"` protegen las rutas con espacios.',
            },
            {
              kind: 'choice',
              prompt: '¿Qué imprime?',
              code: `verificar() {
    [[ -d "$1" ]] && return 0
    return 3
}
verificar /no/existe
echo $?`,
              options: ['3', '0', '1', 'Nada'],
              answer: 0,
              explain: 'La carpeta no existe, así que `[[ -d … ]]` falla, el `&&` no ejecuta el `return 0` y se llega a `return 3`. `$?` muestra el código con que terminó la función.',
            },
            {
              kind: 'order',
              prompt: 'Ordena el script: si no recibe argumentos, muestra el uso y sale con error; si no, cuenta las líneas de cada archivo.',
              lines: [
                '#!/usr/bin/env bash',
                'if [[ $# -eq 0 ]]; then',
                '    echo "uso: $0 archivo..." >&2',
                '    exit 1',
                'fi',
                'for f in "$@"; do',
                '    wc -l "$f"',
                'done',
              ],
              explain: 'La validación va al principio, para que el script termine antes de hacer nada si falta lo necesario. El mensaje de uso sale por la salida de errores (`>&2`) y `exit 1` avisa que algo falló.',
            },
            {
              kind: 'input',
              prompt: '¿Qué imprime?',
              code: `sumar() {
    echo $(( $1 + $2 ))
}
resultado=$(sumar 4 6)
echo "Resultado: $resultado"`,
              answers: ['Resultado: 10'],
              explain: 'Las funciones de Bash no devuelven valores como en otros lenguajes: imprimen. `$(sumar 4 6)` captura lo que imprime. `return` es solo para el código de salida, un número de 0 a 255.',
            },
            {
              kind: 'choice',
              prompt: '¿Cuál de estos comandos es equivalente a `[[ -d fotos ]]`?',
              options: ['test -d fotos', 'test fotos -d', '(( -d fotos ))', '[[ fotos == -d ]]'],
              answer: 0,
              explain: '`test` es el comando clásico para evaluar condiciones, y `[ … ]` es otra forma de escribirlo. `[[ … ]]` es la versión de Bash, con menos trampas de comillas. `(( … ))` es para cuentas, no para archivos.',
            },
            {
              kind: 'bug',
              prompt: 'Después de esto, `mi informe.txt` sigue existiendo y aparecen errores. ¿Qué línea tiene el problema?',
              code: ['archivo="mi informe.txt"', 'touch "$archivo"', 'rm $archivo'],
              answer: 2,
              explain: 'Sin comillas, `$archivo` se parte en el espacio y `rm` recibe dos argumentos: `mi` e `informe.txt`, que no existen. Con `rm "$archivo"` recibe uno solo, el nombre completo.',
            },
          ],
        },
      ],
    },
  ],
};
