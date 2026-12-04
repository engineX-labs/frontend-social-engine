/** «Rústico Oliva» → «RO»; una sola palabra → su primera letra; vacío → «?». */
export function inicialesDe(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean)
  const iniciales = palabras.slice(0, 2).map((p) => Array.from(p)[0] ?? '')
  return iniciales.join('').toLocaleUpperCase('es') || '?'
}
