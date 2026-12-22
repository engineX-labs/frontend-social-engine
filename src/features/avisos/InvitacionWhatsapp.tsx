import { Link } from '@tanstack/react-router'
import { useContactoWhatsapp } from '@/api/whatsapp'
import { botonClases } from '@/components/ui/boton-clases'

/** Al pie del informe, solo para quien nunca cargó un número: a quien se dio de baja no se le insiste. */
export function InvitacionWhatsapp() {
  const { data } = useContactoWhatsapp()
  if (!data || data.telefono) return null
  return (
    <aside
      aria-label="Avisos por WhatsApp"
      className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-raised p-4 text-sm"
    >
      <span className="min-w-0 flex-1 basis-48">
        ¿Te avisamos por WhatsApp cuando esté el próximo?
      </span>
      <Link to="/perfil" className={botonClases({ tamano: 'sm' })}>
        Activar avisos
      </Link>
    </aside>
  )
}
