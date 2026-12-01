import type { InventoryStockRow } from '../types/inventory-system'

/**
 * Calcula el stock vendible neto según RN-11:
 * Vendible = Existencia - Reservado - Dañado - En custodia (nunca negativo).
 */
export function computeSellableStock(
  row: Pick<
    InventoryStockRow,
    'physicalTotal' | 'reserved' | 'damaged' | 'custody'
  >,
): number {
  return Math.max(
    0,
    row.physicalTotal - row.reserved - row.damaged - row.custody,
  )
}
