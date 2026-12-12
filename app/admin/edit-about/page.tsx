'use client'

import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FaArrowDown, FaArrowUp, FaPlus, FaTrash } from 'react-icons/fa6'
import { AdminPage, EmptyState, Field, LoadingBlock, Notice, Spinner } from '@/components/admin/ui'
import { useConfirm, useToast } from '@/components/admin/AdminProvider'
import { clearSession, getToken } from '@/lib/auth'
import { SERVICE_ICON_OPTIONS, getServiceIcon } from '@/lib/icons'
import ApiService, { describeError, type ApiResponse } from '@/services/api'
import type { PortfolioData, Service, Stat } from '@/types'

// ---------------------------------------------------------------------------
// Draft model
// ---------------------------------------------------------------------------
// Rows are edited locally and only sent to the API when "Save changes" is pressed.
// `key` is the stable React key; `id` is null until the row exists on the server.

interface ServiceDraft {
  key: string
  id: string | null
  title: string
  description: string
  icon: string
}

interface StatDraft {
  key: string
  id: string | null
  value: string
  label: string
}

interface Baseline {
  bio: string
  services: Service[]
  stats: Stat[]
}

const byOrder = <T extends { id: string; displayOrder: number }>(rows: T[]): T[] =>
  [...rows].sort((a, b) => a.displayOrder - b.displayOrder || Number(a.id) - Number(b.id))

const toBaseline = (data: PortfolioData): Baseline => ({
  bio: data.profile.bio,
  services: byOrder(data.services),
  stats: byOrder(data.stats),
})

const toServiceDrafts = (rows: Service[]): ServiceDraft[] =>
  rows.map((row) => ({
    key: `s-${row.id}`,
    id: row.id,
    title: row.title,
    description: row.description,
    icon: row.icon,
  }))

const toStatDrafts = (rows: Stat[]): StatDraft[] =>
  rows.map((row) => ({ key: `t-${row.id}`, id: row.id, value: row.value, label: row.label }))

const serviceChanged = (draft: ServiceDraft, row: Service) =>
  draft.title.trim() !== row.title.trim() ||
  draft.description.trim() !== row.description.trim() ||
  draft.icon !== row.icon

const statChanged = (draft: StatDraft, row: Stat) =>
  draft.value.trim() !== row.value.trim() || draft.label.trim() !== row.label.trim()

interface RowPlan<D, B> {
  creates: { draft: D; index: number }[]
  updates: { draft: D; row: B; index: number; orderChanged: boolean }[]
  deletes: B[]
}

/**
 * Works out what has to be sent to the API by comparing the drafts with what was loaded.
 * Display order is only rewritten when it can have changed (reorder or new row), and then
 * only for rows whose stored order differs from their position.
 */
function planRows<D extends { key: string; id: string | null }, B extends { id: string; displayOrder: number }>(
  drafts: D[],
  rows: B[],
  isChanged: (draft: D, row: B) => boolean
): RowPlan<D, B> {
  const rowById = new Map(rows.map((row) => [row.id, row]))
  const keptIds = drafts.flatMap((draft) => (draft.id ? [draft.id] : []))
  const keptSet = new Set(keptIds)

  const deletes = rows.filter((row) => !keptSet.has(row.id))
  const loadedOrder = rows.filter((row) => keptSet.has(row.id)).map((row) => row.id)
  const reordered = loadedOrder.join(',') !== keptIds.join(',')
  const rewriteOrder = reordered || drafts.some((draft) => !draft.id)

  const creates: RowPlan<D, B>['creates'] = []
  const updates: RowPlan<D, B>['updates'] = []

  drafts.forEach((draft, index) => {
    if (!draft.id) {
      creates.push({ draft, index })
      return
    }
    const row = rowById.get(draft.id)
    if (!row) return
    const orderChanged = rewriteOrder && row.displayOrder !== index
    if (isChanged(draft, row) || orderChanged) updates.push({ draft, row, index, orderChanged })
  })

  return { creates, updates, deletes }
}

const planSize = (plan: RowPlan<unknown, unknown>) => plan.creates.length + plan.updates.length + plan.deletes.length

function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function InlineSpinner() {
  return (
    <span aria-hidden className="inline-flex">
      <Spinner className="h-4 w-4" />
    </span>
  )
}

const iconButton =
  'grid size-11 shrink-0 place-items-center rounded-sm text-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-30'

function RowHeader({
  label,
  index,
  total,
  disabled,
  onMove,
  onRemove,
}: {
  label: string
  index: number
  total: number
  disabled: boolean
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}) {
  const name = `${label} ${index + 1}`
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="eyebrow">{name}</h3>
      <div className="-mr-3 flex items-center">
        <button
          type="button"
          className={iconButton}
          onClick={() => onMove(-1)}
          disabled={disabled || index === 0}
          aria-label={`Move ${name} up`}
        >
          <FaArrowUp aria-hidden />
        </button>
        <button
          type="button"
          className={iconButton}
          onClick={() => onMove(1)}
          disabled={disabled || index === total - 1}
          aria-label={`Move ${name} down`}
        >
          <FaArrowDown aria-hidden />
        </button>
        <button
          type="button"
          className={`${iconButton} hover:text-danger`}
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Delete ${name}`}
        >
          <FaTrash aria-hidden />
        </button>
      </div>
    </div>
  )
}

function ServiceRow({
  draft,
  index,
  total,
  errors,
  disabled,
  onChange,
  onMove,
  onRemove,
}: {
  draft: ServiceDraft
  index: number
  total: number
  errors: Record<string, string>
  disabled: boolean
  onChange: (patch: Partial<ServiceDraft>) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}) {
  const base = `service-${draft.key}`
  const titleId = `${base}-title`
  const options = SERVICE_ICON_OPTIONS.some((option) => option.value === draft.icon)
    ? SERVICE_ICON_OPTIONS
    : [...SERVICE_ICON_OPTIONS, { value: draft.icon, label: draft.icon }]

  return (
    <li className="@container border-t border-line py-5 first:border-t-0 first:pt-0">
      <RowHeader label="Service" index={index} total={total} disabled={disabled} onMove={onMove} onRemove={onRemove} />
      <div className="mt-2 grid gap-4 @xl:grid-cols-[minmax(0,1fr)_14rem]">
        <Field label="Title" htmlFor={titleId} required error={errors[titleId]}>
          <input
            id={titleId}
            className="input"
            value={draft.title}
            maxLength={120}
            placeholder="Web development"
            aria-invalid={Boolean(errors[titleId])}
            disabled={disabled}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        </Field>
        <Field label="Icon" htmlFor={`${base}-icon`}>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-sm border border-line bg-surface text-lg text-accent"
            >
              {createElement(getServiceIcon(draft.icon))}
            </span>
            <select
              id={`${base}-icon`}
              className="input min-w-0"
              value={draft.icon}
              disabled={disabled}
              onChange={(event) => onChange({ icon: event.target.value })}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </Field>
        <Field label="Description" htmlFor={`${base}-description`} className="@xl:col-span-2">
          <textarea
            id={`${base}-description`}
            className="input"
            rows={3}
            value={draft.description}
            placeholder="One or two sentences about what you offer."
            disabled={disabled}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        </Field>
      </div>
    </li>
  )
}

function StatRow({
  draft,
  index,
  total,
  errors,
  disabled,
  onChange,
  onMove,
  onRemove,
}: {
  draft: StatDraft
  index: number
  total: number
  errors: Record<string, string>
  disabled: boolean
  onChange: (patch: Partial<StatDraft>) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}) {
  const base = `stat-${draft.key}`
  const valueId = `${base}-value`
  const labelId = `${base}-label`

  return (
    <li className="@container border-t border-line py-5 first:border-t-0 first:pt-0">
      <RowHeader label="Stat" index={index} total={total} disabled={disabled} onMove={onMove} onRemove={onRemove} />
      <div className="mt-2 grid gap-4 @md:grid-cols-[9rem_minmax(0,1fr)]">
        <Field label="Value" htmlFor={valueId} required error={errors[valueId]}>
          <input
            id={valueId}
            className="input"
            value={draft.value}
            maxLength={20}
            placeholder="5+"
            aria-invalid={Boolean(errors[valueId])}
            disabled={disabled}
            onChange={(event) => onChange({ value: event.target.value })}
          />
        </Field>
        <Field label="Label" htmlFor={labelId} required error={errors[labelId]}>
          <input
            id={labelId}
            className="input"
            value={draft.label}
            maxLength={80}
            placeholder="Years of experience"
            aria-invalid={Boolean(errors[labelId])}
            disabled={disabled}
            onChange={(event) => onChange({ label: event.target.value })}
          />
        </Field>
      </div>
    </li>
  )
}

function Section({
  index,
  title,
  description,
  children,
}: {
  index: string
  title: string
  description: string
  children: React.ReactNode
}) {
  const headingId = `section-${index}`
  return (
    <section
      aria-labelledby={headingId}
      className="rise grid gap-5 border-t border-line pt-8 first:border-t-0 first:pt-0 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-10"
      style={{ '--i': Number(index) - 1 } as React.CSSProperties}
    >
      <div>
        <p className="eyebrow">{index}</p>
        <h2 id={headingId} className="mt-1 font-display text-2xl text-ink">
          {title}
        </h2>
        <p className="mt-2 text-sm text-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function EditAboutPage() {
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')

  const [baseline, setBaseline] = useState<Baseline>({ bio: '', services: [], stats: [] })
  const [bio, setBio] = useState('')
  const [services, setServices] = useState<ServiceDraft[]>([])
  const [stats, setStats] = useState<StatDraft[]>([])

  const [saving, setSaving] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [failures, setFailures] = useState<string[]>([])
  const newKeyCounter = useRef(0)

  const expireSession = useCallback(() => {
    clearSession()
    router.replace('/login')
  }, [router])

  const applyBaseline = useCallback((next: Baseline) => {
    setBaseline(next)
    setBio(next.bio)
    setServices(toServiceDrafts(next.services))
    setStats(toStatDrafts(next.stats))
    setSubmitted(false)
    setFailures([])
  }, [])

  const applyLoad = useCallback(
    (response: ApiResponse<PortfolioData>) => {
      if (response.status === 401) {
        expireSession()
        return
      }
      if (response.success && response.data) {
        applyBaseline(toBaseline(response.data))
        setStatus('ready')
      } else {
        setLoadError(describeError(response))
        setStatus('error')
      }
    },
    [applyBaseline, expireSession]
  )

  const load = useCallback(async () => applyLoad(await ApiService.getPortfolioData()), [applyLoad])

  useEffect(() => {
    let active = true
    ApiService.getPortfolioData().then((response) => {
      if (active) applyLoad(response)
    })
    return () => {
      active = false
    }
  }, [applyLoad])

  const retry = () => {
    setStatus('loading')
    void load()
  }

  // ---- diff / dirty state --------------------------------------------------

  const servicePlan = useMemo(
    () => planRows(services, baseline.services, serviceChanged),
    [services, baseline.services]
  )
  const statPlan = useMemo(() => planRows(stats, baseline.stats, statChanged), [stats, baseline.stats])
  const bioChanged = bio.trim() !== baseline.bio.trim()
  const changeCount = planSize(servicePlan) + planSize(statPlan) + (bioChanged ? 1 : 0)
  const dirty = changeCount > 0

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // ---- validation (element id -> message, in document order) -----------------

  const errors = useMemo(() => {
    const result: Record<string, string> = {}
    for (const service of services) {
      if (!service.title.trim()) result[`service-${service.key}-title`] = 'Give this service a title.'
    }
    for (const stat of stats) {
      if (!stat.value.trim()) result[`stat-${stat.key}-value`] = 'Enter a value, e.g. “5+”.'
      if (!stat.label.trim()) result[`stat-${stat.key}-label`] = 'Enter a label.'
    }
    return result
  }, [services, stats])
  const visibleErrors = submitted ? errors : {}

  // ---- row editing -----------------------------------------------------------

  const newKey = () => `new-${++newKeyCounter.current}`

  const focusSoon = (id: string) => {
    window.requestAnimationFrame(() => document.getElementById(id)?.focus())
  }

  const addService = () => {
    const key = newKey()
    setServices((current) => [...current, { key, id: null, title: '', description: '', icon: 'FaCode' }])
    focusSoon(`service-${key}-title`)
  }

  const addStat = () => {
    const key = newKey()
    setStats((current) => [...current, { key, id: null, value: '', label: '' }])
    focusSoon(`stat-${key}-value`)
  }

  const patchService = (key: string, patch: Partial<ServiceDraft>) =>
    setServices((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))

  const patchStat = (key: string, patch: Partial<StatDraft>) =>
    setStats((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))

  // ---- save ------------------------------------------------------------------

  const save = async () => {
    if (saving || !dirty) return

    setSubmitted(true)
    const firstInvalid = Object.keys(errors)[0]
    if (firstInvalid) {
      toast.error('Some fields are empty. Fill in the highlighted fields and save again.')
      document.getElementById(firstInvalid)?.focus()
      return
    }

    const token = getToken()
    if (!token) {
      expireSession()
      return
    }

    setSaving(true)
    setFailures([])
    try {
      const problems: string[] = []
      let unauthorized = false
      // What the server holds after the operations that succeeded; used if the final refetch fails.
      const saved: Baseline = { bio: baseline.bio, services: [...baseline.services], stats: [...baseline.stats] }
      const createdIds = new Map<string, string>()

      // Returns true when the operation worked. A 401 aborts the whole run.
      const check = (response: ApiResponse<unknown>, label: string): boolean => {
        if (response.status === 401) {
          unauthorized = true
          return false
        }
        if (!response.success) {
          problems.push(`${label}: ${describeError(response)}`)
          return false
        }
        return true
      }

      if (bioChanged) {
        const response = await ApiService.updateProfile({ bio: bio.trim() }, token)
        if (check(response, 'Bio')) saved.bio = bio.trim()
      }

      for (const row of servicePlan.deletes) {
        if (unauthorized) break
        const response = await ApiService.deleteService(row.id, token)
        // 404: already gone, which is what the user wanted.
        if (response.status === 404 || check(response, `Delete “${row.title}”`)) {
          saved.services = saved.services.filter((item) => item.id !== row.id)
        }
      }
      for (const row of statPlan.deletes) {
        if (unauthorized) break
        const response = await ApiService.deleteStat(row.id, token)
        if (response.status === 404 || check(response, `Delete “${row.value} ${row.label}”`)) {
          saved.stats = saved.stats.filter((item) => item.id !== row.id)
        }
      }

      for (const { draft, row, index, orderChanged } of servicePlan.updates) {
        if (unauthorized) break
        const response = await ApiService.updateService(
          row.id,
          {
            title: draft.title.trim(),
            description: draft.description.trim(),
            icon: draft.icon,
            displayOrder: orderChanged ? index : undefined,
          },
          token
        )
        if (check(response, `Service “${draft.title.trim()}”`) && response.data) {
          const next = response.data
          saved.services = saved.services.map((item) => (item.id === next.id ? next : item))
        }
      }
      for (const { draft, row, index, orderChanged } of statPlan.updates) {
        if (unauthorized) break
        const response = await ApiService.updateStat(
          row.id,
          { value: draft.value.trim(), label: draft.label.trim(), displayOrder: orderChanged ? index : undefined },
          token
        )
        if (check(response, `Stat “${draft.value.trim()}”`) && response.data) {
          const next = response.data
          saved.stats = saved.stats.map((item) => (item.id === next.id ? next : item))
        }
      }

      for (const { draft, index } of servicePlan.creates) {
        if (unauthorized) break
        const response = await ApiService.createService(
          { title: draft.title.trim(), description: draft.description.trim(), icon: draft.icon, displayOrder: index },
          token
        )
        if (check(response, `Service “${draft.title.trim()}”`) && response.data) {
          createdIds.set(draft.key, response.data.id)
          saved.services = byOrder([...saved.services, response.data])
        }
      }
      for (const { draft, index } of statPlan.creates) {
        if (unauthorized) break
        const response = await ApiService.createStat(
          { value: draft.value.trim(), label: draft.label.trim(), displayOrder: index },
          token
        )
        if (check(response, `Stat “${draft.value.trim()}”`) && response.data) {
          createdIds.set(draft.key, response.data.id)
          saved.stats = byOrder([...saved.stats, response.data])
        }
      }

      if (unauthorized) {
        expireSession()
        return
      }

      const refreshed = await ApiService.getPortfolioData()
      const serverState = refreshed.success && refreshed.data ? toBaseline(refreshed.data) : null
      const finalBaseline = serverState ?? saved

      if (problems.length === 0) {
        applyBaseline(finalBaseline)
        toast.success(serverState ? 'About section saved.' : 'About section saved, but it could not be reloaded.')
      } else {
        // Keep the user's edits. Rows that were created now carry their server id, so a retry
        // only re-sends what is still outstanding.
        setBaseline(finalBaseline)
        setServices((current) =>
          current.map((row) => (createdIds.has(row.key) ? { ...row, id: createdIds.get(row.key) ?? null } : row))
        )
        setStats((current) =>
          current.map((row) => (createdIds.has(row.key) ? { ...row, id: createdIds.get(row.key) ?? null } : row))
        )
        setFailures(problems)
        toast.error(
          `${problems.length} ${problems.length === 1 ? 'change' : 'changes'} could not be saved. Your edits are still here; press Save changes to retry.`
        )
      }
    } finally {
      setSaving(false)
    }
  }

  const discard = async () => {
    if (!dirty || saving) return
    const confirmed = await confirm({
      title: 'Discard your changes?',
      message: 'Everything you edited on this page since the last save will be lost.',
      confirmLabel: 'Discard changes',
      danger: true,
    })
    if (confirmed) applyBaseline(baseline)
  }

  return (
    <AdminPage
      title="About"
      description="The bio, “What I do” services and quick stats shown in the About section of your site."
      width="max-w-4xl"
    >
      {status === 'loading' && <LoadingBlock label="Loading your About section…" />}

      {status === 'error' && (
        <div className="space-y-4">
          <Notice kind="error" title="Could not load this page">
            {loadError}
          </Notice>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && (
        <div className="space-y-10">
          <Section index="01" title="Bio" description="A short introduction in your own words.">
            <Field label="Bio" htmlFor="about-bio" hint="Shown at the top of the About section.">
              <textarea
                id="about-bio"
                className="input min-h-40"
                rows={7}
                value={bio}
                disabled={saving}
                onChange={(event) => setBio(event.target.value)}
              />
            </Field>
          </Section>

          <Section
            index="02"
            title="What I do"
            description="The services you offer. Use the arrows to change the order they appear in."
          >
            {services.length === 0 ? (
              <EmptyState title="No services yet">Add the first thing you do for clients.</EmptyState>
            ) : (
              <ul>
                {services.map((service, index) => (
                  <ServiceRow
                    key={service.key}
                    draft={service}
                    index={index}
                    total={services.length}
                    errors={visibleErrors}
                    disabled={saving}
                    onChange={(patch) => patchService(service.key, patch)}
                    onMove={(direction) => setServices((current) => moveItem(current, index, index + direction))}
                    onRemove={() => {
                      setServices((current) => current.filter((row) => row.key !== service.key))
                      focusSoon('add-service')
                    }}
                  />
                ))}
              </ul>
            )}
            <button
              id="add-service"
              type="button"
              className="btn btn-secondary mt-5 w-full sm:w-auto"
              onClick={addService}
              disabled={saving}
            >
              <FaPlus aria-hidden className="text-xs" />
              Add service
            </button>
          </Section>

          <Section
            index="03"
            title="Quick stats"
            description="Short numbers shown beside your bio, such as years of experience."
          >
            {stats.length === 0 ? (
              <EmptyState title="No stats yet">Add a number and a label, like “5+” and “Years of experience”.</EmptyState>
            ) : (
              <ul>
                {stats.map((stat, index) => (
                  <StatRow
                    key={stat.key}
                    draft={stat}
                    index={index}
                    total={stats.length}
                    errors={visibleErrors}
                    disabled={saving}
                    onChange={(patch) => patchStat(stat.key, patch)}
                    onMove={(direction) => setStats((current) => moveItem(current, index, index + direction))}
                    onRemove={() => {
                      setStats((current) => current.filter((row) => row.key !== stat.key))
                      focusSoon('add-stat')
                    }}
                  />
                ))}
              </ul>
            )}
            <button
              id="add-stat"
              type="button"
              className="btn btn-secondary mt-5 w-full sm:w-auto"
              onClick={addStat}
              disabled={saving}
            >
              <FaPlus aria-hidden className="text-xs" />
              Add stat
            </button>
          </Section>

          {failures.length > 0 && (
            <Notice kind="error" title="Some changes were not saved">
              <ul className="list-disc space-y-1 pl-5 break-words">
                {failures.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </Notice>
          )}

          <div className="z-10 -mt-2 border-t border-line bg-paper py-3 [@media(min-height:34rem)]:sticky [@media(min-height:34rem)]:bottom-0">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p aria-live="polite" className="flex items-center gap-2 text-sm text-muted">
                {dirty ? (
                  <>
                    <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent" />
                    <span className="text-ink">
                      {changeCount} unsaved {changeCount === 1 ? 'change' : 'changes'}
                    </span>
                  </>
                ) : (
                  'All changes saved'
                )}
              </p>
              <div className="flex w-full gap-2 sm:w-auto">
                <button
                  type="button"
                  className="btn btn-ghost flex-1 sm:flex-none"
                  onClick={discard}
                  disabled={!dirty || saving}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="btn btn-primary flex-1 sm:flex-none"
                  onClick={save}
                  disabled={!dirty || saving}
                >
                  {saving && <InlineSpinner />}
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminPage>
  )
}
