import { Check, ChevronDown, X } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

export interface SearchableComboboxOption {
  id: string
  label: string
  sublabel?: string
  disabled?: boolean
  disabledHint?: string
}

export interface SearchableComboboxProps {
  options: ReadonlyArray<SearchableComboboxOption>
  value: string
  onChange: (nextId: string) => void
  placeholder?: string
  disabled?: boolean
  emptyText?: string
  ariaLabel?: string
  hasError?: boolean
  className?: string
}

interface DropdownRect {
  top: number
  left: number
  width: number
  openUpward: boolean
}

const MAX_DROPDOWN_HEIGHT = 240

/**
 * Combobox buscable reutilizable que no borra la selección al enfocar y
 * renderiza la lista mediante portal para evitar recortes dentro de tablas con scroll.
 */
export function SearchableCombobox({
  options,
  value,
  onChange,
  placeholder = 'Buscar o seleccionar...',
  disabled = false,
  emptyText = 'No se encontraron resultados.',
  ariaLabel,
  hasError = false,
  className = '',
}: SearchableComboboxProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [hasTyped, setHasTyped] = useState(false)
  const [rect, setRect] = useState<DropdownRect | null>(null)

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value) ?? null,
    [options, value],
  )

  const filteredOptions = useMemo(() => {
    if (!hasTyped) {
      return options
    }
    const normalized = query.trim().toLowerCase()
    if (!normalized) {
      return options
    }
    return options.filter((opt) =>
      `${opt.label} ${opt.sublabel ?? ''}`.toLowerCase().includes(normalized),
    )
  }, [options, query, hasTyped])

  const updatePosition = useCallback(() => {
    const trigger = containerRef.current
    if (!trigger) {
      return
    }
    const bounds = trigger.getBoundingClientRect()
    const spaceBelow = window.innerHeight - bounds.bottom
    const openUpward =
      spaceBelow < MAX_DROPDOWN_HEIGHT && bounds.top > spaceBelow
    setRect({
      top: openUpward ? bounds.top - 4 : bounds.bottom + 4,
      left: bounds.left,
      width: Math.max(bounds.width, 220),
      openUpward,
    })
  }, [])

  const closeAndRestore = useCallback(() => {
    setIsOpen(false)
    setHasTyped(false)
    setQuery(selectedOption?.label ?? '')
  }, [selectedOption])

  useEffect(() => {
    if (!isOpen) {
      setQuery(selectedOption?.label ?? '')
    }
  }, [isOpen, selectedOption])

  useLayoutEffect(() => {
    if (!isOpen) {
      return
    }
    updatePosition()
    const handleScrollOrResize = () => updatePosition()
    window.addEventListener('scroll', handleScrollOrResize, true)
    window.addEventListener('resize', handleScrollOrResize)
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [isOpen, updatePosition])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        containerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return
      }
      closeAndRestore()
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [isOpen, closeAndRestore])

  const handleOpenAndSelect = () => {
    if (disabled) {
      return
    }
    if (!isOpen) {
      setIsOpen(true)
      setHasTyped(false)
      setQuery(selectedOption?.label ?? '')
      window.requestAnimationFrame(() => {
        inputRef.current?.select()
      })
    }
  }

  const handleSelectOption = (option: SearchableComboboxOption) => {
    if (option.disabled) {
      return
    }
    onChange(option.id)
    setIsOpen(false)
    setHasTyped(false)
    setQuery(option.label)
  }

  const handleClear = () => {
    onChange('')
    setQuery('')
    setHasTyped(false)
    inputRef.current?.focus()
  }

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={isOpen}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        aria-invalid={hasError}
        disabled={disabled}
        value={isOpen ? query : (selectedOption?.label ?? '')}
        placeholder={placeholder}
        onFocus={handleOpenAndSelect}
        onClick={handleOpenAndSelect}
        onChange={(event) => {
          if (!isOpen) {
            setIsOpen(true)
          }
          setHasTyped(true)
          setQuery(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            closeAndRestore()
            inputRef.current?.blur()
          }
        }}
        className={`w-full truncate rounded-lg border bg-white py-1.5 pl-2.5 pr-12 text-xs text-slate-900 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${
          hasError
            ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
            : 'border-slate-300 focus:border-[#7A1622] focus:ring-[#7A1622]/15'
        }`}
      />

      <div className="pointer-events-none absolute inset-y-0 right-1.5 flex items-center gap-0.5">
        {value && !disabled && (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(event) => {
              event.preventDefault()
              handleClear()
            }}
            aria-label="Limpiar selección"
            className="pointer-events-auto rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </div>

      {isOpen &&
        rect &&
        createPortal(
          <div
            ref={dropdownRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: rect.openUpward ? undefined : rect.top,
              bottom: rect.openUpward
                ? window.innerHeight - rect.top
                : undefined,
              left: rect.left,
              width: rect.width,
              maxHeight: MAX_DROPDOWN_HEIGHT,
            }}
            className="z-[80] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
          >
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-3 text-center text-xs text-slate-500">
                {emptyText}
              </p>
            ) : (
              filteredOptions.map((option) => {
                const isSelected = option.id === value
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={option.disabled}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      handleSelectOption(option)
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      option.disabled
                        ? 'cursor-not-allowed text-slate-400'
                        : isSelected
                          ? 'bg-[#7A1622]/10 font-semibold text-[#7A1622]'
                          : 'text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.sublabel && (
                        <span className="block truncate text-[11px] font-normal text-slate-500">
                          {option.sublabel}
                        </span>
                      )}
                    </span>

                    {option.disabled && option.disabledHint ? (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {option.disabledHint}
                      </span>
                    ) : isSelected ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#7A1622]" />
                    ) : null}
                  </button>
                )
              })
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}
