import type { Metadata, Viewport } from 'next'
import { Fraunces, Hanken_Grotesk, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ThemeProvider from '@/components/ThemeProvider'
import Snowfall from '@/components/Snowfall'
import { SITE_URL } from '@/lib/config'
import { getPortfolio } from '@/lib/portfolio'
import { getAvailableSections } from '@/lib/sections'
import { shortText } from '@/lib/text'

// Must be a literal for Next to read it. Keep in sync with REVALIDATE_SECONDS in lib/portfolio.ts.
export const revalidate = 60

const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap', axes: ['opsz'] })
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken', display: 'swap' })
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains', display: 'swap' })

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getPortfolio()
  const title = profile.title ? `${profile.name} — ${profile.title}` : profile.name
  const description = profile.bio
    ? shortText(profile.bio, 160)
    : `Portfolio of ${profile.name}${profile.title ? `, ${profile.title}` : ''}.`

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s — ${profile.name}` },
    description,
    authors: [{ name: profile.name }],
    alternates: { canonical: '/' },
    openGraph: { type: 'website', siteName: profile.name, title, description, url: '/' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f0f4f8' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0f1a' },
  ],
}

// Runs before first paint so the saved (or system) theme never flashes the wrong colours.
// Default to dark mode for the Snow Night theme; respects user's saved choice and OS preference.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':true;if(d)document.documentElement.classList.add('dark')}catch(e){document.documentElement.classList.add('dark')}})()`

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const data = await getPortfolio()
  const sections = getAvailableSections(data)

  return (
    <html lang="en" suppressHydrationWarning className={`${fraunces.variable} ${hanken.variable} ${jetbrains.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <noscript>
          <style>{`.reveal{opacity:1;transform:none}`}</style>
        </noscript>
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 bg-ink px-4 py-3 text-sm text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <ThemeProvider>
          <Navbar name={data.profile.name} sections={sections} />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer profile={data.profile} sections={sections} />
        </ThemeProvider>
        <Snowfall />
      </body>
    </html>
  )
}
