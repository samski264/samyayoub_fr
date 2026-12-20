/// <reference types="react/canary" />
import { ViewTransition, type ReactNode } from 'react'

/*
 * View transitions from the homes (/ and /lab) to the standard + / Immatis pages.
 * The motion itself lives in globals.css.
 *
 * - ProjectTitle: the home row or card and the project header wrap the title
 *   with the same id, so the title moves from one place to the other (and back)
 *   instead of two titles swapping. This runs on any in-app navigation between them.
 * - ProjectCard: the same for the glass card of /lab and the mini glass header
 *   of the project page: one card changes into the other.
 * - ProjectPart: the same for each text and button the card and the header
 *   share (they show the same texts): each rides from its place on the card to
 *   its place on the header.
 * - ProjectPage: the page's <main>, which fades out / in only on navigations
 *   tagged PROJECT_TRANSITION (the rows of /, "Open" on the cards of /lab, and
 *   "work" in the nav when leaving one of PROJECT_PAGES). Every other navigation
 *   stays instant.
 *
 * From /lab, all of it is paused: its cards carry no transitionId and open the
 * copies under /lab (components/portfolio/projects.ts).
 */

export const PROJECT_TRANSITION = 'project'

/** Pages reached from a home link tagged PROJECT_TRANSITION. */
export const PROJECT_PAGES = ['/standard-plus', '/immatis']

/** What the /lab card and the project header both show; globals.css moves each by its class. */
export type Part = 'summary' | 'story' | 'role' | 'stack' | 'kind' | 'year' | 'action'

/** `children` must be a single element. Without an id, the part as is. */
export function ProjectPart({ id, part, children }: { id?: string; part: Part; children: ReactNode }) {
  if (!id) return children
  return (
    <ViewTransition name={`project-${part}-${id}`} share={`project-${part}`} default="none">
      {children}
    </ViewTransition>
  )
}

/** Without an id, the title as is. */
export function ProjectTitle({ id, children }: { id?: string; children: ReactNode }) {
  if (!id) return children
  return (
    <ViewTransition name={`project-title-${id}`} share="project-title" default="none">
      <span className="inline-block">{children}</span>
    </ViewTransition>
  )
}

/** `children` must be a single element: the card's own box. Without an id, the card as is. */
export function ProjectCard({ id, children }: { id?: string; children: ReactNode }) {
  if (!id) return children
  return (
    <ViewTransition name={`project-card-${id}`} share="project-card" default="none">
      {children}
    </ViewTransition>
  )
}

export function ProjectPage({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <ViewTransition
      enter={{ [PROJECT_TRANSITION]: 'page-in', default: 'none' }}
      exit={{ [PROJECT_TRANSITION]: 'page-out', default: 'none' }}
      default="none"
    >
      <main className={className}>{children}</main>
    </ViewTransition>
  )
}
