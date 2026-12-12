'use client'

// Toasts and confirm dialogs for every admin page. Replaces window.confirm() and the
// hand-rolled notification banners each page used to carry.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { FaCheck, FaCircleInfo, FaTriangleExclamation, FaXmark } from 'react-icons/fa6'

type ToastKind = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  kind: ToastKind
  message: string
}

export interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Styles the confirm button as destructive. */
  danger?: boolean
}

interface ToastApi {
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ToastContext = createContext<ToastApi | null>(null)
const ConfirmContext = createContext<ConfirmFn | null>(null)

export function useToast(): ToastApi {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <AdminProvider>')
  return context
}

export function useConfirm(): ConfirmFn {
  const context = useContext(ConfirmContext)
  if (!context) throw new Error('useConfirm must be used inside <AdminProvider>')
  return context
}

const toastStyles: Record<ToastKind, { bar: string; icon: React.ReactNode }> = {
  success: { bar: 'border-l-ok', icon: <FaCheck className="text-ok" aria-hidden /> },
  error: { bar: 'border-l-danger', icon: <FaTriangleExclamation className="text-danger" aria-hidden /> },
  info: { bar: 'border-l-accent', icon: <FaCircleInfo className="text-accent" aria-hidden /> },
}

export default function AdminProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextId.current++
      setToasts((current) => [...current.slice(-3), { id, kind, message }])
      window.setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4500)
    },
    [dismiss]
  )

  const toast = useMemo<ToastApi>(
    () => ({
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      info: (message) => push('info', message),
    }),
    [push]
  )

  // ---- confirm dialog ------------------------------------------------------
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  const confirm = useCallback<ConfirmFn>(
    (options) => new Promise<boolean>((resolve) => setDialog({ ...options, resolve })),
    []
  )

  const close = useCallback(
    (result: boolean) => {
      dialog?.resolve(result)
      setDialog(null)
    },
    [dialog]
  )

  useEffect(() => {
    if (!dialog) return
    cancelRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dialog, close])

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-96"
        >
          {toasts.map((item) => (
            <div
              key={item.id}
              role={item.kind === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 rounded-sm border border-l-4 border-line bg-surface px-4 py-3 text-sm text-ink shadow-lg ${toastStyles[item.kind].bar}`}
            >
              <span className="mt-0.5 shrink-0">{toastStyles[item.kind].icon}</span>
              <p className="min-w-0 flex-1 break-words">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="-m-2 shrink-0 p-2 text-muted hover:text-ink"
                aria-label="Dismiss notification"
              >
                <FaXmark aria-hidden />
              </button>
            </div>
          ))}
        </div>

        {dialog && (
          <div
            className="fixed inset-0 z-[70] grid place-items-center bg-ink/50 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) close(false)
            }}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
              aria-describedby={dialog.message ? 'confirm-message' : undefined}
              className="card w-full max-w-md p-6 shadow-2xl"
            >
              <h2 id="confirm-title" className="font-display text-2xl text-ink">
                {dialog.title}
              </h2>
              {dialog.message && (
                <p id="confirm-message" className="mt-2 text-sm leading-relaxed text-muted">
                  {dialog.message}
                </p>
              )}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={() => close(false)}>
                  {dialog.cancelLabel || 'Cancel'}
                </button>
                <button
                  type="button"
                  className={`btn ${dialog.danger ? 'btn-danger' : 'btn-primary'}`}
                  onClick={() => close(true)}
                >
                  {dialog.confirmLabel || 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        )}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  )
}
