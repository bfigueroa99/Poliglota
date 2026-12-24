# Veredictos de ramas varadas

Una línea por rama `loop/N` que una corrida dejó sin fusionar y otra juzgó: `loop/N <sha> RECUPERADO|MUERTO
motivo`. Lo juzgado no se reevalúa (`loop.py contexto` la salta mientras su punta siga en ese sha), y `MUERTO`
no exige borrar la rama: el proxy puede negar `push --delete`.

loop/9 4c598ed RECUPERADO la corrida se cortó tras empujar el cambio; rescatada por la iteración siguiente (un texto de `feedback` corregido)
loop/22 88d7157 RECUPERADO la corrida se cortó tras empujar el cambio; rescatada por el turno siguiente (la guarda de `caseSensitive` para teclas de Vim en la prosa)
loop/23 3b58e92 MUERTO la corrida (2026-12-14, reclamo de las 16:33Z) se cortó después de reclamar, sin empujar trabajo
loop/44 c9569cb RECUPERADO la corrida (2026-12-17, reclamo de las 06:34Z) se cortó tras empujar el cambio; rescatada por el turno siguiente (`ge`/`gE` sin palabra anterior van a [0, 0], como Vim)
loop/199 8364d12 RECUPERADO la corrida (2026-12-24, reclamo de las 03:17Z) se cortó tras empujar el cambio; rescatada por loop/202 (Vite deja leer el node_modules enlazado del modo paralelo, y axe espera dos cuadros)
loop/201 fa4b303 RECUPERADO la corrida (2026-12-24, reclamo de las 03:59Z) se cortó tras empujar el cambio; rescatada por loop/203 (direcciones con patrón en `:` y `@:`)
