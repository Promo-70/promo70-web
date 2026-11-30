import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CURRENT_BCV_RATE } from '../../shared/data/mock-business'
import {
  INITIAL_CLIENT_ORDERS,
  INITIAL_CREDIT_ORDERS,
} from '../../shared/data/mock-client-portal'
import type {
  ClientOrder,
  CreditOrderAccount,
} from '../../shared/types/client-portal'
import type {
  ClientSession,
  PublicPart,
  SavedVehicle,
} from '../../shared/types/domain'
import { convertUsdToVes, parseDecimal } from '../../shared/utils/formatters'
import {
  ClientSessionContext,
  type AuthActionResult,
  type CartItem,
  type CartToastItem,
  type ClientSessionContextValue,
  type PlaceOrderInput,
  type ReportCreditPaymentInput,
  type SubmitWarrantyInput,
} from './use-client-session'

const MAX_FAILED_LOGIN_ATTEMPTS = 5
const LOCKOUT_DURATION_MS = 15 * 60 * 1000
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000
const EXPIRED_DEMO_TOKEN_ISSUED_AT = Date.now() - 31 * 60 * 1000
const REFERENCE_NOW_MS = new Date('2026-11-29T12:00:00Z').getTime()
const CART_TOAST_DURATION_MS = 3800
const MAX_VISIBLE_CART_TOASTS = 3

const STORAGE_KEY_ACCOUNTS = 'karsys_web_v1_accounts'
const STORAGE_KEY_SESSION = 'karsys_web_v1_session'
const STORAGE_KEY_CART = 'karsys_web_v1_cart'
const STORAGE_KEY_VEHICLES = 'karsys_web_v1_vehicles'

function readStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback
  }
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) {
      return fallback
    }
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeStoredJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    if (value === null) {
      window.localStorage.removeItem(key)
      return
    }
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignorar errores de cuota o modo privado sin interrumpir la sesión
  }
}

const NEUTRAL_REGISTER_MESSAGE =
  'Si los datos ingresados son válidos, hemos enviado un enlace de confirmación a tu correo electrónico. Confírmalo antes de iniciar sesión.'

const NEUTRAL_RESET_MESSAGE =
  'Si el correo corresponde a una cuenta registrada, recibirás un enlace de restablecimiento válido por 30 minutos.'

interface MockAccount {
  publicId: string
  fullName: string
  email: string
  password: string
  emailConfirmed: boolean
  confirmToken?: string
  failedAttempts: number
  lockedUntil?: number
  hasCreditAccount: boolean
}

interface ResetTokenRecord {
  email: string
  issuedAt: number
  used: boolean
}

const DEMO_CLIENT_SESSION: ClientSession = {
  publicId: '019378a0-0001-7000-8000-000000000001',
  fullName: 'Alondra León',
  email: 'alondra.leon@gmail.com',
  role: 'CLIENTE',
  hasCreditAccount: true,
  contactPermission: false,
}

const INITIAL_ACCOUNTS: MockAccount[] = [
  {
    publicId: DEMO_CLIENT_SESSION.publicId,
    fullName: DEMO_CLIENT_SESSION.fullName,
    email: DEMO_CLIENT_SESSION.email,
    password: 'Karsys2026',
    emailConfirmed: true,
    failedAttempts: 0,
    hasCreditAccount: true,
  },
  {
    publicId: '019378a0-0001-7000-8000-000000000003',
    fullName: 'Carlos Mendoza',
    email: 'carlos.mendoza@ejemplo.com',
    password: 'Karsys2026',
    emailConfirmed: true,
    failedAttempts: 0,
    hasCreditAccount: true,
  },
  {
    publicId: '019378a0-0001-7000-8000-000000000002',
    fullName: 'Andrea Silva',
    email: 'pendiente@ejemplo.com',
    password: 'Karsys2026',
    emailConfirmed: false,
    confirmToken: 'confirm-pendiente-demo',
    failedAttempts: 0,
    hasCreditAccount: false,
  },
]

const INITIAL_SAVED_VEHICLES: SavedVehicle[] = [
  {
    publicId: '019378a0-0002-7000-8000-000000000010',
    alias: 'Carro diario',
    brand: 'Toyota',
    model: 'Corolla',
    year: 2015,
    engine: '1.6L',
    plate: 'AA123BC',
  },
]

function loadStoredAccounts(): MockAccount[] {
  const stored = readStoredJson<MockAccount[]>(STORAGE_KEY_ACCOUNTS, [])
  const merged = stored.map((acc) => ({ ...acc }))
  for (const seed of INITIAL_ACCOUNTS) {
    if (!merged.some((acc) => acc.email === seed.email)) {
      merged.push({ ...seed })
    }
  }
  return merged
}

interface ClientSessionProviderProps {
  children: ReactNode
  initialSession?: ClientSession | null
  initialVehicles?: SavedVehicle[]
  initialCartItems?: CartItem[]
}

/**
 * Proveedor de sesión, autenticación (UI-WEB-002/003), carrito, pedidos,
 * garantías, estado de cuenta y vehículos guardados con persistencia localStorage.
 */
export function ClientSessionProvider({
  children,
  initialSession,
  initialVehicles,
  initialCartItems,
}: ClientSessionProviderProps) {
  const isControlledForTest =
    initialSession !== undefined ||
    initialVehicles !== undefined ||
    initialCartItems !== undefined

  const [session, setSession] = useState<ClientSession | null>(() =>
    initialSession !== undefined
      ? initialSession
      : readStoredJson<ClientSession | null>(STORAGE_KEY_SESSION, null),
  )
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    initialCartItems !== undefined
      ? initialCartItems
      : readStoredJson<CartItem[]>(STORAGE_KEY_CART, []),
  )
  const [cartToasts, setCartToasts] = useState<CartToastItem[]>([])
  const [savedVehicles, setSavedVehicles] = useState<SavedVehicle[]>(() =>
    initialVehicles !== undefined
      ? initialVehicles
      : readStoredJson<SavedVehicle[]>(
          STORAGE_KEY_VEHICLES,
          INITIAL_SAVED_VEHICLES,
        ),
  )
  const [orders, setOrders] = useState<ClientOrder[]>(INITIAL_CLIENT_ORDERS)
  const [creditOrders, setCreditOrders] = useState<CreditOrderAccount[]>(
    INITIAL_CREDIT_ORDERS,
  )

  const toastCounterRef = useRef<number>(0)
  const toastTimersRef = useRef<Map<number, number>>(new Map())

  useEffect(() => {
    const timers = toastTimersRef.current
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId))
      timers.clear()
    }
  }, [])

  useEffect(() => {
    if (!isControlledForTest) {
      writeStoredJson(STORAGE_KEY_SESSION, session)
    }
  }, [session, isControlledForTest])

  useEffect(() => {
    if (!isControlledForTest) {
      writeStoredJson(STORAGE_KEY_CART, cartItems)
    }
  }, [cartItems, isControlledForTest])

  useEffect(() => {
    if (!isControlledForTest) {
      writeStoredJson(STORAGE_KEY_VEHICLES, savedVehicles)
    }
  }, [savedVehicles, isControlledForTest])

  const accountsRef = useRef<MockAccount[]>(loadStoredAccounts())
  const resetTokensRef = useRef<Map<string, ResetTokenRecord>>(
    new Map([
      [
        'enlace-vencido-31min',
        {
          email: DEMO_CLIENT_SESSION.email,
          issuedAt: EXPIRED_DEMO_TOKEN_ISSUED_AT,
          used: false,
        },
      ],
    ]),
  )
  const processedIdempotencyKeysRef = useRef<Map<string, AuthActionResult>>(
    new Map(),
  )

  const value = useMemo<ClientSessionContextValue>(() => {
    const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)

    const registerAccount = ({
      fullName,
      email,
      password,
    }: {
      fullName: string
      email: string
      password: string
    }): AuthActionResult => {
      const normalizedEmail = email.trim().toLowerCase()
      const existing = accountsRef.current.find(
        (acc) => acc.email === normalizedEmail,
      )

      if (existing) {
        return {
          ok: true,
          message: NEUTRAL_REGISTER_MESSAGE,
        }
      }

      const confirmToken = `confirm-${Date.now().toString(36)}`
      accountsRef.current.push({
        publicId: `019378a0-cli-${Date.now().toString(36)}`,
        fullName: fullName.trim(),
        email: normalizedEmail,
        password,
        emailConfirmed: false,
        confirmToken,
        failedAttempts: 0,
        hasCreditAccount: false,
      })
      if (!isControlledForTest) {
        writeStoredJson(STORAGE_KEY_ACCOUNTS, accountsRef.current)
      }

      return {
        ok: true,
        message: NEUTRAL_REGISTER_MESSAGE,
        demoToken: confirmToken,
      }
    }

    const confirmEmailByToken = (token: string): AuthActionResult => {
      const account = accountsRef.current.find(
        (acc) => acc.confirmToken === token,
      )
      if (!account) {
        return {
          ok: false,
          code: 'AUTH-400',
          message: 'El enlace de confirmación no es válido o ya fue utilizado.',
        }
      }
      account.emailConfirmed = true
      account.confirmToken = undefined
      if (!isControlledForTest) {
        writeStoredJson(STORAGE_KEY_ACCOUNTS, accountsRef.current)
      }
      return {
        ok: true,
        message:
          'Correo confirmado correctamente. Ahora puedes iniciar sesión con tu cuenta.',
      }
    }

    const loginWithCredentials = (
      email: string,
      password: string,
    ): AuthActionResult => {
      // Sincroniza cuentas iniciales en caso de recarga en caliente (HMR)
      for (const seed of INITIAL_ACCOUNTS) {
        if (!accountsRef.current.some((acc) => acc.email === seed.email)) {
          accountsRef.current.push({ ...seed })
        }
      }

      const normalizedEmail = email.trim().toLowerCase()
      const account = accountsRef.current.find(
        (acc) => acc.email === normalizedEmail,
      )

      if (!account) {
        return {
          ok: false,
          code: 'AUTH-401',
          message: 'Correo electrónico o contraseña incorrectos.',
        }
      }

      const now = Date.now()
      if (account.lockedUntil && account.lockedUntil > now) {
        return {
          ok: false,
          code: 'AUTH-429',
          message:
            'Cuenta bloqueada temporalmente por 15 minutos tras múltiples intentos fallidos.',
        }
      }

      if (account.password !== password) {
        account.failedAttempts += 1
        if (account.failedAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
          account.lockedUntil = now + LOCKOUT_DURATION_MS
          account.failedAttempts = 0
          return {
            ok: false,
            code: 'AUTH-429',
            message:
              'Cuenta bloqueada temporalmente por 15 minutos tras 5 intentos fallidos consecutivos.',
          }
        }
        return {
          ok: false,
          code: 'AUTH-401',
          message: 'Correo electrónico o contraseña incorrectos.',
        }
      }

      if (!account.emailConfirmed) {
        return {
          ok: false,
          code: 'PL-001',
          message:
            'PL-001: Debes confirmar tu correo electrónico desde el enlace enviado antes de iniciar sesión.',
        }
      }

      account.failedAttempts = 0
      account.lockedUntil = undefined

      setSession({
        publicId: account.publicId,
        fullName: account.fullName,
        email: account.email,
        role: 'CLIENTE',
        hasCreditAccount: account.hasCreditAccount,
        contactPermission: false,
      })

      return {
        ok: true,
        message: 'Sesión iniciada correctamente.',
      }
    }

    const requestPasswordReset = (email: string): AuthActionResult => {
      const normalizedEmail = email.trim().toLowerCase()
      const account = accountsRef.current.find(
        (acc) => acc.email === normalizedEmail,
      )

      if (!account) {
        return {
          ok: true,
          message: NEUTRAL_RESET_MESSAGE,
        }
      }

      const token = `reset-${Date.now().toString(36)}`
      resetTokensRef.current.set(token, {
        email: normalizedEmail,
        issuedAt: Date.now(),
        used: false,
      })

      return {
        ok: true,
        message: NEUTRAL_RESET_MESSAGE,
        demoToken: token,
      }
    }

    const resetPasswordWithToken = (
      token: string,
      newPassword: string,
    ): AuthActionResult => {
      const record = resetTokensRef.current.get(token)
      if (!record) {
        return {
          ok: false,
          code: 'AUTH-400',
          message: 'AUTH-400: El enlace de restablecimiento no es válido.',
        }
      }

      if (record.used) {
        return {
          ok: false,
          code: 'AUTH-400',
          message:
            'AUTH-400: Este enlace ya fue utilizado. Solicita un nuevo enlace de restablecimiento.',
        }
      }

      if (Date.now() - record.issuedAt > RESET_TOKEN_TTL_MS) {
        return {
          ok: false,
          code: 'PL-002',
          message:
            'PL-002: El enlace de restablecimiento ha vencido (vigencia máxima de 30 minutos). Solicita uno nuevo.',
        }
      }

      const account = accountsRef.current.find(
        (acc) => acc.email === record.email,
      )
      if (!account) {
        return {
          ok: false,
          code: 'AUTH-400',
          message: 'AUTH-400: No se pudo completar el cambio de contraseña.',
        }
      }

      account.password = newPassword
      account.failedAttempts = 0
      account.lockedUntil = undefined
      record.used = true
      if (!isControlledForTest) {
        writeStoredJson(STORAGE_KEY_ACCOUNTS, accountsRef.current)
      }
      setSession(null)

      return {
        ok: true,
        message:
          'Tu contraseña se actualizó correctamente y se cerraron las sesiones previas. Ya puedes iniciar sesión.',
      }
    }

    const placeOrder = (input: PlaceOrderInput): AuthActionResult => {
      const cached = processedIdempotencyKeysRef.current.get(
        input.idempotencyKey,
      )
      if (cached) {
        return cached
      }

      if (cartItems.length === 0) {
        return {
          ok: false,
          code: 'VAL-001',
          message: 'VAL-001: No hay repuestos en tu carrito de pedido.',
        }
      }

      const totalUsdNum = cartItems.reduce((sum, item) => {
        const unit = item.part.priceUsd ? parseDecimal(item.part.priceUsd) : 0
        return sum + unit * item.quantity
      }, 0)
      const totalUsd = totalUsdNum.toFixed(2)
      const totalVes = convertUsdToVes(totalUsd, CURRENT_BCV_RATE.rateVesPerUsd)
      const nowIso = new Date().toISOString()
      const orderNumber = `ORD-2026-${String(orders.length + 105).padStart(4, '0')}`

      const newOrder: ClientOrder = {
        publicId: input.idempotencyKey,
        orderNumber,
        createdAt: nowIso,
        status: 'RECIBIDO',
        statusUpdatedAt: nowIso,
        deliveryMethod: input.deliveryMethod,
        deliveryAddress: input.deliveryAddress?.trim(),
        receiverName: input.receiverName?.trim(),
        items: cartItems.map((item) => ({
          part: item.part,
          quantity: item.quantity,
          unitPriceUsd: item.part.priceUsd ?? '0.00',
        })),
        totalUsd,
        totalVes,
        frozenRateVesPerUsd: CURRENT_BCV_RATE.rateVesPerUsd,
        paymentStatus: 'REPORTADO_PENDIENTE',
        paymentMethod: input.paymentMethod,
        paymentReference: input.paymentReference.trim(),
        receiptFileName: input.receiptFileName,
        claims: [],
      }

      setOrders((prev) => [newOrder, ...prev])
      setCartItems([])

      const result: AuthActionResult = {
        ok: true,
        message: `Pedido ${orderNumber} registrado con pago «Reportado, pendiente de verificación».`,
      }
      processedIdempotencyKeysRef.current.set(input.idempotencyKey, result)
      return result
    }

    const cancelOrder = (
      orderPublicId: string,
      idempotencyKey: string,
    ): AuthActionResult => {
      const cached = processedIdempotencyKeysRef.current.get(idempotencyKey)
      if (cached) {
        return cached
      }

      const target = orders.find((o) => o.publicId === orderPublicId)
      if (!target) {
        return {
          ok: false,
          code: 'AUTH-404',
          message: 'No se encontró el pedido indicado.',
        }
      }

      if (target.paymentStatus === 'VERIFICADO') {
        return {
          ok: false,
          code: 'GC-003',
          message:
            'GC-003: Este pedido ya tiene su pago verificado y no puede cancelarse directamente. Solicita la anulación al negocio.',
        }
      }

      if (target.status === 'CANCELADO') {
        return {
          ok: true,
          message: 'El pedido ya se encuentra cancelado y las unidades fueron liberadas.',
        }
      }

      const nowIso = new Date().toISOString()
      setOrders((prev) =>
        prev.map((order) =>
          order.publicId === orderPublicId
            ? { ...order, status: 'CANCELADO', statusUpdatedAt: nowIso }
            : order,
        ),
      )

      const result: AuthActionResult = {
        ok: true,
        message:
          'Pedido cancelado correctamente. Las unidades reservadas fueron liberadas.',
      }
      processedIdempotencyKeysRef.current.set(idempotencyKey, result)
      return result
    }

    const submitWarrantyClaim = (
      input: SubmitWarrantyInput,
    ): AuthActionResult => {
      const target = orders.find((o) => o.publicId === input.orderPublicId)
      if (!target) {
        return {
          ok: false,
          code: 'AUTH-404',
          message: 'No se encontró la orden seleccionada.',
        }
      }

      if (
        !target.warrantyExpiresAt ||
        new Date(target.warrantyExpiresAt).getTime() < REFERENCE_NOW_MS
      ) {
        return {
          ok: false,
          code: 'SC-001',
          message:
            'SC-001: El plazo de cobertura de garantía para esta orden ha vencido.',
        }
      }

      const maxPurchased = target.items.reduce(
        (sum, item) => sum + item.quantity,
        0,
      )
      if (input.quantity <= 0 || input.quantity > maxPurchased) {
        return {
          ok: false,
          code: 'SC-002',
          message: `SC-002: La cantidad solicitada (${input.quantity}) supera las unidades compradas (${maxPurchased}).`,
        }
      }

      const newClaim = {
        publicId: `019378c0-clm-${Date.now().toString(36)}`,
        orderPublicId: target.publicId,
        quantity: input.quantity,
        declaredReason: input.declaredReason.trim(),
        evidenceFileName: input.evidenceFileName,
        status: 'EN_REVISION' as const,
        createdAt: new Date().toISOString(),
      }

      setOrders((prev) =>
        prev.map((order) =>
          order.publicId === target.publicId
            ? { ...order, claims: [newClaim, ...order.claims] }
            : order,
        ),
      )

      return {
        ok: true,
        message:
          'Solicitud de garantía creada en estado «En revisión». Te notificaremos cuando postventa emita el dictamen técnico.',
      }
    }

    const reportCreditPayment = (
      input: ReportCreditPaymentInput,
    ): AuthActionResult => {
      const cached = processedIdempotencyKeysRef.current.get(
        input.idempotencyKey,
      )
      if (cached) {
        return cached
      }

      const target = creditOrders.find((c) => c.publicId === input.creditOrderId)
      if (!target) {
        return {
          ok: false,
          code: 'AUTH-404',
          message: 'No se encontró la orden a crédito indicada.',
        }
      }

      const reportedPayment = {
        publicId: input.idempotencyKey,
        creditOrderId: input.creditOrderId,
        amountUsd: parseDecimal(input.amountUsd).toFixed(2),
        method: input.method,
        reference: input.reference.trim(),
        description: input.description.trim(),
        receiptFileName: input.receiptFileName,
        status: 'REPORTADO_PENDIENTE' as const,
        reportedAt: new Date().toISOString(),
      }

      // RN-07 / UT-AF-003: el saldo pendiente NO se reduce hasta verificación administrativa
      setCreditOrders((prev) =>
        prev.map((ord) =>
          ord.publicId === input.creditOrderId
            ? {
                ...ord,
                reportedPayments: [reportedPayment, ...ord.reportedPayments],
              }
            : ord,
        ),
      )

      const result: AuthActionResult = {
        ok: true,
        message:
          'Pago registrado en estado «Reportado, pendiente de verificación». Tu saldo se actualizará cuando administración lo confirme.',
      }
      processedIdempotencyKeysRef.current.set(input.idempotencyKey, result)
      return result
    }

    const dismissCartToast = (toastId: number) => {
      const timerId = toastTimersRef.current.get(toastId)
      if (timerId !== undefined) {
        window.clearTimeout(timerId)
        toastTimersRef.current.delete(toastId)
      }
      setCartToasts((prev) => prev.filter((item) => item.id !== toastId))
    }

    return {
      session,
      isAuthenticated: session !== null,
      cartItems,
      cartCount,
      cartToasts,
      savedVehicles: session ? savedVehicles : [],
      orders: session ? orders : [],
      creditOrders: session ? creditOrders : [],
      loginDemoClient: (overrides) => {
        setSession({ ...DEMO_CLIENT_SESSION, ...overrides })
      },
      loginWithCredentials,
      registerAccount,
      confirmEmailByToken,
      requestPasswordReset,
      resetPasswordWithToken,
      logout: () => {
        setSession(null)
      },
      addToCart: (part: PublicPart, quantity = 1) => {
        if (part.priceUsd === null || part.availability === 'AGOTADO') {
          return
        }
        setCartItems((prev) => {
          const existing = prev.find(
            (item) => item.part.publicId === part.publicId,
          )
          if (existing) {
            return prev.map((item) =>
              item.part.publicId === part.publicId
                ? { ...item, quantity: item.quantity + quantity }
                : item,
            )
          }
          return [...prev, { part, quantity }]
        })

        const toastId = ++toastCounterRef.current
        setCartToasts((prev) => {
          const next = [
            ...prev,
            {
              id: toastId,
              partName: part.name,
              partCode: part.code,
              quantityAdded: quantity,
            },
          ]
          if (next.length > MAX_VISIBLE_CART_TOASTS) {
            const dropped = next.slice(
              0,
              next.length - MAX_VISIBLE_CART_TOASTS,
            )
            dropped.forEach((oldToast) => {
              const oldTimer = toastTimersRef.current.get(oldToast.id)
              if (oldTimer !== undefined) {
                window.clearTimeout(oldTimer)
                toastTimersRef.current.delete(oldToast.id)
              }
            })
            return next.slice(-MAX_VISIBLE_CART_TOASTS)
          }
          return next
        })

        const timerId = window.setTimeout(() => {
          toastTimersRef.current.delete(toastId)
          setCartToasts((prev) => prev.filter((item) => item.id !== toastId))
        }, CART_TOAST_DURATION_MS)
        toastTimersRef.current.set(toastId, timerId)
      },
      dismissCartToast,
      updateCartQuantity: (partPublicId: string, quantity: number) => {
        if (quantity <= 0) {
          setCartItems((prev) =>
            prev.filter((item) => item.part.publicId !== partPublicId),
          )
          return
        }
        setCartItems((prev) =>
          prev.map((item) =>
            item.part.publicId === partPublicId ? { ...item, quantity } : item,
          ),
        )
      },
      removeFromCart: (partPublicId: string) => {
        setCartItems((prev) =>
          prev.filter((item) => item.part.publicId !== partPublicId),
        )
      },
      clearCart: () => {
        setCartItems([])
      },
      placeOrder,
      cancelOrder,
      submitWarrantyClaim,
      reportCreditPayment,
      addSavedVehicle: (vehicle) => {
        setSavedVehicles((prev) => [
          ...prev,
          {
            ...vehicle,
            publicId: `veh-${Date.now().toString(36)}`,
          },
        ])
      },
      removeSavedVehicle: (vehiclePublicId: string) => {
        setSavedVehicles((prev) =>
          prev.filter((v) => v.publicId !== vehiclePublicId),
        )
      },
      updateContactPermission: (allowed: boolean) => {
        setSession((prev) =>
          prev
            ? {
                ...prev,
                contactPermission: allowed,
                contactPermissionUpdatedAt: new Date().toISOString(),
              }
            : null,
        )
      },
    }
  }, [
    session,
    cartItems,
    cartToasts,
    savedVehicles,
    orders,
    creditOrders,
    isControlledForTest,
  ])

  return (
    <ClientSessionContext.Provider value={value}>
      {children}
    </ClientSessionContext.Provider>
  )
}
