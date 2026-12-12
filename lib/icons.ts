// Icon registries. Icons are stored in the database as plain strings ("FaCode"), so the UI
// needs a lookup table. Only the icons listed here are bundled.

import type { IconType } from 'react-icons'
import {
  FaBehance,
  FaBriefcase,
  FaChartLine,
  FaCloud,
  FaCode,
  FaDatabase,
  FaDiscord,
  FaDribbble,
  FaEnvelope,
  FaFacebook,
  FaFolder,
  FaGithub,
  FaGlobe,
  FaInstagram,
  FaLayerGroup,
  FaLink,
  FaLinkedin,
  FaMedium,
  FaMobileAlt,
  FaPaintBrush,
  FaRocket,
  FaServer,
  FaShieldAlt,
  FaTelegram,
  FaTiktok,
  FaUsers,
  FaWhatsapp,
  FaYoutube,
} from 'react-icons/fa'
import { FaXTwitter } from 'react-icons/fa6'

// ---------------------------------------------------------------------------
// "What I do" service icons
// ---------------------------------------------------------------------------

export const SERVICE_ICONS: Record<string, IconType> = {
  FaCode,
  FaMobileAlt,
  FaRocket,
  FaBriefcase,
  FaFolder,
  FaUsers,
  FaLink,
  FaServer,
  FaDatabase,
  FaPaintBrush,
  FaCloud,
  FaShieldAlt,
  FaChartLine,
  FaLayerGroup,
}

export const SERVICE_ICON_OPTIONS: { value: string; label: string }[] = [
  { value: 'FaCode', label: 'Code' },
  { value: 'FaMobileAlt', label: 'Mobile' },
  { value: 'FaServer', label: 'Server' },
  { value: 'FaDatabase', label: 'Database' },
  { value: 'FaPaintBrush', label: 'Design' },
  { value: 'FaCloud', label: 'Cloud' },
  { value: 'FaShieldAlt', label: 'Security' },
  { value: 'FaChartLine', label: 'Analytics' },
  { value: 'FaLayerGroup', label: 'Layers' },
  { value: 'FaRocket', label: 'Rocket' },
  { value: 'FaBriefcase', label: 'Briefcase' },
  { value: 'FaFolder', label: 'Folder' },
  { value: 'FaUsers', label: 'Team' },
  { value: 'FaLink', label: 'Link' },
]

export function getServiceIcon(name: string): IconType {
  return SERVICE_ICONS[name] || FaCode
}

// ---------------------------------------------------------------------------
// Social platforms
// ---------------------------------------------------------------------------

const SOCIAL_BY_PLATFORM: Record<string, IconType> = {
  linkedin: FaLinkedin,
  github: FaGithub,
  twitter: FaXTwitter,
  x: FaXTwitter,
  instagram: FaInstagram,
  facebook: FaFacebook,
  youtube: FaYoutube,
  website: FaGlobe,
  web: FaGlobe,
  portfolio: FaGlobe,
  whatsapp: FaWhatsapp,
  telegram: FaTelegram,
  tiktok: FaTiktok,
  medium: FaMedium,
  dribbble: FaDribbble,
  behance: FaBehance,
  discord: FaDiscord,
  email: FaEnvelope,
}

/** Platform names offered in the admin editor. */
export const SOCIAL_PLATFORMS = [
  'LinkedIn',
  'GitHub',
  'Twitter',
  'Instagram',
  'Facebook',
  'YouTube',
  'WhatsApp',
  'Telegram',
  'TikTok',
  'Medium',
  'Dribbble',
  'Behance',
  'Discord',
  'Website',
] as const

/**
 * Resolves by platform name first (so "YouTube" works even though the stored icon string
 * "FaYouTube" does not exist), then by icon name, then falls back to a generic link icon.
 */
export function getSocialIcon(platform: string, icon?: string): IconType {
  const byPlatform = SOCIAL_BY_PLATFORM[platform.trim().toLowerCase()]
  if (byPlatform) return byPlatform

  const byIcon = SOCIAL_BY_PLATFORM[(icon || '').replace(/^Fa/i, '').toLowerCase()]
  return byIcon || FaLink
}
