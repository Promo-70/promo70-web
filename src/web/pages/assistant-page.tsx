import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  HelpCircle,
  Mic,
  RotateCcw,
  Search,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { AvailabilityBadge } from '../../shared/components/availability-badge'
import { CurrencyAmount } from '../../shared/components/currency-amount'
import { evaluateMockAssistantQuery } from '../../shared/data/mock-assistant'
import { CURRENT_BCV_RATE } from '../../shared/data/mock-business'
import { MOCK_CATALOG_PARTS } from '../../shared/data/mock-catalog'
import type {
  AssistantCandidate,
  AssistantResponse,
} from '../../shared/types/assistant'
import { KaryAvatar, type KaryMood } from '../components/kary-avatar'
import { useClientSession } from '../context/use-client-session'

type ChatMessage =
  | {
      id: string
      role: 'user'
      text: string
    }
  | {
      id: string
      role: 'assistant'
      response: AssistantResponse
      discardedIds: string[]
    }

/**
 * Interfaz conversacional moderna tipo chat IA (estilo ChatGPT / Gemini)
 * integrada con el ecosistema visual y las reglas de Karsys (UI-WEB-008, RNF-09).
 */
export function AssistantPage() {
  const { addToCart } = useClientSession()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [queryInput, setQueryInput] = useState('')
  const [addedId, setAddedId] = useState<string | null>(null)
  const [modalityNotice, setModalityNotice] = useState<string | null>(null)

  const nextMessageIdRef = useRef(0)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'nearest',
      })
    }
  }, [messages.length])

  const runQuery = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return

    setQueryInput('')
    setModalityNotice(null)

    const result = evaluateMockAssistantQuery(trimmed)
    nextMessageIdRef.current += 1
    const userMsgId = `msg-user-${nextMessageIdRef.current}`
    nextMessageIdRef.current += 1
    const assistantMsgId = `msg-ai-${nextMessageIdRef.current}`

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text: trimmed },
      {
        id: assistantMsgId,
        role: 'assistant',
        response: result,
        discardedIds: [],
      },
    ])
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    runQuery(queryInput)
  }

  const handleDiscardCandidate = (messageId: string, candidateId: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId && msg.role === 'assistant'
          ? { ...msg, discardedIds: [...msg.discardedIds, candidateId] }
          : msg,
      ),
    )
  }

  const handleClearChat = () => {
    setMessages([])
    setQueryInput('')
    setModalityNotice(null)
  }

  const handleAddCandidate = (candidate: AssistantCandidate) => {
    if (candidate.priceUsd === null || candidate.availability === 'AGOTADO') {
      return
    }
    const matchingPart = MOCK_CATALOG_PARTS.find(
      (part) => part.publicId === candidate.publicId,
    )
    addToCart(
      matchingPart ?? {
        publicId: candidate.publicId,
        code: candidate.code,
        alternateCodes: [],
        name: candidate.description,
        brand: 'Karsys',
        category: 'Repuestos',
        availability: candidate.availability,
        priceUsd: candidate.priceUsd,
        determinantVariableName: candidate.determinantVariableName,
        determinantVariableValue: candidate.determinantVariableValue,
        source: candidate.sources[0] ?? {
          title: 'Catálogo Karsys',
          version: 'v1',
          page: 'p. 1',
        },
      },
      1,
    )
    setAddedId(candidate.publicId)
    window.setTimeout(() => setAddedId(null), 1500)
  }

  const composerElement = (
    <div className="w-full space-y-2.5">
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border bg-brand-white p-3 shadow-xl transition-shadow focus-within:shadow-2xl"
        style={{ borderColor: 'rgb(var(--brand-silver-rgb) / 0.45)' }}
      >
        <label htmlFor="assistant-query" className="sr-only">
          ¿Qué repuesto estás buscando?
        </label>

        <input
          id="assistant-query"
          type="text"
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder="Describe el repuesto, vehículo o síntoma (ej. Pastillas Corolla 2015 1.6L)..."
          className="w-full border-0 bg-transparent px-3 pb-3 pt-2 text-sm text-brand-black placeholder:text-brand-silver focus:outline-none sm:text-base"
        />

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Consulta por voz"
              onClick={() =>
                setModalityNotice(
                  'La entrada por nota de voz se conectará al servicio promo70-ai. Mientras tanto puedes escribir tu consulta aquí.',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-brand-black/70 transition-colors hover:text-brand-secondary"
              style={{
                backgroundColor: 'rgb(var(--brand-silver-rgb) / 0.14)',
              }}
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voz</span>
            </button>
            <button
              type="button"
              aria-label="Consulta por fotografía de pieza"
              onClick={() =>
                setModalityNotice(
                  'El análisis visual de fotografías de piezas se conectará al servicio promo70-ai (sin metadatos EXIF).',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-brand-black/70 transition-colors hover:text-brand-secondary"
              style={{
                backgroundColor: 'rgb(var(--brand-silver-rgb) / 0.14)',
              }}
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Foto</span>
            </button>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-full bg-brand-primary px-4 py-2 text-xs font-bold text-brand-white shadow-sm transition-all hover:bg-brand-primary-hover disabled:opacity-40"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            Consultar
          </button>
        </div>
      </form>

      {modalityNotice ? (
        <p
          className="rounded-2xl px-4 py-2 text-center text-xs font-medium text-brand-secondary"
          style={{
            backgroundColor: 'rgb(var(--brand-secondary-rgb) / 0.08)',
          }}
        >
          {modalityNotice}
        </p>
      ) : null}

      <p className="text-center text-[11px] text-brand-silver">
        Karsys IA propone candidatos con fuente técnica verificada; tú decides
        qué agregar al pedido.
      </p>
    </div>
  )

  return (
    <div className="relative flex min-h-[calc(100vh-140px)] w-full flex-col overflow-hidden bg-brand-white text-brand-black">
      {/* Resplandor ambiental sutil solo en el estado inicial */}
      {messages.length === 0 ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-16 flex justify-center"
        >
          <div
            className="h-72 w-[540px] max-w-full rounded-full blur-3xl"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgb(var(--brand-secondary-rgb) / 0.08) 0%, rgb(var(--brand-primary-rgb) / 0.06) 55%, transparent 75%)',
            }}
          />
        </div>
      ) : null}

      {/* Barra superior minimalista del chat */}
      <header className="relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 pb-2 pt-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-brand-black/80">
          <span
            className="h-2 w-2 animate-pulse rounded-full bg-brand-secondary"
            aria-hidden="true"
          />
          <span className="font-bold text-brand-black">
            Kary · Asistente IA
          </span>
          <span className="text-brand-silver" aria-hidden="true">
            ·
          </span>
          <span className="text-brand-black/65">
            Fuentes técnicas verificadas
          </span>
        </div>

        <div className="flex items-center gap-3">
          {messages.length > 0 ? (
            <button
              type="button"
              onClick={handleClearChat}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-silver/45 px-3 py-1.5 text-xs font-semibold text-brand-black/80 transition-colors hover:border-brand-primary hover:text-brand-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Nueva consulta
            </button>
          ) : null}

          <Link
            to="/catalogo"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-secondary transition-colors hover:underline"
          >
            Ir al catálogo
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Estado vacío centrado estilo ChatGPT / Gemini */}
      {messages.length === 0 ? (
        <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-12 sm:py-20">
          <div className="kary-float h-28 w-28 sm:h-32 sm:w-32">
            <KaryAvatar mood="happy" trackCursor useExactIds />
          </div>

          <h1 className="mt-4 text-center text-3xl font-bold tracking-tight text-brand-black sm:text-4xl">
            ¡Hola! Soy Kary, ¿qué repuesto necesitas hoy?
          </h1>
          <p className="mt-2.5 text-center text-sm text-brand-black/65">
            Cuéntame el vehículo, año o síntoma y te busco piezas compatibles
            con respaldo técnico.
          </p>

          <div className="mt-8 w-full">{composerElement}</div>
        </div>
      ) : (
        <>
          {/* Hilo de conversación abierto */}
          <div
            aria-label="Conversación con Asistente IA Karsys"
            className="relative z-10 mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-8"
          >
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div
                    key={msg.id}
                    className="flex items-start justify-end gap-2.5"
                  >
                    <div className="max-w-[85%] rounded-3xl rounded-br-md bg-brand-primary px-5 py-3 text-sm font-medium leading-relaxed text-brand-white shadow-sm sm:max-w-[72%]">
                      {msg.text}
                    </div>
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-brand-black"
                      style={{
                        backgroundColor: 'rgb(var(--brand-silver-rgb) / 0.25)',
                      }}
                    >
                      <User className="h-4 w-4" />
                    </span>
                  </div>
                )
              }

              const visibleCandidates = msg.response.candidates
                .slice(0, 5)
                .filter((c) => !msg.discardedIds.includes(c.publicId))
              const interpretationEntries = Object.entries(
                msg.response.interpretation,
              )
              const isCasualConversationalReply =
                msg.response.status === 'CLARIFY' &&
                interpretationEntries.length === 0 &&
                (!msg.response.clarificationOptions ||
                  msg.response.clarificationOptions.length === 0)
              const karyMood: KaryMood =
                msg.response.status === 'CLARIFY' && !isCasualConversationalReply
                  ? 'curious'
                  : msg.response.status === 'ABSTAIN'
                    ? 'thinking'
                    : 'happy'

              return (
                <div key={msg.id} className="flex items-start gap-3">
                  <div className="h-10 w-10 shrink-0">
                    <KaryAvatar mood={karyMood} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-4">
                    {/* Encabezado de respuesta e interpretación */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-brand-black">
                          Kary
                        </span>
                        {interpretationEntries.map(([key, value]) => (
                          <span
                            key={key}
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-medium text-brand-black"
                            style={{
                              backgroundColor:
                                'rgb(var(--brand-silver-rgb) / 0.16)',
                            }}
                          >
                            <strong className="capitalize">{key}:</strong>{' '}
                            {value}
                          </span>
                        ))}
                      </div>
                      {!isCasualConversationalReply ? (
                        <span className="font-mono text-[11px] text-brand-silver">
                          Traza: {msg.response.traceId}
                        </span>
                      ) : null}
                    </div>

                    {/* Estado CLARIFY */}
                    {msg.response.status === 'CLARIFY' ? (
                      msg.response.clarificationOptions &&
                      msg.response.clarificationOptions.length > 0 ? (
                        <div
                          role="status"
                          className="rounded-2xl rounded-tl-md p-5"
                          style={{
                            backgroundColor:
                              'rgb(var(--brand-secondary-rgb) / 0.08)',
                          }}
                        >
                          <div className="flex items-start gap-3">
                            <HelpCircle
                              className="mt-0.5 h-5 w-5 shrink-0 text-brand-secondary"
                              aria-hidden="true"
                            />
                            <div className="space-y-3">
                              <p className="text-sm font-bold text-brand-black">
                                Necesitamos un dato técnico para confirmar
                                compatibilidad
                              </p>
                              <p className="text-sm leading-relaxed text-brand-black/85">
                                {msg.response.question}
                              </p>
                              <div className="flex flex-wrap gap-2 pt-1">
                                {msg.response.clarificationOptions.map(
                                  (option) => (
                                    <button
                                      key={option}
                                      type="button"
                                      onClick={() => runQuery(option)}
                                      className="rounded-full bg-brand-secondary px-4 py-2 text-xs font-bold text-brand-white shadow-sm transition-opacity hover:opacity-90"
                                    >
                                      {option}
                                    </button>
                                  ),
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div
                          role="status"
                          className="max-w-2xl rounded-3xl rounded-tl-md px-5 py-3.5 text-sm leading-relaxed text-brand-black"
                          style={{
                            backgroundColor:
                              'rgb(var(--brand-silver-rgb) / 0.14)',
                          }}
                        >
                          {msg.response.question}
                        </div>
                      )
                    ) : null}

                    {/* Estado ABSTAIN (< 0.50) */}
                    {msg.response.status === 'ABSTAIN' ? (
                      <div
                        role="status"
                        className="rounded-2xl rounded-tl-md border p-6"
                        style={{
                          borderColor: 'rgb(var(--brand-silver-rgb) / 0.35)',
                          backgroundColor:
                            'rgb(var(--brand-silver-rgb) / 0.07)',
                        }}
                      >
                        <div className="flex items-start gap-3">
                          <ShieldAlert
                            className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary"
                            aria-hidden="true"
                          />
                          <div className="space-y-3">
                            <h2 className="text-base font-bold text-brand-black">
                              No hay respaldo suficiente
                            </h2>
                            <p className="text-sm leading-relaxed text-brand-black/75">
                              No encontramos fuentes técnicas vigentes que
                              respalden esta pieza en el catálogo. Para evitar
                              errores de compatibilidad, el asistente no sugiere
                              piezas sin respaldo.
                            </p>
                            <div className="pt-1">
                              <Link
                                to="/catalogo"
                                className="inline-flex items-center gap-2 rounded-full bg-brand-secondary px-4 py-2 text-xs font-bold text-brand-white shadow-sm transition-opacity hover:opacity-90"
                              >
                                <Search
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Usar búsqueda convencional
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {/* Estado ANSWER */}
                    {msg.response.status === 'ANSWER' ? (
                      visibleCandidates.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-brand-silver/50 p-5 text-sm text-brand-black/70">
                          Descartaste los candidatos sugeridos en esta
                          respuesta. Escribe otra consulta abajo o explora el{' '}
                          <Link
                            to="/catalogo"
                            className="font-bold text-brand-secondary underline"
                          >
                            catálogo convencional
                          </Link>
                          .
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {visibleCandidates.map((candidate) => {
                            const isMediumConfidence =
                              candidate.confidence >= 0.5 &&
                              candidate.confidence < 0.7
                            const confidencePercent = Math.round(
                              candidate.confidence * 100,
                            )
                            const canAdd =
                              candidate.priceUsd !== null &&
                              candidate.availability !== 'AGOTADO'

                            return (
                              <article
                                key={candidate.publicId}
                                className="flex flex-col justify-between rounded-2xl border bg-brand-white p-5 shadow-sm transition-shadow hover:shadow-md"
                                style={{
                                  borderColor:
                                    'rgb(var(--brand-silver-rgb) / 0.35)',
                                }}
                              >
                                <div className="space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span
                                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-brand-primary"
                                      style={{
                                        backgroundColor:
                                          'rgb(var(--brand-primary-rgb) / 0.08)',
                                      }}
                                    >
                                      <Sparkles
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Sugerencia asistida (por confirmar)
                                    </span>
                                    <AvailabilityBadge
                                      status={candidate.availability}
                                    />
                                  </div>

                                  {isMediumConfidence ? (
                                    <div
                                      role="alert"
                                      className="flex items-start gap-2 rounded-xl p-2.5 text-xs text-brand-primary"
                                      style={{
                                        backgroundColor:
                                          'rgb(var(--brand-primary-rgb) / 0.08)',
                                      }}
                                    >
                                      <AlertTriangle
                                        className="mt-0.5 h-4 w-4 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        <strong>Revisión preventiva:</strong>{' '}
                                        Confianza media ({confidencePercent}%).
                                        Verifica la aplicación técnica con el
                                        vehículo antes de confirmar.
                                      </span>
                                    </div>
                                  ) : null}

                                  <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                      <span className="font-bold uppercase tracking-wider text-brand-secondary">
                                        Código: {candidate.code}
                                      </span>
                                      <span className="font-semibold text-brand-black/70">
                                        Confianza: {confidencePercent}% ·{' '}
                                        {candidate.compatibility ===
                                        'CONFIRMADA'
                                          ? 'Confirmada'
                                          : 'Sugerida'}
                                      </span>
                                    </div>

                                    <div
                                      aria-hidden="true"
                                      className="h-1.5 w-full overflow-hidden rounded-full"
                                      style={{
                                        backgroundColor:
                                          'rgb(var(--brand-silver-rgb) / 0.25)',
                                      }}
                                    >
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-brand-primary to-brand-secondary"
                                        style={{
                                          width: `${confidencePercent}%`,
                                        }}
                                      />
                                    </div>

                                    <h3 className="pt-1 text-sm font-bold leading-snug text-brand-black sm:text-base">
                                      {candidate.description}
                                    </h3>
                                  </div>

                                  {candidate.determinantVariableName &&
                                  candidate.determinantVariableValue ? (
                                    <div>
                                      <span
                                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-brand-primary"
                                        style={{
                                          backgroundColor:
                                            'rgb(var(--brand-primary-rgb) / 0.07)',
                                        }}
                                      >
                                        <span className="uppercase tracking-wider">
                                          {candidate.determinantVariableName}:
                                        </span>
                                        <strong className="text-brand-black">
                                          {candidate.determinantVariableValue}
                                        </strong>
                                      </span>
                                    </div>
                                  ) : null}

                                  <div
                                    className="space-y-1.5 rounded-xl p-2.5 text-[11px] text-brand-black/75"
                                    style={{
                                      backgroundColor:
                                        'rgb(var(--brand-silver-rgb) / 0.12)',
                                    }}
                                  >
                                    {candidate.sources.map((src) => (
                                      <div
                                        key={`${src.title}-${src.page}`}
                                        className="flex items-start gap-2"
                                      >
                                        <BookOpen
                                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-secondary"
                                          aria-hidden="true"
                                        />
                                        <div>
                                          <span className="font-semibold text-brand-black">
                                            {src.title} ({src.version},{' '}
                                            {src.page})
                                          </span>
                                          {src.excerpt ? (
                                            <p className="mt-0.5 italic text-brand-black/70">
                                              «{src.excerpt}»
                                            </p>
                                          ) : null}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-brand-silver/25 pt-3.5">
                                  <CurrencyAmount
                                    priceUsd={candidate.priceUsd}
                                    exchangeRate={CURRENT_BCV_RATE}
                                    showRateDate
                                  />

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDiscardCandidate(
                                          msg.id,
                                          candidate.publicId,
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-full border border-brand-silver/45 px-3 py-2 text-xs font-semibold text-brand-black/70 transition-colors hover:border-brand-primary hover:text-brand-primary"
                                    >
                                      <X
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      Descartar
                                    </button>

                                    {candidate.priceUsd !== null ? (
                                      <button
                                        type="button"
                                        disabled={!canAdd}
                                        onClick={() =>
                                          handleAddCandidate(candidate)
                                        }
                                        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                                          canAdd
                                            ? 'bg-brand-primary text-brand-white shadow-sm hover:bg-brand-primary-hover'
                                            : 'cursor-not-allowed bg-brand-silver text-brand-white opacity-60'
                                        }`}
                                      >
                                        {addedId === candidate.publicId ? (
                                          <>
                                            <Check
                                              className="h-3.5 w-3.5"
                                              aria-hidden="true"
                                            />
                                            Agregado
                                          </>
                                        ) : (
                                          <>
                                            <ShoppingCart
                                              className="h-3.5 w-3.5"
                                              aria-hidden="true"
                                            />
                                            Agregar al pedido
                                          </>
                                        )}
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                              </article>
                            )
                          })}
                        </div>
                      )
                    ) : null}
                  </div>
                </div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Compositor anclado en la parte inferior durante la conversación */}
          <div className="sticky bottom-0 z-20 mx-auto w-full max-w-3xl bg-brand-white/95 px-4 pb-8 pt-3 backdrop-blur-sm">
            {composerElement}
          </div>
        </>
      )}
    </div>
  )
}
