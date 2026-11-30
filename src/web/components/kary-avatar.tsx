import { useEffect, useId, useRef } from 'react'
import karyHelmetImg from '../../assets/kary-helmet.png'

export type KaryMood = 'happy' | 'curious' | 'thinking'

interface KaryAvatarProps {
  /** Expresión actual de Kary dentro del visor. */
  mood?: KaryMood
  /** Clases CSS aplicadas al SVG raíz. */
  className?: string
  /** Activa el seguimiento suave del cursor en las pupilas. */
  trackCursor?: boolean
  /** Asigna los IDs literales (#eye-left, #gear-left, etc.) cuando es la instancia principal. */
  useExactIds?: boolean
}

/**
 * Construye una ruta SVG limpia de un engranaje mecánico simétrico centrado en (0, 0).
 */
function buildGearPath(
  teeth: number,
  outerRadius: number,
  innerRadius: number,
): string {
  const step = (Math.PI * 2) / teeth
  const segments: string[] = []

  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step
    const a1 = a0 + step * 0.2
    const a2 = a0 + step * 0.32
    const a3 = a0 + step * 0.68
    const a4 = a0 + step * 0.8

    const p0x = (Math.cos(a0) * innerRadius).toFixed(2)
    const p0y = (Math.sin(a0) * innerRadius).toFixed(2)
    const p1x = (Math.cos(a1) * innerRadius).toFixed(2)
    const p1y = (Math.sin(a1) * innerRadius).toFixed(2)
    const p2x = (Math.cos(a2) * outerRadius).toFixed(2)
    const p2y = (Math.sin(a2) * outerRadius).toFixed(2)
    const p3x = (Math.cos(a3) * outerRadius).toFixed(2)
    const p3y = (Math.sin(a3) * outerRadius).toFixed(2)
    const p4x = (Math.cos(a4) * innerRadius).toFixed(2)
    const p4y = (Math.sin(a4) * innerRadius).toFixed(2)

    if (i === 0) {
      segments.push(`M ${p0x} ${p0y}`)
    } else {
      segments.push(`L ${p0x} ${p0y}`)
    }
    segments.push(
      `L ${p1x} ${p1y} L ${p2x} ${p2y} L ${p3x} ${p3y} L ${p4x} ${p4y}`,
    )
  }

  segments.push('Z')
  return segments.join(' ')
}

const GEAR_PATH = buildGearPath(12, 86, 67)

/**
 * Mascota interactiva Kary de Karsys sobre casco transparente con capas SVG animables
 * por ID (#gears, #headlight-left/right, #face-expression, #eyebrows, #eye-left/right, #mouth).
 */
export function KaryAvatar({
  mood = 'happy',
  className = 'h-full w-full',
  trackCursor = false,
  useExactIds = false,
}: KaryAvatarProps) {
  const uniquePrefix = useId().replace(/:/g, '')
  const neonGlowId = `${uniquePrefix}-neon`
  const headlightGlowId = `${uniquePrefix}-headlight`

  const svgRef = useRef<SVGSVGElement | null>(null)
  const leftPupilRef = useRef<SVGGElement | null>(null)
  const rightPupilRef = useRef<SVGGElement | null>(null)
  const cursorRafRef = useRef(0)
  const pointerPosRef = useRef({ x: 0, y: 0 })

  useEffect(() => {
    if (
      !trackCursor ||
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    const updatePupils = () => {
      cursorRafRef.current = 0
      const svgEl = svgRef.current
      if (!svgEl) return

      const rect = svgEl.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const centerX = rect.left + rect.width / 2
      const centerY = rect.top + rect.height * 0.6

      const dx = pointerPosRef.current.x - centerX
      const dy = pointerPosRef.current.y - centerY
      const dist = Math.hypot(dx, dy) || 1
      const maxDist = Math.max(window.innerWidth * 0.35, 220)
      const strength = Math.min(1, dist / maxDist)

      const offsetX = ((dx / dist) * 10 * strength).toFixed(2)
      const offsetY = ((dy / dist) * 8 * strength).toFixed(2)
      const transform = `translate(${offsetX}px, ${offsetY}px)`

      if (leftPupilRef.current) {
        leftPupilRef.current.style.transform = transform
      }
      if (rightPupilRef.current) {
        rightPupilRef.current.style.transform = transform
      }
    }

    const onMouseMove = (event: MouseEvent) => {
      pointerPosRef.current = { x: event.clientX, y: event.clientY }
      if (cursorRafRef.current !== 0) return
      cursorRafRef.current = window.requestAnimationFrame(updatePupils)
    }

    window.addEventListener('mousemove', onMouseMove, { passive: true })

    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      if (cursorRafRef.current !== 0) {
        window.cancelAnimationFrame(cursorRafRef.current)
        cursorRafRef.current = 0
      }
    }
  }, [trackCursor])

  const leftBrowPath =
    mood === 'curious'
      ? 'M 222 365 Q 262 338 302 355'
      : mood === 'thinking'
        ? 'M 224 374 Q 262 365 300 374'
        : 'M 222 374 Q 262 349 302 367'

  const rightBrowPath =
    mood === 'curious'
      ? 'M 458 372 Q 498 358 538 370'
      : mood === 'thinking'
        ? 'M 460 364 Q 498 352 536 362'
        : 'M 458 367 Q 498 349 538 374'

  const mouthPath =
    mood === 'curious'
      ? 'M 352 544 Q 380 554 408 538'
      : mood === 'thinking'
        ? 'M 352 544 Q 380 540 408 545'
        : 'M 332 534 Q 380 564 428 534'

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 760 760"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <filter id={neonGlowId} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id={headlightGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#63F5FF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#63F5FF" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Engranajes superiores detrás del casco */}
      <g id={useExactIds ? 'gears' : undefined}>
        <g
          id={useExactIds ? 'gear-left' : undefined}
          className="kary-gear-cw"
          style={{ transformOrigin: '130px 248px' }}
        >
          <g transform="translate(130 248)">
            <path
              d={GEAR_PATH}
              fill="#228CA0"
              stroke="#0A2538"
              strokeWidth="9"
              strokeLinejoin="round"
            />
            <circle
              r="36"
              fill="#155F70"
              stroke="#0A2538"
              strokeWidth="7"
            />
          </g>
        </g>

        <g
          id={useExactIds ? 'gear-right' : undefined}
          className="kary-gear-ccw"
          style={{ transformOrigin: '630px 248px' }}
        >
          <g transform="translate(630 248)">
            <path
              d={GEAR_PATH}
              fill="#228CA0"
              stroke="#0A2538"
              strokeWidth="9"
              strokeLinejoin="round"
            />
            <circle
              r="36"
              fill="#155F70"
              stroke="#0A2538"
              strokeWidth="7"
            />
          </g>
        </g>
      </g>

      {/* Casco original de Kary sin fondo y visor limpio */}
      <image href={karyHelmetImg} x="0" y="0" width="760" height="760" />

      {/* Destellos de los faros delanteros */}
      <g
        id={useExactIds ? 'headlight-left' : undefined}
        className="kary-headlight"
        style={{ transformOrigin: '164px 258px' }}
      >
        <circle cx="164" cy="258" r="24" fill={`url(#${headlightGlowId})`} />
        <path
          d="M 164 236 L 167 255 L 186 258 L 167 261 L 164 280 L 161 261 L 142 258 L 161 255 Z"
          fill="#FFFFFF"
          opacity="0.92"
        />
      </g>

      <g
        id={useExactIds ? 'headlight-right' : undefined}
        className="kary-headlight"
        style={{
          transformOrigin: '596px 258px',
          animationDelay: '0.45s',
        }}
      >
        <circle cx="596" cy="258" r="24" fill={`url(#${headlightGlowId})`} />
        <path
          d="M 596 236 L 599 255 L 618 258 L 599 261 L 596 280 L 593 261 L 574 258 L 593 255 Z"
          fill="#FFFFFF"
          opacity="0.92"
        />
      </g>

      {/* Grupo completo del rostro animado dentro del visor */}
      <g
        id={useExactIds ? 'face-expression' : undefined}
        filter={`url(#${neonGlowId})`}
      >
        <g id={useExactIds ? 'eyebrows' : undefined}>
          <path
            d={leftBrowPath}
            fill="none"
            stroke="#5AF4FF"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d={rightBrowPath}
            fill="none"
            stroke="#5AF4FF"
            strokeWidth="12"
            strokeLinecap="round"
          />
        </g>

        <g
          id={useExactIds ? 'eye-left' : undefined}
          className="kary-blink"
          style={{ transformOrigin: '285.5px 461.5px' }}
        >
          <circle
            cx="285.5"
            cy="461.5"
            r="53"
            fill="#102145"
            stroke="#5AF4FF"
            strokeWidth="17"
          />
          <g ref={leftPupilRef}>
            <circle cx="285.5" cy="461.5" r="30" fill="#0B1633" />
            <circle cx="272" cy="445" r="10.5" fill="#EFFFFF" />
            <circle cx="299" cy="476" r="5" fill="#7BF6FF" opacity="0.8" />
          </g>
        </g>

        <g
          id={useExactIds ? 'eye-right' : undefined}
          className="kary-blink"
          style={{ transformOrigin: '474.5px 461.5px' }}
        >
          <circle
            cx="474.5"
            cy="461.5"
            r="53"
            fill="#102145"
            stroke="#5AF4FF"
            strokeWidth="17"
          />
          <g ref={rightPupilRef}>
            <circle cx="474.5" cy="461.5" r="30" fill="#0B1633" />
            <circle cx="461" cy="445" r="10.5" fill="#EFFFFF" />
            <circle cx="488" cy="476" r="5" fill="#7BF6FF" opacity="0.8" />
          </g>
        </g>

        <path
          id={useExactIds ? 'mouth' : undefined}
          d={mouthPath}
          fill="none"
          stroke="#5AF4FF"
          strokeWidth="12"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}
