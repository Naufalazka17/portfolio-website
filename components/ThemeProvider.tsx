'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

type Theme = 'light' | 'dark'

interface ThemeContextType {
  theme: Theme
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function useTheme() {
  const context = useContext(ThemeContext)
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}

/**
 * The correct class is applied to <html> by an inline script in layout.tsx before first paint
 * (so there is no flash). This provider only mirrors that class into React state and handles
 * toggling, persistence and live changes of the OS preference.
 */
export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Default to dark (Snow Night theme); the inline script in layout.tsx sets the class before paint.
  const [theme, setTheme] = useState<Theme>('dark')

  useEffect(() => {
    const root = document.documentElement
    const sync = () => setTheme(root.classList.contains('dark') ? 'dark' : 'light')
    sync()

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onSystemChange = (event: MediaQueryListEvent) => {
      let hasSavedChoice = false
      try {
        hasSavedChoice = Boolean(localStorage.getItem('theme'))
      } catch {
        /* storage blocked: follow the system */
      }
      if (hasSavedChoice) return
      root.classList.toggle('dark', event.matches)
      sync()
    }

    media.addEventListener('change', onSystemChange)
    return () => media.removeEventListener('change', onSystemChange)
  }, [])

  const toggleTheme = useCallback(() => {
    const root = document.documentElement
    const next: Theme = root.classList.contains('dark') ? 'light' : 'dark'
    root.classList.toggle('dark', next === 'dark')
    setTheme(next)
    try {
      localStorage.setItem('theme', next)
    } catch {
      /* storage blocked: the choice lasts for this page view only */
    }
  }, [])

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
