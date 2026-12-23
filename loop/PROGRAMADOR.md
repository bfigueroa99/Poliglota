# Programador

La única ficha que dice quién dispara el loop y cada cuánto. Los demás archivos apuntan aquí, sin copiar el
nombre de la tarea ni su cadencia. El loop no crea, cambia ni borra su tarea: META solo la propone en un issue.

| Campo | Valor |
|---|---|
| Tarea | «Turnos de los loops», la rotación de `bfigueroa99/turnos-loops`: su `TAREA.md` es la ficha de esa tarea (nombre, cron, cuentas). Su despachador abre una **sesión nueva por turno** con `create_session`, con el repo `bfigueroa99/Poliglota` y acceso de escritura. Poliglota corre en ella desde el 2026-12-13 |
| Prompt | El bloque `text` de `loop/PROMPT.md`, tal cual: la rotación lo busca ahí (`PROMPTS` de su `turnos.py`) |
| Cadencia | La pone la rotación: un turno por hora, repartido entre sus proyectos según la prioridad que Benjamin elige en PantherIA. La que hubo de verdad la mide `loop.py salud` («reclamos: … mediana entre reclamos») |
| Una corrida a la vez | `rotacion.json` → `concurrencia.por_proyecto` (1): la rotación no abre otra corrida de Poliglota mientras la anterior sigue en curso |
| Otra corrida con la anterior sin cerrar | A las 6 h (`VIVA_H` de `turnos.py`): la rotación da por perdida la corrida que no cerró y el proyecto vuelve a la cola. Si cambia `VIVA_H`, cambia esta fila |
| Vencimiento del reclamo | `VENCE_HORAS` en `loop/loop.py`: vence antes de que la rotación abra otra corrida sobre una que no cerró, así la siguiente la retoma (TERMINAR) o la cuenta muerta; `loop.py check` lo compara con la fila de arriba |
| Primera iteración | Hecha a mano: Loop 1, el 2026-12-07 |
| Carga | La puerta usa 2 workers de Vitest (`VERIFICAR_HILOS=2`, el valor que pone `loop.py puerta`) para un contenedor de 4 CPU, y a la vez los demás pasos de a uno; con la carga sobre la mitad de los núcleos, todo de a uno (`VERIFICAR_CARRILES`). Lo que tarda la puerta verde lo mide `loop.py salud`; si otros agentes cargan la máquina, `loop.py puerta` separa el rojo de carga (`LOOP.md`, «Bajo carga ajena») |
| Subagentes | Cada turno es una sesión propia: tiene la herramienta Agent para la revisión. Si alguien corre la iteración como subagente, no la tiene: la revisión es `propia` y `loop.py salud` la cuenta |

Si cambia el programador (otra rotación, otra cuenta, una tarea propia), se cambia esta ficha y, si la fila
«Otra corrida con la anterior sin cerrar» baja de `VENCE_HORAS`, también `VENCE_HORAS` en el mismo commit:
`loop.py check` falla si el reclamo de una corrida cortada no vence antes de que llegue la siguiente.
