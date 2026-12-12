'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FaPlus, FaTrash } from 'react-icons/fa6'
import { AdminPage, EmptyState, Field, LoadingBlock, Notice } from '@/components/admin/ui'
import { useConfirm, useToast } from '@/components/admin/AdminProvider'
import { clearSession, getToken } from '@/lib/auth'
import { SOCIAL_PLATFORMS } from '@/lib/icons'
import { safeUrl } from '@/lib/text'
import ApiService, { describeError, type ApiResponse } from '@/services/api'
import type { Experience, PortfolioData, Profile, Project, Skill, SocialLink } from '@/types'

// ---------------------------------------------------------------------------
// Generic editable list: every row is edited locally and saved on its own.
// New rows only exist in the browser until "Save" is pressed (no placeholder rows in the database).
// ---------------------------------------------------------------------------

interface CollectionConfig<T extends { id: string }> {
  initial: T[]
  /** Singular noun for messages, e.g. "skill". */
  noun: string
  createBlank: (position: number) => Omit<T, 'id'>
  /** Return a message to block saving. */
  validate?: (item: T) => string | null
  /** Final clean-up before sending (trim, normalise URLs...). */
  prepare?: (item: T) => T
  api: {
    create: (item: T, token: string) => Promise<ApiResponse<T>>
    update: (id: string, item: T, token: string) => Promise<ApiResponse<T>>
    remove: (id: string, token: string) => Promise<ApiResponse<unknown>>
  }
}

const isNewId = (id: string) => id.startsWith('new-')

function useCollection<T extends { id: string }>({ initial, noun, createBlank, validate, prepare, api }: CollectionConfig<T>) {
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const [items, setItems] = useState<T[]>(initial)
  const [saved, setSaved] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial.map((item) => [item.id, JSON.stringify(item)]))
  )
  const [busy, setBusy] = useState<string[]>([])
  const counter = useRef(0)

  const isDirty = (item: T) => isNewId(item.id) || saved[item.id] !== JSON.stringify(item)
  const isBusy = (id: string) => busy.includes(id)
  const anyDirty = items.some(isDirty)

  const patch = (id: string, changes: Partial<T>) =>
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...changes } : item)))

  const add = () => {
    counter.current += 1
    const id = `new-${counter.current}`
    setItems((current) => [...current, { ...createBlank(current.length), id } as T])
  }

  const fail = (response: ApiResponse<unknown>) => {
    if (response.status === 401) {
      clearSession()
      router.replace('/login')
      return
    }
    toast.error(describeError(response))
  }

  const save = async (item: T) => {
    const problem = validate?.(item)
    if (problem) {
      toast.error(problem)
      return
    }
    const token = getToken()
    if (!token) {
      router.replace('/login')
      return
    }

    const payload = prepare ? prepare(item) : item
    setBusy((current) => [...current, item.id])
    try {
      const response = isNewId(item.id) ? await api.create(payload, token) : await api.update(item.id, payload, token)
      if (response.success && response.data) {
        const next = response.data
        setItems((current) => current.map((entry) => (entry.id === item.id ? next : entry)))
        setSaved((current) => {
          const copy = { ...current }
          delete copy[item.id]
          copy[next.id] = JSON.stringify(next)
          return copy
        })
        toast.success(`Saved ${noun}.`)
      } else {
        fail(response)
      }
    } finally {
      setBusy((current) => current.filter((id) => id !== item.id))
    }
  }

  const remove = async (item: T) => {
    if (!isNewId(item.id)) {
      const ok = await confirm({
        title: `Delete this ${noun}?`,
        message: 'It will be removed from your public site. This can’t be undone.',
        confirmLabel: 'Delete',
        danger: true,
      })
      if (!ok) return

      const token = getToken()
      if (!token) {
        router.replace('/login')
        return
      }
      setBusy((current) => [...current, item.id])
      try {
        const response = await api.remove(item.id, token)
        if (!response.success) {
          fail(response)
          return
        }
        setSaved((current) => {
          const copy = { ...current }
          delete copy[item.id]
          return copy
        })
        toast.success(`Deleted ${noun}.`)
      } finally {
        setBusy((current) => current.filter((id) => id !== item.id))
      }
    }
    setItems((current) => current.filter((entry) => entry.id !== item.id))
  }

  return { items, patch, add, save, remove, isDirty, isBusy, anyDirty }
}

// ---------------------------------------------------------------------------
// Small shared pieces
// ---------------------------------------------------------------------------

function RowActions({
  label,
  dirty,
  busy,
  onSave,
  onDelete,
}: {
  label: string
  dirty: boolean
  busy: boolean
  onSave: () => void
  onDelete: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      {dirty && <span className="eyebrow text-accent">Unsaved</span>}
      <button type="button" onClick={onSave} disabled={!dirty || busy} className="btn btn-primary btn-sm min-h-11 sm:min-h-9">
        {busy ? 'Saving…' : 'Save'}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        aria-label={`Delete ${label}`}
        className="btn btn-ghost btn-sm min-h-11 min-w-11 text-danger hover:text-danger sm:min-h-9 sm:min-w-9"
      >
        <FaTrash aria-hidden />
      </button>
    </div>
  )
}

/** Edits a list of strings through a plain text field, without fighting the cursor. */
function ListInput({
  id,
  value,
  onChange,
  mode,
  placeholder,
}: {
  id: string
  value: string[]
  onChange: (next: string[]) => void
  mode: 'comma' | 'lines'
  placeholder?: string
}) {
  const [text, setText] = useState(() => value.join(mode === 'comma' ? ', ' : '\n'))
  const parse = (raw: string) =>
    raw
      .split(mode === 'comma' ? ',' : '\n')
      .map((part) => part.trim())
      .filter(Boolean)

  const handle = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setText(event.target.value)
    onChange(parse(event.target.value))
  }

  return mode === 'comma' ? (
    <input id={id} type="text" value={text} onChange={handle} placeholder={placeholder} className="input" />
  ) : (
    <textarea id={id} rows={4} value={text} onChange={handle} placeholder={placeholder} className="input" />
  )
}

function OrderField({ id, value, onChange }: { id: string; value: number; onChange: (value: number) => void }) {
  return (
    <Field label="Order" htmlFor={id} hint="Lower first">
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(event) => onChange(Math.max(0, parseInt(event.target.value, 10) || 0))}
        className="input"
      />
    </Field>
  )
}

function SectionHeader({
  title,
  description,
  onAdd,
  addLabel,
}: {
  title: string
  description: string
  onAdd: () => void
  addLabel: string
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="font-display text-2xl text-ink">{title}</h2>
        <p className="mt-1 max-w-lg text-sm text-muted">{description}</p>
      </div>
      <button type="button" onClick={onAdd} className="btn btn-secondary shrink-0">
        <FaPlus aria-hidden className="size-3" />
        {addLabel}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

type TabId = 'profile' | 'links' | 'skills' | 'experience' | 'projects'

const TABS: { id: TabId; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'links', label: 'Links' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
]

// ---------------------------------------------------------------------------
// The editor (mounted only after data has loaded, so hooks can start from real data)
// ---------------------------------------------------------------------------

function Editor({ initial }: { initial: PortfolioData }) {
  const router = useRouter()
  const toast = useToast()
  const [tab, setTab] = useState<TabId>('profile')

  // ---- profile ----
  const [profile, setProfile] = useState<Profile>(initial.profile)
  const [savedProfile, setSavedProfile] = useState(JSON.stringify(initial.profile))
  const [savingProfile, setSavingProfile] = useState(false)
  const profileDirty = JSON.stringify(profile) !== savedProfile

  const saveProfile = async () => {
    if (!profile.name.trim() || !profile.title.trim() || !profile.email.trim()) {
      toast.error('Name, title and email are required.')
      return
    }
    const token = getToken()
    if (!token) {
      router.replace('/login')
      return
    }
    setSavingProfile(true)
    try {
      const response = await ApiService.updateProfile(
        {
          ...profile,
          name: profile.name.trim(),
          title: profile.title.trim(),
          email: profile.email.trim(),
        },
        token
      )
      if (response.success) {
        setSavedProfile(JSON.stringify(profile))
        toast.success('Profile saved.')
      } else if (response.status === 401) {
        clearSession()
        router.replace('/login')
      } else {
        toast.error(describeError(response))
      }
    } finally {
      setSavingProfile(false)
    }
  }

  // ---- collections ----
  const links = useCollection<SocialLink>({
    initial: initial.socialLinks,
    noun: 'link',
    createBlank: (position) => ({ platform: 'GitHub', url: '', icon: 'FaGithub', displayOrder: position }),
    validate: (item) => (safeUrl(item.url) ? null : 'Enter the full address of your profile, e.g. https://github.com/you'),
    prepare: (item) => ({ ...item, url: safeUrl(item.url), icon: `Fa${item.platform}` }),
    api: {
      create: (item, token) => ApiService.createSocialLink(item, token) as Promise<ApiResponse<SocialLink>>,
      update: (id, item, token) => ApiService.updateSocialLink(id, item, token) as Promise<ApiResponse<SocialLink>>,
      remove: (id, token) => ApiService.deleteSocialLink(id, token),
    },
  })

  const skills = useCollection<Skill>({
    initial: initial.skills,
    noun: 'skill',
    createBlank: (position) => ({ name: '', level: 80, category: '', displayOrder: position }),
    validate: (item) => (item.name.trim() ? null : 'Give the skill a name.'),
    prepare: (item) => ({ ...item, name: item.name.trim(), category: item.category.trim() || 'Other' }),
    api: {
      create: (item, token) => ApiService.createSkill(item, token) as Promise<ApiResponse<Skill>>,
      update: (id, item, token) => ApiService.updateSkill(id, item, token) as Promise<ApiResponse<Skill>>,
      remove: (id, token) => ApiService.deleteSkill(id, token),
    },
  })

  const experiences = useCollection<Experience>({
    initial: initial.experiences,
    noun: 'experience',
    createBlank: () => ({
      company: '',
      position: '',
      startDate: '',
      endDate: 'Present',
      description: '',
      achievements: [],
      displayOrder: 0,
    }),
    validate: (item) => (item.company.trim() && item.position.trim() ? null : 'Company and position are required.'),
    prepare: (item) => ({ ...item, company: item.company.trim(), position: item.position.trim() }),
    api: {
      create: (item, token) => ApiService.createExperience(item, token) as Promise<ApiResponse<Experience>>,
      update: (id, item, token) => ApiService.updateExperience(id, item, token) as Promise<ApiResponse<Experience>>,
      remove: (id, token) => ApiService.deleteExperience(id, token),
    },
  })

  const projects = useCollection<Project>({
    initial: initial.projects,
    noun: 'project',
    createBlank: () => ({
      title: '',
      description: '',
      image: '',
      technologies: [],
      liveUrl: '',
      githubUrl: '',
      featured: false,
      displayOrder: 0,
    }),
    validate: (item) => {
      if (!item.title.trim()) return 'Give the project a title.'
      for (const [label, value] of [
        ['Image URL', item.image],
        ['Live URL', item.liveUrl],
        ['GitHub URL', item.githubUrl],
      ] as const) {
        if (value.trim() && !safeUrl(value)) return `${label} must be a web address (https://…).`
      }
      return null
    },
    prepare: (item) => ({
      ...item,
      title: item.title.trim(),
      image: safeUrl(item.image),
      liveUrl: safeUrl(item.liveUrl),
      githubUrl: safeUrl(item.githubUrl),
    }),
    api: {
      create: (item, token) => ApiService.createProject(item, token) as Promise<ApiResponse<Project>>,
      update: (id, item, token) => ApiService.updateProject(id, item, token) as Promise<ApiResponse<Project>>,
      remove: (id, token) => ApiService.deleteProject(id, token),
    },
  })

  const dirtyTabs: Record<TabId, boolean> = {
    profile: profileDirty,
    links: links.anyDirty,
    skills: skills.anyDirty,
    experience: experiences.anyDirty,
    projects: projects.anyDirty,
  }
  const anythingDirty = Object.values(dirtyTabs).some(Boolean)

  useEffect(() => {
    if (!anythingDirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [anythingDirty])

  const categories = [...new Set(skills.items.map((skill) => skill.category.trim()).filter(Boolean))]

  const onTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = TABS[(index + step + TABS.length) % TABS.length]
    setTab(next.id)
    document.getElementById(`tab-${next.id}`)?.focus()
  }

  return (
    <AdminPage
      title="Content"
      description="Edit what appears on your public site. Each item is saved on its own; changes go live within seconds."
      width="max-w-4xl"
    >
      <div role="tablist" aria-label="Content sections" className="-mx-5 mb-8 flex gap-1 overflow-x-auto border-b border-line px-5 sm:mx-0 sm:px-0">
        {TABS.map((item, index) => (
          <button
            key={item.id}
            id={`tab-${item.id}`}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
            className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm transition-colors ${
              tab === item.id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {item.label}
            {dirtyTabs[item.id] && (
              <span className="size-1.5 rounded-full bg-accent" aria-label="has unsaved changes" role="img" />
            )}
          </button>
        ))}
      </div>

      {/* ---------------- Profile ---------------- */}
      {tab === 'profile' && (
        <section id="panel-profile" role="tabpanel" aria-labelledby="tab-profile" className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Name" htmlFor="profile-name" required>
              <input id="profile-name" className="input" autoComplete="name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            </Field>
            <Field label="Title" htmlFor="profile-title" required hint="Shown under your name, e.g. Full Stack Developer.">
              <input id="profile-title" className="input" value={profile.title} onChange={(e) => setProfile({ ...profile, title: e.target.value })} />
            </Field>
            <Field label="Email" htmlFor="profile-email" required>
              <input id="profile-email" type="email" inputMode="email" className="input" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
            </Field>
            <Field label="Phone" htmlFor="profile-phone">
              <input id="profile-phone" type="tel" inputMode="tel" className="input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            </Field>
            <Field label="Location" htmlFor="profile-location" className="sm:col-span-2">
              <input id="profile-location" className="input" value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} />
            </Field>
          </div>

          <Field
            label="Bio"
            htmlFor="profile-bio"
            hint="Separate paragraphs with a blank line. The first paragraph is shown larger, and a short version appears at the top of the home page."
          >
            <textarea id="profile-bio" rows={9} className="input" value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
          </Field>

          <div className="flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              Photo and CV are managed on their own pages: <Link href="/admin/upload-avatar" className="link">profile photo</Link>,{' '}
              <Link href="/admin/upload-cv" className="link">CV</Link>. Services and stats live under{' '}
              <Link href="/admin/edit-about" className="link">About</Link>.
            </p>
            <button type="button" onClick={saveProfile} disabled={!profileDirty || savingProfile} className="btn btn-primary">
              {savingProfile ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </section>
      )}

      {/* ---------------- Links ---------------- */}
      {tab === 'links' && (
        <section id="panel-links" role="tabpanel" aria-labelledby="tab-links">
          <SectionHeader
            title="Links"
            description="Profiles people can follow you on. They appear in the contact section."
            onAdd={links.add}
            addLabel="Add link"
          />
          {links.items.length === 0 ? (
            <EmptyState title="No links yet">Add your GitHub, LinkedIn or anywhere else people can find you.</EmptyState>
          ) : (
            <ul className="space-y-4">
              {links.items.map((link) => (
                <li key={link.id} className="card p-4 sm:p-5">
                  <div className="grid gap-4 sm:grid-cols-[12rem_1fr_6rem]">
                    <Field label="Platform" htmlFor={`link-${link.id}-platform`}>
                      <select
                        id={`link-${link.id}-platform`}
                        className="input"
                        value={link.platform}
                        onChange={(e) => links.patch(link.id, { platform: e.target.value, icon: `Fa${e.target.value}` })}
                      >
                        {[...new Set<string>([...SOCIAL_PLATFORMS, link.platform])].map((platform) => (
                          <option key={platform} value={platform}>
                            {platform}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Address" htmlFor={`link-${link.id}-url`} hint="The full web address of your profile.">
                      <input
                        id={`link-${link.id}-url`}
                        type="url"
                        inputMode="url"
                        autoCapitalize="none"
                        placeholder="https://github.com/your-name"
                        className="input"
                        value={link.url}
                        onChange={(e) => links.patch(link.id, { url: e.target.value })}
                      />
                    </Field>
                    <OrderField id={`link-${link.id}-order`} value={link.displayOrder} onChange={(displayOrder) => links.patch(link.id, { displayOrder })} />
                  </div>
                  <div className="mt-4 flex justify-end">
                    <RowActions
                      label={`${link.platform} link`}
                      dirty={links.isDirty(link)}
                      busy={links.isBusy(link.id)}
                      onSave={() => links.save(link)}
                      onDelete={() => links.remove(link)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ---------------- Skills ---------------- */}
      {tab === 'skills' && (
        <section id="panel-skills" role="tabpanel" aria-labelledby="tab-skills">
          <SectionHeader
            title="Skills"
            description="Grouped by category on the site. The level (0–100) is shown as five segments."
            onAdd={skills.add}
            addLabel="Add skill"
          />
          <datalist id="skill-categories">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          {skills.items.length === 0 ? (
            <EmptyState title="No skills yet">Add the technologies and tools you work with.</EmptyState>
          ) : (
            <ul className="space-y-4">
              {skills.items.map((skill) => (
                <li key={skill.id} className="card p-4 sm:p-5">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_5rem]">
                    <Field label="Skill" htmlFor={`skill-${skill.id}-name`}>
                      <input id={`skill-${skill.id}-name`} className="input" value={skill.name} onChange={(e) => skills.patch(skill.id, { name: e.target.value })} />
                    </Field>
                    <Field label="Category" htmlFor={`skill-${skill.id}-category`}>
                      <input
                        id={`skill-${skill.id}-category`}
                        list="skill-categories"
                        placeholder="Frontend, Backend…"
                        className="input"
                        value={skill.category}
                        onChange={(e) => skills.patch(skill.id, { category: e.target.value })}
                      />
                    </Field>
                    <Field label={`Level: ${skill.level}`} htmlFor={`skill-${skill.id}-level`}>
                      <input
                        id={`skill-${skill.id}-level`}
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={skill.level}
                        onChange={(e) => skills.patch(skill.id, { level: parseInt(e.target.value, 10) })}
                        className="block h-11 w-full accent-accent"
                      />
                    </Field>
                    <OrderField id={`skill-${skill.id}-order`} value={skill.displayOrder} onChange={(displayOrder) => skills.patch(skill.id, { displayOrder })} />
                  </div>
                  <div className="mt-4 flex justify-end">
                    <RowActions
                      label={skill.name || 'skill'}
                      dirty={skills.isDirty(skill)}
                      busy={skills.isBusy(skill.id)}
                      onSave={() => skills.save(skill)}
                      onDelete={() => skills.remove(skill)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ---------------- Experience ---------------- */}
      {tab === 'experience' && (
        <section id="panel-experience" role="tabpanel" aria-labelledby="tab-experience">
          <SectionHeader
            title="Experience"
            description="Newest first, with current roles on top. Set Order only if you want to override that."
            onAdd={experiences.add}
            addLabel="Add experience"
          />
          {experiences.items.length === 0 ? (
            <EmptyState title="No experience yet">Add your roles, newest first, with a few concrete achievements.</EmptyState>
          ) : (
            <ul className="space-y-4">
              {experiences.items.map((experience) => (
                <li key={experience.id}>
                  <details className="card group" open={isNewId(experience.id) || undefined}>
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0">
                        <span className="block truncate font-display text-lg text-ink">{experience.position || 'New experience'}</span>
                        <span className="block truncate text-sm text-muted">{experience.company || 'Company'}</span>
                      </span>
                      {experiences.isDirty(experience) && <span className="eyebrow shrink-0 text-accent">Unsaved</span>}
                    </summary>
                    <div className="space-y-5 border-t border-line p-4 sm:p-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Position" htmlFor={`exp-${experience.id}-position`} required>
                          <input id={`exp-${experience.id}-position`} className="input" value={experience.position} onChange={(e) => experiences.patch(experience.id, { position: e.target.value })} />
                        </Field>
                        <Field label="Company" htmlFor={`exp-${experience.id}-company`} required>
                          <input id={`exp-${experience.id}-company`} className="input" value={experience.company} onChange={(e) => experiences.patch(experience.id, { company: e.target.value })} />
                        </Field>
                        <Field label="Start" htmlFor={`exp-${experience.id}-start`} hint="e.g. 2022-01 or Jan 2022">
                          <input id={`exp-${experience.id}-start`} className="input" value={experience.startDate} onChange={(e) => experiences.patch(experience.id, { startDate: e.target.value })} />
                        </Field>
                        <Field label="End" htmlFor={`exp-${experience.id}-end`} hint="A date, or “Present”">
                          <input id={`exp-${experience.id}-end`} className="input" value={experience.endDate} onChange={(e) => experiences.patch(experience.id, { endDate: e.target.value })} />
                        </Field>
                      </div>
                      <Field label="Summary" htmlFor={`exp-${experience.id}-description`}>
                        <textarea id={`exp-${experience.id}-description`} rows={3} className="input" value={experience.description} onChange={(e) => experiences.patch(experience.id, { description: e.target.value })} />
                      </Field>
                      <Field label="Achievements" htmlFor={`exp-${experience.id}-achievements`} hint="One per line.">
                        <ListInput
                          id={`exp-${experience.id}-achievements`}
                          mode="lines"
                          value={experience.achievements}
                          onChange={(achievements) => experiences.patch(experience.id, { achievements })}
                        />
                      </Field>
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="w-28">
                          <OrderField id={`exp-${experience.id}-order`} value={experience.displayOrder} onChange={(displayOrder) => experiences.patch(experience.id, { displayOrder })} />
                        </div>
                        <RowActions
                          label={experience.position || 'experience'}
                          dirty={experiences.isDirty(experience)}
                          busy={experiences.isBusy(experience.id)}
                          onSave={() => experiences.save(experience)}
                          onDelete={() => experiences.remove(experience)}
                        />
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ---------------- Projects ---------------- */}
      {tab === 'projects' && (
        <section id="panel-projects" role="tabpanel" aria-labelledby="tab-projects">
          <SectionHeader
            title="Projects"
            description="Featured projects are listed first, then by Order."
            onAdd={projects.add}
            addLabel="Add project"
          />
          {projects.items.length === 0 ? (
            <EmptyState title="No projects yet">Add the work you’re proudest of, with a screenshot and links.</EmptyState>
          ) : (
            <ul className="space-y-4">
              {projects.items.map((project) => (
                <li key={project.id}>
                  <details className="card group" open={isNewId(project.id) || undefined}>
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0">
                        <span className="block truncate font-display text-lg text-ink">{project.title || 'New project'}</span>
                        {project.featured && <span className="eyebrow text-accent">Featured</span>}
                      </span>
                      {projects.isDirty(project) && <span className="eyebrow shrink-0 text-accent">Unsaved</span>}
                    </summary>
                    <div className="space-y-5 border-t border-line p-4 sm:p-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Title" htmlFor={`proj-${project.id}-title`} required className="sm:col-span-2">
                          <input id={`proj-${project.id}-title`} className="input" value={project.title} onChange={(e) => projects.patch(project.id, { title: e.target.value })} />
                        </Field>
                        <Field label="Live site" htmlFor={`proj-${project.id}-live`}>
                          <input id={`proj-${project.id}-live`} type="url" inputMode="url" autoCapitalize="none" placeholder="https://" className="input" value={project.liveUrl} onChange={(e) => projects.patch(project.id, { liveUrl: e.target.value })} />
                        </Field>
                        <Field label="Source code" htmlFor={`proj-${project.id}-github`}>
                          <input id={`proj-${project.id}-github`} type="url" inputMode="url" autoCapitalize="none" placeholder="https://github.com/…" className="input" value={project.githubUrl} onChange={(e) => projects.patch(project.id, { githubUrl: e.target.value })} />
                        </Field>
                        <Field label="Screenshot URL" htmlFor={`proj-${project.id}-image`} hint="A direct link to an image (https://…). Without one, a lettered placeholder is shown." className="sm:col-span-2">
                          <input id={`proj-${project.id}-image`} type="url" inputMode="url" autoCapitalize="none" placeholder="https://" className="input" value={project.image} onChange={(e) => projects.patch(project.id, { image: e.target.value })} />
                        </Field>
                      </div>
                      <Field label="Description" htmlFor={`proj-${project.id}-description`}>
                        <textarea id={`proj-${project.id}-description`} rows={4} className="input" value={project.description} onChange={(e) => projects.patch(project.id, { description: e.target.value })} />
                      </Field>
                      <Field label="Technologies" htmlFor={`proj-${project.id}-tech`} hint="Separated by commas.">
                        <ListInput
                          id={`proj-${project.id}-tech`}
                          mode="comma"
                          placeholder="Next.js, PostgreSQL, Tailwind"
                          value={project.technologies}
                          onChange={(technologies) => projects.patch(project.id, { technologies })}
                        />
                      </Field>
                      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex flex-wrap items-end gap-6">
                          <div className="w-28">
                            <OrderField id={`proj-${project.id}-order`} value={project.displayOrder} onChange={(displayOrder) => projects.patch(project.id, { displayOrder })} />
                          </div>
                          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
                            <input
                              type="checkbox"
                              checked={project.featured}
                              onChange={(e) => projects.patch(project.id, { featured: e.target.checked })}
                              className="size-5 accent-accent"
                            />
                            Featured
                          </label>
                        </div>
                        <RowActions
                          label={project.title || 'project'}
                          dirty={projects.isDirty(project)}
                          busy={projects.isBusy(project.id)}
                          onSave={() => projects.save(project)}
                          onDelete={() => projects.remove(project)}
                        />
                      </div>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </AdminPage>
  )
}

// ---------------------------------------------------------------------------
// Page: load, then hand over to the editor
// ---------------------------------------------------------------------------

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: PortfolioData }

export default function AdminEditPage() {
  const router = useRouter()
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    ApiService.getPortfolioData().then((response) => {
      if (cancelled) return
      if (response.success && response.data) {
        setState({ status: 'ready', data: response.data })
      } else if (response.status === 401) {
        clearSession()
        router.replace('/login')
      } else {
        setState({ status: 'error', message: describeError(response) })
      }
    })
    return () => {
      cancelled = true
    }
  }, [attempt, router])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  if (state.status === 'loading') return <LoadingBlock label="Loading your content…" />

  if (state.status === 'error') {
    return (
      <AdminPage title="Content" width="max-w-4xl">
        <Notice kind="error" title="Couldn’t load your content">
          {state.message}
        </Notice>
        <button type="button" onClick={retry} className="btn btn-primary mt-6">
          Try again
        </button>
      </AdminPage>
    )
  }

  return <Editor initial={state.data} />
}
