# Marca

Paso 7 del proceso `replica-*` (skill `replica-brand`), en chico: no se lanza una app, se agrega un tipo de puzzle a
Políglota, que ya tiene su nombre, su paleta (Holograma) y su voz (Termi).

- **Nombre**: «Invernadero». Dice lo que es (cultivar), no se parece en sonido, forma ni sentido al título de la
  referencia, y encaja con la nave de Holograma (la bahía de cultivo). Las búsquedas de marca no se corrieron: es el
  nombre de una sección dentro de Políglota, no un producto.
- **Paleta**: la de Holograma, sin colores nuevos (`design/tokens.json`, 0 fallas de contraste).
- **Ícono**: un brote en su bandeja (`sprout` en `ui/Icons.tsx`), dibujado para Políglota.
- **Voz**: la de la app, en español neutro y tuteando; los mensajes del bot dicen qué pasó y dónde («Acción 7: hacia
  el este desde (3, 2) hay un pilar; el bot no se movió.»).
- **Barrido**: `python3 sweep.py <carpeta> --config docs/replica/invernadero/brand.json` (el título de la
  referencia, su dominio y los nombres de su API). `frontend/`, `backend/`, `README.md` y `docs/DISEÑO.md` salen limpios (código 0). Los únicos
  hallazgos están en `docs/replica/invernadero/` (las fuentes del recon y la propia lista del barrido), que es la
  carpeta de planificación donde ese nombre corresponde. `sweep.py` solo salta `replica/` en la raíz del repo; aquí
  vive en `docs/`, por eso se barre por carpeta.
