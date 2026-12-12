'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import ApiService from '@/services/api'
import { clearSession, getToken } from '@/lib/auth'
import { LoadingBlock } from '@/components/admin/ui'

type AuthState = 'checking' | 'ok' | 'unreachable'

/** Gate for every /admin page. Redirects to /login unless the stored token is accepted by the API. */
export default function AdminAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [state, setState] = useState<AuthState>('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const token = getToken()
    if (!token) {
      router.replace('/login')
      return
    }

    let cancelled = false
    ApiService.verifyToken(token).then((response) => {
      if (cancelled) return
      if (response.success) {
        setState('ok')
      } else if (response.status === 0 || response.status >= 500) {
        // The API is down or the network dropped: that says nothing about the token, so keep the session.
        setState('unreachable')
      } else {
        clearSession()
        router.replace('/login')
      }
    })

    return () => {
      cancelled = true
    }
  }, [router, attempt])

  if (state === 'checking') return <LoadingBlock label="Checking your session…" />

  if (state === 'unreachable') {
    return (
      <div className="container-page flex min-h-[50vh] flex-col items-center justify-center text-center">
        <p className="font-display text-2xl text-ink">Can’t reach the server</p>
        <p className="mt-2 max-w-sm text-sm text-muted">
          Your session is still saved. Check your connection, then try again.
        </p>
        <button
          type="button"
          onClick={() => {
            setState('checking')
            setAttempt((count) => count + 1)
          }}
          className="btn btn-primary mt-6"
        >
          Try again
        </button>
      </div>
    )
  }

  return <>{children}</>
}
