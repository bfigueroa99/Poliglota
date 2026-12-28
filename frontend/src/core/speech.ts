// La voz para «Escuchar» la lección (issue #411): una voz en español del propio dispositivo, elegida por el idioma
// del sistema y, si no hay una de ese idioma, por un orden fijo. Función pura: la pantalla le pasa las voces del
// navegador (`speechSynthesis.getVoices()`) y `navigator.languages`.

/** Lo que se usa de una `SpeechSynthesisVoice`: así se prueba sin navegador. */
export interface VoiceLike {
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
}

// Sin la voz del sistema: primero la de Chile y la de Latinoamérica, que son las del público de la app, después las
// demás de América y al final la de España. Un idioma que no está en la lista va después de todos.
const FALLBACK = ['es-cl', 'es-419', 'es-us', 'es-mx', 'es-ar', 'es-co', 'es-pe', 'es-ve', 'es-uy', 'es-ec', 'es-bo', 'es-py'];
const LAST = ['es-es'];

/** «es_US», «ES-us» y «es-US» son el mismo idioma: Android dice el suyo con guion bajo. */
function normalize(lang: string): string {
  return lang.trim().replace(/_/g, '-').toLowerCase();
}

function isSpanish(lang: string): boolean {
  return lang === 'es' || lang.startsWith('es-');
}

function rank(lang: string, system: string[]): number {
  // El idioma exacto del sistema gana, en el orden en que lo dice el sistema. «es» a secas no dice región: no gana
  // sobre el orden fijo (lo que da es que el sistema está en español, y eso ya lo supone toda voz que llega aquí).
  const own = system.indexOf(lang);
  if (own >= 0) return own;
  const base = system.length;
  const fixed = FALLBACK.indexOf(lang);
  if (fixed >= 0) return base + fixed;
  const last = LAST.indexOf(lang);
  if (last >= 0) return base + FALLBACK.length + 1 + last;
  return base + FALLBACK.length;
}

/**
 * La voz con que se lee la lección, o `null` si no hay ninguna: entonces el botón no aparece. Solo voces del
 * dispositivo (`localService`): una voz de servidor (como las «Google» de Chrome de escritorio) manda el texto
 * afuera para leerlo.
 */
export function pickSpanishVoice<V extends VoiceLike>(voices: readonly V[], systemLanguages: readonly string[]): V | null {
  const system = systemLanguages.map(normalize).filter((l) => isSpanish(l) && l !== 'es');
  let best: V | null = null;
  let bestKey: [number, number, string] | null = null;
  for (const voice of voices) {
    const lang = normalize(voice.lang);
    if (!voice.localService || !isSpanish(lang)) continue;
    const key: [number, number, string] = [rank(lang, system), voice.default ? 0 : 1, voice.name];
    if (
      !bestKey ||
      key[0] < bestKey[0] ||
      (key[0] === bestKey[0] && (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))
    ) {
      best = voice;
      bestKey = key;
    }
  }
  return best;
}
