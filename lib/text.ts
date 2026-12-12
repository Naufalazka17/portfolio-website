// Small pure helpers for turning stored text into display text.

/** Splits on blank lines (or single newlines) and drops empties. */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

/** Shortens to roughly `max` characters, preferring to stop at the end of a sentence. */
export function shortText(text: string, max = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean

  const slice = clean.slice(0, max)
  const lastSentence = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '))
  if (lastSentence > max * 0.5) return slice.slice(0, lastSentence + 1)

  const lastSpace = slice.lastIndexOf(' ')
  return `${slice.slice(0, lastSpace > 0 ? lastSpace : max).trimEnd()}…`
}

export function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** "Naufal Azka" -> { first: "Naufal", last: "Azka" }. Single names have no `last`. */
export function splitName(name: string): { first: string; last: string } {
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length < 2) return { first: name.trim(), last: '' }
  return { first: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] }
}

/**
 * Makes a stored URL safe to put in an href: http(s) only, and bare domains
 * ("github.com/x") get https:// so they don't turn into broken relative links.
 * Returns '' for anything unusable (e.g. javascript: URLs).
 */
export function safeUrl(url: string): string {
  const value = url.trim()
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return ''
  return `https://${value}`
}

/** Digits and a leading + only, for tel: links. */
export function telHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '')
  return cleaned ? `tel:${cleaned}` : ''
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${parseFloat((bytes / Math.pow(1024, index)).toFixed(1))} ${units[index]}`
}
