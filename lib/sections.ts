import type { PortfolioData } from '@/types'

export type SectionId = 'about' | 'skills' | 'experience' | 'projects'

/**
 * Which sections of the home page have anything to show. Empty sections are hidden entirely
 * (no "nothing here yet" placeholders for visitors) and their nav links disappear with them.
 */
export function getAvailableSections(data: PortfolioData): SectionId[] {
  const { profile, services, skills, experiences, projects } = data
  const sections: SectionId[] = []

  if (profile.bio || services.length > 0 || profile.email || profile.phone || profile.location) sections.push('about')
  if (skills.length > 0) sections.push('skills')
  if (experiences.length > 0) sections.push('experience')
  if (projects.length > 0) sections.push('projects')

  return sections
}
