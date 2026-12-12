// Small presentational helpers shared by the admin pages.
// Buttons, inputs and cards are plain CSS classes (see globals.css): .btn .btn-primary .btn-secondary
// .btn-danger .btn-ghost .btn-sm .input .label .card

import Link from 'next/link'
import { FaArrowLeft } from 'react-icons/fa6'

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-[spin_0.8s_linear_infinite] rounded-full border-2 border-line border-t-accent ${className}`}
    />
  )
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted">
      <Spinner className="h-7 w-7" />
      <p className="text-sm">{label}</p>
    </div>
  )
}

export function EmptyState({
  title,
  children,
}: {
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="rounded-sm border border-dashed border-line px-6 py-12 text-center">
      <p className="font-display text-xl text-ink">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
    </div>
  )
}

/** Label + control + hint/error. `htmlFor` must match the id of the control inside. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  className = '',
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  error?: string
  required?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="label">
        {label}
        {required && (
          <span aria-hidden className="ml-0.5 text-accent">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/** Inline message block. */
export function Notice({
  kind = 'info',
  title,
  children,
}: {
  kind?: 'info' | 'warning' | 'error'
  title?: string
  children?: React.ReactNode
}) {
  const border = kind === 'error' ? 'border-l-danger' : kind === 'warning' ? 'border-l-accent' : 'border-l-ink'
  return (
    <div role={kind === 'error' ? 'alert' : 'note'} className={`rounded-sm border border-l-4 border-line bg-surface px-4 py-3 text-sm ${border}`}>
      {title && <p className="font-medium text-ink">{title}</p>}
      {children && <div className={`text-muted ${title ? 'mt-1' : ''}`}>{children}</div>}
    </div>
  )
}

/** Page frame for every admin screen: back link, title, optional actions. */
export function AdminPage({
  title,
  description,
  backHref = '/admin',
  backLabel = 'Dashboard',
  actions,
  width = 'max-w-5xl',
  children,
}: {
  title: string
  description?: string
  /** Pass `null` on the dashboard itself. */
  backHref?: string | null
  backLabel?: string
  actions?: React.ReactNode
  width?: string
  children: React.ReactNode
}) {
  return (
    <div className="container-page py-8 sm:py-12">
      <div className={`mx-auto ${width}`}>
        {backHref && (
          <Link href={backHref} className="eyebrow inline-flex min-h-11 items-center gap-2 hover:text-accent">
            <FaArrowLeft aria-hidden className="text-[0.7rem]" />
            {backLabel}
          </Link>
        )}
        <header className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-3xl leading-tight text-ink sm:text-4xl">{title}</h1>
            {description && <p className="mt-2 max-w-xl text-sm text-muted sm:text-base">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </header>
        {children}
      </div>
    </div>
  )
}
