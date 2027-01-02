// Permisos, el tipo de puzzle de Linux (ver ../types.ts): dejar que cada uno pueda lo que le toca, y nada más, con
// `chmod`, `chown` y `chgrp`. Nada corre de verdad: es un modelo en TypeScript (perms.ts), comparado con Linux.

import type { PuzzleKind } from '../types';
import { Permisos } from './Permisos';
import { PERMISOS, type PermisosDef } from './puzzles';

export type { PermisosDef } from './puzzles';

export const permisos: PuzzleKind<PermisosDef> = {
  id: 'permisos',
  name: 'Permisos',
  tagline: 'Deja que cada cuenta pueda justo lo que le toca, con chmod, chown y chgrp, como en un servidor Linux.',
  howTo: [
    'Cada archivo tiene un **dueño**, un **grupo** y nueve letras, como en `ls -l`: tres para el dueño, tres para el grupo y tres para el resto. `r` es leer, `w` escribir y `x` ejecutar.',
    '',
    '- Linux mira en orden: si eres el dueño, valen las letras del dueño; si no, si eres del grupo, las del grupo; si no, las del resto. No se suman.',
    '- Para llegar a un archivo hay que pasar por cada carpeta de arriba, y pasar pide `x`. Ver qué hay en una carpeta con `ls` pide `r`; crear o borrar algo en ella, `w` y `x`.',
    '- Un script se corre con `r` y `x`: su intérprete tiene que leerlo.',
    '- `chmod 640 archivo` pone las letras en números (`r` 4, `w` 2, `x` 1); `chmod g+w`, `o-r` o `u=rwx` cambia solo las de `u` (dueño), `g` (grupo), `o` (resto) o `a` (todos).',
    '- `chown luis archivo` cambia el dueño, `chown luis:ventas archivo` el dueño y el grupo, y `chgrp ventas archivo` solo el grupo. `-R` llega a todo lo que hay dentro de una carpeta.',
    '- Un comando que falla o no cambia nada no cuenta, y **Deshacer** quita el último.',
    '',
    '> Con los comandos justos son 3 estrellas; con uno o dos de más, 2; con más, 1. Aquí no hay ACL, umask, setuid, setgid ni sticky bit.',
  ].join('\n'),
  puzzles: PERMISOS,
  Component: Permisos,
};

export default permisos;
