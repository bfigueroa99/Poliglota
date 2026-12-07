# Bitácora del loop

Una entrada por iteración, al final de «Iteraciones», con este formato (el que imprime
`python3 loop/loop.py formato`; `loop.py check` falla si este bloque y el script dicen otra cosa). Se lee
por la cola (`tail -n 60`) o con `grep`, nunca entera. El REPOSO no escribe aquí.

```text
## Loop N · MODO · AAAA-MM-DD   (MODO: REPARAR | TERMINAR | ISSUE | CONTENIDO | JUEGO | VIM | QA | BACKEND | META)
- Qué: …
- Por qué: …
- Verificación: …   (cada orden con su salida)
- Rinde: …   (producto | ruta | evidencia | borde | loop | nada)
- Revisión: …   (subagente | propia, y qué encontró)
- Modelos: …   (paso: modelo · esfuerzo, al primer intento sí o no)
- Skills: …
- Issues: …   (Refs #K, o sin pedidos)
- PR: …   (#K)
- Siguiente: … (opcional)
```

## Lecciones

Formato: `L-n · visto k · disparador → regla · evidencia (iteración, archivo)`. Vista dos veces, se
promueve a una prueba o a una guarda de `loop/loop.py`, y la entrada que lo hace lo dice.

L-1 · visto 1 · la línea base sale roja por tiempo (`Test timed out in 5000ms`, `findByRole` sin encontrar) con la máquina compartida por otros 12 loops (carga 25 a 31 en 4 CPU), y la repetición aislada también cae → bajar a `VERIFICAR_HILOS=1` (`loop/PROGRAMADOR.md`, «Carga») y repetir la base antes de tomar REPARAR: el conjunto de archivos rojos cambia de una corrida a otra · tres bases rojas (12, 15 y 3 archivos) y la cuarta verde con un rojo de carga (Loop 1, `loop/loop.py puerta --base`)

## Iteraciones

## Loop 1 · CONTENIDO · 2026-12-07
- Qué: `feedback` para las 12 opciones de `choice` que no lo tenían en el primer mundo de IA («Qué es un modelo de lenguaje»: `tokens-y-prediccion`, `ventana-de-contexto` y `entrenamiento-y-alucinaciones`, 4 por nivel); 36 explicaciones, una por opción equivocada. Sin tocar consignas, opciones, respuestas ni ids.
- Por qué: directiva §1, punto 2. IA era la pista con menos cobertura: 93 de 175 ejercicios de opciones o trampas con `feedback` (53 %; Rust, la siguiente, 72 %), contado con un script sobre las semillas; ahora 105 de 175.
- Verificación: `npx vitest run src/content/content.test.ts -t "^contenido > ia$"` → 1 passed. Línea base: tres rojas por carga (`verificar: ROJO (frontend: tests)`, 12, 15 y 3 archivos rojos por tiempo, distintos cada vez) y la cuarta, con `VERIFICAR_HILOS=1`, `LÍNEA BASE VERDE · loop: pruebas: 110, frontend: tests: 1642, backend: tests: 265` con un rojo de carga (`src/screens/Puzzles.test.tsx` pasa aislado). Puerta: `VERIFICAR_HILOS=1 loop.py puerta` → `PUERTA VERDE · sello guardado (con 1 archivos repetidos aislados por carga)`, rojo de carga en `src/screens/Puzzles.test.tsx` (pasa aislado).
- Rinde: producto
- Revisión: propia (la corrida es un subagente sin la herramienta Agent): cada `feedback` leído contra su consigna, su opción y su `explain`; ninguno contradice la explicación ni habla de la respuesta correcta; el diff solo agrega claves `feedback` y el archivo conserva el formato de `export_content`. Sin hallazgos.
- Modelos: contexto, puerta y cierre: comando; CONTENIDO: la sesión (opus) · medium, al primer intento sí; revisión: propia, en la sesión (opus) · high
- Skills: `elegir-modelo` y `elegir-skills` de skillsf99 (el catálogo no trae una skill de contenido didáctico; manda `docs/CONTENIDO.md`); `.claude/skills/engineering-code-review/SKILL.md` en la revisión propia
- Issues: sin pedidos
- PR: #49
- Siguiente: el mismo `feedback` en el mundo «Escribir buenos prompts» de IA (10 ejercicios sin él)
