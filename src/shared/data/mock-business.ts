import type { ExchangeRate } from '../types/domain'

/**
 * Tasa oficial BCV vigente para el lunes 30/11/2026 (fecha valor BCV)
 * usada en el prototipo hasta conectar /graphql.
 */
export const CURRENT_BCV_RATE: ExchangeRate = {
  rateVesPerUsd: '928.545400',
  effectiveDate: '2026-11-30T12:00:00Z',
  source: 'BCV',
}

/**
 * Datos públicos de contacto del negocio para cabecera, pie de página y promociones.
 */
export const BUSINESS_CONTACT = {
  name: 'Karsys',
  tagline: 'Su aliado en repuestos y soluciones',
  phoneDisplay: '+58 412-555-0190',
  whatsappNumber: '584125550190',
  email: 'atencion@karsys.com.ve',
  address: 'Av. Libertador, Barquisimeto, Edo. Lara',
  schedule: 'Lun–Sáb 8:00 a.m. – 5:30 p.m.',
} as const

/**
 * Construye un enlace directo de WhatsApp con confirmación explícita del usuario (RNF-05).
 */
export function buildWhatsAppUrl(message: string): string {
  const encoded = encodeURIComponent(message)
  return `https://wa.me/${BUSINESS_CONTACT.whatsappNumber}?text=${encoded}`
}
