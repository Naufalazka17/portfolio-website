// Browser-side API client (login, admin dashboard, contact form).
// The public pages load data on the server through lib/portfolio.ts instead.

import { API_BASE } from '@/lib/config'
import {
  normalizeAsset,
  normalizeExperience,
  normalizeMessage,
  normalizePortfolio,
  normalizeProject,
  normalizeService,
  normalizeSkill,
  normalizeSocialLink,
  normalizeStat,
} from '@/lib/normalize'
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

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ApiResponse<T = unknown> {
  success: boolean
  data: T | null
  message: string
  /** Validation errors come back as [{ field, message }]; anything else is a string. */
  error: unknown
  /** HTTP status, or 0 when the request never completed (offline, timeout, CORS). */
  status: number
  pagination?: Pagination
}

const REQUEST_TIMEOUT_MS = 25_000

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

function failure<T>(message: string, status = 0, error: unknown = message): ApiResponse<T> {
  return { success: false, data: null, message, error, status }
}

/** Turns the API's validation error array into one readable sentence. */
export function describeError(response: ApiResponse<unknown>): string {
  if (Array.isArray(response.error) && response.error.length > 0) {
    const first = response.error[0] as { field?: string; message?: string }
    if (first?.message) return first.field ? `${first.field}: ${first.message}` : first.message
  }
  return response.message || 'Something went wrong'
}

/** Asks the Next server to rebuild public pages so admin edits show up immediately. */
function refreshPublicPages(token: string | null) {
  if (!token || typeof window === 'undefined') return
  fetch('/api/revalidate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    keepalive: true,
  }).catch(() => {
    /* best effort: pages also refresh on their own within a minute */
  })
}

async function send<T>(
  endpoint: string,
  method: Method,
  body: BodyInit | null,
  headers: Record<string, string>,
  token: string | null
): Promise<ApiResponse<T>> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method,
      headers: { Accept: 'application/json', ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body,
      signal: controller.signal,
      cache: 'no-store',
    })

    let json: Partial<ApiResponse<T>> | null = null
    try {
      json = await response.json()
    } catch {
      json = null
    }

    const result: ApiResponse<T> = {
      success: Boolean(response.ok && json?.success),
      data: (json?.data ?? null) as T | null,
      message: json?.message || (response.ok ? 'OK' : `Request failed (${response.status})`),
      error: json?.error ?? null,
      status: response.status,
      pagination: json?.pagination,
    }

    if (result.success && method !== 'GET' && endpoint.startsWith('/portfolio')) {
      refreshPublicPages(token)
    }
    return result
  } catch (error) {
    const aborted = (error as Error)?.name === 'AbortError'
    return failure<T>(
      aborted ? 'The server took too long to respond. Please try again.' : 'Could not reach the server. Check your connection and try again.'
    )
  } finally {
    clearTimeout(timer)
  }
}

const json = (data: unknown) => JSON.stringify(data)

// --- request payloads: normalized (camelCase) objects in, what the API expects out ---

const profilePayload = (p: Partial<Profile>) => ({
  name: p.name,
  title: p.title,
  email: p.email,
  phone: p.phone,
  location: p.location,
  bio: p.bio,
  resumeUrl: p.resumeUrl,
})

const socialLinkPayload = (l: Partial<SocialLink>) => ({
  platform: l.platform,
  url: l.url,
  icon: l.icon,
  displayOrder: l.displayOrder,
})

const skillPayload = (s: Partial<Skill>) => ({
  name: s.name,
  level: s.level,
  category: s.category,
  displayOrder: s.displayOrder,
})

const experiencePayload = (e: Partial<Experience>) => ({
  company: e.company,
  position: e.position,
  startDate: e.startDate,
  endDate: e.endDate,
  description: e.description,
  achievements: e.achievements,
  displayOrder: e.displayOrder,
})

const projectPayload = (p: Partial<Project>) => ({
  title: p.title,
  description: p.description,
  image: p.image,
  technologies: p.technologies,
  liveUrl: p.liveUrl,
  githubUrl: p.githubUrl,
  featured: p.featured,
  displayOrder: p.displayOrder,
})

// services and stats are validated under the snake_case name on the API
const servicePayload = (s: Partial<Service>) => ({
  title: s.title,
  description: s.description,
  icon: s.icon,
  display_order: s.displayOrder,
})

const statPayload = (s: Partial<Stat>) => ({
  value: s.value,
  label: s.label,
  display_order: s.displayOrder,
})

function mapResponse<A, B>(response: ApiResponse<A>, map: (data: A) => B): ApiResponse<B> {
  return { ...response, data: response.data === null ? null : map(response.data) }
}

class ApiService {
  // ---- low level -----------------------------------------------------------

  static request<T = unknown>(endpoint: string, method: Method = 'GET', data: unknown = null, token: string | null = null) {
    const hasBody = data !== null && data !== undefined && method !== 'GET'
    return send<T>(endpoint, method, hasBody ? json(data) : null, hasBody ? { 'Content-Type': 'application/json' } : {}, token)
  }

  static get<T = unknown>(endpoint: string, token: string | null = null) {
    return this.request<T>(endpoint, 'GET', null, token)
  }
  static post<T = unknown>(endpoint: string, data: unknown, token: string | null = null) {
    return this.request<T>(endpoint, 'POST', data, token)
  }
  static put<T = unknown>(endpoint: string, data: unknown, token: string | null = null) {
    return this.request<T>(endpoint, 'PUT', data, token)
  }
  static delete<T = unknown>(endpoint: string, token: string | null = null) {
    return this.request<T>(endpoint, 'DELETE', null, token)
  }

  /** multipart upload. Never set Content-Type: the browser adds the boundary. */
  static uploadFile<T = unknown>(endpoint: string, formData: FormData, token: string | null = null) {
    return send<T>(endpoint, 'POST', formData, {}, token)
  }

  // ---- auth ----------------------------------------------------------------

  static login(username: string, password: string) {
    return this.post<{ token: string; user: { id: number; username: string; email: string | null } }>('/auth/login', {
      username,
      password,
    })
  }
  static verifyToken(token: string) {
    return this.get('/auth/verify', token)
  }
  static logout(token: string) {
    return this.post('/auth/logout', {}, token)
  }

  // ---- portfolio -----------------------------------------------------------

  /** Everything, normalized. Used by the admin editors. */
  static async getPortfolioData(): Promise<ApiResponse<PortfolioData>> {
    return mapResponse(await this.get('/portfolio'), normalizePortfolio)
  }

  static updateProfile(data: Partial<Profile>, token: string) {
    return this.put('/portfolio/profile', profilePayload(data), token)
  }

  // social links
  static async createSocialLink(data: Partial<SocialLink>, token: string) {
    return mapResponse(await this.post('/portfolio/social-links', socialLinkPayload(data), token), normalizeSocialLink)
  }
  static async updateSocialLink(id: string, data: Partial<SocialLink>, token: string) {
    return mapResponse(await this.put(`/portfolio/social-links/${id}`, socialLinkPayload(data), token), normalizeSocialLink)
  }
  static deleteSocialLink(id: string, token: string) {
    return this.delete(`/portfolio/social-links/${id}`, token)
  }

  // skills
  static async createSkill(data: Partial<Skill>, token: string) {
    return mapResponse(await this.post('/portfolio/skills', skillPayload(data), token), normalizeSkill)
  }
  static async updateSkill(id: string, data: Partial<Skill>, token: string) {
    return mapResponse(await this.put(`/portfolio/skills/${id}`, skillPayload(data), token), normalizeSkill)
  }
  static deleteSkill(id: string, token: string) {
    return this.delete(`/portfolio/skills/${id}`, token)
  }

  // experiences
  static async createExperience(data: Partial<Experience>, token: string) {
    return mapResponse(await this.post('/portfolio/experiences', experiencePayload(data), token), normalizeExperience)
  }
  static async updateExperience(id: string, data: Partial<Experience>, token: string) {
    return mapResponse(await this.put(`/portfolio/experiences/${id}`, experiencePayload(data), token), normalizeExperience)
  }
  static deleteExperience(id: string, token: string) {
    return this.delete(`/portfolio/experiences/${id}`, token)
  }

  // projects
  static async createProject(data: Partial<Project>, token: string) {
    return mapResponse(await this.post('/portfolio/projects', projectPayload(data), token), normalizeProject)
  }
  static async updateProject(id: string, data: Partial<Project>, token: string) {
    return mapResponse(await this.put(`/portfolio/projects/${id}`, projectPayload(data), token), normalizeProject)
  }
  static deleteProject(id: string, token: string) {
    return this.delete(`/portfolio/projects/${id}`, token)
  }

  // services ("What I do")
  static async getServices() {
    const response = await this.get<unknown[]>('/portfolio/services')
    return mapResponse(response, (rows) => rows.map(normalizeService))
  }
  static async createService(data: Partial<Service>, token: string) {
    return mapResponse(await this.post('/portfolio/services', servicePayload(data), token), normalizeService)
  }
  static async updateService(id: string, data: Partial<Service>, token: string) {
    return mapResponse(await this.put(`/portfolio/services/${id}`, servicePayload(data), token), normalizeService)
  }
  static deleteService(id: string, token: string) {
    return this.delete(`/portfolio/services/${id}`, token)
  }

  // stats
  static async getStats() {
    const response = await this.get<unknown[]>('/portfolio/stats')
    return mapResponse(response, (rows) => rows.map(normalizeStat))
  }
  static async createStat(data: Partial<Stat>, token: string) {
    return mapResponse(await this.post('/portfolio/stats', statPayload(data), token), normalizeStat)
  }
  static async updateStat(id: string, data: Partial<Stat>, token: string) {
    return mapResponse(await this.put(`/portfolio/stats/${id}`, statPayload(data), token), normalizeStat)
  }
  static deleteStat(id: string, token: string) {
    return this.delete(`/portfolio/stats/${id}`, token)
  }

  // ---- avatar & CV ---------------------------------------------------------
  // All of these return AssetMeta | null in `data`; `url` is absolute and usable in <img>/<a>.

  static async getAvatar(): Promise<ApiResponse<AssetMeta>> {
    const response = await this.get('/portfolio/avatar')
    return { ...response, data: normalizeAsset(response.data) }
  }
  static async uploadAvatar(formData: FormData, token: string): Promise<ApiResponse<AssetMeta>> {
    const response = await this.uploadFile('/portfolio/avatar/upload', formData, token)
    return { ...response, data: normalizeAsset(response.data) }
  }
  static deleteAvatar(token: string) {
    return this.delete('/portfolio/avatar', token)
  }

  static async getCV(): Promise<ApiResponse<AssetMeta>> {
    const response = await this.get('/portfolio/cv')
    return { ...response, data: normalizeAsset(response.data) }
  }
  static async uploadCV(formData: FormData, token: string): Promise<ApiResponse<AssetMeta>> {
    const response = await this.uploadFile('/portfolio/cv/upload', formData, token)
    return { ...response, data: normalizeAsset(response.data) }
  }
  static deleteCV(token: string) {
    return this.delete('/portfolio/cv', token)
  }

  // ---- messages ------------------------------------------------------------

  /** Public contact form. `website` is the honeypot field and must stay empty for real visitors. */
  static createMessage(data: { name: string; email: string; phone?: string; subject: string; message: string; website?: string }) {
    return this.post('/messages', data)
  }

  static async getMessages(token: string, page = 1, limit = 10, isRead?: boolean): Promise<ApiResponse<ContactMessage[]>> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) })
    if (isRead !== undefined) query.set('isRead', String(isRead))
    const response = await this.get<unknown[]>(`/messages?${query.toString()}`, token)
    return mapResponse(response, (rows) => rows.map(normalizeMessage))
  }

  static async getUnreadCount(token: string): Promise<ApiResponse<{ count: number }>> {
    return this.get<{ count: number }>('/messages/unread-count', token)
  }

  static async markAsRead(id: string, token: string) {
    return mapResponse(await this.put(`/messages/${id}/read`, null, token), normalizeMessage)
  }

  static deleteMessage(id: string, token: string) {
    return this.delete(`/messages/${id}`, token)
  }

  /** `data.emailSent` is false when the server has no mail configured (the reply is only recorded). */
  static replyToMessage(id: string, replyText: string, token: string) {
    return this.post<{ emailSent: boolean }>(`/messages/${id}/reply`, { replyText }, token)
  }
}

export default ApiService
