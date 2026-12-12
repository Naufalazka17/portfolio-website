import { FaArrowUpRightFromSquare, FaGithub } from 'react-icons/fa6'
import ProjectImage from '@/components/ProjectImage'
import { safeUrl } from '@/lib/text'
import type { PortfolioData } from '@/types'

export default function Projects({ data }: { data: PortfolioData }) {
  return (
    <ul className="grid gap-6 md:grid-cols-2">
      {data.projects.map((project) => {
        const liveUrl = safeUrl(project.liveUrl)
        const githubUrl = safeUrl(project.githubUrl)

        return (
          <li key={project.id} className="group flex min-w-0 flex-col border border-line bg-surface transition-colors hover:border-ink/40">
            <div className="aspect-[16/10] overflow-hidden border-b border-line bg-paper">
              <ProjectImage src={project.image} title={project.title} />
            </div>

            <div className="flex flex-1 flex-col p-5 sm:p-6">
              {project.featured && <p className="eyebrow mb-2 text-accent">Featured</p>}
              <h3 className="font-display text-2xl leading-tight text-ink">{project.title}</h3>

              {project.description && (
                <p className="mt-3 line-clamp-4 leading-relaxed text-muted">{project.description}</p>
              )}

              {project.technologies.length > 0 && (
                <ul aria-label="Technologies" className="mt-4 flex flex-wrap gap-1.5">
                  {project.technologies.map((tech) => (
                    <li key={tech} className="border border-line px-2 py-1 font-mono text-xs text-muted">
                      {tech}
                    </li>
                  ))}
                </ul>
              )}

              {(liveUrl || githubUrl) && (
                <div className="mt-auto flex flex-wrap gap-x-6 pt-5">
                  {liveUrl && (
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink hover:text-accent"
                    >
                      Live site
                      <FaArrowUpRightFromSquare aria-hidden className="size-3" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  )}
                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink hover:text-accent"
                    >
                      <FaGithub aria-hidden className="size-3.5" />
                      Source
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
