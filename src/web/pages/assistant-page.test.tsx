import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, test } from 'vitest'
import { ClientSessionProvider } from '../context/client-session-context'
import { AssistantPage } from './assistant-page'

function renderAssistant() {
  return render(
    <ClientSessionProvider>
      <MemoryRouter>
        <AssistantPage />
      </MemoryRouter>
    </ClientSessionProvider>,
  )
}

describe('AssistantPage (UI-WEB-008 y RNF-09)', () => {
  test('muestra candidatos etiquetados como sugerencia asistida con fuente y precios USD/VES', () => {
    renderAssistant()

    fireEvent.change(screen.getByLabelText(/qué repuesto estás buscando/i), {
      target: { value: 'Pastillas para Toyota Corolla 2015 1.6L' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^consultar$/i }))

    expect(
      screen.getAllByText(/sugerencia asistida \(por confirmar\)/i).length,
    ).toBeGreaterThan(0)
    expect(screen.getByText(/TY-PF-1601/)).toBeInTheDocument()
    expect(screen.getByText(/Catálogo Oficial Akebono/i)).toBeInTheDocument()
    expect(screen.getByText('USD 28,50')).toBeInTheDocument()
  })

  test('muestra advertencia de revisión preventiva cuando la confianza está entre 0,50 y 0,70', () => {
    renderAssistant()

    fireEvent.change(screen.getByLabelText(/qué repuesto estás buscando/i), {
      target: { value: 'Escucho un chillido y ruido al frenar' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^consultar$/i }))

    expect(screen.getAllByText(/revisión preventiva/i).length).toBeGreaterThan(
      0,
    )
  })

  test('muestra «No hay respaldo suficiente» sin botón de compra directa en abstención', () => {
    renderAssistant()

    fireEvent.change(screen.getByLabelText(/qué repuesto estás buscando/i), {
      target: { value: 'Batería para Tesla Cybertruck' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^consultar$/i }))

    expect(
      screen.getByRole('heading', { name: /no hay respaldo suficiente/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /agregar al pedido/i }),
    ).not.toBeInTheDocument()
  })

  test('ofrece búsqueda convencional inmediata cuando el servicio de IA está caído', () => {
    renderAssistant()

    fireEvent.click(screen.getByLabelText(/simular caída del servicio de ia/i))
    fireEvent.change(screen.getByLabelText(/qué repuesto estás buscando/i), {
      target: { value: 'Pastillas Corolla' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^consultar$/i }))

    expect(
      screen.getByText(/el asistente inteligente no está disponible/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /ir a búsqueda convencional/i }),
    ).toBeInTheDocument()
  })
})
