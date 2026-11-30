import { describe, expect, test } from 'vitest'
import {
  MAX_RECEIPT_SIZE_BYTES,
  validateReceiptFile,
} from './file-validators'

describe('validateReceiptFile (UT-WEB-004)', () => {
  test('rechaza archivos en formato PDF antes de enviarlos', () => {
    const pdfFile = new File(['contenido'], 'comprobante.pdf', {
      type: 'application/pdf',
    })
    const result = validateReceiptFile(pdfFile)
    expect(result.ok).toBe(false)
    expect(result.code).toBe('VAL-004')
  })

  test('rechaza imágenes mayores a 5 MB antes de enviarlas', () => {
    const oversized = new File(['x'], 'foto-grande.png', {
      type: 'image/png',
    })
    Object.defineProperty(oversized, 'size', {
      value: MAX_RECEIPT_SIZE_BYTES + 1,
    })

    const result = validateReceiptFile(oversized)
    expect(result.ok).toBe(false)
    expect(result.code).toBe('VAL-005')
  })

  test('acepta imágenes JPG y PNG de hasta 5 MB', () => {
    const validJpg = new File(['imagen'], 'comprobante.jpg', {
      type: 'image/jpeg',
    })
    const validPng = new File(['imagen'], 'comprobante.png', {
      type: 'image/png',
    })

    expect(validateReceiptFile(validJpg).ok).toBe(true)
    expect(validateReceiptFile(validPng).ok).toBe(true)
  })
})
