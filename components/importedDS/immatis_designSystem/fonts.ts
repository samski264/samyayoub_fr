import localFont from 'next/font/local'

// Not preloaded: the home reaches this file too, and shows neither (see app/layout.tsx).
export const aquawax = localFont({
  variable: '--font-aquawax',
  display: 'swap',
  preload: false,
  src: [
    { path: './fonts/aquawaxfx-extralight.otf', weight: '200', style: 'normal' },
    { path: './fonts/aquawaxfx-medium.otf', weight: '500', style: 'normal' },
  ],
})

export const parabole = localFont({
  variable: '--font-parabole',
  display: 'swap',
  preload: false,
  weight: '64 116',
  src: './fonts/parabole-variabletext.woff2',
})
