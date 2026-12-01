import { Bot, Send, Sparkles, User, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { AiStatusBadge } from '../../common/components/status-badges'
import { formatUsd } from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { INITIAL_ESCALATED_CHATS } from '../data/mock-operations'
import type { CatalogProduct } from '../types/operations'
import { useBackofficeData } from './backoffice-data-store'

interface ChatMessage {
  id: string
  role: 'assistant' | 'user'
  content: string
  source?: string
  timestamp: string
}

export interface AiAssistantDrawerProps {
  open: boolean
  onClose: () => void
  currentModuleLabel: string
  currentPath?: string
}

const QUICK_QUERY_CHIPS: ReadonlyArray<string> = [
  'Repuestos con stock crítico',
  'Equivalencias de pastillas Corolla',
  'Resumen de facturas vencidas',
]

function createMessageTimeLabel(): string {
  return new Date().toLocaleTimeString('es-VE', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Panel lateral deslizable del Asistente Operativo Karsys IA accesible desde cualquier módulo.
 */
export function AiAssistantDrawer({
  open,
  onClose,
  currentModuleLabel,
  currentPath = '',
}: AiAssistantDrawerProps) {
  const {
    stockRows,
    products,
    b2bAccounts,
    orders,
    dailySalesUsd,
    requestAddAiProductToPos,
  } = useBackofficeData()

  const isPosModule =
    currentPath.startsWith('/admin/ventas/pos') ||
    currentPath.startsWith('/admin/pos') ||
    currentPath === '/admin'

  const [inputValue, setInputValue] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content:
        'Hola. Soy el Asistente Operativo Karsys IA. Puedo ayudarte a consultar existencias críticas, equivalencias técnicas, estado de cobranzas vencidas y resumen de ventas del día. Las sugerencias son informativas y requieren confirmación del operador.',
      source: 'Asistente Operativo Karsys · Solo lectura',
      timestamp: 'Ahora',
    },
  ])

  if (!open) {
    return null
  }

  const buildAssistantReply = (
    query: string,
  ): { content: string; source: string } => {
    const normalized = query.toLowerCase()

    if (
      normalized.includes('stock') ||
      normalized.includes('crítico') ||
      normalized.includes('critico') ||
      normalized.includes('inventario')
    ) {
      const criticalItems = stockRows.filter((row) => {
        const sellable = Math.max(
          0,
          row.physicalTotal - row.reserved - row.damaged - row.custody,
        )
        return sellable <= row.reorderPoint
      })

      if (criticalItems.length === 0) {
        return {
          content:
            'Actualmente todos los repuestos se encuentran por encima de su punto mínimo de reposición.',
          source: 'Inventario en tiempo real · Almacén Karsys',
        }
      }

      const preview = criticalItems
        .slice(0, 4)
        .map((row) => {
          const sellable = Math.max(
            0,
            row.physicalTotal - row.reserved - row.damaged - row.custody,
          )
          return `• ${row.sku} (${row.name}): ${sellable} uds vendibles (mín. ${row.reorderPoint})`
        })
        .join('\n')

      return {
        content: `Detecté ${criticalItems.length} repuesto(s) en nivel crítico o bajo punto de reorden:\n${preview}\n\nSugerencia: revisa Compras y Proveedores para emitir reposición.`,
        source: 'Inventario en tiempo real · Punto de reorden',
      }
    }

    if (
      normalized.includes('equivalencia') ||
      normalized.includes('corolla') ||
      normalized.includes('pastilla') ||
      normalized.includes('freno')
    ) {
      const brakeProducts = products.filter(
        (p) =>
          p.name.toLowerCase().includes('pastilla') ||
          p.compatibleVehicles.toLowerCase().includes('corolla') ||
          p.equivalences.length > 0,
      )

      const sample = brakeProducts[0]
      if (sample && sample.equivalences.length > 0) {
        const eqList = sample.equivalences
          .map((eq) => `• ${eq.sku} (${eq.brand}) — Cruce ${eq.type}`)
          .join('\n')
        return {
          content: `Para ${sample.sku} (${sample.name}) encontramos las siguientes equivalencias documentadas:\n${eqList}\n\nNota: valida la medida o versión del vehículo antes de confirmar la venta.`,
          source: 'Catálogo técnico y tabla de equivalencias Karsys',
        }
      }

      return {
        content:
          'Para Toyota Corolla (2009–2018), la pastilla delantera estándar es el código FRN-TOY-0442 (OEM) con equivalente directo Bendix BMD-1210. Verifica si el eje trasero usa tambor o disco sólido según año.',
        source: 'Catálogo técnico de aplicaciones Toyota',
      }
    }

    if (
      normalized.includes('factura') ||
      normalized.includes('vencida') ||
      normalized.includes('cobranza') ||
      normalized.includes('mora') ||
      normalized.includes('crédito') ||
      normalized.includes('credito')
    ) {
      const overdueAccounts = b2bAccounts.filter(
        (acc) => acc.overdueDays > 0 || acc.isBlockedByMora,
      )
      const totalUsedUsd = overdueAccounts.reduce(
        (sum, acc) => sum + Number(acc.balanceUsd || 0),
        0,
      )

      if (overdueAccounts.length === 0) {
        return {
          content:
            'No hay cuentas con facturas vencidas en este momento. Toda la cartera de crédito se encuentra al día.',
          source: 'Cuentas por Cobrar y Crédito',
        }
      }

      const lines = overdueAccounts
        .slice(0, 3)
        .map(
          (acc) =>
            `• ${acc.companyName}: $${acc.balanceUsd} USD (${acc.overdueDays} días de mora)`,
        )
        .join('\n')

      return {
        content: `Hay ${overdueAccounts.length} cliente(s) con saldo vencido por un total de $${totalUsedUsd.toFixed(2)} USD:\n${lines}\n\nPuedes registrar abonos en USD o Bs. directamente en Cuentas por Cobrar.`,
        source: 'Cartera de Cuentas por Cobrar · Estado vigente',
      }
    }

    if (
      normalized.includes('venta') ||
      normalized.includes('caja') ||
      normalized.includes('pedido')
    ) {
      const pendingOrders = orders.filter(
        (o) => o.status !== 'DESPACHADO',
      ).length
      return {
        content: `Resumen operativo actual: ventas del día registradas por $${dailySalesUsd} USD y ${pendingOrders} pedido(s) activos pendientes por despacho en almacén.`,
        source: 'Resumen de Ventas y Despacho',
      }
    }

    return {
      content: `Consulta recibida desde "${currentModuleLabel}". Puedo darte detalle inmediato si me preguntas por: repuestos con stock crítico, equivalencias de un código o vehículo, facturas vencidas o resumen de ventas del día.`,
      source: 'Asistente Operativo Karsys · Respuesta contextual',
    }
  }

  const submitQuery = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) {
      return
    }
    const timeLabel = createMessageTimeLabel()
    const userMessage: ChatMessage = {
      id: generateUuidV7(),
      role: 'user',
      content: trimmed,
      timestamp: timeLabel,
    }
    const reply = buildAssistantReply(trimmed)
    const assistantMessage: ChatMessage = {
      id: generateUuidV7(),
      role: 'assistant',
      content: reply.content,
      source: reply.source,
      timestamp: timeLabel,
    }
    setMessages((prev) => [...prev, userMessage, assistantMessage])
    setInputValue('')
  }

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    submitQuery(inputValue)
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-drawer-title"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between border-b border-slate-200 bg-[#F8F9FA] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D9488]/15 text-[#0D9488]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="ai-drawer-title"
                className="text-sm font-bold text-slate-900"
              >
                Asistente Operativo Karsys IA
              </h2>
              <p className="text-[11px] text-slate-500">
                Módulo actual: {currentModuleLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Asistente IA"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 chips de consulta rápida */}
        <div className="border-b border-slate-100 bg-white px-5 py-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Consultas rápidas
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_QUERY_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => submitQuery(chip)}
                className="rounded-full border border-[#0D9488]/30 bg-[#0D9488]/5 px-2.5 py-1 text-[11px] font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488] hover:text-white"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Historial de conversación + tarjetas rápidas POS */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8F9FA] px-5 py-4">
          {isPosModule && (
            <div className="space-y-2.5 border-b border-slate-200 pb-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Consultas rápidas de clientes en mostrador
              </p>
              {INITIAL_ESCALATED_CHATS.map((chat) => {
                const suggestedProducts = chat.suggestedSkus
                  .map((sku) => products.find((p) => p.sku === sku))
                  .filter((p): p is CatalogProduct => Boolean(p))
                return (
                  <div
                    key={chat.id}
                    className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {chat.customerName}
                      </span>
                      <AiStatusBadge
                        status="AI_SUGGESTION"
                        confidence={chat.confidence}
                      />
                    </div>
                    <p className="font-semibold text-slate-800">
                      {chat.vehicleSummary}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {chat.querySummary}
                    </p>
                    {suggestedProducts.map((prod) => (
                      <div
                        key={prod.sku}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8F9FA] p-2"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-bold text-[#7A1622]">
                            {prod.sku}
                          </p>
                          <p className="truncate text-[11px] text-slate-600">
                            {prod.name} ·{' '}
                            <strong>{formatUsd(prod.priceUsd)}</strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            requestAddAiProductToPos(prod)
                            onClose()
                          }}
                          className="shrink-0 rounded-lg bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0B7D72]"
                        >
                          + Agregar al ticket
                        </button>
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          )}

          {messages.map((msg) => {
            const isAssistant = msg.role === 'assistant'
            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${
                  isAssistant ? 'justify-start' : 'justify-end'
                }`}
              >
                {isAssistant && (
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0D9488] text-white">
                    <Bot className="h-3.5 w-3.5" />
                  </span>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm ${
                    isAssistant
                      ? 'border border-slate-200 bg-white text-slate-800'
                      : 'bg-[#7A1622] text-white'
                  }`}
                >
                  <p className="whitespace-pre-line leading-relaxed">
                    {msg.content}
                  </p>
                  <div
                    className={`mt-1.5 flex items-center justify-between gap-2 text-[10px] ${
                      isAssistant ? 'text-slate-400' : 'text-white/75'
                    }`}
                  >
                    {msg.source && <span>{msg.source}</span>}
                    <span className="ml-auto">{msg.timestamp}</span>
                  </div>
                </div>

                {!isAssistant && (
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                    <User className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {/* Input inferior */}
        <form
          onSubmit={handleFormSubmit}
          className="flex items-center gap-2 border-t border-slate-200 bg-white px-4 py-3"
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Escribe una consulta operativa..."
            aria-label="Consulta para el Asistente Operativo Karsys IA"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            aria-label="Enviar consulta"
            className="inline-flex items-center justify-center rounded-lg bg-[#0D9488] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B7D72] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </aside>
    </div>
  )
}
