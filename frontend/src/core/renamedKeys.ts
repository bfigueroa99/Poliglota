// Las claves del repaso que cambiaron. La clave de un ejercicio sale de su contenido (review.ts, `exerciseKey`): al
// reescribir su consigna o su material, la clave es otra, y lo que el jugador tenía en el repaso quedaría apuntando a
// un ejercicio que ya no existe. Esta tabla lleva cada clave vieja a la nueva; `renameReviewKeys` la aplica al leer el
// progreso y al traerlo del servidor. La prueba de contenido comprueba que cada clave nueva sea de un ejercicio que
// existe y que ninguna vieja lo sea.
//
// 2026-12-03: las consignas que suponían la lección a la vista («con la función de la lección…»), reescritas para
// que se entiendan solas, porque los ejercicios ahora vuelven sin la lección (repaso, rondas y desafío).

/** Clave vieja → clave nueva. */
export const RENAMED_KEYS: Readonly<Record<string, string>> = {
  'ia/dar-contexto/eaeed315': 'ia/dar-contexto/51d83679',
  'ia/jefe-agentes/4d492a68': 'ia/jefe-agentes/8bab920a',
  'matematicas/demostraciones/5f47731f': 'matematicas/demostraciones/2034848c',
  'algoritmos/pilas-y-colas/7732b95b': 'algoritmos/pilas-y-colas/a5413664',
  'algoritmos/recursion/cae3a59d': 'algoritmos/recursion/d19f140a',
  'algoritmos/ordenamientos-simples/c52d8e53': 'algoritmos/ordenamientos-simples/78d8f90d',
  'algoritmos/merge-y-quick/050cc103': 'algoritmos/merge-y-quick/8fbb3ee0',
  'algoritmos/jefe-recursion-y-orden/6e81d396': 'algoritmos/jefe-recursion-y-orden/cb5bbfc4',
  'algoritmos/jefe-recursion-y-orden/07493dd7': 'algoritmos/jefe-recursion-y-orden/b1665fad',
  'algoritmos/arboles-de-busqueda/9013cf88': 'algoritmos/arboles-de-busqueda/1750e3ba',
  'algoritmos/grafos-bfs-dfs/beb3fc4d': 'algoritmos/grafos-bfs-dfs/79f94c49',
  'algoritmos/grafos-bfs-dfs/ac086342': 'algoritmos/grafos-bfs-dfs/e3f4c558',
  'algoritmos/jefe-arboles-y-grafos/91efdfed': 'algoritmos/jefe-arboles-y-grafos/4ecbe5c7',
  'algoritmos/jefe-arboles-y-grafos/32265e8e': 'algoritmos/jefe-arboles-y-grafos/cb0fbe06',
  'algoritmos/programacion-dinamica/6d3b0644': 'algoritmos/programacion-dinamica/74f77c7d',
  'teoria-de-la-computacion/afd/ddafb7c9': 'teoria-de-la-computacion/afd/766b6030',
  'teoria-de-la-computacion/afd/62137654': 'teoria-de-la-computacion/afd/91e3721a',
  'teoria-de-la-computacion/afn/adc0a865': 'teoria-de-la-computacion/afn/3a058941',
  'teoria-de-la-computacion/afn/7886bc01': 'teoria-de-la-computacion/afn/8314f15e',
  'teoria-de-la-computacion/pila-y-chomsky/af602306': 'teoria-de-la-computacion/pila-y-chomsky/ad45f6cc',
  'teoria-de-la-computacion/maquinas-de-turing/76dbbda5': 'teoria-de-la-computacion/maquinas-de-turing/4601af94',
  'teoria-de-la-computacion/maquinas-de-turing/b332092a': 'teoria-de-la-computacion/maquinas-de-turing/caab8e10',
  'teoria-de-la-computacion/problemas-dificiles/5cb94f78': 'teoria-de-la-computacion/problemas-dificiles/623b521a',
  'sistemas-operativos/condiciones-de-carrera/d66dfb4c': 'sistemas-operativos/condiciones-de-carrera/ea50640e',
  'compiladores/analisis-sintactico/99bb657d': 'compiladores/analisis-sintactico/7914be08',
  'compiladores/analisis-sintactico/6b731fe9': 'compiladores/analisis-sintactico/45aa24a2',
  'compiladores/ast-e-interpretes/85af074a': 'compiladores/ast-e-interpretes/69cee848',
  'compiladores/ast-e-interpretes/878afbd5': 'compiladores/ast-e-interpretes/89f99236',
  'compiladores/optimizacion-y-memoria/4ffe70bf': 'compiladores/optimizacion-y-memoria/c49d0717',
  'ingenieria-de-software/patrones-de-diseno/e4db8026': 'ingenieria-de-software/patrones-de-diseno/c1126cac',
  'desarrollo-web/diseno-adaptable/badf66bd': 'desarrollo-web/diseno-adaptable/4bff45d0',
  'nube-y-devops/escalado/304dc792': 'nube-y-devops/escalado/d1293ac7',
  'nube-y-devops/cache-y-cdn/e6f5663f': 'nube-y-devops/cache-y-cdn/e4002688',
  'sistemas-embebidos/temporizadores/68368e05': 'sistemas-embebidos/temporizadores/add1f0d0',
  'computacion-grafica/pixeles-y-color/24bc949c': 'computacion-grafica/pixeles-y-color/75252470',
  'computacion-grafica/transformaciones-2d/54c9a85c': 'computacion-grafica/transformaciones-2d/a3a0d457',
  'computacion-grafica/triangulos-y-profundidad/68695697': 'computacion-grafica/triangulos-y-profundidad/6497f289',
  'computacion-grafica/bucle-de-juego/ef229d02': 'computacion-grafica/bucle-de-juego/1dc25fd0',
  'aprendizaje-automatico/minimax-y-alfa-beta/c0200437': 'aprendizaje-automatico/minimax-y-alfa-beta/714b88a2',
  'aprendizaje-automatico/minimax-y-alfa-beta/dc719b09': 'aprendizaje-automatico/minimax-y-alfa-beta/f1ea43d4',
  'aprendizaje-automatico/minimax-y-alfa-beta/3c948774': 'aprendizaje-automatico/minimax-y-alfa-beta/cfd56e37',
  'aprendizaje-automatico/regresion-lineal/130b3d06': 'aprendizaje-automatico/regresion-lineal/e1248bfe',
  'aprendizaje-automatico/regresion-lineal/049ba51a': 'aprendizaje-automatico/regresion-lineal/aae5f1f3',
  'aprendizaje-automatico/jefe-aprender-de-datos/eca226a4': 'aprendizaje-automatico/jefe-aprender-de-datos/9d48f2b3',
};
