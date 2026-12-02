import { ChevronDown, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

export interface SearchableFilterComboboxProps {
  options: ReadonlyArray<string>
  value: string
  allLabel: string
  placeholder: string
  ariaLabel: string
  onChange: (value: string) => void
  className?: string
}

/**
 * Selector autocompletable para filtros de catálogo (Vehículo / Motorización)
 * con búsqueda en tiempo real y botón de limpieza rápida.
 */
export function SearchableFilterCombobox({
  options,
  value,
  allLabel,
  placeholder,
  ariaLabel,
  onChange,
  className = '',
}: SearchableFilterComboboxProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      return options
    }
    return options.filter((opt) => opt.toLowerCase().includes(q))
  }, [options, query])

  const displayValue = isOpen ? query : value === 'ALL' ? '' : value

  const handleSelect = (nextValue: string) => {
    onChange(nextValue)
    setQuery('')
    setIsOpen(false)
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
        <input
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-label={ariaLabel}
          value={displayValue}
          placeholder={value === 'ALL' ? allLabel : placeholder}
          onFocus={() => {
            setIsOpen(true)
            setQuery('')
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            if (!isOpen) {
              setIsOpen(true)
            }
          }}
          className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-7 text-xs font-medium text-slate-800 placeholder:text-slate-500 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
        />

        <div className="absolute right-1.5 flex items-center gap-0.5">
          {(value !== 'ALL' || query) && (
            <button
              type="button"
              onClick={() => {
                onChange('ALL')
                setQuery('')
                setIsOpen(false)
              }}
              aria-label={`Limpiar ${ariaLabel}`}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={`Desplegar ${ariaLabel}`}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {isOpen && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 text-xs shadow-xl"
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={value === 'ALL'}
              onClick={() => handleSelect('ALL')}
              className={`flex w-full items-center justify-between px-3 py-2 text-left font-semibold transition-colors hover:bg-slate-50 ${
                value === 'ALL'
                  ? 'bg-[#7A1622]/5 text-[#7A1622]'
                  : 'text-slate-700'
              }`}
            >
              <span>{allLabel}</span>
            </button>
          </li>

          {filteredOptions.length === 0 ? (
            <li className="px-3 py-2.5 text-center text-slate-500">
              Sin coincidencias
            </li>
          ) : (
            filteredOptions.map((opt) => {
              const selected = value === opt
              return (
                <li key={opt}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleSelect(opt)}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left transition-colors hover:bg-slate-50 ${
                      selected
                        ? 'bg-[#7A1622]/5 font-bold text-[#7A1622]'
                        : 'text-slate-800'
                    }`}
                  >
                    <span className="truncate">{opt}</span>
                  </button>
                </li>
              )
            })
          )}
        </ul>
      )}
    </div>
  )
}
