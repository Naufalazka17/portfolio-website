// Server-side data loading for the public site.

import { cache } from 'react'
import { API_BASE } from '@/lib/config'
import { EMPTY_PORTFOLIO, normalizePortfolio } from '@/lib/normalize'
import type { PortfolioData } from '@/types'

/** How long a rendered page may be served before it is rebuilt (seconds). */
export const REVALIDATE_SECONDS = 60

export const PORTFOLIO_TAG = 'portfolio'

/**
 * Fetches and normalizes the portfolio. Wrapped in React `cache` so the layout, the page
 * and generateMetadata share a single request per render.
 *
 * Falls back safely to EMPTY_PORTFOLIO if the backend is unreachable or returns an error,
 * preventing a complete 500 crash of RootLayout and allowing graceful degradation.
 */
export const getPortfolio = cache(async (): Promise<PortfolioData> => {
  try {
    const response = await fetch(`${API_BASE}/portfolio`, {
      next: { revalidate: REVALIDATE_SECONDS, tags: [PORTFOLIO_TAG] },
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`Portfolio API responded with ${response.status}`)

    const body = await response.json()
    if (!body?.success || !body.data) throw new Error('Portfolio API returned no data')

    return normalizePortfolio(body.data)
  } catch (error) {
    console.warn('Portfolio API unreachable or returned error, using safe fallback:', (error as Error).message)
    return EMPTY_PORTFOLIO
  }
})
