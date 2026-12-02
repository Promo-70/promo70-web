import type {
  B2bAccount,
  B2bCreditRequest,
  BcvRateHistoryEntry,
  FiscalInvoiceRecord,
  ReportedPayment,
} from '../types/finance'

export const INITIAL_REPORTED_PAYMENTS: ReadonlyArray<ReportedPayment> = [
  {
    id: '01950000-0005-7000-8000-000000000501',
    orderNumber: 'PED-2026-0149',
    invoiceNumber: 'FAC-00001843',
    customerName: 'María Fernanda Rivas',
    method: 'Pago Móvil',
    bank: 'Banesco',
    reference: '88492011',
    expectedUsd: '60.72',
    reportedUsd: '60.72',
    reportedAt: 'Hoy, 09:42 a. m.',
    status: 'REPORTED',
    isDuplicateReference: false,
    receiptFileName: 'comprobante-banesco-88492011.jpg',
  },
  {
    id: '01950000-0005-7000-8000-000000000502',
    orderNumber: 'PED-2026-0150',
    invoiceNumber: 'FAC-00001844',
    customerName: 'Repuestos La Urbina S.R.L.',
    method: 'Transferencia Bs.',
    bank: 'Mercantil',
    reference: '00491822',
    expectedUsd: '185.00',
    reportedUsd: '185.00',
    reportedAt: 'Hoy, 10:15 a. m.',
    status: 'REPORTED',
    isDuplicateReference: true,
    receiptFileName: 'transferencia-mercantil-00491822.pdf',
  },
  {
    id: '01950000-0005-7000-8000-000000000503',
    orderNumber: 'PED-2026-0148',
    invoiceNumber: 'FAC-00001842',
    customerName: 'AutoServicios El Rosal C.A.',
    method: 'Zelle',
    bank: 'Bank of America',
    reference: 'ZL-992817',
    expectedUsd: '145.08',
    reportedUsd: '145.08',
    reportedAt: 'Ayer, 04:20 p. m.',
    status: 'VERIFIED',
    isDuplicateReference: false,
    receiptFileName: 'zelle-el-rosal-992817.png',
  },
]

export const INITIAL_BCV_HISTORY: ReadonlyArray<BcvRateHistoryEntry> = [
  {
    id: 'bcv-01',
    rate: '64.8500',
    updatedAt: 'Hoy, 08:30 a. m.',
    source: 'Sincronización oficial BCV',
    updatedBy: 'Sistema (Automático)',
  },
  {
    id: 'bcv-02',
    rate: '64.6200',
    updatedAt: 'Ayer, 08:30 a. m.',
    source: 'Sincronización oficial BCV',
    updatedBy: 'Sistema (Automático)',
  },
]

export const INITIAL_FISCAL_INVOICES: ReadonlyArray<FiscalInvoiceRecord> = [
  {
    id: '01950000-0006-7000-8000-000000000605',
    invoiceNumber: 'FAC-00001845',
    orderNumber: 'PED-2026-0152',
    customerName: 'Carlos Mendoza (Tienda Web)',
    rif: 'V-14892011-0',
    subtotalUsd: '33.17',
    ivaUsd: '5.31',
    appliesIgtf: false,
    igtfUsd: '0.00',
    totalUsd: '38.48',
    status: 'EMITIDA',
    issuedAt: 'Hoy, 10:45 a. m.',
    notes: [],
  },
  {
    id: '01950000-0006-7000-8000-000000000601',
    invoiceNumber: 'PENDIENTE',
    orderNumber: 'PED-2026-0151',
    customerName: 'Inversiones Mecánica Sur',
    rif: 'J-31209481-0',
    subtotalUsd: '91.90',
    ivaUsd: '14.70',
    appliesIgtf: true,
    igtfUsd: '3.20',
    totalUsd: '109.80',
    status: 'POR_FACTURAR',
    notes: [],
  },
  {
    id: '01950000-0006-7000-8000-000000000602',
    invoiceNumber: 'FAC-00001844',
    orderNumber: 'PED-2026-0150',
    customerName: 'Repuestos La Urbina S.R.L.',
    rif: 'J-31445012-9',
    subtotalUsd: '159.48',
    ivaUsd: '25.52',
    appliesIgtf: false,
    igtfUsd: '0.00',
    totalUsd: '185.00',
    status: 'EMITIDA',
    issuedAt: 'Hoy, 10:25 a. m.',
    notes: [],
  },
  {
    id: '01950000-0006-7000-8000-000000000603',
    invoiceNumber: 'FAC-00001843',
    orderNumber: 'PED-2026-0149',
    customerName: 'María Fernanda Rivas',
    rif: 'V-19384712-3',
    subtotalUsd: '52.34',
    ivaUsd: '8.38',
    appliesIgtf: false,
    igtfUsd: '0.00',
    totalUsd: '60.72',
    status: 'EMITIDA',
    issuedAt: 'Hoy, 09:50 a. m.',
    notes: [],
  },
  {
    id: '01950000-0006-7000-8000-000000000604',
    invoiceNumber: 'FAC-00001842',
    orderNumber: 'PED-2026-0148',
    customerName: 'AutoServicios El Rosal C.A.',
    rif: 'J-40291847-2',
    subtotalUsd: '125.07',
    ivaUsd: '20.01',
    appliesIgtf: false,
    igtfUsd: '0.00',
    totalUsd: '145.08',
    status: 'EMITIDA',
    issuedAt: 'Ayer, 04:30 p. m.',
    notes: [
      {
        id: 'nc-01',
        type: 'NC',
        number: 'NC-00000112',
        amountUsd: '12.50',
        reason: 'Devolución parcial de garantía por empaque sellado',
        createdAt: 'Hoy, 09:05 a. m.',
      },
    ],
  },
  ...buildExtraFiscalInvoices(),
]

function buildExtraFiscalInvoices(): FiscalInvoiceRecord[] {
  const customers: ReadonlyArray<readonly [string, string, boolean]> = [
    ['Talleres Caracas Express C.A.', 'J-40129384-1', false],
    ['Flota Transporte Central', 'J-30112944-8', true],
    ['AutoServicios El Rosal C.A.', 'J-40291847-2', false],
    ['Taller Hermanos Silva', 'J-29847120-5', true],
    ['Repuestos La Urbina S.R.L.', 'J-31445012-9', false],
    ['Centro Automotriz Chacao C.A.', 'J-41209384-1', true],
    ['Carlos Alberto Mendoza', 'V-14892011-0', false],
    ['María Fernanda Rivas', 'V-19384712-3', true],
    ['Distribuidora Valencia Motor C.A.', 'J-30998122-4', false],
    ['Servicio Técnico Altamira', 'J-40881234-6', true],
    ['Inversiones Mecánica Sur', 'J-31209481-0', false],
    ['José Gregorio Paredes', 'V-16204918-7', false],
    ['Rectificadora Los Ruices C.A.', 'J-30551290-3', true],
    ['Transporte Ejecutivo Miranda', 'J-40772310-8', false],
    ['Luis Enrique Zambrano', 'V-18120945-2', true],
    ['Autopartes Boleíta S.A.', 'J-30228819-5', false],
    ['Taller Mecánico San Bernardino', 'J-40512980-4', false],
    ['Flota Logística Tuy C.A.', 'J-31884210-1', true],
    ['Patricia Morales', 'V-20441920-6', false],
  ]

  return customers.map(([customerName, rif, appliesIgtf], idx) => {
    const seq = 1823 + idx
    const orderSeq = 126 + idx
    const subtotal = 45 + (idx * 17.5) % 185
    const iva = subtotal * 0.16
    const igtf = appliesIgtf ? (subtotal + iva) * 0.03 : 0
    const total = subtotal + iva + igtf
    const daysAgo = 29 - idx
    const label =
      daysAgo <= 0
        ? 'Hoy, 11:20 a. m.'
        : daysAgo === 1
          ? 'Ayer, 04:10 p. m.'
          : `Hace ${daysAgo} días`

    return {
      id: `01950000-0006-7000-8000-000000000${String(603 + idx).padStart(3, '0')}`,
      invoiceNumber: `FAC-0000${seq}`,
      orderNumber: `PED-2026-0${orderSeq}`,
      customerName,
      rif,
      subtotalUsd: subtotal.toFixed(2),
      ivaUsd: iva.toFixed(2),
      appliesIgtf,
      igtfUsd: igtf.toFixed(2),
      totalUsd: total.toFixed(2),
      status: 'EMITIDA',
      issuedAt: label,
      notes:
        idx === 4
          ? [
              {
                id: 'nd-seed-01',
                type: 'ND',
                number: 'ND-00000044',
                amountUsd: '8.50',
                reason: 'Diferencial por flete expreso adicional',
                createdAt: label,
              },
            ]
          : [],
    }
  })
}

export const INITIAL_B2B_ACCOUNTS: ReadonlyArray<B2bAccount> = [
  {
    id: 'b2b-01',
    companyName: 'AutoServicios El Rosal C.A.',
    rif: 'J-40291847-2',
    creditLimitUsd: '2500.00',
    balanceUsd: '840.00',
    overdueDays: 0,
    isBlockedByMora: false,
    termDays: 15,
    creditInvoices: [
      {
        id: 'cinv-01',
        invoiceNumber: 'FAC-00001839',
        issueDate: '18/11/2026',
        dueDate: '03/12/2026',
        status: 'Abonada Parcial',
        originalAmountUsd: '600.00',
        paidAmountUsd: '260.00',
        remainingAmountUsd: '340.00',
        installments: [
          {
            id: 'inst-01',
            date: '24/11/2026, 10:15 a. m.',
            method: 'Transferencia Bancaria (Bs.)',
            destinationAccount: 'Banesco Bs.',
            currency: 'VES',
            amountPaidOriginal: '16861.00',
            exchangeRateBcv: '64.8500',
            amountAppliedUsd: '260.00',
            reference: '99201451',
          },
        ],
      },
      {
        id: 'cinv-02',
        invoiceNumber: 'FAC-00001842',
        issueDate: '27/11/2026',
        dueDate: '12/12/2026',
        status: 'Pendiente',
        originalAmountUsd: '500.00',
        paidAmountUsd: '0.00',
        remainingAmountUsd: '500.00',
        installments: [],
      },
    ],
  },
  {
    id: 'b2b-02',
    companyName: 'Taller Hermanos Silva',
    rif: 'J-29847120-5',
    creditLimitUsd: '1200.00',
    balanceUsd: '960.00',
    overdueDays: 19,
    isBlockedByMora: true,
    termDays: 15,
    creditInvoices: [
      {
        id: 'cinv-03',
        invoiceNumber: 'FAC-00001812',
        issueDate: '27/10/2026',
        dueDate: '11/11/2026',
        status: 'Vencida',
        originalAmountUsd: '720.00',
        paidAmountUsd: '120.00',
        remainingAmountUsd: '600.00',
        installments: [
          {
            id: 'inst-02',
            date: '05/11/2026, 02:40 p. m.',
            method: 'Zelle (USD)',
            destinationAccount: 'Zelle Corporativo',
            currency: 'USD',
            amountPaidOriginal: '120.00',
            exchangeRateBcv: '64.6200',
            amountAppliedUsd: '120.00',
            reference: 'ZL-774120',
          },
        ],
      },
      {
        id: 'cinv-04',
        invoiceNumber: 'FAC-00001824',
        issueDate: '08/11/2026',
        dueDate: '23/11/2026',
        status: 'Vencida',
        originalAmountUsd: '360.00',
        paidAmountUsd: '0.00',
        remainingAmountUsd: '360.00',
        installments: [],
      },
    ],
  },
  {
    id: 'b2b-03',
    companyName: 'Flota Transporte Central',
    rif: 'J-30112944-8',
    creditLimitUsd: '5000.00',
    balanceUsd: '1450.00',
    overdueDays: 6,
    isBlockedByMora: false,
    termDays: 30,
    creditInvoices: [
      {
        id: 'cinv-05',
        invoiceNumber: 'FAC-00001805',
        issueDate: '25/10/2026',
        dueDate: '24/11/2026',
        status: 'Vencida',
        originalAmountUsd: '1450.00',
        paidAmountUsd: '0.00',
        remainingAmountUsd: '1450.00',
        installments: [],
      },
    ],
  },
]

export const INITIAL_B2B_REQUESTS: ReadonlyArray<B2bCreditRequest> = [
  {
    id: 'req-b2b-01',
    companyName: 'Centro Automotriz Chacao C.A.',
    rif: 'J-41209384-1',
    requestedLimitUsd: '1500.00',
    requestedTermDays: 15,
    submittedAt: 'Hoy, 08:50 a. m.',
    status: 'PENDIENTE',
  },
]
