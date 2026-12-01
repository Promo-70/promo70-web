import { Plus, Search, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export interface ProductComboboxOption {
  code: string
  oemCode?: string
  name: string
  brand: string
  compatibleVehicles?: string
  physicalStock: number
  location: string
  unitCostUsd?: string
}

export interface ProductComboboxProps {
  options: ReadonlyArray<ProductComboboxOption>
  value: string
  onChange: (code: string) => void
  onQuickCreate?: (prefillText: string) => void
  placeholder?: string
  ariaLabel?: string
  compact?: boolean
}

interface DropdownCoords {
  top: number
  left: number
  width: number
}

function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * Buscador autocompletable escribible para seleccionar repuestos del catálogo
 * por código, código OEM, nombre, marca o vehículo compatible.
 * Renderiza el dropdown en un Portal sobre document.body para evitar recorte en tablas con scroll.
 */
export function ProductCombobox({
  options,
  value,
  onChange,
  onQuickCreate,
  placeholder = 'Buscar por código, OEM, repuesto o vehículo...',
  ariaLabel = 'Buscar repuesto',
  compact = false,
}: ProductComboboxProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const selectedOption = useMemo(
    () => options.find((opt) => opt.code === value) ?? null,
    [options, value],
  )

  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [coords, setCoords] = useState<DropdownCoords | null>(null)

  const updatePosition = useCallback(() => {
    if (!containerRef.current) {
      return
    }
    const rect = containerRef.current.getBoundingClientRect()
    setCoords({
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 280),
    })
  }, [])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen, updatePosition])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      const insideInput = containerRef.current?.contains(target) ?? false
      const insideDropdown = dropdownRef.current?.contains(target) ?? false
      if (!insideInput && !insideDropdown) {
        setIsOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const filteredOptions = useMemo(() => {
    const normalizedQuery = normalizeText(query)
    if (!normalizedQuery) {
      return options.slice(0, 8)
    }
    return options
      .filter((opt) => {
        const haystack = normalizeText(
          `${opt.code} ${opt.oemCode ?? ''} ${opt.name} ${opt.brand} ${opt.compatibleVehicles ?? ''}`,
        )
        return haystack.includes(normalizedQuery)
      })
      .slice(0, 8)
  }, [options, query])

  const displayValue = isOpen
    ? query
    : selectedOption
      ? `${selectedOption.code} — ${selectedOption.name}`
      : query

  const handleSelect = (code: string) => {
    onChange(code)
    setQuery('')
    setIsOpen(false)
  }

  const handleClear = () => {
    onChange('')
    setQuery('')
    updatePosition()
    setIsOpen(true)
  }

  const dropdownContent =
    isOpen && coords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[9999] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            <ul
              role="listbox"
              className="max-h-64 divide-y divide-slate-100 overflow-y-auto"
            >
              {filteredOptions.length === 0 ? (
                <li className="px-3.5 py-3 text-center text-xs text-slate-500">
                  No se encontraron repuestos para &ldquo;{query}&rdquo;.
                </li>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.code === value
                  return (
                    <li key={opt.code}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(opt.code)}
                        className={`flex w-full items-start justify-between gap-2 px-3.5 py-2 text-left text-xs transition-colors hover:bg-slate-50 ${
                          isSelected ? 'bg-[#7A1622]/5' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-slate-900">
                            <span className="font-mono font-bold text-[#7A1622]">
                              {opt.code}
                            </span>{' '}
                            <span className="font-medium">{opt.name}</span>
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {opt.brand}
                            {opt.oemCode && opt.oemCode !== 'N/A'
                              ? ` · OEM: ${opt.oemCode}`
                              : ''}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700">
                          Stock: {opt.physicalStock}
                        </span>
                      </button>
                    </li>
                  )
                })
              )}
            </ul>

            {onQuickCreate && (
              <div className="border-t border-slate-100 bg-[#F8F9FA] p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const prefill = query.trim()
                    setIsOpen(false)
                    onQuickCreate(prefill)
                  }}
                  className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488]/10"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span>+ Crear repuesto nuevo en catálogo</span>
                </button>
              </div>
            )}
          </div>,
          document.body,
        )
      : null

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
        <input
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-label={ariaLabel}
          value={displayValue}
          placeholder={placeholder}
          onFocus={() => {
            updatePosition()
            setIsOpen(true)
            setQuery('')
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            if (!isOpen) {
              updatePosition()
              setIsOpen(true)
            }
          }}
          className={`w-full rounded-lg border border-slate-300 bg-white pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15 ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        />
        {(value || query) && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Limpiar selección de repuesto"
            className="absolute right-2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {dropdownContent}
    </div>
  )
}
