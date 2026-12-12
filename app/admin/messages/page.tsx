'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FaArrowLeft, FaEnvelope, FaRotateRight, FaTrashCan } from 'react-icons/fa6'
import ApiService, { describeError } from '@/services/api'
import type { Pagination } from '@/services/api'
import { clearSession, getToken } from '@/lib/auth'
import { useConfirm, useToast } from '@/components/admin/AdminProvider'
import { AdminPage, EmptyState, Field, LoadingBlock, Notice } from '@/components/admin/ui'
import type { ContactMessage } from '@/types'

const PAGE_SIZE = 10

type Filter = 'all' | 'unread' | 'read'
type Status = 'loading' | 'ready' | 'error'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
]

const filterToParam = (filter: Filter): boolean | undefined => (filter === 'all' ? undefined : filter === 'read')

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short' })

function formatDate(value: string, formatter: Intl.DateTimeFormat): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : formatter.format(date)
}

type PageOutcome =
  | { kind: 'unauthorized' }
  | { kind: 'error'; message: string; unread: number | null }
  | { kind: 'ok'; messages: ContactMessage[]; pagination: Pagination | null; unread: number | null }

async function fetchMessagePage(token: string, page: number, filter: Filter): Promise<PageOutcome> {
  const [list, count] = await Promise.all([
    ApiService.getMessages(token, page, PAGE_SIZE, filterToParam(filter)),
    ApiService.getUnreadCount(token),
  ])
  if (list.status === 401 || count.status === 401) return { kind: 'unauthorized' }

  const unread = count.success && count.data ? count.data.count : null
  if (!list.success || !list.data) return { kind: 'error', message: describeError(list), unread }
  return { kind: 'ok', messages: list.data, pagination: list.pagination ?? null, unread }
}

export default function MessagesPage() {
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()

  const [filter, setFilter] = useState<Filter>('all')
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<Status>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [unread, setUnread] = useState<number | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const requestId = useRef(0)
  const restoreFocusId = useRef<string | null>(null)

  const signOut = useCallback(() => {
    clearSession()
    router.replace('/login')
  }, [router])

  // Only the newest request may update the screen.
  const fetchPage = useCallback(
    (targetPage: number, targetFilter: Filter) => {
      const token = getToken()
      if (!token) {
        router.replace('/login')
        return
      }

      const current = ++requestId.current
      fetchMessagePage(token, targetPage, targetFilter).then((outcome) => {
        if (current !== requestId.current) return

        if (outcome.kind === 'unauthorized') {
          signOut()
          return
        }
        if (outcome.unread !== null) setUnread(outcome.unread)

        if (outcome.kind === 'error') {
          setErrorMessage(outcome.message)
          setStatus('error')
          return
        }

        // The page we asked for no longer exists (e.g. the last message on it was deleted).
        const totalPages = outcome.pagination?.totalPages ?? 1
        if (targetPage > totalPages && totalPages >= 1) {
          setPage(totalPages)
          return
        }

        setMessages(outcome.messages)
        setPagination(outcome.pagination)
        setStatus('ready')
      })
    },
    [router, signOut]
  )

  useEffect(() => {
    fetchPage(page, filter)
  }, [fetchPage, page, filter])

  // After "Back to inbox", put keyboard focus back on the row that was open.
  useEffect(() => {
    if (selectedId === null && restoreFocusId.current) {
      document.getElementById(`message-row-${restoreFocusId.current}`)?.focus()
      restoreFocusId.current = null
    }
  }, [selectedId])

  const changeFilter = (next: Filter) => {
    if (next === filter) return
    setStatus('loading')
    setSelectedId(null)
    setFilter(next)
    setPage(1)
  }

  const goToPage = (next: number) => {
    setStatus('loading')
    setSelectedId(null)
    setPage(next)
  }

  const reload = () => {
    setStatus('loading')
    setSelectedId(null)
    fetchPage(page, filter)
  }

  const selectMessage = async (message: ContactMessage) => {
    setSelectedId(message.id)
    if (message.isRead) return

    const token = getToken()
    if (!token) {
      router.replace('/login')
      return
    }

    const setRead = (id: string, isRead: boolean) =>
      setMessages((list) => list.map((item) => (item.id === id ? { ...item, isRead } : item)))

    setRead(message.id, true)
    setUnread((count) => (count === null ? count : Math.max(0, count - 1)))

    const response = await ApiService.markAsRead(message.id, token)
    if (response.success) return

    setRead(message.id, false)
    setUnread((count) => (count === null ? count : count + 1))
    if (response.status === 401) {
      signOut()
      return
    }
    toast.error(`Couldn’t mark the message as read. ${describeError(response)}`)
  }

  const backToInbox = () => {
    restoreFocusId.current = selectedId
    setSelectedId(null)
  }

  const deleteMessage = async (message: ContactMessage) => {
    if (deletingId) return
    const ok = await confirm({
      title: 'Delete this message?',
      message: `The message from ${message.name || 'this sender'} will be permanently deleted. This can’t be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return

    const token = getToken()
    if (!token) {
      router.replace('/login')
      return
    }

    setDeletingId(message.id)
    try {
      const response = await ApiService.deleteMessage(message.id, token)
      if (response.status === 401) {
        signOut()
        return
      }
      if (!response.success) {
        toast.error(`Couldn’t delete the message. ${describeError(response)}`)
        return
      }

      setMessages((list) => list.filter((item) => item.id !== message.id))
      setPagination((current) => (current ? { ...current, total: Math.max(0, current.total - 1) } : current))
      if (!message.isRead) setUnread((count) => (count === null ? count : Math.max(0, count - 1)))
      setSelectedId((current) => (current === message.id ? null : current))
      toast.success('Message deleted.')

      // Pull in the next message so the page stays full.
      fetchPage(page, filter)
    } finally {
      setDeletingId(null)
    }
  }

  const sendReply = async (message: ContactMessage, text: string): Promise<boolean> => {
    const token = getToken()
    if (!token) {
      router.replace('/login')
      return false
    }

    const response = await ApiService.replyToMessage(message.id, text, token)
    if (response.status === 401) {
      signOut()
      return false
    }
    if (!response.success) {
      toast.error(`Reply not sent. ${describeError(response)}`)
      return false
    }

    setMessages((list) => list.map((item) => (item.id === message.id ? { ...item, replied: true } : item)))
    if (response.data?.emailSent) {
      toast.success(`Reply emailed to ${message.email}.`)
    } else {
      toast.info(
        `Reply saved, but no email was sent because the server has no mail configured. Write to ${message.email} from your own email app.`
      )
    }
    return true
  }

  const selected = messages.find((item) => item.id === selectedId) ?? null
  const description =
    unread === null ? 'Everything sent through your contact form.' : unread === 0 ? 'Nothing unread.' : `${unread} unread`

  return (
    <AdminPage
      title="Messages"
      description={description}
      width="max-w-6xl"
      actions={
        <button type="button" onClick={reload} disabled={status === 'loading'} className="btn btn-secondary">
          <FaRotateRight aria-hidden />
          Refresh
        </button>
      }
    >
      <fieldset className="mb-6 min-w-0">
        <legend className="sr-only">Filter messages</legend>
        <div className="inline-flex rounded-sm border border-line bg-surface p-0.5">
          {FILTERS.map((item) => (
            <label key={item.value} className="relative cursor-pointer">
              <input
                type="radio"
                name="message-filter"
                value={item.value}
                checked={filter === item.value}
                onChange={() => changeFilter(item.value)}
                className="peer sr-only"
              />
              <span className="grid min-h-11 min-w-20 place-items-center rounded-sm px-4 text-sm font-medium text-muted transition-colors peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent hover:text-ink peer-checked:hover:text-paper">
                {item.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {status === 'loading' && <LoadingBlock label="Loading messages…" />}

      {status === 'error' && (
        <div className="space-y-4">
          <Notice kind="error" title="Couldn’t load messages">
            <p className="break-words">{errorMessage}</p>
          </Notice>
          <button type="button" onClick={reload} className="btn btn-primary">
            Retry
          </button>
        </div>
      )}

      {status === 'ready' && messages.length === 0 && (
        <EmptyState title={filter === 'all' ? 'Your inbox is empty' : `No ${filter} messages`}>
          {filter === 'all' ? (
            <p>Messages sent through the contact form on your site will show up here.</p>
          ) : (
            <button type="button" onClick={() => changeFilter('all')} className="btn btn-secondary mt-2">
              Show all messages
            </button>
          )}
        </EmptyState>
      )}

      {status === 'ready' && messages.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-5 lg:items-start">
          <section aria-label="Message list" className={`min-w-0 lg:sticky lg:top-20 lg:col-span-2 ${selected ? 'hidden lg:block' : ''}`}>
            <ul className="card divide-y divide-line overflow-hidden lg:max-h-[max(24rem,calc(100dvh-16rem))] lg:overflow-y-auto">
              {messages.map((message) => (
                <MessageRow
                  key={message.id}
                  message={message}
                  selected={message.id === selectedId}
                  onSelect={() => selectMessage(message)}
                />
              ))}
            </ul>

            {pagination && (
              <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => goToPage(page - 1)}
                  disabled={page <= 1}
                  className="btn btn-secondary"
                >
                  Previous
                </button>
                <p className="font-mono text-xs text-muted" aria-live="polite">
                  Page {page} of {Math.max(1, pagination.totalPages)}
                </p>
                <button
                  type="button"
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= pagination.totalPages}
                  className="btn btn-secondary"
                >
                  Next
                </button>
              </nav>
            )}
          </section>

          <section aria-label="Selected message" className={`min-w-0 lg:col-span-3 ${selected ? '' : 'hidden lg:block'}`}>
            {selected ? (
              <MessageDetail
                key={selected.id}
                message={selected}
                deleting={deletingId === selected.id}
                onBack={backToInbox}
                onDelete={() => deleteMessage(selected)}
                onReply={(text) => sendReply(selected, text)}
              />
            ) : (
              <div className="card grid min-h-64 place-items-center px-6 py-12 text-center">
                <div>
                  <FaEnvelope aria-hidden className="mx-auto text-2xl text-muted" />
                  <p className="mt-3 font-display text-xl text-ink">Select a message</p>
                  <p className="mt-1 text-sm text-muted">Choose one from the list to read and reply.</p>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </AdminPage>
  )
}

function MessageRow({
  message,
  selected,
  onSelect,
}: {
  message: ContactMessage
  selected: boolean
  onSelect: () => void
}) {
  const unread = !message.isRead
  return (
    <li>
      <button
        type="button"
        id={`message-row-${message.id}`}
        onClick={onSelect}
        aria-current={selected ? 'true' : undefined}
        className={`block min-h-16 w-full border-l-2 px-4 py-3 text-left transition-colors hover:bg-paper ${
          selected ? 'border-l-accent bg-paper' : 'border-l-transparent'
        }`}
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            {unread && (
              <>
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-accent" />
                <span className="sr-only">Unread:</span>
              </>
            )}
            <span className={`truncate ${unread ? 'font-semibold text-ink' : 'text-ink'}`}>{message.name || 'Unknown sender'}</span>
          </span>
          <time dateTime={message.createdAt} className="shrink-0 font-mono text-xs text-muted">
            {formatDate(message.createdAt, shortDate)}
          </time>
        </span>
        <span className="mt-0.5 flex items-center justify-between gap-3">
          <span className={`block min-w-0 truncate text-sm ${unread ? 'text-ink' : 'text-muted'}`}>
            {message.subject || '(No subject)'}
          </span>
          {message.replied && <span className="eyebrow shrink-0 text-ok">Replied</span>}
        </span>
      </button>
    </li>
  )
}

function MessageDetail({
  message,
  deleting,
  onBack,
  onDelete,
  onReply,
}: {
  message: ContactMessage
  deleting: boolean
  onBack: () => void
  onDelete: () => void
  onReply: (text: string) => Promise<boolean>
}) {
  const ref = useRef<HTMLElement>(null)
  const [replying, setReplying] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  // On small screens the list is replaced by this view: bring it into view and move focus here.
  useEffect(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) return
    ref.current?.scrollIntoView({ block: 'start' })
    ref.current?.focus({ preventScroll: true })
  }, [])

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const body = text.trim()
    if (!body || sending) return

    setSending(true)
    try {
      const ok = await onReply(body)
      if (ok) {
        setText('')
        setReplying(false)
      }
    } finally {
      setSending(false)
    }
  }

  const subject = message.subject || '(No subject)'
  const mailto = `mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject || 'Your message'}`)}`
  const tel = message.phone ? `tel:${message.phone.replace(/[^\d+]/g, '')}` : ''

  return (
    <article ref={ref} tabIndex={-1} aria-labelledby="message-subject" className="card p-4 outline-none sm:p-8">
      <button type="button" onClick={onBack} className="eyebrow -mt-2 mb-4 inline-flex min-h-11 items-center gap-2 hover:text-accent lg:hidden">
        <FaArrowLeft aria-hidden className="text-[0.7rem]" />
        Back to inbox
      </button>

      <header>
        <h2 id="message-subject" className="font-display text-2xl leading-snug break-words text-ink sm:text-3xl">
          {subject}
        </h2>
        <dl className="mt-5 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          <dt className="eyebrow pt-0.5">From</dt>
          <dd className="break-words text-ink">{message.name || 'Unknown sender'}</dd>
          <dt className="eyebrow pt-0.5">Email</dt>
          <dd className="break-all">
            <a href={`mailto:${message.email}`} className="link">
              {message.email}
            </a>
          </dd>
          {tel && (
            <>
              <dt className="eyebrow pt-0.5">Phone</dt>
              <dd className="break-words">
                <a href={tel} className="link">
                  {message.phone}
                </a>
              </dd>
            </>
          )}
          <dt className="eyebrow pt-0.5">Received</dt>
          <dd className="text-muted">
            <time dateTime={message.createdAt}>{formatDate(message.createdAt, fullDate)}</time>
          </dd>
        </dl>
        {message.replied && <p className="eyebrow mt-4 text-ok">Replied</p>}
      </header>

      <div className="mt-6 border-t border-line pt-6 leading-relaxed break-words whitespace-pre-wrap text-ink">{message.message}</div>

      <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={() => setReplying((open) => !open)}
          aria-expanded={replying}
          aria-controls="reply-form"
          className="btn btn-primary"
        >
          {replying ? 'Cancel reply' : 'Reply'}
        </button>
        <a href={mailto} className="btn btn-secondary text-center whitespace-normal">
          Reply via your email app
        </a>
        <button type="button" onClick={onDelete} disabled={deleting} className="btn btn-danger sm:ml-auto">
          <FaTrashCan aria-hidden />
          {deleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>

      {replying && (
        <form id="reply-form" onSubmit={submit} className="mt-6 space-y-4 border-t border-line pt-6">
          <Field label="Your reply" htmlFor="reply-text" hint={`Addressed to ${message.email}.`}>
            <textarea
              id="reply-text"
              rows={7}
              value={text}
              onChange={(event) => setText(event.target.value)}
              disabled={sending}
              autoFocus
              className="input"
            />
          </Field>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="submit" disabled={sending || !text.trim()} className="btn btn-primary">
              {sending ? 'Sending…' : 'Send reply'}
            </button>
            <button type="button" onClick={() => setReplying(false)} disabled={sending} className="btn btn-ghost">
              Cancel
            </button>
          </div>
        </form>
      )}
    </article>
  )
}
