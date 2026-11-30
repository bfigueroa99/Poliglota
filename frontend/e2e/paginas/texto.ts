/** Un texto para usarlo dentro de una expresión regular, tal cual. */
export function exacto(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
