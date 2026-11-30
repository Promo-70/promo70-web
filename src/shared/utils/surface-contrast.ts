/**
 * Representación normalizada de un color RGBA en espacio sRGB.
 */
export interface ParsedRgba {
  r: number
  g: number
  b: number
  a: number
}

const RGBA_COLOR_PATTERN =
  /rgba?\(\s*([\d.]+)(?:\s*,\s*|\s+)([\d.]+)(?:\s*,\s*|\s+)([\d.]+)(?:\s*(?:,|\/)\s*([\d.]+%?))?\s*\)/i

const RGBA_TOKEN_PATTERN = /rgba?\([^)]+\)/gi

/**
 * Convierte una cadena CSS `rgb(...)` o `rgba(...)` (sintaxis clásica o con barra)
 * a sus componentes numéricos `r`, `g`, `b` (0..255) y `a` (0..1).
 */
export function parseRgbaColor(colorValue: string): ParsedRgba | null {
  const match = RGBA_COLOR_PATTERN.exec(colorValue.trim())
  if (!match) {
    return null
  }

  const r = Number(match[1])
  const g = Number(match[2])
  const b = Number(match[3])
  const rawAlpha = match[4]

  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return null
  }

  let a = 1
  if (rawAlpha !== undefined) {
    if (rawAlpha.endsWith('%')) {
      const percent = Number(rawAlpha.slice(0, -1))
      if (Number.isNaN(percent)) {
        return null
      }
      a = Math.max(0, Math.min(1, percent / 100))
    } else {
      const alpha = Number(rawAlpha)
      if (Number.isNaN(alpha)) {
        return null
      }
      a = Math.max(0, Math.min(1, alpha))
    }
  }

  return { r, g, b, a }
}

/**
 * Calcula la luminancia relativa aproximada (0 = negro, 1 = blanco).
 */
export function getRelativeLuminance(
  color: Pick<ParsedRgba, 'r' | 'g' | 'b'>,
): number {
  return (0.299 * color.r + 0.587 * color.g + 0.114 * color.b) / 255
}

/**
 * Determina si un `backgroundColor` computado es suficientemente opaco y oscuro.
 * Devuelve `null` si el color es transparente o no interpretable.
 */
export function isDarkBackgroundColor(backgroundColor: string): boolean | null {
  const parsed = parseRgbaColor(backgroundColor)
  if (!parsed || parsed.a < 0.35) {
    return null
  }
  return getRelativeLuminance(parsed) < 0.52
}

/**
 * Determina si un `backgroundImage` con degradado CSS es predominantemente oscuro.
 * Devuelve `null` cuando no hay degradado o no tiene paradas suficientemente opacas.
 */
export function isDarkBackgroundImage(backgroundImage: string): boolean | null {
  if (
    !backgroundImage ||
    backgroundImage === 'none' ||
    !backgroundImage.includes('gradient')
  ) {
    return null
  }

  const tokens = backgroundImage.match(RGBA_TOKEN_PATTERN)
  if (!tokens || tokens.length === 0) {
    return null
  }

  const opaqueColors = tokens
    .map((token) => parseRgbaColor(token))
    .filter((color): color is ParsedRgba => color !== null && color.a >= 0.4)

  if (opaqueColors.length === 0) {
    return null
  }

  const totalLuminance = opaqueColors.reduce(
    (sum, color) => sum + getRelativeLuminance(color),
    0,
  )
  const avgLuminance = totalLuminance / opaqueColors.length

  return avgLuminance < 0.52
}

/**
 * Inspecciona la pila de elementos bajo el punto `(x, y)` de la ventana
 * (ignorando el nodo del propio botón) para determinar si está sobre una superficie oscura.
 */
export function detectDarkSurfaceAtPoint(
  x: number,
  y: number,
  ignoredRoot: HTMLElement | null,
): boolean {
  if (
    typeof document === 'undefined' ||
    typeof window === 'undefined' ||
    typeof document.elementsFromPoint !== 'function'
  ) {
    return false
  }

  for (const el of document.elementsFromPoint(x, y)) {
    if (ignoredRoot && ignoredRoot.contains(el)) {
      continue
    }

    const explicit = el.getAttribute('data-kary-surface')
    if (explicit === 'dark') {
      return true
    }
    if (explicit === 'light') {
      return false
    }

    const style = window.getComputedStyle(el)
    const darkFromBg = isDarkBackgroundColor(style.backgroundColor)
    if (darkFromBg !== null) {
      return darkFromBg
    }

    const darkFromImage = isDarkBackgroundImage(style.backgroundImage)
    if (darkFromImage !== null) {
      return darkFromImage
    }
  }

  return false
}
