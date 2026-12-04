/**
 * Después del alta (key de Zernio o vuelta del OAuth) el backend baja las publicaciones en segundo plano: tarda
 * unos segundos. Se anota que se está esperando ese primer sync para que el calendario, cuando termine, vuelva a
 * pedir los datos aunque el sync haya terminado entre el pedido del calendario y el de las redes.
 */
const CLAVE = 'primer-sync-pendiente'

export function marcarEsperandoPrimerSync() {
  try {
    sessionStorage.setItem(CLAVE, '1')
  } catch {
    // Sin sessionStorage solo se pierde ese margen: el aviso sigue funcionando con `sincronizando`.
  }
}

export function esperandoPrimerSync(): boolean {
  try {
    return sessionStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

export function limpiarEsperaDelPrimerSync() {
  try {
    sessionStorage.removeItem(CLAVE)
  } catch {
    // nada que limpiar
  }
}
