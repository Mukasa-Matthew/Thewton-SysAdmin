import type { Metadata } from 'next'
import { Manrope } from 'next/font/google'

import { Providers } from '@/components/providers'

import './globals.css'

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
})

export const metadata: Metadata = {
  title: 'Thewton SysAdmin',
  description: 'AI-powered infrastructure intelligence for enterprise estates',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${manrope.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
