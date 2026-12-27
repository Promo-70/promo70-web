import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type {
  BackendPurchaseOrder,
  BackendPurchaseReceipt,
  BackendReceiptPreviewLine,
  BackendStockLocation,
} from '../../common/api/domains/inventory-api'
import { BackofficeAuthProvider } from '../components/backoffice-auth-context'
import { PurchaseReceptionPanel } from '../components/inventory/purchase-reception-panel'

const mockListReceivablePurchaseOrders = vi.fn()
const mockListBackendStockLocations = vi.fn()
const mockGetPurchaseReceiptPreview = vi.fn()
const mockListIncomingStockPickings = vi.fn()
const mockReceivePurchase = vi.fn()
const mockGetPurchaseOrderDetail = vi.fn()

vi.mock('../../common/api/domains/inventory-api', () => ({
  listReceivablePurchaseOrders: (...args: unknown[]) =>
    mockListReceivablePurchaseOrders(...args),
  listBackendStockLocations: (...args: unknown[]) =>
    mockListBackendStockLocations(...args),
  getPurchaseReceiptPreview: (...args: unknown[]) =>
    mockGetPurchaseReceiptPreview(...args),
  listIncomingStockPickings: (...args: unknown[]) =>
    mockListIncomingStockPickings(...args),
  receivePurchase: (...args: unknown[]) => mockReceivePurchase(...args),
  getPurchaseOrderDetail: (...args: unknown[]) =>
    mockGetPurchaseOrderDetail(...args),
}))

const mockLocations: BackendStockLocation[] = [
  {
    id: '10',
    publicId: '01950000-0000-7000-8000-000000000010',
    code: 'ALM-A-01',
    name: 'Estante Principal',
    isActive: true,
    isSellable: true,
    locationType: 'INTERNAL',
    parentId: null,
    warehouseId: '1',
  },
  {
    id: '11',
    publicId: '01950000-0000-7000-8000-000000000011',
    code: 'DAN-01',
    name: 'Zona Dañados',
    isActive: true,
    isSellable: false,
    locationType: 'DAMAGED',
    parentId: null,
    warehouseId: '1',
  },
]

const orderWithPending: BackendPurchaseOrder = {
  id: '100',
  publicId: '01950000-0000-7000-8000-000000000100',
  orderNumber: 'OC-2026-0100',
  status: 'APPROVED',
  totalUsd: '250.00',
  createdAt: '2026-12-20T12:00:00.000Z',
  supplier: { id: '5', name: 'Proveedor Centro' },
  purchaseLines: [
    {
      id: '1001',
      publicId: '01950000-0000-7000-8000-000000001001',
      productId: '14',
      orderedQty: '5',
      receivedQty: '0',
      product: {
        id: '14',
        internalSku: 'KAR-FIL-014',
        oemCode: '90915-YZZF2',
        name: 'Filtro de Aceite Corolla',
      },
    },
    {
      id: '1002',
      publicId: '01950000-0000-7000-8000-000000001002',
      productId: '15',
      orderedQty: '4',
      receivedQty: '0',
      product: {
        id: '15',
        internalSku: 'KAR-BUJ-015',
        oemCode: 'BKR6E-11',
        name: 'Bujía NGK',
      },
    },
  ],
}

const orderWithoutPending: BackendPurchaseOrder = {
  id: '101',
  publicId: '01950000-0000-7000-8000-000000000101',
  orderNumber: 'OC-2026-0101',
  status: 'PARTIALLY_RECEIVED',
  totalUsd: '50.00',
  createdAt: '2026-12-19T12:00:00.000Z',
  supplier: { id: '6', name: 'Proveedor Norte' },
  purchaseLines: [
    {
      id: '1003',
      publicId: '01950000-0000-7000-8000-000000001003',
      productId: '16',
      orderedQty: '2',
      receivedQty: '2',
      product: {
        id: '16',
        internalSku: 'KAR-COR-016',
        oemCode: '4PK850',
        name: 'Correa Única',
      },
    },
  ],
}

const orderEmptyLines: BackendPurchaseOrder = {
  id: '102',
  publicId: '01950000-0000-7000-8000-000000000102',
  orderNumber: 'OC-2026-0102',
  status: 'APPROVED',
  totalUsd: '0.00',
  createdAt: '2026-12-18T12:00:00.000Z',
  supplier: { id: '7', name: 'Proveedor Vacío' },
  purchaseLines: [],
}

const previewForOrder100: BackendReceiptPreviewLine[] = [
  {
    purchaseLineId: '1001',
    productId: '14',
    orderedQty: '5',
    receivedQty: '0',
    pendingQty: '5',
  },
  {
    purchaseLineId: '1002',
    productId: '15',
    orderedQty: '4',
    receivedQty: '0',
    pendingQty: '4',
  },
]

const receiptResult: BackendPurchaseReceipt = {
  picking: {
    id: '500',
    publicId: '01950000-0000-7000-8000-000000000500',
    pickingNumber: 'REC-000500',
    pickingType: 'INCOMING_PURCHASE',
    status: 'COMPLETED',
    completedAt: '2026-12-27T15:00:00.000Z',
    createdAt: '2026-12-27T15:00:00.000Z',
  },
  differences: [
    {
      productId: '14',
      purchaseLineId: '1001',
      orderedQty: '5',
      previouslyReceivedQty: '0',
      receivedNowQty: '3',
      shortageQty: '2',
      excessQty: '0',
    },
  ],
}

function renderPanel() {
  sessionStorage.setItem(
    'karsys_backoffice_user',
    JSON.stringify({
      id: '01950000-0000-7000-8000-000000000099',
      fullName: 'Almacenista QA',
      email: 'almacen@karsys.com',
      role: 'ALMACENISTA',
      accessToken: 'fake-token',
    }),
  )

  return render(
    <BackofficeAuthProvider>
      <PurchaseReceptionPanel />
    </BackofficeAuthProvider>,
  )
}

describe('PurchaseReceptionPanel (SE-07)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    mockListReceivablePurchaseOrders.mockResolvedValue([
      orderWithPending,
      orderWithoutPending,
      orderEmptyLines,
    ])
    mockListBackendStockLocations.mockResolvedValue(mockLocations)
    mockGetPurchaseReceiptPreview.mockResolvedValue(previewForOrder100)
    mockListIncomingStockPickings.mockResolvedValue({
      items: [],
      hasMore: false,
    })
    mockReceivePurchase.mockResolvedValue(receiptResult)
  })

  test('lista órdenes pendientes reales y marca como Sin saldo las de 0 líneas o 0 pendientes', async () => {
    renderPanel()

    expect(await screen.findByText('OC-2026-0100')).toBeInTheDocument()
    expect(screen.getByText('OC-2026-0101')).toBeInTheDocument()
    expect(screen.getByText('OC-2026-0102')).toBeInTheDocument()

    // Solo la orden con saldo pendiente tiene botón Recibir
    const receiveButtons = screen.getAllByRole('button', { name: /recibir/i })
    expect(receiveButtons).toHaveLength(1)

    // Las dos órdenes sin saldo muestran el indicador "Sin saldo"
    expect(screen.getAllByText('Sin saldo')).toHaveLength(2)
  })

  test('al pulsar Recibir llama a purchaseReceiptPreview y envía recepción parcial omitiendo líneas en 0', async () => {
    renderPanel()

    const receiveBtn = await screen.findByRole('button', { name: /^recibir$/i })
    fireEvent.click(receiveBtn)

    await waitFor(() => {
      expect(mockGetPurchaseReceiptPreview).toHaveBeenCalledWith(
        orderWithPending.publicId,
        'fake-token',
      )
    })

    const qtyLine1 = screen.getByLabelText(
      'Cantidad a recibir para KAR-FIL-014',
    )
    const qtyLine2 = screen.getByLabelText(
      'Cantidad a recibir para KAR-BUJ-015',
    )

    fireEvent.change(qtyLine1, { target: { value: '3' } })
    fireEvent.change(qtyLine2, { target: { value: '0' } })

    const confirmBtn = screen.getByRole('button', {
      name: /confirmar recepción/i,
    })
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(mockReceivePurchase).toHaveBeenCalledTimes(1)
    })

    const [payload, token] = mockReceivePurchase.mock.calls[0]
    expect(token).toBe('fake-token')
    expect(payload.purchaseId).toBe(orderWithPending.publicId)
    expect(payload.destLocationId).toBe('10')
    expect(payload.publicId).toMatch(/^[0-9a-f-]{36}$/i)
    expect(payload.lines).toEqual([
      {
        productId: '14',
        doneQty: '3',
        condition: 'AVAILABLE',
      },
    ])
  })

  test('reutiliza exactamente el mismo publicId al reintentar tras un error de red', async () => {
    mockReceivePurchase
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(receiptResult)

    renderPanel()

    const receiveBtn = await screen.findByRole('button', { name: /^recibir$/i })
    fireEvent.click(receiveBtn)

    await waitFor(() => {
      expect(mockGetPurchaseReceiptPreview).toHaveBeenCalledTimes(1)
    })

    fireEvent.change(
      screen.getByLabelText('Cantidad a recibir para KAR-FIL-014'),
      { target: { value: '3' } },
    )
    fireEvent.change(
      screen.getByLabelText('Cantidad a recibir para KAR-BUJ-015'),
      { target: { value: '0' } },
    )

    const confirmBtn = screen.getByRole('button', {
      name: /confirmar recepción/i,
    })
    fireEvent.click(confirmBtn)

    expect(
      await screen.findByText(/sin conexión con el servidor/i),
    ).toBeInTheDocument()

    // Segundo intento (mismo payload)
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(mockReceivePurchase).toHaveBeenCalledTimes(2)
    })

    const firstPublicId = mockReceivePurchase.mock.calls[0][0].publicId
    const secondPublicId = mockReceivePurchase.mock.calls[1][0].publicId
    expect(firstPublicId).toBe(secondPublicId)
  })

  test('bloquea decimales y cantidades mayores al pendiente, y muestra SKU/nombre en el comprobante', async () => {
    renderPanel()

    const receiveBtn = await screen.findByRole('button', { name: /^recibir$/i })
    fireEvent.click(receiveBtn)

    await waitFor(() => {
      expect(mockGetPurchaseReceiptPreview).toHaveBeenCalledTimes(1)
    })

    const qtyLine1 = screen.getByLabelText(
      'Cantidad a recibir para KAR-FIL-014',
    )
    const qtyLine2 = screen.getByLabelText(
      'Cantidad a recibir para KAR-BUJ-015',
    )
    const confirmBtn = screen.getByRole('button', {
      name: /confirmar recepción/i,
    })

    // Intento de decimal: se rechaza y conserva el valor entero previo
    fireEvent.change(qtyLine1, { target: { value: '2.5' } })
    expect(qtyLine1).toHaveValue(5)

    // Cantidad mayor al pendiente (5): deshabilita botón y muestra alerta compacta
    fireEvent.change(qtyLine1, { target: { value: '9' } })
    expect(confirmBtn).toBeDisabled()
    expect(
      screen.getByText(/no puede superar las 5 unidades pendientes/i),
    ).toBeInTheDocument()

    // Ajusta a cantidad válida (3 y 0) y confirma
    fireEvent.change(qtyLine1, { target: { value: '3' } })
    fireEvent.change(qtyLine2, { target: { value: '0' } })
    expect(confirmBtn).not.toBeDisabled()

    fireEvent.click(confirmBtn)

    // Comprobante post-recepción muestra SKU y nombre del producto (no solo ID 14)
    expect(await screen.findByText(/comprobante rec-000500/i)).toBeInTheDocument()
    expect(screen.getByText('KAR-FIL-014')).toBeInTheDocument()
    expect(screen.getByText('Filtro de Aceite Corolla')).toBeInTheDocument()
  })
})
