import type { AssistantResponse } from '../types/assistant'
import { MOCK_CATALOG_PARTS } from './mock-catalog'

/**
 * Simula la respuesta estructurada de promo70-ai a través del backend
 * respetando el contrato de la sección 3.6 y los escenarios de UI-WEB-008:
 * - Confianza >= 0.70: ANSWER con candidatos y fuentes citadas.
 * - Confianza entre 0.50 y 0.70: ANSWER con aviso de revisión preventiva.
 * - Falta variable técnica determinante: CLARIFY con pregunta específica.
 * - Sin respaldo (< 0.50): ABSTAIN sin inventar piezas.
 */
export function evaluateMockAssistantQuery(query: string): AssistantResponse {
  const normalized = query.trim().toLowerCase()
  const traceId = `trc-${Date.now().toString(36)}`

  // Saludos conversacionales sin consulta de repuesto aún
  if (
    /^(hola+|buen(os|as)(\s+(d[ií]as|tardes|noches))?|hey|saludos|qu[eé]\s+tal|c[oó]mo\s+est[aá]s|buenas)\b[!?.¡¿\s]*$/i.test(
      query.trim(),
    )
  ) {
    return {
      status: 'CLARIFY',
      question:
        '¡Hola! Soy Kary, tu asistente inteligente de Karsys. Cuéntame qué repuesto estás buscando o dime la marca, modelo y año de tu vehículo para ayudarte a encontrar opciones compatibles.',
      candidates: [],
      interpretation: {},
      traceId,
    }
  }

  // Agradecimientos y cierres conversacionales
  if (
    /^(muchas\s+)?(gracias|perfecto|listo|genial|excelente|ok|vale)\b[!?.¡¿\s]*$/i.test(
      query.trim(),
    )
  ) {
    return {
      status: 'CLARIFY',
      question:
        '¡Con gusto! Si necesitas consultar otro repuesto o verificar compatibilidad para algún vehículo, escríbeme por aquí cuando quieras.',
      candidates: [],
      interpretation: {},
      traceId,
    }
  }

  // Escenario (c): Consulta sin respaldo técnico -> ABSTAIN (< 0.50)
  if (
    normalized.includes('tesla') ||
    normalized.includes('ferrari') ||
    normalized.includes('cohete') ||
    normalized.includes('sin respaldo')
  ) {
    return {
      status: 'ABSTAIN',
      candidates: [],
      interpretation: {
        consulta: query.trim(),
        respaldo: 'No encontrado en fuentes técnicas vigentes',
      },
      traceId,
    }
  }

  // Escenario (b): Confianza media (0.50 a 0.70) -> advertencia preventiva (UT-IA-001)
  if (
    normalized.includes('ruido') ||
    normalized.includes('chillido') ||
    normalized.includes('confianza media') ||
    normalized.includes('amortiguador')
  ) {
    const partA = MOCK_CATALOG_PARTS[0]
    const partB = MOCK_CATALOG_PARTS[7]
    return {
      status: 'ANSWER',
      candidates: [
        {
          publicId: partA.publicId,
          code: partA.code,
          description: partA.name,
          confidence: 0.62,
          compatibility: 'SUGERIDA',
          availability: partA.availability,
          priceUsd: partA.priceUsd,
          determinantVariableName: partA.determinantVariableName,
          determinantVariableValue: partA.determinantVariableValue,
          sources: [partA.source],
        },
        {
          publicId: partB.publicId,
          code: partB.code,
          description: partB.name,
          confidence: 0.56,
          compatibility: 'SUGERIDA',
          availability: partB.availability,
          priceUsd: partB.priceUsd,
          sources: [partB.source],
        },
      ],
      interpretation: {
        sintoma: query.trim(),
        nota: 'Coincidencia parcial; requiere validar modelo y variante',
      },
      traceId,
    }
  }

  // Escenario CLARIFY: Corolla sin motorización especificada (RN-01, UT-IA-007)
  if (
    normalized.includes('corolla') &&
    !normalized.includes('1.6') &&
    !normalized.includes('2.0')
  ) {
    return {
      status: 'CLARIFY',
      question:
        'El Toyota Corolla 2015 admite múltiples variantes técnicas. ¿Qué motorización tiene tu vehículo?',
      clarificationOptions: [
        `${query.trim()} motor 1.6L`,
        `${query.trim()} motor 2.0L`,
      ],
      candidates: [],
      interpretation: {
        marca: 'Toyota',
        modelo: 'Corolla',
        datoFaltante: 'Motorización (variable determinante)',
      },
      traceId,
    }
  }

  // Escenario (a): Consulta válida con alta confianza (>= 0.70)
  if (normalized.includes('2.0')) {
    const part = MOCK_CATALOG_PARTS[2]
    const coil = MOCK_CATALOG_PARTS[3]
    return {
      status: 'ANSWER',
      candidates: [
        {
          publicId: part.publicId,
          code: part.code,
          description: part.name,
          confidence: 0.93,
          compatibility: 'CONFIRMADA',
          availability: part.availability,
          priceUsd: part.priceUsd,
          determinantVariableName: part.determinantVariableName,
          determinantVariableValue: part.determinantVariableValue,
          sources: [part.source],
        },
        {
          publicId: coil.publicId,
          code: coil.code,
          description: coil.name,
          confidence: 0.81,
          compatibility: 'CONFIRMADA',
          availability: coil.availability,
          priceUsd: coil.priceUsd,
          determinantVariableName: coil.determinantVariableName,
          determinantVariableValue: coil.determinantVariableValue,
          sources: [coil.source],
        },
      ],
      interpretation: {
        marca: 'Toyota',
        modelo: 'Corolla',
        motorizacion: '2.0L',
      },
      traceId,
    }
  }

  if (normalized.includes('fiesta') || normalized.includes('embrague')) {
    const clutch = MOCK_CATALOG_PARTS[4]
    return {
      status: 'ANSWER',
      candidates: [
        {
          publicId: clutch.publicId,
          code: clutch.code,
          description: clutch.name,
          confidence: 0.91,
          compatibility: 'CONFIRMADA',
          availability: clutch.availability,
          priceUsd: clutch.priceUsd,
          determinantVariableName: clutch.determinantVariableName,
          determinantVariableValue: clutch.determinantVariableValue,
          sources: [clutch.source],
        },
      ],
      interpretation: {
        marca: 'Ford',
        modelo: 'Fiesta',
        pieza: 'Kit de embrague',
      },
      traceId,
    }
  }

  if (
    normalized.includes('aveo') ||
    normalized.includes('chevrolet') ||
    normalized.includes('correa')
  ) {
    const timingKit = MOCK_CATALOG_PARTS[6]
    return {
      status: 'ANSWER',
      candidates: [
        {
          publicId: timingKit.publicId,
          code: timingKit.code,
          description: timingKit.name,
          confidence: 0.92,
          compatibility: 'CONFIRMADA',
          availability: timingKit.availability,
          priceUsd: timingKit.priceUsd,
          determinantVariableName: timingKit.determinantVariableName,
          determinantVariableValue: timingKit.determinantVariableValue,
          sources: [timingKit.source],
        },
      ],
      interpretation: {
        marca: 'Chevrolet',
        modelo: 'Aveo',
        motorizacion: '1.6L',
      },
      traceId,
    }
  }

  // Consulta válida de alta confianza para Corolla 1.6L / frenos / filtros
  if (
    normalized.includes('corolla') ||
    normalized.includes('toyota') ||
    normalized.includes('1.6') ||
    normalized.includes('pastilla') ||
    normalized.includes('freno') ||
    normalized.includes('filtro') ||
    normalized.includes('aceite') ||
    normalized.includes('ty-pf') ||
    normalized.includes('04465')
  ) {
    const brakePads = MOCK_CATALOG_PARTS[0]
    const oilFilter = MOCK_CATALOG_PARTS[1]
    return {
      status: 'ANSWER',
      candidates: [
        {
          publicId: brakePads.publicId,
          code: brakePads.code,
          description: brakePads.name,
          confidence: 0.94,
          compatibility: 'CONFIRMADA',
          availability: brakePads.availability,
          priceUsd: brakePads.priceUsd,
          determinantVariableName: brakePads.determinantVariableName,
          determinantVariableValue: brakePads.determinantVariableValue,
          sources: [brakePads.source],
        },
        {
          publicId: oilFilter.publicId,
          code: oilFilter.code,
          description: oilFilter.name,
          confidence: 0.86,
          compatibility: 'CONFIRMADA',
          availability: oilFilter.availability,
          priceUsd: oilFilter.priceUsd,
          determinantVariableName: oilFilter.determinantVariableName,
          determinantVariableValue: oilFilter.determinantVariableValue,
          sources: [oilFilter.source],
        },
      ],
      interpretation: {
        marca: 'Toyota',
        modelo: 'Corolla',
        motorizacion: '1.6L',
        consulta: query.trim(),
      },
      traceId,
    }
  }

  // Respuesta conversacional cuando faltan datos de vehículo o repuesto
  return {
    status: 'CLARIFY',
    question:
      'Para recomendarte el repuesto exacto con respaldo técnico, indícame la marca, modelo y año de tu vehículo, junto con la pieza o el síntoma que presenta.',
    candidates: [],
    interpretation: {},
    traceId,
  }
}
