import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CatalogSortDropdown } from './catalog-sort-dropdown'

describe('CatalogSortDropdown', () => {
  it('muestra la etiqueta activa y abre el menú al hacer clic', () => {
    render(<CatalogSortDropdown value="featured" onChange={vi.fn()} />)

    const trigger = screen.getByRole('button', { name: /ordenar repuestos/i })
    expect(trigger).toHaveTextContent('Destacados')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    fireEvent.click(trigger)

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const listbox = screen.getByRole('listbox', {
      name: /opciones de ordenamiento/i,
    })
    expect(listbox).toBeInTheDocument()
    expect(
      screen.getByRole('option', { name: 'Destacados' }),
    ).toHaveAttribute('aria-selected', 'true')
  })

  it('selecciona una opción, notifica el cambio y cierra el menú', () => {
    const onChange = vi.fn()
    render(<CatalogSortDropdown value="featured" onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: /ordenar repuestos/i }))
    fireEvent.click(screen.getByRole('option', { name: 'Menor precio' }))

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('price_asc')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('cierra el menú con Escape y al hacer clic fuera', () => {
    render(
      <div>
        <CatalogSortDropdown value="featured" onChange={vi.fn()} />
        <button type="button">Elemento externo</button>
      </div>,
    )

    const trigger = screen.getByRole('button', { name: /ordenar repuestos/i })

    fireEvent.click(trigger)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    fireEvent.click(trigger)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    fireEvent.mouseDown(
      screen.getByRole('button', { name: 'Elemento externo' }),
    )
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
