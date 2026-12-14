import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { BackendProduct } from '../../common/api/domains/catalog-api'
import { BackofficeAuthProvider } from '../components/backoffice-auth-context'
import { BackofficeDataProvider } from '../components/backoffice-data-context'
import {
  computeMarginFromPrice,
  computePriceFromMargin,
} from '../components/catalog/catalog-constants'
import { CatalogPage } from '../pages/catalog-page'
import type { CatalogProduct } from '../types/operations'

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const mockProducts: CatalogProduct[] = [
  {
    id: 'prod-1',
    sku: 'KAR-FR-001',
    oemCode: '04465-02220',
    name: 'Juego de Pastillas de Freno Delanteras Cerámicas',
    brand: 'Brembo',
    gama: 'OEM',
    compatibleVehicles: 'Toyota Corolla 2010–2016 · Motor 1.8L',
    compatibilityScope: 'specific',
    hasDeterminantVariable: true,
    determinantVariableName: 'Posición',
    determinantVariableValue: 'Delantero',
    costUsd: '20.00',
    marginPercent: 40,
    priceUsd: '28.00',
    stockAvailable: 14,
    isActive: true,
    isKit: false,
    equivalences: [],
  },
  {
    id: 'prod-2',
    sku: 'KAR-EL-002',
    oemCode: '90919-02258',
    name: 'Bobina de Encendido Lápiz',
    brand: 'Denso',
    gama: 'Aftermarket',
    compatibleVehicles: 'Toyota Yaris 2008–2014',
    compatibilityScope: 'specific',
    hasDeterminantVariable: false,
    costUsd: '20.00',
    marginPercent: -15,
    priceUsd: '17.00',
    stockAvailable: 0,
    isActive: true,
    isKit: false,
    equivalences: [],
  },
]

const mockRawProducts: BackendProduct[] = [
  {
    id: 'prod-1',
    publicId: '01950000-0000-7000-8000-000000000101',
    categoryId: 'cat-1',
    unitMeasureId: 'um-1',
    oemCode: '04465-02220',
    internalSku: 'KAR-FR-001',
    name: 'Juego de Pastillas de Freno Delanteras Cerámicas',
    manufacturerId: 'mfg-1',
    costUsd: '20.00',
    priceUsd: '28.00',
    fitmentType: 'SPECIFIC',
    qtyOnHand: '14',
    qtyReserved: '0',
    qtyDamaged: '0',
    qtyInCustody: '0',
    qtyAvailable: '14',
    isActive: true,
    createdAt: '2026-01-10T10:00:00Z',
    updatedAt: '2026-02-10T10:00:00Z',
    category: {
      id: 'cat-1',
      name: 'Frenos',
      determinantVariableName: 'Posición',
    },
    manufacturer: { id: 'mfg-1', name: 'Brembo' },
    unitMeasure: { id: 'um-1', code: 'JGO', name: 'Juego' },
    productAlternateCodes: [],
    productCompatibilities: [],
    productEquivalencesAsProduct: [],
    productEquivalencesAsEquivalentProduct: [],
  },
  {
    id: 'prod-2',
    publicId: '01950000-0000-7000-8000-000000000102',
    categoryId: 'cat-2',
    unitMeasureId: 'um-2',
    oemCode: '90919-02258',
    internalSku: 'KAR-EL-002',
    name: 'Bobina de Encendido Lápiz',
    manufacturerId: 'mfg-2',
    costUsd: '20.00',
    priceUsd: '17.00',
    fitmentType: 'SPECIFIC',
    qtyOnHand: '0',
    qtyReserved: '0',
    qtyDamaged: '0',
    qtyInCustody: '0',
    qtyAvailable: '0',
    isActive: true,
    createdAt: '2026-01-12T10:00:00Z',
    updatedAt: '2026-02-12T10:00:00Z',
    category: {
      id: 'cat-2',
      name: 'Encendido',
      determinantVariableName: null,
    },
    manufacturer: { id: 'mfg-2', name: 'Denso' },
    unitMeasure: { id: 'um-2', code: 'UND', name: 'Unidad' },
    productAlternateCodes: [],
    productCompatibilities: [],
    productEquivalencesAsProduct: [],
    productEquivalencesAsEquivalentProduct: [],
  },
]

vi.mock('../services/catalog-service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../services/catalog-service')>()
  return {
    ...actual,
    loadCatalogBootstrap: vi.fn(async () => ({
      products: mockProducts,
      rawProducts: mockRawProducts,
      categories: [
        { id: 'cat-1', name: 'Frenos', determinantVariableName: 'Posición' },
        { id: 'cat-2', name: 'Encendido', determinantVariableName: null },
      ],
      manufacturers: [
        { id: 'mfg-1', name: 'Brembo' },
        { id: 'mfg-2', name: 'Denso' },
      ],
      unitMeasures: [
        { id: 'um-1', code: 'JGO', name: 'Juego' },
        { id: 'um-2', code: 'UND', name: 'Unidad' },
      ],
      technicalSources: [],
      cars: [],
      engines: [],
    })),
  }
})

function renderCatalogWithRole(role: 'ADMIN_SISTEMA' | 'CAJERO') {
  sessionStorage.setItem(
    'karsys_backoffice_user',
    JSON.stringify({
      id: '01950000-0000-7000-8000-000000000001',
      fullName: role === 'ADMIN_SISTEMA' ? 'Admin Test' : 'Cajero Test',
      email: role === 'ADMIN_SISTEMA' ? 'admin@karsys.com' : 'cajero@karsys.com',
      role,
    }),
  )

  return render(
    <BackofficeAuthProvider>
      <BackofficeDataProvider>
        <CatalogPage />
      </BackofficeDataProvider>
    </BackofficeAuthProvider>,
  )
}

describe('Karsys Motriz — Módulo Catálogo (BO-02)', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  test('renderiza encabezado, buscador, botones de filtro y las 8 columnas de la tabla', async () => {
    renderCatalogWithRole('ADMIN_SISTEMA')

    expect(
      screen.getByRole('heading', { name: /catálogo de repuestos/i }),
    ).toBeInTheDocument()

    expect(
      screen.getByPlaceholderText(
        /buscar por código, oem, repuesto, marca o usar filtros/i,
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /filtros/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /limpiar/i })).toBeDisabled()

    await waitFor(() => {
      expect(screen.getByText('KAR-FR-001')).toBeInTheDocument()
    })

    const expectedHeaders = [
      'Código / Original',
      'Repuesto',
      'Categoría',
      'Posición / Espec.',
      'Existencias',
      'Costo / Margen',
      'Precio Venta',
      'Estado / Acción',
    ]

    for (const header of expectedHeaders) {
      expect(
        screen.getByRole('columnheader', { name: new RegExp(header, 'i') }),
      ).toBeInTheDocument()
    }

    // Verifica formato de margen negativo sin doble signo (-15%, nunca +-15%)
    expect(screen.getByText('-15%')).toBeInTheDocument()
    expect(screen.queryByText('+-15%')).not.toBeInTheDocument()
  })

  test('filtra repuestos al escribir en el buscador y restablece al pulsar Limpiar', async () => {
    renderCatalogWithRole('ADMIN_SISTEMA')

    await waitFor(() => {
      expect(screen.getByText('KAR-FR-001')).toBeInTheDocument()
      expect(screen.getByText('KAR-EL-002')).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText(
      /buscar por código, oem, repuesto, marca o usar filtros/i,
    )
    fireEvent.change(searchInput, { target: { value: 'Bobina' } })

    expect(screen.queryByText('KAR-FR-001')).not.toBeInTheDocument()
    expect(screen.getByText('KAR-EL-002')).toBeInTheDocument()

    const clearButton = screen.getByRole('button', { name: /limpiar/i })
    expect(clearButton).toBeEnabled()
    fireEvent.click(clearButton)

    expect(searchInput).toHaveValue('')
    expect(screen.getByText('KAR-FR-001')).toBeInTheDocument()
    expect(screen.getByText('KAR-EL-002')).toBeInTheDocument()
  })

  test('abre el modal de solo lectura (Ver) vía portal mostrando SKU, OEM y tarjetas KPI', async () => {
    renderCatalogWithRole('CAJERO')

    await waitFor(() => {
      expect(screen.getByText('KAR-FR-001')).toBeInTheDocument()
    })

    const viewButtons = screen.getAllByRole('button', { name: /ver detalle/i })
    fireEvent.click(viewButtons[0])

    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(within(dialog).getByText('KAR-FR-001')).toBeInTheDocument()
    expect(within(dialog).getByText(/04465-02220/)).toBeInTheDocument()
    expect(within(dialog).getByText(/precio venta/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/\$28\.00/)).toBeInTheDocument()
  })

  test('aplica control RBAC: bloquea creación/edición en rol de consulta y la habilita en ADMIN_SISTEMA', async () => {
    const { unmount } = renderCatalogWithRole('CAJERO')

    await waitFor(() => {
      expect(screen.getByText('KAR-FR-001')).toBeInTheDocument()
    })

    expect(screen.getByText(/modo solo lectura \(rbac\)/i)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /nuevo repuesto/i }),
    ).not.toBeInTheDocument()

    const disabledEditButtons = screen.getAllByRole('button', {
      name: /editar repuesto/i,
    })
    for (const button of disabledEditButtons) {
      expect(button).toBeDisabled()
    }

    unmount()
    sessionStorage.clear()

    renderCatalogWithRole('ADMIN_SISTEMA')

    await waitFor(() => {
      expect(screen.getByText('KAR-FR-001')).toBeInTheDocument()
    })

    const createButton = screen.getByRole('button', {
      name: /nuevo repuesto/i,
    })
    expect(createButton).toBeEnabled()
    fireEvent.click(createButton)

    const createDialog = screen.getByRole('dialog')
    expect(createDialog).toBeInTheDocument()
    expect(
      within(createDialog).getByRole('heading', { name: /nuevo repuesto/i }),
    ).toBeInTheDocument()
  })

  test('calcula precios y márgenes puros en catalog-constants incluyendo márgenes negativos', () => {
    expect(computePriceFromMargin('10.00', 30)).toBe('13.00')
    expect(computePriceFromMargin('20.00', -15)).toBe('17.00')
    expect(computePriceFromMargin('-5', 20)).toBe('0.00')

    expect(computeMarginFromPrice('10.00', '13.00')).toBe(30)
    expect(computeMarginFromPrice('20.00', '17.00')).toBe(-15)
    expect(computeMarginFromPrice('0.00', '15.00')).toBe(0)
  })
})
