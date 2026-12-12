import { ImageResponse } from 'next/og'
import { EMPTY_PORTFOLIO } from '@/lib/normalize'
import { getPortfolio } from '@/lib/portfolio'
import { SITE_URL } from '@/lib/config'

export const alt = 'Portfolio preview'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const revalidate = 3600

export default async function OpenGraphImage() {
  // A share card must always render, even if the API is down.
  const { profile } = await getPortfolio().catch(() => EMPTY_PORTFOLIO)
  const host = SITE_URL.replace(/^https?:\/\//, '')

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#f4f0e8',
          color: '#1c1a16',
          padding: '72px 80px',
          borderLeft: '16px solid #b8421a',
        }}
      >
        <div style={{ display: 'flex', fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: '#686254' }}>
          {profile.title || 'Portfolio'}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 132, lineHeight: 1, letterSpacing: -4, fontWeight: 700 }}>
            {profile.name}
          </div>
          {profile.location && (
            <div style={{ display: 'flex', marginTop: 28, fontSize: 36, color: '#686254' }}>{profile.location}</div>
          )}
        </div>

        <div style={{ display: 'flex', fontSize: 28, color: '#b8421a' }}>{host}</div>
      </div>
    ),
    size
  )
}
