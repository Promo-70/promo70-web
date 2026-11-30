import type {
  AvailabilityStatus,
  DecimalString,
  TechnicalSource,
} from './domain'

/**
 * Estado posible devuelto por el motor de IA según el contrato estándar (sección 3.6).
 */
export type AssistantStatus = 'ANSWER' | 'CLARIFY' | 'ABSTAIN'

/**
 * Candidato propuesto por el asistente inteligente (RN-03: siempre por confirmar).
 */
export interface AssistantCandidate {
  publicId: string
  code: string
  description: string
  confidence: number
  compatibility: 'CONFIRMADA' | 'SUGERIDA'
  availability: AvailabilityStatus
  priceUsd: DecimalString | null
  determinantVariableName?: string
  determinantVariableValue?: string
  sources: TechnicalSource[]
}

/**
 * Contrato uniforme de respuesta del asistente en web, móvil y backoffice.
 */
export interface AssistantResponse {
  status: AssistantStatus
  question?: string
  clarificationOptions?: string[]
  candidates: AssistantCandidate[]
  interpretation: Record<string, string>
  traceId: string
}
