import { useUser } from '@clerk/react'
import { useEffect, useRef } from 'react'
import { urlDeImagen } from '@/api/http'
import type { Marca } from '@/api/registro'

const clave = (usuarioId: string) => `marca:foto-en-clerk:${usuarioId}`

function leerVersion(usuarioId: string): string | null {
  try {
    return localStorage.getItem(clave(usuarioId))
  } catch {
    return null
  }
}

function guardarVersion(usuarioId: string, version: string) {
  try {
    localStorage.setItem(clave(usuarioId), version)
  } catch {
    // Sin almacenamiento solo se vuelve a subir en la próxima sesión: no es un error.
  }
}

/**
 * Pone la foto de Instagram del comercio como foto de perfil del usuario en Clerk (el avatar de arriba a la
 * derecha y el de «Administrar cuenta»). Decisión del 03/12: **siempre** se reemplaza, incluso si el usuario
 * tenía otra. Para no subirla en cada carga se recuerda qué versión de la foto ya subimos (`marca.fotoVersion`):
 * solo se vuelve a subir cuando la foto de Instagram cambió. Si algo falla no se molesta al usuario ni se
 * reintenta hasta que cambie la versión o se recargue la app.
 */
export function useFotoDeMarcaEnClerk(marca: Marca | undefined) {
  const { isLoaded, user } = useUser()
  const intentada = useRef<string | null>(null)
  const fotoUrl = marca?.fotoUrl ?? null
  const version = marca?.fotoVersion ?? null

  useEffect(() => {
    if (!isLoaded || !user || !fotoUrl || !version) return
    if (intentada.current === version || leerVersion(user.id) === version) return
    intentada.current = version
    void (async () => {
      try {
        const respuesta = await fetch(urlDeImagen(fotoUrl))
        if (!respuesta.ok) return
        await user.setProfileImage({ file: await respuesta.blob() })
        guardarVersion(user.id, version)
      } catch {
        // La foto de Clerk es un detalle de cortesía: la cabecera ya muestra la foto de la marca.
      }
    })()
  }, [isLoaded, user, fotoUrl, version])
}
