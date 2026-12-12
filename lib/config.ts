// Single place that knows where the API and the site live.

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '')

export const API_URL = stripTrailingSlash(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000')
export const API_BASE = `${API_URL}/api`

export const SITE_URL = stripTrailingSlash(
  process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000')
)

/** Turns a path returned by the API (e.g. "/api/portfolio/avatar/image?v=3") into an absolute URL. */
export function assetUrl(path?: string | null): string {
  if (!path) return ''
  if (/^(https?:|data:|blob:)/i.test(path)) return path
  return `${API_URL}${path.startsWith('/') ? '' : '/'}${path}`
}
