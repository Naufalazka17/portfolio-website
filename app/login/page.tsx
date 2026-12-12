'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FaArrowLeft, FaEye, FaEyeSlash } from 'react-icons/fa6'
import ApiService, { describeError } from '@/services/api'
import { getToken, setSession } from '@/lib/auth'

export default function LoginPage() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  // Already signed in? Skip the form.
  useEffect(() => {
    let cancelled = false
    const checkSession = async () => {
      const token = getToken()
      if (!token) return
      const response = await ApiService.verifyToken(token)
      if (!cancelled && response.success) router.replace('/admin')
    }
    checkSession()
    return () => {
      cancelled = true
    }
  }, [router])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return

    const name = username.trim()
    if (!name || !password) {
      setError('Enter your username and password.')
      return
    }

    setPending(true)
    setError('')
    try {
      const response = await ApiService.login(name, password)
      if (response.success && response.data?.token) {
        setSession(response.data.token, response.data.user?.username || name)
        router.replace('/admin')
        return
      }
      setError(response.status === 401 ? 'Incorrect username or password.' : describeError(response))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="container-page flex min-h-[70dvh] items-center justify-center py-10 sm:py-16">
      <div className="w-full max-w-sm">
        <div className="rise">
          <p className="eyebrow">Admin</p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink">Sign in</h1>
          <p className="mt-2 text-sm text-muted">Manage the content and messages of your portfolio.</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="rise mt-8 space-y-5" style={{ '--i': 1 } as React.CSSProperties}>
          <div>
            <label htmlFor="username" className="label">
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              disabled={pending}
              aria-describedby={error ? 'login-error' : undefined}
              className="input"
            />
          </div>

          <div>
            <label htmlFor="password" className="label">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={pending}
                aria-describedby={error ? 'login-error' : undefined}
                className="input pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-pressed={showPassword}
                aria-label="Show password"
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted transition-colors hover:text-ink"
              >
                {showPassword ? <FaEyeSlash aria-hidden /> : <FaEye aria-hidden />}
              </button>
            </div>
          </div>

          {error && (
            <p id="login-error" role="alert" className="border-l-2 border-danger pl-3 text-sm text-danger">
              {error}
            </p>
          )}

          <button type="submit" disabled={pending} className="btn btn-primary w-full">
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <Link
          href="/"
          className="eyebrow rise mt-8 inline-flex min-h-11 items-center gap-2 hover:text-accent"
          style={{ '--i': 2 } as React.CSSProperties}
        >
          <FaArrowLeft aria-hidden className="text-[0.7rem]" />
          Back to site
        </Link>
      </div>
    </div>
  )
}
