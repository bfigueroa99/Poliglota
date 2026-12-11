# Programador

La única ficha que dice quién dispara el loop y cada cuánto. Los demás archivos apuntan aquí, sin copiar el
nombre de la tarea ni su cadencia. El loop no crea, cambia ni borra su tarea: META solo la propone en un issue.

| Campo | Valor |
|---|---|
| Tarea | La crea Benjamin desde claude.ai (no desde una sesión: una tarea creada por un agente no guarda conectores ni repos), con una **sesión nueva por disparo** y el repo `bfigueroa99/Poliglota` con acceso de escritura. *(pendiente: todavía no existe)* |
| Prompt | El de `loop/PROMPT.md`, tal cual |
| Cadencia inicial | Una vez al día, fuera de la franja de 6 a 9 h de Santiago. Sube solo con datos de `loop.py salud` y del gasto de la cuenta |
| Cadencia mínima entre disparos | 4 h |
| Iteraciones simultáneas | hasta 2 a la vez (`PARALELO` en `loop/loop.py`; `LOOP_MAX_PARALELO=N` lo cambia para una corrida, y `1` vuelve a una sola). Cada una en su worktree, con su ítem (`reclamar --item`), y dos corridas vigentes nunca toman el mismo modo, issue o rama varada. Correr más de una exige que algo dispare más de una (otra tarea, o una a mano): eso lo decide el dueño *(pendiente)* |
| Vencimiento del reclamo | `VENCE_HORAS` en `loop/loop.py` (3,5 h): vence antes del disparo siguiente aun con la cadencia mínima; `loop.py check` lo compara con la fila de arriba |
| Primera iteración | A mano, con `/iteracion`, mirándola, antes de programarla *(pendiente)* |
| Carga | La puerta tarda unos 3,5 min con 2 workers de Vitest (`VERIFICAR_HILOS=2`, el valor que pone `loop.py puerta`) en un contenedor de 4 CPU compartido. Si corre junto a otros loops, o con dos iteraciones del mismo loop a la vez, se escalonan las puertas o se baja a 1 worker (`VERIFICAR_HILOS=1`) |
| Subagentes | Corrido como sesión propia, tiene la herramienta Agent para la revisión. Lanzado como subagente de una rotación de varios loops, no la tiene: la revisión es `propia` y `loop.py salud` la cuenta |

Si cambia el programador (otra cadencia, una rotación con otros proyectos), se cambia esta ficha y, si la
cadencia mínima baja de 4 h, `VENCE_HORAS` en el mismo commit: `loop.py check` falla si el reclamo ya no vence
antes del disparo siguiente.
