import { describe, expect, test } from 'vitest'
import { GraphqlClientError } from '../api/graphql-client'
import { normalizeAppError, parseCodedMessage } from './error-catalog'

describe('error-catalog (PL-04)', () => {
  test('parseCodedMessage separa el código ÁREA-NNN del texto', () => {
    expect(parseCodedMessage('VAL-001: Ingresa tu correo.')).toEqual({
      code: 'VAL-001',
      text: 'Ingresa tu correo.',
    })
    expect(parseCodedMessage('Mensaje sin prefijo')).toEqual({
      code: 'VAL-001',
      text: 'Mensaje sin prefijo',
    })
  })

  test('normalizeAppError traduce Failed to fetch a PL-001 en español recuperable', () => {
    const normalized = normalizeAppError(new TypeError('Failed to fetch'))
    expect(normalized.code).toBe('PL-001')
    expect(normalized.title).toBe('Sin conexión con el servidor')
    expect(normalized.message).toMatch(/conexión/i)
    expect(normalized.retryable).toBe(true)
  })

  test('normalizeAppError preserva código, campo y traceId de GraphqlClientError', () => {
    const gqlError = new GraphqlClientError('Este campo es obligatorio.', {
      code: 'VAL-001',
      details: { field: 'code', reason: 'REQUIRED' },
      traceId: '12345678-abcd-efgh',
    })

    const normalized = normalizeAppError(gqlError)
    expect(normalized.code).toBe('VAL-001')
    expect(normalized.field).toBe('code')
    expect(normalized.traceId).toBe('12345678-abcd-efgh')
    expect(normalized.message).toBe('Este campo es obligatorio.')
    expect(normalized.severity).toBe('warning')
  })

  test('normalizeAppError oculta errores técnicos crudos de Prisma al usuario', () => {
    const prismaLeak = new GraphqlClientError(
      'Invalid `prisma.product.findMany()` invocation: The column `Product.manufacturer_brand` does not exist',
      { code: 'DATABASE_ERROR', traceId: 'abcdef12-3456' },
    )

    const normalized = normalizeAppError(prismaLeak)
    expect(normalized.code).toBe('DATABASE_ERROR')
    expect(normalized.message).not.toMatch(/prisma|column/i)
    expect(normalized.message).toMatch(/no pudimos cargar la información/i)
    expect(normalized.retryable).toBe(true)
  })
})
