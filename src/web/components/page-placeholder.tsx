import type { ReactNode } from 'react'

interface PagePlaceholderProps {
  badge: string
  title: string
  description: string
  children?: ReactNode
}

/**
 * Contenedor base para vistas del prototipo que se implementarán en pasos siguientes.
 */
export function PagePlaceholder({
  badge,
  title,
  description,
  children,
}: PagePlaceholderProps) {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-10">
      <div className="rounded-lg border border-brand-silver/30 bg-brand-white p-6 shadow-sm sm:p-8">
        <span className="inline-flex items-center rounded-sm border border-brand-secondary/40 bg-brand-secondary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-secondary">
          {badge}
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-brand-black sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-brand-silver">
          {description}
        </p>
        {children ? <div className="mt-6">{children}</div> : null}
      </div>
    </section>
  )
}
