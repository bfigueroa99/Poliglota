# Marca

Paso 7 del proceso `replica-*` (skill `replica-brand`), en chico: es un tipo de puzzle dentro de Políglota, que ya
tiene su nombre, su paleta (Holograma) y su voz (Termi).

- **Nombre**: «Fábrica». Dice lo que es, no se parece al nombre de ningún juego de las referencias y encaja con la
  nave (la cubierta de producción). Las búsquedas de marca no se corrieron: es una sección de Políglota, no un
  producto.
- **Lo propio**: mineral, hielo, metal, lámina, aleación y módulo; horno, prensa y mezcladora; cada pieza con su forma
  (piedra, cristal, barra, cuadrado, rombo, chip), dibujadas para Políglota. Ícono: una fábrica con su chimenea
  (`factory` en `ui/Icons.tsx`).
- **Paleta**: la de Holograma, sin colores nuevos: las piezas usan los neones de la pantalla oscura (`--vim-*`), ya
  medidos para el Invernadero (`../invernadero/design/tokens.json`).
- **Barrido**: `python3 sweep.py <carpeta> --config docs/replica/fabrica/brand.json` (los nombres de las referencias,
  sus dominios y sus términos propios: insertadores, combinadores, paquetes de ciencia, placas de hierro y cobre).
  `frontend/src`, `backend`, `README.md` y `docs/DISEÑO.md` salen limpios (código 0).
