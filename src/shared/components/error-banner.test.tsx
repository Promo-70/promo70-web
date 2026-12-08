import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { GraphqlClientError } from '../api/graphql-client'
import { ErrorBanner, FieldError } from './error-banner'

describe('ErrorBanner y FieldError (PL-04)', () => {
  test('renderiza mensaje amigable en español sin exponer códigos técnicos en inglés, con traceId y botón Reintentar', () => {
    const onRetry = vi.fn()
    const error = new GraphqlClientError(
      'No pudimos cargar la información en este momento.',
      {
        code: 'DATABASE_ERROR',
        traceId: '98765432-abcd-ef01',
      },
    )

    render(<ErrorBanner error={error} variant="card" onRetry={onRetry} />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveAttribute('data-error-code', 'DATABASE_ERROR')
    expect(alert).not.toHaveTextContent('DATABASE_ERROR')
    expect(alert).toHaveTextContent('Servicio temporalmente no disponible')
    expect(alert).toHaveTextContent(
      'No pudimos cargar la información en este momento.',
    )
    expect(alert).toHaveTextContent('Referencia: 98765432')

    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  test('renderiza FieldError con texto limpio sin prefijo VAL visible y guarda data-error-code', () => {
    render(<FieldError message="VAL-002: La contraseña debe tener al menos 8 caracteres." />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveAttribute('data-error-code', 'VAL-002')
    expect(alert).not.toHaveTextContent('VAL-002')
    expect(alert).toHaveTextContent('La contraseña debe tener al menos 8 caracteres.')
  })
})
