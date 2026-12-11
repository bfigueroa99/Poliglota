# Bitácora: una entrada por archivo

Cada iteración del loop escribe su entrada en `N.md` (N, el número de su rama `loop/N`), con el formato de
`python3 loop/loop.py formato` y una sola entrada por archivo. Así dos iteraciones simultáneas no tocan el
mismo archivo y sus PR se fusionan en `dev` sin conflicto. `loop.py` lee estas entradas junto con las viejas
de `loop/BITACORA.md`, donde siguen la cabecera y las «Lecciones». `loop.py check` revisa cada archivo.
