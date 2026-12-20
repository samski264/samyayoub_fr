'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PROJECT_PAGES, PROJECT_TRANSITION } from '@/components/transition/ProjectTransition'

type Item = { label: string; href: string }

const ITEMS: Item[] = [
  { label: 'work', href: '/' },
  { label: 'about', href: '/about' },
]

export default function Nav() {
  const pathname = usePathname()
  const isAbout = pathname?.startsWith('/about') ?? false
  // Back to the list from standard + / Immatis: same fade as the way in.
  const fromProject = PROJECT_PAGES.includes(pathname ?? '')

  return (
    <nav
      aria-label="Primary"
      className="fixed left-1/2 top-[15px] z-50 flex h-[52px] w-[200px] -translate-x-1/2 items-center rounded-[15px] bg-white/65 px-[25px] backdrop-blur-[2px] md:top-[38px]"
      // Held still above the page fade during view transitions (globals.css).
      style={{ viewTransitionName: 'site-nav' }}
    >
      {ITEMS.map((item) => {
        const active = item.href === '/about' ? isAbout : !isAbout
        return (
          <Link
            key={item.label}
            href={item.href}
            transitionTypes={
              item.href === '/' && fromProject ? [PROJECT_TRANSITION] : undefined
            }
            className={[
              'flex-1 text-center font-normal text-[13px] leading-none transition-colors',
              active ? 'text-black' : 'text-[#bfbfbf] hover:text-black',
            ].join(' ')}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
