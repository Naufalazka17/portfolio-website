'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FaArrowRight, FaArrowUpRightFromSquare, FaRightFromBracket } from 'react-icons/fa6'
import ApiService, { describeError } from '@/services/api'
import { clearSession, getToken, getUsername } from '@/lib/auth'
import { AdminPage, LoadingBlock, Notice } from '@/components/admin/ui'

interface DashboardData {
  unread: number
  totalMessages: number
  projects: number
  skills: number
  experiences: number
  hasAvatar: boolean
  hasCv: boolean
}

type State = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; data: DashboardData }

interface ManageLink {
  href: string
  title: string
  description: string
  badge?: 'unread'
  external?: boolean
}

const MANAGE_LINKS: ManageLink[] = [
  { href: '/admin/messages', title: 'Messages', description: 'Read and reply to what visitors send you.', badge: 'unread' },
  { href: '/admin/edit', title: 'Edit content', description: 'Projects, skills, experience and social links.' },
  { href: '/admin/edit-about', title: 'Edit about', description: 'Your profile, bio and contact details.' },
  { href: '/admin/upload-avatar', title: 'Upload avatar', description: 'The photo shown on the home page.' },
  { href: '/admin/upload-cv', title: 'Upload CV', description: 'The résumé visitors can download.' },
  { href: '/', title: 'View site', description: 'See the portfolio as visitors see it.', external: true },
]

type Outcome = { kind: 'unauthorized' } | { kind: 'done'; state: State }

async function fetchDashboard(token: string): Promise<Outcome> {
  const [unread, messages, portfolio] = await Promise.all([
    ApiService.getUnreadCount(token),
    ApiService.getMessages(token, 1, 1),
    ApiService.getPortfolioData(),
  ])

  const responses = [unread, messages, portfolio]
  if (responses.some((response) => response.status === 401)) return { kind: 'unauthorized' }

  const failed = responses.find((response) => !response.success || response.data === null)
  if (failed || !unread.data || !messages.data || !portfolio.data) {
    return {
      kind: 'done',
      state: { kind: 'error', message: failed ? describeError(failed) : 'The server returned an unexpected response.' },
    }
  }

  return {
    kind: 'done',
    state: {
      kind: 'ready',
      data: {
        unread: unread.data.count,
        totalMessages: messages.pagination?.total ?? messages.data.length,
        projects: portfolio.data.projects.length,
        skills: portfolio.data.skills.length,
        experiences: portfolio.data.experiences.length,
        hasAvatar: Boolean(portfolio.data.avatar),
        hasCv: Boolean(portfolio.data.cv),
      },
    },
  }
}

export default function AdminDashboard() {
  const router = useRouter()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [loggingOut, setLoggingOut] = useState(false)
  const username = getUsername()

  const requestId = useRef(0)

  const load = useCallback(() => {
    const token = getToken()
    if (!token) {
      router.replace('/login')
      return
    }

    const current = ++requestId.current
    fetchDashboard(token).then((outcome) => {
      if (current !== requestId.current) return
      if (outcome.kind === 'unauthorized') {
        clearSession()
        router.replace('/login')
        return
      }
      setState(outcome.state)
    })
  }, [router])

  useEffect(() => {
    load()
  }, [load])

  const retry = () => {
    setState({ kind: 'loading' })
    load()
  }

  const logout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      const token = getToken()
      if (token) await ApiService.logout(token)
    } finally {
      clearSession()
      router.replace('/login')
      setLoggingOut(false)
    }
  }

  const description = username ? `Welcome back, ${username}.` : 'Welcome back.'

  return (
    <AdminPage
      title="Dashboard"
      description={description}
      backHref={null}
      actions={
        <button type="button" onClick={logout} disabled={loggingOut} className="btn btn-secondary">
          <FaRightFromBracket aria-hidden />
          {loggingOut ? 'Signing out…' : 'Log out'}
        </button>
      }
    >
      {state.kind === 'loading' && <LoadingBlock label="Loading dashboard…" />}

      {state.kind === 'error' && (
        <div className="space-y-4">
          <Notice kind="error" title="Couldn’t load the dashboard">
            <p className="break-words">{state.message}</p>
          </Notice>
          <button type="button" onClick={retry} className="btn btn-primary">
            Retry
          </button>
        </div>
      )}

      {state.kind === 'ready' && <DashboardBody data={state.data} />}
    </AdminPage>
  )
}

function DashboardBody({ data }: { data: DashboardData }) {
  const stats = [
    { label: 'Unread', value: data.unread, highlight: data.unread > 0 },
    { label: 'Messages', value: data.totalMessages },
    { label: 'Projects', value: data.projects },
    { label: 'Skills', value: data.skills },
    { label: 'Experience', value: data.experiences },
  ]

  const todo: { text: string; href: string; action: string }[] = []
  if (!data.hasAvatar) {
    todo.push({ text: 'No avatar uploaded yet. The home page shows a placeholder.', href: '/admin/upload-avatar', action: 'Upload avatar' })
  }
  if (!data.hasCv) {
    todo.push({ text: 'No CV uploaded yet. Visitors can’t download one.', href: '/admin/upload-cv', action: 'Upload CV' })
  }

  return (
    <div className="space-y-10 sm:space-y-12">
      <section aria-label="Overview">
        <dl className="rise grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className={`min-w-0 bg-surface p-4 sm:p-5 ${index === stats.length - 1 ? 'col-span-2 lg:col-span-1' : ''}`}
            >
              <dt className="eyebrow">{stat.label}</dt>
              <dd
                className={`mt-2 font-display text-4xl leading-none tabular-nums sm:text-5xl ${stat.highlight ? 'text-accent' : 'text-ink'}`}
              >
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {todo.length > 0 && (
        <section aria-labelledby="todo-heading" className="rise" style={{ '--i': 1 } as React.CSSProperties}>
          <h2 id="todo-heading" className="eyebrow mb-3">
            To do
          </h2>
          <ul className="card divide-y divide-line">
            {todo.map((item) => (
              <li key={item.href} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="min-w-0 text-sm text-ink">{item.text}</span>
                <Link href={item.href} className="link inline-flex min-h-11 shrink-0 items-center text-sm text-accent">
                  {item.action}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="manage-heading" className="rise" style={{ '--i': 2 } as React.CSSProperties}>
        <h2 id="manage-heading" className="eyebrow mb-3">
          Manage
        </h2>
        <ul className="card divide-y divide-line">
          {MANAGE_LINKS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="group flex min-h-16 items-center gap-4 px-4 py-4 transition-colors hover:bg-paper sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-3">
                    <span className="font-display text-xl text-ink">{item.title}</span>
                    {item.badge === 'unread' && data.unread > 0 && (
                      <span className="rounded-sm bg-accent px-2 py-0.5 font-mono text-xs text-accent-ink">
                        {data.unread}
                        <span className="sr-only"> unread</span>
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{item.description}</span>
                </span>
                {item.external ? (
                  <FaArrowUpRightFromSquare aria-hidden className="shrink-0 text-sm text-muted transition-colors group-hover:text-accent" />
                ) : (
                  <FaArrowRight
                    aria-hidden
                    className="shrink-0 text-sm text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent"
                  />
                )}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
