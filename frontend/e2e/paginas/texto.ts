/** Un texto para usarlo dentro de una expresión regular, tal cual. */
export function exacto(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Lo que se ve de un texto con el mini-markdown del contenido: `código` y [[teclas]] se dibujan sin sus marcas
 * (ui/Markdown.tsx, Inline). Sirve para buscar una opción por su nombre accesible.
 */
export function visible(texto: string): string {
  return texto.replace(/`([^`]+)`/g, '$1').replace(/\[\[(.+?)\]\]/g, '$1');
}
