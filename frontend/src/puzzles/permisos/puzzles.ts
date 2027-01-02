// Los puzzles de Permisos: un árbol chico (escrito como las líneas de `ls -l`), quién es quién y qué tiene que poder o
// no poder hacer cada uno. La solución guardada pone el par; las pruebas (puzzles.test.ts) comprueban que la cumple y
// que ninguna con menos comandos lo logra, y perms.test.ts compara el motor con Linux.

import type { PuzzleDef } from '../types';
import { run, type Action, type Node, type Rule, type World } from './perms';

export interface PermisosDef extends PuzzleDef {
  /** Qué pasa, en mini-markdown. */
  story: string;
  world: World;
  rules: readonly Rule[];
  /** Una forma con el par de comandos. */
  solution: readonly string[];
  /** Una pista corta, en mini-markdown. */
  hint: string;
  /** Lo que conviene recordar, al resolverlo. */
  lesson: string;
}

/** Una línea como las de `ls -l`, sin lo que no importa: `-rw-r----- ana equipo informe.txt`. */
export function node(line: string): Node {
  const [perms, owner, group, path] = line.split(/\s+/);
  if (!/^[-d]([-r][-w][-x]){3}$/.test(perms) || !path) throw new Error(`línea mal escrita: ${line}`);
  const mode = [...perms.slice(1)].reduce((m, ch) => (m << 1) | (ch === '-' ? 0 : 1), 0);
  return { path, dir: perms[0] === 'd', owner, group, mode };
}

/** Los usuarios, cada uno con sus grupos; los grupos que existen salen de ahí. */
function world(users: Record<string, string[]>, lines: string[]): World {
  const groups = [...new Set([...Object.values(users).flat(), ...lines.map((l) => node(l).group)])];
  return { users, groups, nodes: lines.map(node) };
}

const can = (user: string, action: Action, path: string): Rule => ({ user, action, path, can: true });
const cannot = (user: string, action: Action, path: string): Rule => ({ user, action, path, can: false });

/** Lo que dejan unos comandos. Los de un puzzle siempre salen bien: lo comprueban las pruebas. */
export function play(lines: readonly string[], from: World): World {
  return lines.reduce((w, line) => {
    const out = run(w, line);
    if (!out.ok) throw new Error(`${line}: ${out.text}`);
    return out.world;
  }, from);
}

export const PERMISOS: PermisosDef[] = [
  {
    id: 'solo-el-equipo',
    title: 'Solo el equipo',
    difficulty: 1,
    story: 'El informe del mes es de `ana`, y el resto de `equipo` tiene que poder leerlo. Hoy lo lee cualquier cuenta del servidor.',
    world: world({ ana: ['ana', 'equipo'], bruno: ['bruno', 'equipo'], carla: ['carla'] }, ['-rw-r--r-- ana equipo informe.txt']),
    rules: [
      can('ana', 'leer', 'informe.txt'),
      can('ana', 'escribir', 'informe.txt'),
      can('bruno', 'leer', 'informe.txt'),
      cannot('bruno', 'escribir', 'informe.txt'),
      cannot('carla', 'leer', 'informe.txt'),
      cannot('carla', 'escribir', 'informe.txt'),
    ],
    solution: ['chmod 640 informe.txt'],
    hint: '`carla` no es la dueña ni es de `equipo`: le tocan las tres últimas letras.',
    lesson: 'Cada archivo tiene tres juegos de letras: el del dueño, el del grupo y el del resto. A `carla` le tocaba el del resto, `r--`; con `o-r`, o con `640`, queda en `---`.',
  },
  {
    id: 'el-script-no-corre',
    title: 'El script no corre',
    difficulty: 1,
    story: '`ana` escribió `copia.sh` y al correrlo recibe `Permission denied`. Tiene que poder correrlo; `bruno` puede leerlo, pero no correrlo.',
    world: world({ ana: ['ana'], bruno: ['bruno'] }, ['-rw-r--r-- ana ana copia.sh']),
    rules: [
      can('ana', 'correr', 'copia.sh'),
      can('ana', 'escribir', 'copia.sh'),
      can('bruno', 'leer', 'copia.sh'),
      cannot('bruno', 'correr', 'copia.sh'),
      cannot('bruno', 'escribir', 'copia.sh'),
    ],
    solution: ['chmod u+x copia.sh'],
    hint: 'Solo a la dueña le falta una letra. `u` es el dueño.',
    lesson: 'Correr un archivo pide `x`, y un script además pide `r`, porque su intérprete lo lee. `u+x` agrega `x` solo al dueño y deja lo demás como estaba; en octal sería `744`.',
  },
  {
    id: 'la-carpeta-cerrada',
    title: 'La carpeta cerrada',
    difficulty: 1,
    story: 'En `privado/` están las notas de `ana`. `bruno`, de su grupo, tiene que poder leerlas (sin cambiarlas), y `carla` ni siquiera puede entrar.',
    world: world({ ana: ['ana', 'equipo'], bruno: ['bruno', 'equipo'], carla: ['carla'] }, ['drwx------ ana equipo privado', '-rw-r----- ana equipo privado/notas.txt']),
    rules: [
      can('ana', 'crear', 'privado'),
      can('ana', 'leer', 'privado/notas.txt'),
      can('ana', 'escribir', 'privado/notas.txt'),
      can('bruno', 'leer', 'privado/notas.txt'),
      cannot('bruno', 'escribir', 'privado/notas.txt'),
      cannot('bruno', 'borrar', 'privado/notas.txt'),
      cannot('carla', 'entrar', 'privado'),
      cannot('carla', 'listar', 'privado'),
    ],
    solution: ['chmod g+x privado'],
    hint: 'Las notas ya dejan leer al grupo. Mira la carpeta: ¿qué letra hace falta para pasar por ella?',
    lesson: 'Para llegar a un archivo hay que pasar por cada carpeta de arriba, y pasar pide `x` en ella. Con solo `x`, `bruno` abre lo que conoce por su nombre; para ver la lista con `ls` le faltaría `r`.',
  },
  {
    id: 'el-dueno-primero',
    title: 'El dueño va primero',
    difficulty: 2,
    story: 'El servicio de registros corre como `tito` y escribe en `bitacora.log`. Si alguien toma el servicio, que no pueda leer lo ya escrito: solo lo lee `auditoria`. `tito` también está en `auditoria`.',
    world: world({ tito: ['tito', 'auditoria'], fede: ['fede', 'auditoria'], bruno: ['bruno'] }, ['-rw-r--r-- tito auditoria bitacora.log']),
    rules: [
      can('tito', 'escribir', 'bitacora.log'),
      cannot('tito', 'leer', 'bitacora.log'),
      can('fede', 'leer', 'bitacora.log'),
      cannot('fede', 'escribir', 'bitacora.log'),
      cannot('bruno', 'leer', 'bitacora.log'),
      cannot('bruno', 'escribir', 'bitacora.log'),
    ],
    solution: ['chmod 240 bitacora.log'],
    hint: 'Para `tito` solo cuentan las letras del dueño, aunque sea del grupo.',
    lesson: 'Linux mira en orden: si eres el dueño, valen las letras del dueño y nada más; si no, las del grupo; si no, las del resto. No se suman: `tito` tiene `-w-` aunque su grupo tenga `r--`.',
  },
  {
    id: 'solo-ops',
    title: 'Nadie más que ops',
    difficulty: 2,
    story: '`ana` mantiene `deploy.sh`, pero solo los de `ops` lo corren: ni `bruno` ni ella misma desde su cuenta. Hoy lo corre cualquiera.',
    world: world({ ana: ['ana'], dani: ['dani', 'ops'], eva: ['eva', 'ops'], bruno: ['bruno'] }, ['-rwxr-xr-x ana ana deploy.sh']),
    rules: [
      can('dani', 'correr', 'deploy.sh'),
      can('eva', 'correr', 'deploy.sh'),
      can('ana', 'leer', 'deploy.sh'),
      can('ana', 'escribir', 'deploy.sh'),
      cannot('ana', 'correr', 'deploy.sh'),
      cannot('dani', 'escribir', 'deploy.sh'),
      cannot('eva', 'escribir', 'deploy.sh'),
      cannot('bruno', 'correr', 'deploy.sh'),
      cannot('bruno', 'escribir', 'deploy.sh'),
    ],
    solution: ['chgrp ops deploy.sh', 'chmod 650 deploy.sh'],
    hint: 'Hoy `dani` y `bruno` caen en el mismo juego de letras, el del resto. Para separarlos, el archivo tiene que ser de otro grupo.',
    lesson: 'Los permisos no nombran personas: nombran al dueño, a un grupo y al resto. Para «solo estos», se arma un grupo con ellos y el archivo pasa a ese grupo con `chgrp`. Después, `650`: la dueña lo edita, `ops` lo lee y lo corre, y el resto nada.',
  },
  {
    id: 'el-sitio-de-luis',
    title: 'El sitio pasa a luis',
    difficulty: 2,
    story: 'El sitio pasa de `ana` a `luis`, con el grupo `ventas`: `luis` cambia las páginas, `bruno` las lee y `ana` ya no entra.',
    world: world({ ana: ['ana'], luis: ['luis', 'ventas'], bruno: ['bruno', 'ventas'] }, [
      'drwxr-x--- ana ana sitio',
      '-rw-r----- ana ana sitio/index.html',
      '-rw-r----- ana ana sitio/estilos.css',
    ]),
    rules: [
      can('luis', 'escribir', 'sitio/index.html'),
      can('luis', 'escribir', 'sitio/estilos.css'),
      can('luis', 'crear', 'sitio'),
      can('bruno', 'leer', 'sitio/index.html'),
      cannot('bruno', 'escribir', 'sitio/index.html'),
      cannot('bruno', 'escribir', 'sitio/estilos.css'),
      cannot('bruno', 'crear', 'sitio'),
      cannot('ana', 'entrar', 'sitio'),
      cannot('ana', 'listar', 'sitio'),
    ],
    solution: ['chown -R luis:ventas sitio'],
    hint: 'Los permisos ya están bien: falta de quién es todo. Hay una opción que llega a lo que está dentro.',
    lesson: '`dueño:grupo` cambia las dos cosas de una vez, y `-R` las cambia en la carpeta y en todo lo que tiene dentro. `ana` queda en el resto, con `---`.',
  },
  {
    id: 'carpeta-compartida',
    title: 'Una carpeta para el equipo',
    difficulty: 3,
    story: 'En `compartido/` tienen que poder crear archivos `ana`, `bruno` y `carla`; nadie más entra: ni `dani`, ni `eva`, ni `fede`. El plan es de `bruno`, que lo cambia: `carla` lo lee, pero no lo cambia.',
    world: world({ ana: ['ana'], bruno: ['bruno', 'equipo'], carla: ['carla', 'equipo'], dani: ['dani'], eva: ['eva'], fede: ['fede'] }, [
      'drwxr-xr-x ana ana compartido',
      '-rw-rw-r-- bruno equipo compartido/plan.txt',
    ]),
    rules: [
      can('ana', 'crear', 'compartido'),
      can('bruno', 'crear', 'compartido'),
      can('carla', 'crear', 'compartido'),
      cannot('dani', 'entrar', 'compartido'),
      cannot('eva', 'entrar', 'compartido'),
      cannot('fede', 'entrar', 'compartido'),
      cannot('dani', 'listar', 'compartido'),
      can('bruno', 'escribir', 'compartido/plan.txt'),
      can('carla', 'leer', 'compartido/plan.txt'),
      cannot('carla', 'escribir', 'compartido/plan.txt'),
      cannot('ana', 'escribir', 'compartido/plan.txt'),
    ],
    solution: ['chgrp equipo compartido', 'chmod 770 compartido', 'chmod g-w compartido/plan.txt'],
    hint: 'Crear un archivo es cambiar la carpeta: pide `w` y `x` en ella. Y la carpeta y el plan necesitan cosas distintas del grupo.',
    lesson: 'Crear y borrar escriben en la carpeta, no en el archivo. Por eso `carla` no puede cambiar `plan.txt`, pero sí **borrarlo**: tiene `w` en `compartido/`. Protegerlo de eso pide el sticky bit, que aquí no está.',
  },
  {
    id: 'el-camino-entero',
    title: 'El camino entero',
    difficulty: 3,
    story: '`gabi` cambia la página y `hugo` la lee, los dos de `web`. `bruno` no entra a `proyectos/web/` ni ve qué hay en `proyectos/`. Hoy `gabi` y `hugo` no llegan.',
    world: world({ ana: ['ana'], gabi: ['gabi', 'web'], hugo: ['hugo', 'web'], bruno: ['bruno'] }, [
      'drwx------ ana ana proyectos',
      'drwxr-x--- ana web proyectos/web',
      '-rw-r----- ana web proyectos/web/index.html',
    ]),
    rules: [
      can('ana', 'crear', 'proyectos'),
      can('ana', 'crear', 'proyectos/web'),
      can('gabi', 'escribir', 'proyectos/web/index.html'),
      can('hugo', 'leer', 'proyectos/web/index.html'),
      cannot('hugo', 'escribir', 'proyectos/web/index.html'),
      cannot('hugo', 'crear', 'proyectos/web'),
      cannot('gabi', 'crear', 'proyectos'),
      cannot('bruno', 'entrar', 'proyectos/web'),
      cannot('bruno', 'listar', 'proyectos'),
      cannot('bruno', 'crear', 'proyectos'),
    ],
    solution: ['chmod o+x proyectos', 'chown gabi proyectos/web/index.html'],
    hint: 'Primero, por qué carpeta no pasan. Después: `gabi` y `hugo` son del mismo grupo, así que el grupo no los separa.',
    lesson: 'Una carpeta con solo `x` para el resto se atraviesa sin poder listarla: `bruno` pasa por `proyectos/`, no ve qué tiene y se topa con `web/`, que lo frena. Y a dos personas del mismo grupo las separa el dueño.',
  },
];
