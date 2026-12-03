import { cn } from '@/lib/utils'

const TAMANOS = {
  xs: 'size-5',
  sm: 'size-7',
  md: 'size-9',
  lg: 'size-14',
} as const

/**
 * Logo de Fidel, el agente: una F con la flecha de engineX. Es SVG en línea para seguir el tema
 * (claro/oscuro) con `light-dark()`, igual que el resto de los colores (ver index.css).
 * Donde aparece, lo que sigue lo dijo o lo sugirió Fidel.
 */
export function AvatarFidel({
  tamano = 'md',
  pensando = false,
  className,
}: {
  tamano?: keyof typeof TAMANOS
  /** Late mientras Fidel arma una respuesta. */
  pensando?: boolean
  className?: string
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={cn(
        'shrink-0 rounded-full',
        pensando && 'animate-latido motion-reduce:animate-none',
        TAMANOS[tamano],
        className,
      )}
    >
      <circle
        cx="50"
        cy="50"
        r="48"
        strokeWidth="2"
        style={{
          fill: 'light-dark(#f4f4f2, #0e1116)',
          stroke: 'light-dark(#d9dbd6, #d9dbd673)',
        }}
      />
      <path
        d="M30 27H56V37H41V47H55V57H41V74H30Z"
        style={{ fill: 'light-dark(#0e1116, #f4f4f2)' }}
      />
      <path d="M57 46 L71 32" fill="none" stroke="#ff5b2e" strokeWidth="9" />
      <path d="M60 27.5 H74 V42" fill="none" stroke="#ff5b2e" strokeWidth="9" />
    </svg>
  )
}
