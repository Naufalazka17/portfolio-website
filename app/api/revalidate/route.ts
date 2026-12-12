import { revalidatePath, revalidateTag } from 'next/cache'
import { NextResponse } from 'next/server'
import { API_BASE } from '@/lib/config'
import { PORTFOLIO_TAG } from '@/lib/portfolio'

/**
 * Called by the admin dashboard after a successful edit so the public pages rebuild right away
 * instead of waiting for the revalidation window. The caller's token is checked against the
 * backend, so only a logged-in admin can trigger it.
 */
export async function POST(request: Request) {
  const authorization = request.headers.get('authorization') || ''
  if (!authorization.startsWith('Bearer ')) {
    return NextResponse.json({ revalidated: false, message: 'Authentication required' }, { status: 401 })
  }

  try {
    const verification = await fetch(`${API_BASE}/auth/verify`, {
      headers: { Authorization: authorization },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    })
    if (!verification.ok) {
      return NextResponse.json({ revalidated: false, message: 'Invalid token' }, { status: 401 })
    }
  } catch {
    return NextResponse.json({ revalidated: false, message: 'Could not verify token' }, { status: 502 })
  }

  revalidateTag(PORTFOLIO_TAG, { expire: 0 })
  revalidatePath('/', 'layout')
  return NextResponse.json({ revalidated: true })
}
