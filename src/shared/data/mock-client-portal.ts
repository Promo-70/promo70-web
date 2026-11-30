import type {
  ClientOrder,
  CreditOrderAccount,
} from '../types/client-portal'
import { MOCK_CATALOG_PARTS } from './mock-catalog'

/**
 * Pedidos sintéticos iniciales para demostrar seguimiento, cancelación
 * y garantías en el portal privado (UI-WEB-004, UI-WEB-005, UI-WEB-006).
 */
export const INITIAL_CLIENT_ORDERS: ClientOrder[] = [
  {
    publicId: '019378c0-0001-7000-8000-000000000201',
    orderNumber: 'ORD-2026-0101',
    createdAt: '2026-11-29T10:15:00Z',
    status: 'RECIBIDO',
    statusUpdatedAt: '2026-11-29T10:15:00Z',
    deliveryMethod: 'DESPACHO',
    deliveryAddress: 'Urb. Nueva Segovia, Calle 4 con Carrera 2, Barquisimeto',
    receiverName: 'Carlos Mendoza',
    items: [
      {
        part: MOCK_CATALOG_PARTS[0],
        quantity: 1,
        unitPriceUsd: '28.50',
      },
    ],
    totalUsd: '28.50',
    totalVes: '1040.25',
    frozenRateVesPerUsd: '36.500000',
    paymentStatus: 'REPORTADO_PENDIENTE',
    paymentMethod: 'PAGO_MOVIL',
    paymentReference: '48291034',
    receiptFileName: 'comprobante-pagomovil.png',
    claims: [],
  },
  {
    publicId: '019378c0-0002-7000-8000-000000000202',
    orderNumber: 'ORD-2026-0102',
    createdAt: '2026-11-26T14:30:00Z',
    status: 'ENVIADO',
    statusUpdatedAt: '2026-11-27T09:10:00Z',
    deliveryMethod: 'DESPACHO',
    deliveryAddress: 'Av. Lara, Edif. Centro Plaza, Piso 2',
    receiverName: 'Carlos Mendoza',
    items: [
      {
        part: MOCK_CATALOG_PARTS[2],
        quantity: 1,
        unitPriceUsd: '36.00',
      },
    ],
    totalUsd: '36.00',
    totalVes: '1314.00',
    frozenRateVesPerUsd: '36.500000',
    paymentStatus: 'VERIFICADO',
    paymentMethod: 'TRANSFERENCIA',
    paymentReference: '99120455',
    receiptFileName: 'transferencia-bnc.jpg',
    claims: [],
  },
  {
    publicId: '019378c0-0003-7000-8000-000000000203',
    orderNumber: 'ORD-2026-0103',
    createdAt: '2026-11-18T11:00:00Z',
    status: 'ENTREGADO',
    statusUpdatedAt: '2026-11-20T16:40:00Z',
    deliveryMethod: 'RETIRO_TIENDA',
    items: [
      {
        part: MOCK_CATALOG_PARTS[1],
        quantity: 2,
        unitPriceUsd: '8.75',
      },
    ],
    totalUsd: '17.50',
    totalVes: '525.00',
    frozenRateVesPerUsd: '30.000000',
    paymentStatus: 'VERIFICADO',
    paymentMethod: 'PAGO_MOVIL',
    paymentReference: '77412009',
    receiptFileName: 'pago-filtro.png',
    warrantyExpiresAt: '2026-12-20T23:59:59Z', // Garantía vigente
    claims: [
      {
        publicId: '019378c0-clm-0001',
        orderPublicId: '019378c0-0003-7000-8000-000000000203',
        quantity: 1,
        declaredReason: 'Fuga en el sello de goma al instalar',
        evidenceFileName: 'evidencia-sello.jpg',
        status: 'RESUELTO',
        createdAt: '2026-11-22T15:00:00Z',
        technicalVerdict: 'Empaque defectuoso de fábrica comprobado en inspección',
        creditNoteCode: 'NC-2026-0041',
        creditNoteUsd: '8.75',
        creditNoteVes: '262.50',
        creditNoteRate: '30.000000',
      },
    ],
  },
  {
    publicId: '019378c0-0004-7000-8000-000000000204',
    orderNumber: 'ORD-2026-0104',
    createdAt: '2026-09-10T09:00:00Z',
    status: 'ENTREGADO',
    statusUpdatedAt: '2026-09-12T13:20:00Z',
    deliveryMethod: 'RETIRO_TIENDA',
    items: [
      {
        part: MOCK_CATALOG_PARTS[6],
        quantity: 1,
        unitPriceUsd: '64.00',
      },
    ],
    totalUsd: '64.00',
    totalVes: '2112.00',
    frozenRateVesPerUsd: '33.000000',
    paymentStatus: 'VERIFICADO',
    paymentMethod: 'TRANSFERENCIA',
    paymentReference: '55190822',
    receiptFileName: 'pago-correa.jpg',
    warrantyExpiresAt: '2026-10-12T23:59:59Z', // Garantía vencida (SC-001)
    claims: [],
  },
]

/**
 * Órdenes a crédito iniciales para el Estado de cuenta (UI-WEB-007).
 */
export const INITIAL_CREDIT_ORDERS: CreditOrderAccount[] = [
  {
    publicId: '019378d0-0001-7000-8000-000000000301',
    orderNumber: 'ORD-CRED-0088',
    issuedAt: '2026-11-15T10:00:00Z',
    dueDate: '2026-12-05T23:59:59Z',
    totalUsd: '200.00',
    pendingBalanceUsd: '200.00',
    isOverdue: false,
    reportedPayments: [],
  },
  {
    publicId: '019378d0-0002-7000-8000-000000000302',
    orderNumber: 'ORD-CRED-0074',
    issuedAt: '2026-10-20T10:00:00Z',
    dueDate: '2026-11-20T23:59:59Z',
    totalUsd: '85.00',
    pendingBalanceUsd: '85.00',
    isOverdue: true,
    reportedPayments: [],
  },
]
