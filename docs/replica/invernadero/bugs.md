# Errores encontrados

Formato de `replica-test` (`bug-report.md`). Solo lo reproducido.

## B01 · S1 · El backend rechazaba el progreso de quien resolviera un puzzle del Invernadero

- **Pasos**: con cuenta, resolver un puzzle del Invernadero y esperar el guardado.
- **Esperado**: el progreso se guarda.
- **Obtenido**: `PUT /api/progress/` responde 400 («La clave «invernadero/…» de «puzzles» no tiene la forma tipo/id»)
  y no se guarda nada del progreso: tampoco la XP ni la racha de ese día.
- **Evidencia**: `PUZZLE_KINDS` en `backend/progress/validation.py` tenía solo los cuatro tipos anteriores. La prueba
  agregada en `test_progress.py` fallaba antes del arreglo.
- **Arreglo**: `invernadero` en `PUZZLE_KINDS`, y una prueba del frontend que compara la lista del backend con el
  catálogo para que no vuelvan a separarse. Arreglado en este mismo cambio.

## B02 · S3 · En el teléfono, el panel «Otro lenguaje» ensanchaba la página a 1127 px

- **Pasos**: abrir un puzzle del Invernadero en 360 o 390 px y elegir «Otro lenguaje».
- **Esperado**: el código del iniciador se desplaza dentro de su caja.
- **Obtenido**: la grilla de la pantalla tomaba el ancho del código y toda la página se desplazaba de lado.
- **Evidencia**: `invernadero.e2e.ts`, «en 360 px no se desborda…».
- **Arreglo**: columnas `minmax(0, 1fr)` y `min-width: 0` en la pantalla, el panel y los pasos. Arreglado en este
  mismo cambio.

Abiertos: ninguno.
