# Veredictos de ramas varadas

Una línea por rama `loop/N` que una corrida dejó sin fusionar y otra juzgó: `loop/N <sha> RECUPERADO|MUERTO
motivo`. Lo juzgado no se reevalúa (`loop.py contexto` la salta mientras su punta siga en ese sha), y `MUERTO`
no exige borrar la rama: el proxy puede negar `push --delete`.

