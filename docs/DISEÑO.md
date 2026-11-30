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

- Cuentas, sincronización entre dispositivos o rankings: el progreso vive en el navegador (se puede exportar).
- Ejecutar código de los lenguajes: los ejercicios se corrigen sin compilar (elegir, completar, ordenar, encontrar
  el error). Ver «Lo que queda abierto».
- Cubrir «todos» los lenguajes desde el día uno: hay nueve pistas y el formato está pensado para sumar más.

## Enfoques considerados

1. **App web estática (elegido)**: React + Vite, sin backend, progreso en `localStorage`. Corre en cualquier
   dispositivo, se publica como archivos estáticos y permite un editor Vim interactivo. Contra: el progreso no
   viaja entre dispositivos (mitigado con exportar/importar).
2. **App de terminal (TUI)**: muy a tono con Vim, pero excluye el celular, complica la gamificación visual y obliga
   a cada persona a instalar algo.
3. **Web con backend y cuentas**: progreso sincronizado y rankings, a cambio de un servidor, autenticación y datos
   personales que cuidar. No hace falta para empezar; el modelo de progreso (`Progress`) es JSON y se podría
   subir a un servidor más adelante.

## Decisiones

- **Un Vim propio** (`src/vim/engine.ts`) en vez de embeber un editor con modo Vim: así cada reto se verifica en
  los tests con el mismo motor que usa la app (la `solution` de cada reto se ejecuta), se cuentan las teclas exactas
  y se pueden restringir teclas por reto. El costo es mantener la fidelidad con Vim: cada comportamiento tiene un
  test comparado con Vim real.
- **Estructura de Vim**: capítulos temáticos que cierran con un repaso (el jefe), los modos presentados contrastando
  la misma tecla en modo normal y en insertar, y los comandos enseñados como gramática (operador + movimiento u
  objeto). Ideas tomadas de cursos interactivos de Vim como Vim Hero; el texto y los ejercicios son propios.
- **Vidas y cola de reintentos**: un error cuesta una vida y el ejercicio vuelve al final, para que nadie termine
  un nivel sin haber acertado todo al menos una vez.
- **Estrellas**: 3 − errores − retos sobre el par (mínimo 1). Repetir un nivel da la mitad de XP salvo que se
  mejoren las estrellas: se premia practicar sin que convenga «farmear».
- **Racha** por días del calendario local; **meta diaria** de XP configurable.
- **Navegación por hash** con nombres simples (`#pista-rust`, `#nivel-rust--hola-mundo`): el build funciona abierto desde cualquier carpeta o servidor estático, y los enlaces a una pista o a un nivel se pueden compartir.
- **Contenido como datos validados**: `validateTrack` revisa ids, respuestas y retos; los tests fallan si un nivel
  está roto.

## Lo que queda abierto

- Ejercicios que ejecuten código de verdad: JavaScript en un Web Worker; Python con Pyodide; Rust contra el
  Playground de Rust (necesita red).
- Repaso espaciado: volver a mostrar ejercicios fallados días después.
- Más pistas (Java, C++, Haskell, Kotlin…) y más mundos en las que hay.
- Sincronizar el progreso entre dispositivos.
