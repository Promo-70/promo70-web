import type { PaymentVerificationStatus } from '../../common/types/operational'

export interface ReportedPayment {
  id: string
  orderNumber: string
  invoiceNumber?: string
  customerName: string
  method: 'Pago Móvil' | 'Transferencia Bs.' | 'Zelle' | 'Efectivo USD'
  bank: string
  reference: string
  expectedUsd: string
  reportedUsd: string
  reportedAt: string
  status: PaymentVerificationStatus
  isDuplicateReference: boolean
  observationReason?: string
  receiptFileName: string
}

export interface BcvRateHistoryEntry {
  id: string
  rate: string
  updatedAt: string
  source: string
  updatedBy: string
}

export interface LinkedFiscalNote {
  id: string
  type: 'NC' | 'ND'
  number: string
  amountUsd: string
  reason: string
  createdAt: string
}

export interface FiscalInvoiceRecord {
  id: string
  invoiceNumber: string
  orderNumber: string
  customerName: string
  rif: string
  subtotalUsd: string
  ivaUsd: string
  appliesIgtf: boolean
  igtfUsd: string
  totalUsd: string
  status: 'POR_FACTURAR' | 'EMITIDA'
  issuedAt?: string
  notes: LinkedFiscalNote[]
}

export type CreditInvoiceStatus =
  | 'Pendiente'
  | 'Abonada Parcial'
  | 'Vencida'
  | 'Saldada'

export interface CreditInvoiceInstallment {
  id: string
  date: string
  method: string
  destinationAccount: string
  currency: 'USD' | 'VES'
  amountPaidOriginal: string
  exchangeRateBcv: string
  amountAppliedUsd: string
  reference: string
}

export interface CreditInvoice {
  id: string
  invoiceNumber: string
  issueDate: string
  dueDate: string
  status: CreditInvoiceStatus
  originalAmountUsd: string
  paidAmountUsd: string
  remainingAmountUsd: string
  installments: CreditInvoiceInstallment[]
}

export interface B2bAccount {
  id: string
  companyName: string
  rif: string
  creditLimitUsd: string
  balanceUsd: string
  overdueDays: number
  isBlockedByMora: boolean
  termDays: number
  creditInvoices: CreditInvoice[]
}

export interface B2bCreditRequest {
  id: string
  companyName: string
  rif: string
  requestedLimitUsd: string
  requestedTermDays: number
  submittedAt: string
  status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO'
}
