/** "1 tecla", "2 teclas". Con `many` para los plurales que no terminan en "s" simple ("error" → "errores"). */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
