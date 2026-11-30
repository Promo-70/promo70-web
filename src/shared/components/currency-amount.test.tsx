import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { CURRENT_BCV_RATE } from '../data/mock-business'
import { CurrencyAmount } from './currency-amount'

describe('CurrencyAmount (UT-WEB-002 y UT-WEB-006)', () => {
  test('muestra el precio en USD, equivalente en VES redondeado y fecha de tasa BCV', () => {
    render(
      <CurrencyAmount
        priceUsd="8.75"
        exchangeRate={CURRENT_BCV_RATE}
        showRateDate
      />,
    )

    expect(screen.getByText('USD 8,75')).toBeInTheDocument()
    expect(screen.getByText('Bs. 319,38')).toBeInTheDocument()
    expect(screen.getByText(/tasa bcv del/i)).toBeInTheDocument()
  })

  test('oculta importes y muestra «Solicitar cotización» cuando el precio es nulo', () => {
    render(
      <CurrencyAmount
        priceUsd={null}
        exchangeRate={CURRENT_BCV_RATE}
        showRateDate
      />,
    )

    expect(screen.getByText('Solicitar cotización')).toBeInTheDocument()
    expect(screen.queryByText(/USD/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Bs\./)).not.toBeInTheDocument()
  })
})
