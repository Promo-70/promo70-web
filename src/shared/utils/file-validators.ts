export const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png'])
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png']

export interface FileValidationResult {
  ok: boolean
  code?: 'VAL-004' | 'VAL-005'
  message?: string
}

/**
 * Valida en cliente el archivo de comprobante de pago o evidencia de garantía
 * antes de enviarlo (RF-05.2, RNF-05, UT-WEB-004): solo JPG/JPEG/PNG hasta 5 MB.
 */
export function validateReceiptFile(file: File | null): FileValidationResult {
  if (!file) {
    return {
      ok: false,
      code: 'VAL-004',
      message: 'VAL-004: Debes adjuntar una imagen en formato JPG o PNG.',
    }
  }

  const lowerName = file.name.toLowerCase()
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  )
  const hasAllowedMime =
    file.type === '' ? hasAllowedExtension : ALLOWED_MIME_TYPES.has(file.type)

  if (!hasAllowedMime || !hasAllowedExtension) {
    return {
      ok: false,
      code: 'VAL-004',
      message:
        'VAL-004: Formato no permitido. Solo se aceptan imágenes JPG, JPEG o PNG.',
    }
  }

  if (file.size > MAX_RECEIPT_SIZE_BYTES) {
    return {
      ok: false,
      code: 'VAL-005',
      message:
        'VAL-005: El archivo supera el tamaño máximo permitido de 5 MB.',
    }
  }

  return { ok: true }
}

/**
 * Genera una clave de idempotencia con estructura UUIDv7 para operaciones críticas (RNF-01).
 */
export function generateIdempotencyKey(): string {
  const timestampHex = Date.now().toString(16).padStart(12, '0')
  const randomPart = Math.random().toString(16).slice(2, 14).padEnd(12, '0')
  return `${timestampHex.slice(0, 8)}-${timestampHex.slice(8, 12)}-7${randomPart.slice(0, 3)}-8${randomPart.slice(3, 6)}-${randomPart.slice(6, 12)}000000`
}
