import { useEffect, useRef, useState } from 'react'
import { ArrowUpDown, Check, ChevronDown } from 'lucide-react'

/**
 * Criterios de ordenamiento disponibles en el catálogo público.
 */
export type CatalogSortOption =
  | 'featured'
  | 'price_asc'
  | 'price_desc'
  | 'name_asc'

interface SortOptionItem {
  value: CatalogSortOption
  label: string
}

const SORT_OPTIONS: readonly SortOptionItem[] = [
  { value: 'featured', label: 'Destacados' },
  { value: 'price_asc', label: 'Menor precio' },
  { value: 'price_desc', label: 'Mayor precio' },
  { value: 'name_asc', label: 'Nombre (A–Z)' },
]

interface CatalogSortDropdownProps {
  value: CatalogSortOption
  onChange: (value: CatalogSortOption) => void
}

/**
 * Selector personalizado de ordenamiento para el catálogo de Karsys,
 * con estética de píldora y menú flotante alineado a la paleta oficial.
 */
export function CatalogSortDropdown({
  value,
  onChange,
}: CatalogSortDropdownProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }

    const handleMouseDown = (event: MouseEvent) => {
      if (
        rootRef.current &&
        event.target instanceof Node &&
        !rootRef.current.contains(event.target)
      ) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const activeOption =
    SORT_OPTIONS.find((option) => option.value === value) ?? SORT_OPTIONS[0]

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        aria-label="Ordenar repuestos"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-2 rounded-full border bg-brand-white px-3.5 py-1.5 text-xs transition-all ${
          open
            ? 'border-brand-primary ring-2 ring-brand-primary/15'
            : 'border-brand-silver/50 hover:border-brand-primary'
        }`}
      >
        <ArrowUpDown
          className="h-3.5 w-3.5 text-brand-primary"
          aria-hidden="true"
        />
        <span className="text-brand-black/60">Ordenar:</span>
        <span className="font-bold text-brand-black">{activeOption.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-brand-black/60 transition-transform duration-200 ${
            open ? 'rotate-180 text-brand-primary' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label="Opciones de ordenamiento"
          className="absolute left-0 top-full z-30 mt-2 w-52 rounded-2xl border border-brand-silver/30 bg-brand-white p-1.5 shadow-xl sm:left-auto sm:right-0"
        >
          {SORT_OPTIONS.map((option) => {
            const isSelected = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-brand-primary/10 font-bold text-brand-primary'
                    : 'font-medium text-brand-black/80 hover:bg-brand-silver/15 hover:text-brand-black'
                }`}
              >
                <span>{option.label}</span>
                {isSelected ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-brand-primary"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
