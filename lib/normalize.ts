// The API returns raw Postgres rows (snake_case, numeric ids, nullable columns).
// Everything here converts them into the camelCase, null-free shapes in types/index.ts
// so components never have to guess.

import { assetUrl } from '@/lib/config'
import type {
  AssetMeta,
  ContactMessage,
  Experience,
  PortfolioData,
  Profile,
  Project,
  Service,
  Skill,
  SocialLink,
  Stat,
} from '@/types'

type Raw = Record<string, unknown>

const asRecord = (value: unknown): Raw => (value && typeof value === 'object' ? (value as Raw) : {})
const asArray = (value: unknown): Raw[] => (Array.isArray(value) ? value.map(asRecord) : [])

const str = (value: unknown, fallback = ''): string => {
  if (value === null || value === undefined) return fallback
  return typeof value === 'string' ? value : String(value)
}

const num = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === 'number' ? value : parseInt(String(value), 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

const strList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => str(item).trim()).filter(Boolean) : []

/** Reads the first key that is present, so both `live_url` and `liveUrl` work. */
const pick = (raw: Raw, ...keys: string[]): unknown => {
  for (const key of keys) {
    if (raw[key] !== undefined && raw[key] !== null) return raw[key]
  }
  return undefined
}

export const EMPTY_PROFILE: Profile = {
  name: 'Naufal Azka',
  title: 'Full Stack Developer',
  email: '',
  phone: '',
  location: '',
  bio: '',
  avatar: '',
  resumeUrl: '',
}

export const EMPTY_PORTFOLIO: PortfolioData = {
  profile: EMPTY_PROFILE,
  socialLinks: [],
  skills: [],
  experiences: [],
  projects: [],
  services: [],
  stats: [],
  avatar: null,
  cv: null,
}

export function normalizeAsset(value: unknown): AssetMeta | null {
  const raw = asRecord(value)
  const url = str(raw.url)
  if (!url) return null
  return {
    id: str(raw.id),
    name: str(raw.name, 'file'),
    url: assetUrl(url),
    size: num(raw.size),
    mimeType: str(pick(raw, 'mime_type', 'mimeType')),
    uploadedAt: str(pick(raw, 'uploaded_at', 'uploadedAt', 'created_at')),
  }
}

export function normalizeProfile(value: unknown): Profile {
  const raw = asRecord(value)
  if (Object.keys(raw).length === 0) return { ...EMPTY_PROFILE }
  return {
    id: raw.id !== undefined ? str(raw.id) : undefined,
    name: str(raw.name, EMPTY_PROFILE.name),
    title: str(raw.title),
    email: str(raw.email),
    phone: str(raw.phone),
    location: str(raw.location),
    bio: str(raw.bio),
    avatar: str(raw.avatar),
    resumeUrl: str(pick(raw, 'resume_url', 'resumeUrl')),
  }
}

export function normalizeSocialLink(value: unknown): SocialLink {
  const raw = asRecord(value)
  return {
    id: str(raw.id),
    platform: str(raw.platform),
    url: str(raw.url),
    icon: str(raw.icon),
    displayOrder: num(pick(raw, 'display_order', 'displayOrder')),
  }
}

export function normalizeSkill(value: unknown): Skill {
  const raw = asRecord(value)
  return {
    id: str(raw.id),
    name: str(raw.name),
    level: Math.min(100, Math.max(0, num(raw.level))),
    category: str(raw.category).trim() || 'Other',
    displayOrder: num(pick(raw, 'display_order', 'displayOrder')),
  }
}

export function normalizeExperience(value: unknown): Experience {
  const raw = asRecord(value)
  return {
    id: str(raw.id),
    company: str(raw.company),
    position: str(raw.position),
    startDate: str(pick(raw, 'start_date', 'startDate')),
    endDate: str(pick(raw, 'end_date', 'endDate')),
    description: str(raw.description),
    achievements: strList(raw.achievements),
    displayOrder: num(pick(raw, 'display_order', 'displayOrder')),
  }
}

export function normalizeProject(value: unknown): Project {
  const raw = asRecord(value)
  return {
    id: str(raw.id),
    title: str(raw.title),
    description: str(raw.description),
    image: str(raw.image),
    technologies: strList(raw.technologies),
    liveUrl: str(pick(raw, 'live_url', 'liveUrl')),
    githubUrl: str(pick(raw, 'github_url', 'githubUrl')),
    featured: Boolean(raw.featured),
    displayOrder: num(pick(raw, 'display_order', 'displayOrder')),
  }
}

export function normalizeService(value: unknown): Service {
  const raw = asRecord(value)
  return {
    id: str(raw.id),
    title: str(raw.title),
    description: str(raw.description),
    icon: str(raw.icon, 'FaCode'),
    displayOrder: num(pick(raw, 'display_order', 'displayOrder')),
  }
}

export function normalizeStat(value: unknown): Stat {
  const raw = asRecord(value)
  return {
    id: str(raw.id),
    value: str(raw.value),
    label: str(raw.label),
    displayOrder: num(pick(raw, 'display_order', 'displayOrder')),
  }
}

export function normalizeMessage(value: unknown): ContactMessage {
  const raw = asRecord(value)
  return {
    id: str(raw.id),
    name: str(raw.name),
    email: str(raw.email),
    phone: str(raw.phone),
    subject: str(raw.subject),
    message: str(raw.message),
    createdAt: str(pick(raw, 'created_at', 'createdAt')),
    isRead: Boolean(pick(raw, 'is_read', 'isRead')),
    replied: Boolean(raw.replied),
  }
}

// ---------------------------------------------------------------------------
// Dates. Experience dates are free text ("2022-01", "Jan 2022", "Present").
// ---------------------------------------------------------------------------

const PRESENT = /^(present|now|current|sekarang|saat ini|sampai sekarang)$/i

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2022-01" -> "Jan 2022". Anything else is shown as typed. */
export function formatMonthYear(value: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value.trim())
  if (!match) return value.trim()
  return `${MONTHS[Number(match[2]) - 1]} ${match[1]}`
}

function toTime(value: string): number {
  const trimmed = value.trim()
  if (!trimmed) return Number.NaN
  if (PRESENT.test(trimmed)) return Number.POSITIVE_INFINITY
  return Date.parse(/^\d{4}-\d{2}$/.test(trimmed) ? `${trimmed}-01` : trimmed)
}

export function isPresent(value: string): boolean {
  return PRESENT.test(value.trim())
}

/** Admin-set order wins; otherwise newest first, with ongoing roles on top. */
function sortExperiences(items: Experience[]): Experience[] {
  // Unparseable dates sink to the bottom instead of poisoning the comparison with NaN.
  const key = (value: string) => {
    const time = toTime(value)
    return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time
  }
  return [...items].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder
    const endA = key(a.endDate)
    const endB = key(b.endDate)
    if (endA !== endB) return endB > endA ? 1 : -1
    const startA = key(a.startDate)
    const startB = key(b.startDate)
    if (startA !== startB) return startB > startA ? 1 : -1
    return 0
  })
}

export function normalizePortfolio(value: unknown): PortfolioData {
  const raw = asRecord(value)
  return {
    profile: normalizeProfile(raw.profile),
    socialLinks: asArray(raw.socialLinks ?? raw.social_links).map(normalizeSocialLink).filter((l) => l.url),
    skills: asArray(raw.skills).map(normalizeSkill).filter((s) => s.name),
    experiences: sortExperiences(asArray(raw.experiences).map(normalizeExperience)),
    projects: asArray(raw.projects).map(normalizeProject).filter((p) => p.title),
    services: asArray(raw.services).map(normalizeService).filter((s) => s.title),
    stats: asArray(raw.stats).map(normalizeStat).filter((s) => s.value || s.label),
    avatar: normalizeAsset(raw.avatar),
    cv: normalizeAsset(raw.cv),
  }
}
