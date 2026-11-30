# Diseño de Políglota

## Para qué

Aprender Vim, Rust y otros lenguajes de programación con algo que dé ganas de volver cada día: lecciones cortas,
práctica inmediata y un juego alrededor (niveles, XP, estrellas, rachas, logros). El pedido original: «una app para
aprender Vim, Rust y todos los lenguajes de programación, didáctica y gamificada, con niveles».

## Metas

- Didáctica primero: cada nivel enseña **una** idea, la practica enseguida y explica cada respuesta, acierte o no.
- Vim se aprende **escribiendo Vim**, no leyendo sobre Vim: los retos corren en un editor Vim dentro de la app.
- Gamificación que premia buenos hábitos: el par de teclas en Vim premia la forma eficiente, no solo llegar.
- Sumar un lenguaje es escribir datos (`src/content/<id>.ts`), no tocar la app.
- Funciona sin servidor, en el celular y en el computador.

## No-metas (por ahora)

- Ejecutar código de los lenguajes: los ejercicios se corrigen sin compilar (elegir, completar, ordenar, encontrar
  el error). Ver «Lo que queda abierto».
- Cubrir «todos» los lenguajes desde el día uno: hay once pistas y el formato está pensado para sumar más.
- Pagos, ligas, notificaciones insistentes o vidas que se compran: nada que presione a jugar por la razón equivocada.

## Enfoques considerados

1. **App web estática** (el primer paso): React + Vite, sin backend, progreso en `localStorage`. Corre en
   cualquier dispositivo y permite un editor Vim interactivo. Contra: el progreso no viaja entre dispositivos y no
   hay ranking.
2. **App de terminal (TUI)**: muy a tono con Vim, pero excluye el celular y complica la gamificación visual.
3. **Web con backend** (elegido después, a pedido): `frontend/` y `backend/` en Django, con cuentas, progreso
   sincronizado, ranking y el contenido editable en el admin. La app sigue funcionando sola (sin servidor) con el
   contenido empaquetado, así el primer enfoque no se pierde.

## Decisiones

- **Un Vim propio** (`frontend/src/vim/engine.ts`) en vez de embeber un editor con modo Vim: así cada reto se verifica en
  los tests con el mismo motor que usa la app (la `solution` de cada reto se ejecuta), se cuentan las teclas exactas
  y se pueden restringir teclas por reto. El costo es mantener la fidelidad con Vim: cada comportamiento tiene un
  test comparado con Vim real.
- **Estructura de Vim**: capítulos temáticos que cierran con un jefe que mezcla todo el capítulo, los modos presentados contrastando
  la misma tecla en modo normal y en insertar, y los comandos enseñados como gramática (operador + movimiento u
  objeto). Ideas tomadas de cursos interactivos de Vim como Vim Hero; el texto y los ejercicios son propios.
- **Vidas y cola de reintentos**: un error cuesta una vida y el ejercicio vuelve al final, para que nadie termine
  un nivel sin haber acertado todo al menos una vez.
- **Estrellas**: 3 − errores − retos de Vim sobre el par − textos de mecanografía bajo la meta (mínimo 1). Repetir un nivel ya dominado da la mitad de XP la
  primera vez del día y nada después, salvo que se mejoren las estrellas.
- **Racha** por días del calendario local; **meta diaria** de XP configurable.
- **Navegación por hash** con nombres simples (`#pista-rust`, `#nivel-rust--hola-mundo`): el build funciona abierto desde cualquier carpeta o servidor estático, y los enlaces a una pista o a un nivel se pueden compartir.
- **Contenido como datos validados**: `validateTrack` revisa ids, respuestas y retos; los tests fallan si un nivel
  está roto.

- **Django como backend**, a pedido: cuentas con sesión y CSRF, progreso como JSON validado de forma estricta
  (el cliente fusiona dispositivos con `mergeProgress`; el servidor guarda), XP por eventos para el ranking
  semanal, y el contenido en la base de datos con su admin. El editor Vim y la corrección de ejercicios quedan en
  el navegador: tienen que responder a cada tecla.
- **Las semillas JSON son la fuente del contenido** (`backend/content/seeds/`): Django las importa y exporta
  idénticas, y la app las empaqueta. Lo que se edita en el admin vuelve al repo exportándolo, y la puerta del
  frontend valida los retos de Vim (solo el motor en TypeScript puede ejecutarlos).
- **Carga por pista**: la app arranca con un índice liviano (ids, títulos y cuántos ejercicios hay) y baja cada
  pista al jugarla. El JavaScript inicial no crece con el contenido (de unos 330 KB comprimidos a 115).
- **Repaso espaciado** (cajas de Leitner, 1-3-7-21-60 días): lo que costó vuelve al día siguiente y después cada vez más espaciado; sin esto, lo
  aprendido en un mundo no volvía nunca.
- **La racha pide aprender**: avanza con un nivel nuevo, mejores estrellas, o un repaso o práctica de 5
  ejercicios; repetir lo dominado no la sostiene y da poca XP. Los protectores de racha se ganan (uno cada 7 días,
  hasta 2), nunca se compran.
- **Mecánicas de hábito de Duolingo, sin lo que presiona** (recon y paridad en `docs/replica/`, con las skills
  `replica-*` de skillsf99): tres **misiones del día** (siempre una de XP; la semilla es el día, así que todos los
  dispositivos ven las mismas), un **desafío del mes** (30 misiones dan la insignia del mes), un **modo legendario**
  por nivel (se abre con 3 estrellas: sin lección ni ayudas, una vida y dentro del par), la **guía** de cada mundo, y
  en el perfil la XP de la semana y el **calendario de la racha** con los días que cubrió un protector. Cumplir las
  tres misiones da **XP doble en las 3 partidas siguientes**, contadas en partidas y no en minutos: un premio con reloj
  empieza en el acto y empuja a apurarse (una queja documentada sobre el original). Las misiones cuentan solo niveles
  que dieron XP, para que repetir lo de hoy no las cumpla.
- **Accesible**: el editor Vim y la mecanografía anuncian lo que pasa a un lector de pantalla; nada se comunica
  solo con color; todo se puede jugar con teclado (revisión con WCAG 2.2).
- **Pruebas de pantallas con Testing Library, no instantáneas**: cada pantalla se juega en jsdom como la juega
  alguien (por rol y nombre, con teclas de verdad) y pasa axe. Lo que jsdom no ve (contraste, diseño, scroll) se
  revisa en un navegador. Las instantáneas del DOM se descartaron: se rompen con cada cambio de estilo y no dicen
  si algo funciona.
- **Seguridad del backend**: límites de intentos en el login y el registro (nginx y Django), claves de ejemplo
  rechazadas, tope de XP por envío, cabeceras de seguridad en nginx; para internet, ver `backend/README.md`.

## Lo que queda abierto

- Las **ligas** del original (divisiones semanales con ascensos y descensos): están en las no-metas, así que no se
  hicieron. Si se quieren, el ranking semanal ya suma la XP por semana y es la base. Tampoco hay amigos, meta ni
  reparación de racha, ni desafíos contra reloj (`docs/replica/parity.md`).

- Ejercicios que ejecuten código de verdad (la zona de código de la Práctica ya corre JavaScript en un Web Worker): Python con Pyodide; SQL con sql.js.
- Ejercicios de arreglar el error escribiendo la línea corregida, no solo encontrándola.
- Más retroalimentación por opción equivocada en el contenido (el formato ya existe: `feedback`).
- Más pistas (Java, C++, Haskell, Kotlin…) y más mundos en las que tienen tres.
