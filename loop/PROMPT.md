# Prompt canónico de la tarea programada

Es lo que pega quien crea la tarea (ver `loop/PROGRAMADOR.md`) o lo que inyecta otra herramienta, tal cual.
`loop.py check` comprueba que pese menos de 2.500 bytes, que mande leer la skill y que no traiga hechos que
envejecen (crons, cadencias, números de iteración, ids de sesión o de tarea, conteos).

**Varias a la vez.** El mismo prompt sirve para N corridas simultáneas: se dispara N veces (N tareas, o la
misma a mano) y cada una trabaja en su worktree. El tope es `PARALELO` en `loop/loop.py` (hoy 2, con su fila
en `loop/PROGRAMADOR.md`); `LOOP_MAX_PARALELO=N` en el entorno de una corrida lo cambia y `1` vuelve a una
sola. Con el tope lleno, o si el modo o issue que le toca ya lo tomó otra corrida vigente, `reclamar` sale 2
y la corrida termina sin hacer nada. Qué protege qué: `LOOP.md` §3, «Iteraciones simultáneas».

```text
Haz UNA iteración del loop de Políglota (repo bfigueroa99/Poliglota). Nadie mira: no preguntes, decide y registra.
1. Si falta el checkout del repo, agrégalo con acceso de escritura y clónalo. Puede haber otras iteraciones
   corriendo a la vez: no toques el checkout ni sus ramas; trabaja en un worktree propio:
   git fetch -q origin dev && git worktree add -q --detach "$(mktemp -d)/p" origin/dev
2. Lee .claude/skills/iteracion/SKILL.md de ese checkout (no la copia que cargó la sesión) y síguela entera,
   con LOOP.md. Si algo de este prompt la contradice, manda la skill.
3. master es del dueño: nunca commit, push, PR ni merge hacia ella; nunca --force ni push directo a dev.
   No crees, cambies ni borres tareas programadas. Nunca leas ni imprimas secretos.
4. El turno terminado es la corrida terminada: nada queda corriendo en segundo plano. Lo largo se espera con
   loop.py esperar, en primer plano.
5. Termina con 3 a 5 líneas: modo, qué cambió y el PR, o REPOSO y por qué; y los issues nuevos para el dueño.
```
