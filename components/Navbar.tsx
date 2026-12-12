'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { FaBars, FaMoon, FaSun, FaXmark } from 'react-icons/fa6'
import { useTheme } from '@/components/ThemeProvider'
import ApiService from '@/services/api'
import { clearSession, getToken, subscribeToAuth } from '@/lib/auth'
import type { SectionId } from '@/lib/sections'

const LABELS: Record<SectionId, string> = {
  about: 'About',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
}

// The session lives in localStorage; this lets React read it without a setState-in-effect dance.
// Also track custom auth events for immediate tab sync (storage events only fire cross-tab).
const subscribeToAuthAndStorage = (callback: () => void) => {
  const handler = () => callback()
  window.addEventListener('storage', handler)
  window.addEventListener('admin-auth-changed', handler)
  return () => {
    window.removeEventListener('storage', handler)
    window.removeEventListener('admin-auth-changed', handler)
  }
}

export default function Navbar({ name, sections }: { name: string; sections: SectionId[] }) {
  const pathname = usePathname()
  const router = useRouter()
  const { toggleTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('')
  const [, refresh] = useState(0)

  const isAdmin = useSyncExternalStore(subscribeToAuthAndStorage, () => Boolean(getToken()), () => false)

  const sectionKey = sections.join(',')

  // Highlight the link of the section currently crossing the middle of the viewport.
  useEffect(() => {
    if (pathname !== '/') return
    const ids = sectionKey ? sectionKey.split(',') : []
    const elements = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null)
    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return

    const inBand = new Map<string, boolean>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) inBand.set(entry.target.id, entry.isIntersecting)
        setActiveSection(ids.find((id) => inBand.get(id)) ?? '')
      },
      { rootMargin: '-35% 0px -55% 0px' }
    )
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [pathname, sectionKey])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const handleLogout = async () => {
    const token = getToken()
    setMenuOpen(false)
    if (token) await ApiService.logout(token)
    clearSession()
    refresh((n) => n + 1)
    router.push('/')
  }

  const items = [
    ...sections.map((id) => ({ id, label: LABELS[id], href: `/#${id}` })),
    { id: 'contact', label: 'Contact', href: '/contact' },
  ]

  const isActive = (id: string) => (id === 'contact' ? pathname === '/contact' : pathname === '/' && activeSection === id)

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-sm supports-[backdrop-filter]:bg-paper/80">
      <div className="container-page flex h-14 items-center justify-between gap-4">
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="min-w-0 truncate font-display text-xl leading-none text-ink"
          aria-label={`${name}, home`}
        >
          {name}
          <span className="text-accent" aria-hidden>
            .
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={isActive(item.id) ? 'true' : undefined}
              className={`relative px-3 py-2 text-sm transition-colors after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-left after:bg-accent after:transition-transform ${
                isActive(item.id)
                  ? 'text-ink after:scale-x-100'
                  : 'text-muted after:scale-x-0 hover:text-ink hover:after:scale-x-100'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          {isAdmin && (
            <div className="mr-2 hidden items-center gap-2 lg:flex">
              <Link href="/admin" className="btn btn-secondary btn-sm">
                Dashboard
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-ghost btn-sm">
                Log out
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="grid size-11 place-items-center text-muted transition-colors hover:text-ink"
            aria-label="Toggle dark mode"
          >
            <FaMoon aria-hidden className="size-4 dark:hidden" />
            <FaSun aria-hidden className="hidden size-4 dark:block" />
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="grid size-11 place-items-center text-ink lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <FaXmark aria-hidden className="size-5" /> : <FaBars aria-hidden className="size-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b border-line bg-paper lg:hidden"
        >
          <nav aria-label="Mobile" className="container-page py-2">
            <ul>
              {items.map((item) => (
                <li key={item.id} className="border-b border-line/60 last:border-b-0">
                  <Link
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={isActive(item.id) ? 'true' : undefined}
                    className={`flex min-h-14 items-center justify-between font-display text-2xl ${
                      isActive(item.id) ? 'text-accent' : 'text-ink'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            {isAdmin && (
              <div className="flex gap-2 border-t border-line py-4">
                <Link href="/admin" onClick={() => setMenuOpen(false)} className="btn btn-secondary flex-1">
                  Dashboard
                </Link>
                <button type="button" onClick={handleLogout} className="btn btn-ghost flex-1">
                  Log out
                </button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}
