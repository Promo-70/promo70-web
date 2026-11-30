import { createContext, useContext } from 'react'
import type {
  ClientOrder,
  CreditOrderAccount,
  DeliveryMethod,
  PaymentMethod,
} from '../../shared/types/client-portal'
import type {
  ClientSession,
  DecimalString,
  PublicPart,
  SavedVehicle,
} from '../../shared/types/domain'

export interface CartItem {
  part: PublicPart
  quantity: number
}

export interface CartToastItem {
  id: number
  partName: string
  partCode: string
  quantityAdded: number
}

export interface AuthActionResult {
  ok: boolean
  code?: string
  message: string
  /** Token simulado solo para pruebas en modo prototipo. */
  demoToken?: string
}

export interface PlaceOrderInput {
  idempotencyKey: string
  deliveryMethod: DeliveryMethod
  deliveryAddress?: string
  receiverName?: string
  paymentMethod: PaymentMethod
  paymentReference: string
  receiptFileName: string
}

export interface SubmitWarrantyInput {
  orderPublicId: string
  quantity: number
  declaredReason: string
  evidenceFileName: string
}

export interface ReportCreditPaymentInput {
  idempotencyKey: string
  creditOrderId: string
  amountUsd: DecimalString
  method: PaymentMethod
  reference: string
  description: string
  receiptFileName: string
}

export interface ClientSessionContextValue {
  session: ClientSession | null
  isAuthenticated: boolean
  cartItems: CartItem[]
  cartCount: number
  cartToasts: CartToastItem[]
  savedVehicles: SavedVehicle[]
  orders: ClientOrder[]
  creditOrders: CreditOrderAccount[]
  loginDemoClient: (overrides?: Partial<ClientSession>) => void
  loginWithCredentials: (email: string, password: string) => AuthActionResult
  registerAccount: (input: {
    fullName: string
    email: string
    password: string
  }) => AuthActionResult
  confirmEmailByToken: (token: string) => AuthActionResult
  requestPasswordReset: (email: string) => AuthActionResult
  resetPasswordWithToken: (
    token: string,
    newPassword: string,
  ) => AuthActionResult
  logout: () => void
  addToCart: (part: PublicPart, quantity?: number) => void
  dismissCartToast: (toastId: number) => void
  updateCartQuantity: (partPublicId: string, quantity: number) => void
  removeFromCart: (partPublicId: string) => void
  clearCart: () => void
  placeOrder: (input: PlaceOrderInput) => AuthActionResult
  cancelOrder: (
    orderPublicId: string,
    idempotencyKey: string,
  ) => AuthActionResult
  submitWarrantyClaim: (input: SubmitWarrantyInput) => AuthActionResult
  reportCreditPayment: (input: ReportCreditPaymentInput) => AuthActionResult
  addSavedVehicle: (vehicle: Omit<SavedVehicle, 'publicId'>) => void
  removeSavedVehicle: (vehiclePublicId: string) => void
  updateContactPermission: (allowed: boolean) => void
}

export const ClientSessionContext =
  createContext<ClientSessionContextValue | null>(null)

/**
 * Hook para acceder a la sesión del cliente, autenticación, pedidos, crédito,
 * carrito y vehículos guardados.
 */
export function useClientSession(): ClientSessionContextValue {
  const ctx = useContext(ClientSessionContext)
  if (!ctx) {
    throw new Error(
      'useClientSession debe usarse dentro de ClientSessionProvider',
    )
  }
  return ctx
}
