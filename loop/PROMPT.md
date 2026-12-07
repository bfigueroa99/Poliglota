# Prompt canónico de la tarea programada

Es lo que pega quien crea la tarea (ver `loop/PROGRAMADOR.md`) o lo que inyecta otra herramienta, tal cual.
`loop.py check` comprueba que pese menos de 2.500 bytes, que mande leer la skill y que no traiga hechos que
envejecen (crons, cadencias, números de iteración, ids de sesión o de tarea, conteos).

```text
Haz UNA iteración del loop de Políglota (repo bfigueroa99/Poliglota). Nadie mira: no preguntes, decide y registra.
1. Si falta el checkout del repo, agrégalo con acceso de escritura y clónalo. Si el clon está en una rama
   loop/* o tiene cambios, no lo toques: abre un worktree propio desde origin/dev. Si no:
   git fetch -q origin dev && git checkout -q --detach origin/dev
2. Lee .claude/skills/iteracion/SKILL.md de ese checkout (no la copia que cargó la sesión) y síguela entera,
   con LOOP.md. Si algo de este prompt la contradice, manda la skill.
3. master es del dueño: nunca commit, push, PR ni merge hacia ella; nunca --force ni push directo a dev.
   No crees, cambies ni borres tareas programadas. Nunca leas ni imprimas secretos.
4. El turno terminado es la corrida terminada: nada queda corriendo en segundo plano. Lo largo se espera con
   loop.py esperar, en primer plano.
5. Termina con 3 a 5 líneas: modo, qué cambió y el PR, o REPOSO y por qué; y los issues nuevos para el dueño.
```
