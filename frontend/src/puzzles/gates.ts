// Dónde se abre cada puzzle y cada taller en el camino: el nivel que enseña lo que pide. Un puzzle se abre al terminar
// ese nivel (jugado, o saltado con la prueba del mundo), nunca por haber resuelto otro: uno que se resiste no tapa a los
// demás. Los que se juegan en cualquier lenguaje nombran un nivel por lenguaje, y basta con uno. Lo que la app hace con
// esto (qué está abierto, qué falta y qué se acaba de abrir) está en core/unlocks.ts. Una prueba (core/unlocks.test.ts)
// exige que cada puzzle y cada taller tenga su lugar y que cada nivel exista en las semillas.

import type { PuzzleKindId } from './types';

/** Los niveles que abren algo, como `pista/nivel`: basta con terminar uno. El primero es el que se sugiere. */
export type Gate = readonly string[];

// Lo mismo, enseñado en cada lenguaje: los juegos de programar aceptan el que el jugador prefiera.
const LOOPS: Gate = [
  'python/colecciones-y-bucles', 'javascript/coercion-y-control', 'typescript/anotaciones-e-inferencia', 'rust/bucles', 'go/decidir-y-repetir',
  'c/decidir-y-repetir', 'cpp/vector', 'java/decidir-y-repetir', 'kotlin/fun-if-y-when',
];
const FUNCTIONS: Gate = [
  'python/funciones', 'javascript/funciones-y-closures', 'typescript/jefe-tipos-basicos', 'rust/jefe-control-de-flujo', 'go/jefe-fundamentos',
  'c/jefe-fundamentos', 'cpp/referencias-y-auto', 'java/clases-y-constructores', 'kotlin/jefe-de-java-a-kotlin',
];
const LISTS: Gate = [
  'python/slicing-y-comprensiones', 'javascript/objetos-y-arrays', 'typescript/interfaces-y-genericos', 'rust/vec', 'go/slices-y-maps',
  'c/arreglos-y-strings', 'cpp/jefe-de-c-a-cpp', 'java/listas-y-null', 'kotlin/listas-y-lambdas',
];
const COLLECTIONS: Gate = [
  'python/modulo-collections', 'javascript/map-set-y-encadenamiento-opcional', 'typescript/jefe-modelando', 'rust/hashmap', 'go/closures',
  'c/punteros-y-malloc', 'cpp/map-y-unordered-map', 'java/mapas-y-enums', 'kotlin/jefe-clases-y-colecciones',
];
/** Los que piden buscar un camino en una grilla o un grafo también se abren con el nivel que lo enseña. */
const SEARCH: Gate = [...COLLECTIONS, 'algoritmos/grafos-bfs-dfs'];
/** El Banco corre solo en estos tres lenguajes: terminar un nivel de C no lo abre. */
const inBench = (gate: Gate): Gate => gate.filter((level) => /^(python|javascript|typescript)\//.test(level));

const REGEX: Gate = ['bash/pipes-y-filtros', 'teoria-de-la-computacion/expresiones-regulares', 'compiladores/analisis-lexico'];
const REGEX_HARD: Gate = ['bash/sed-y-awk', 'teoria-de-la-computacion/jefe-automatas', 'compiladores/jefe-texto-al-arbol'];

/** El lugar de cada puzzle en el camino, por tipo y por id. */
export const PUZZLE_GATES: Readonly<Record<PuzzleKindId, Readonly<Record<string, Gate>>>> = {
  laberinto: {
    'primeros-pasos': ['vim/hjkl'],
    'cuenta-los-pasos': ['vim/sustituir-y-contar'],
    'salta-el-muro': ['vim/sustituir-y-contar'],
    'de-palabra-en-palabra': ['vim/palabras'],
    'de-punta-a-punta': ['vim/extremos-de-linea'],
    'palabras-y-bordes': ['vim/extremos-de-linea'],
    'busca-y-salta': ['vim/buscar-en-la-linea'],
    portales: ['vim/parrafos-y-pares'],
  },
  regex: {
    'dos-lenguajes': REGEX,
    'editor-y-versiones': REGEX,
    'gestores-de-paquetes': REGEX,
    'datos-y-formatos': REGEX,
    repeticiones: REGEX,
    'lo-que-no-es': REGEX,
    'verbos-de-maquina': REGEX,
    'dos-pistas-a-la-vez': REGEX_HARD,
    ecos: REGEX_HARD,
    'cuatro-por-cuatro': REGEX_HARD,
    'pruebas-y-ecos': REGEX_HARD,
  },
  tuberias: {
    'paginas-perdidas': ['bash/pipes-y-filtros'],
    'ajustes-de-verdad': ['bash/pipes-y-filtros'],
    'el-podio': ['bash/pipes-y-filtros'],
    'ultimos-errores': ['bash/pipes-y-filtros'],
    ciudades: ['bash/pipes-y-filtros'],
    'la-vitrina': ['bash/jefe-tuberias'],
    'ventas-del-mes': ['bash/jefe-tuberias'],
    'visitantes-distintos': ['bash/jefe-tuberias'],
    'la-ip-insistente': ['bash/jefe-tuberias'],
    'lo-mas-pedido': ['bash/jefe-tuberias'],
    'que-se-rompe-mas': ['bash/jefe-tuberias'],
  },
  ramas: {
    'primera-rama': ['git/ramas-y-head'],
    'avance-rapido': ['git/fusionar'],
    'desde-un-commit-viejo': ['git/ramas-y-head'],
    'dos-caminos': ['git/fusionar'],
    'que-quede-la-marca': ['git/fusionar'],
    'una-sola-linea': ['git/rebase'],
    'rama-sobre-rama': ['git/rebase'],
    'tres-en-fila': ['git/jefe-ramas'],
  },
  fantasma: {
    'haiku-del-bug': ['mecanografia/fila-inferior'],
    'trabalenguas-del-nandu': ['mecanografia/tildes'],
    'dd-p-u': ['mecanografia/tildes'],
    'pato-de-goma': ['mecanografia/signos'],
    'en-mi-maquina': ['mecanografia/signos'],
    'commit-optimista': ['mecanografia/simbolos'],
    'euler-uno': ['mecanografia/lineas-de-codigo'],
    'el-podio': ['mecanografia/lineas-de-codigo'],
  },
  invernadero: {
    'primera-fila': LOOPS,
    'bandeja-completa': LOOPS,
    'sembrar-y-esperar': LOOPS,
    'solo-lo-maduro': LOOPS,
    'hongos-a-la-sombra': FUNCTIONS,
    'turno-de-riego': FUNCTIONS,
    'plaga-en-la-bahia': LISTS,
    'ruta-entre-pilares': SEARCH,
  },
  fabrica: {
    'primera-cinta': LOOPS,
    'doblar-la-esquina': FUNCTIONS,
    'el-primer-horno': FUNCTIONS,
    'dos-minas': FUNCTIONS,
    'tres-minas': LISTS,
    aleacion: LISTS,
    'rodear-los-muros': SEARCH,
    'linea-de-montaje': SEARCH,
  },
  banco: {
    'senal-mas-fuerte': inBench(LISTS),
    'bitacora-comprimida': inBench(LISTS),
    'escotillas-balanceadas': inBench(LISTS),
    'par-de-combustible': inBench(COLLECTIONS),
    'ventana-de-lecturas': inBench(COLLECTIONS),
    'turnos-que-se-pisan': inBench(COLLECTIONS),
    'conteo-de-orbitas': inBench(COLLECTIONS),
    'ruta-de-la-sonda': inBench(COLLECTIONS),
  },
  // Además de su nivel, cada una espera su día (`opensOn`).
  transmisiones: {
    baterias: LISTS,
    compuertas: LISTS,
    paneles: LISTS,
    bodega: LISTS,
    'pila-de-carga': COLLECTIONS,
    ventanas: COLLECTIONS,
    sonda: COLLECTIONS,
    orbita: COLLECTIONS,
    reles: SEARCH,
    escalera: SEARCH,
    reparaciones: SEARCH,
    'mapa-estelar': SEARCH,
  },
  misterio: {
    'tanque-vacio': ['sql/join-y-subconsultas'],
    'nota-anonima': ['sql/join-y-subconsultas'],
    'mochila-olvidada': ['sql/join-y-subconsultas'],
    'muestra-perdida': ['sql/jefe-combinar'],
    'raciones-de-mas': ['sql/jefe-combinar'],
    'apagon-general': ['sql/null-y-coalesce'],
    'registro-borrado': ['sql/with-y-ventanas'],
    'tarjeta-clonada': ['sql/with-y-ventanas'],
  },
  automatas: {
    'termina-en-b': ['teoria-de-la-computacion/afd'],
    'empieza-con-a': ['teoria-de-la-computacion/afd'],
    'a-par': ['teoria-de-la-computacion/afd'],
    'largo-par': ['teoria-de-la-computacion/afd'],
    'contiene-ab': ['teoria-de-la-computacion/afd'],
    'sin-aa': ['teoria-de-la-computacion/afd'],
    'a-y-b-pares': ['teoria-de-la-computacion/afn'],
    'termina-en-abb': ['teoria-de-la-computacion/afn'],
    'contiene-101': ['teoria-de-la-computacion/afn'],
    'penultimo-es-1': ['teoria-de-la-computacion/afn'],
    'multiplo-de-3': ['teoria-de-la-computacion/jefe-automatas'],
    'multiplo-de-5': ['teoria-de-la-computacion/jefe-automatas'],
  },
  compuertas: {
    'not-con-nand': ['arquitectura/compuertas'],
    and: ['arquitectura/compuertas'],
    or: ['arquitectura/compuertas'],
    xor: ['arquitectura/compuertas'],
    multiplexor: ['arquitectura/circuitos-combinacionales'],
    'medio-sumador': ['arquitectura/circuitos-combinacionales'],
    'sumador-completo': ['arquitectura/circuitos-combinacionales'],
    'sumador-de-2-bits': ['arquitectura/jefe-logica'],
  },
  maquetar: {
    'al-centro': ['html-css/flexbox-y-grid'],
    'al-rincon': ['html-css/flexbox-y-grid'],
    'columna-a-la-derecha': ['html-css/flexbox-y-grid'],
    'orden-de-carga': ['html-css/flexbox-y-grid'],
    'dos-filas': ['html-css/flexbox-y-grid'],
    'columnas-a-medida': ['html-css/jefe-css'],
    'una-caja-a-lo-ancho': ['html-css/jefe-css'],
    'bodega-completa': ['html-css/jefe-css'],
  },
  permisos: {
    'solo-el-equipo': ['linux/permisos'],
    'el-script-no-corre': ['linux/permisos'],
    'la-carpeta-cerrada': ['linux/permisos'],
    'el-dueno-primero': ['linux/permisos'],
    'solo-ops': ['linux/permisos'],
    'el-sitio-de-luis': ['linux/jefe-el-sistema'],
    'carpeta-compartida': ['linux/jefe-el-sistema'],
    'el-camino-entero': ['linux/jefe-el-sistema'],
  },
  selectores: {
    'las-notas': ['html-css/selectores'],
    'lo-fragil': ['html-css/selectores'],
    'el-estante-b': ['html-css/selectores'],
    'sueltas-en-el-estante': ['html-css/selectores'],
    'justo-despues': ['html-css/selectores'],
    'despues-de-la-linea': ['html-css/selectores'],
    'rumbo-a-marte': ['html-css/selectores'],
    'las-puntas': ['html-css/selectores'],
    'cada-tercera': ['html-css/jefe-css'],
    'menos-lo-fragil': ['html-css/jefe-css'],
  },
  subredes: {
    'dos-en-un-switch': ['redes/subredes'],
    'la-mascara-que-falta': ['redes/subredes'],
    'cuatro-bloques': ['redes/subredes'],
    'ni-la-primera-ni-la-ultima': ['redes/subredes'],
    'la-puerta-de-enlace': ['redes/enrutamiento'],
    'dos-oficinas': ['redes/enrutamiento'],
    'dos-routers-en-fila': ['redes/enrutamiento'],
    'salida-a-internet': ['redes/jefe-internet'],
  },
  planificador: {
    'el-convoy': ['sistemas-operativos/planificar-la-cpu'],
    'elige-la-politica': ['sistemas-operativos/planificar-la-cpu'],
    'por-turnos': ['sistemas-operativos/planificar-la-cpu'],
    'la-alarma': ['sistemas-operativos/planificar-la-cpu'],
    'el-que-menos-falta': ['sistemas-operativos/jefe-concurrencia'],
    'nadie-se-queda-atras': ['sistemas-operativos/jefe-concurrencia'],
    'dos-nucleos': ['sistemas-operativos/jefe-concurrencia'],
    'a-tiempo': ['sistemas-operativos/jefe-concurrencia'],
  },
  registros: {
    'la-copia': ['arquitectura/ensamblador'],
    'de-a-pares': ['arquitectura/ensamblador'],
    'sin-ceros': ['arquitectura/ensamblador'],
    'el-mayor': ['arquitectura/ensamblador'],
    'cuenta-atras': ['arquitectura/jefe-procesador'],
    'multiplica': ['arquitectura/jefe-procesador'],
    'al-reves': ['arquitectura/jefe-procesador'],
    'el-maximo': ['arquitectura/jefe-procesador'],
  },
};

/**
 * El lugar de cada taller y cada lab: siempre un nivel de su propia pista. La certificación pide todos los niveles de la
 * pista además de sus proyectos, así que un taller cerrado nunca es lo que falta para certificarse.
 */
export const WORKSHOP_GATES: Readonly<Record<string, Gate>> = {
  'bitacora-de-a-bordo': ['javascript/coercion-y-control'],
  'ficha-de-tripulante': ['javascript/jefe-fundamentos'],
  'inventario-de-la-bodega': ['javascript/objetos-y-arrays'],
  'raciones-del-viaje': ['javascript/jefe-funciones'],
  'manifiesto-de-carga': ['typescript/narrowing'],
  'control-de-acoplamiento': ['typescript/utility-types'],
  'calculadora-de-combustible': ['python/slicing-y-comprensiones'],
  'turnos-de-guardia': ['python/jefe-funciones'],
  'lecturas-de-sensores': ['python/clases-y-excepciones'],
  'registro-de-averias': ['python/jefe-mas-alla'],
  'la-bodega-en-tablas': ['sql/disenar-tablas'],
  'horas-de-vuelo': ['sql/null-y-coalesce'],
  'ficha-de-la-nave': ['html-css/formularios'],
  'tablero-de-la-bahia': ['html-css/jefe-css'],
  'panel-de-la-tripulacion': ['react/listas-y-condiciones'],
  'botiquin-de-a-bordo': ['react/use-reducer'],
};
