// app/admin/layout.tsx
// Root layout of the admin (Bosnian, never indexed).
import type { Metadata } from 'next'
import { AdminShell } from '@/components/admin/AdminShell'
import { getRole } from '@/lib/auth'
import '../globals.css'
import './admin.css'

export const metadata: Metadata = {
  title: 'Administracija | Cataleya Residence',
  robots: { index: false, follow: false },
  icons: { icon: '/favicon.png' },
}

export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  const role = await getRole()
  return (
    <html lang="bs">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Jost:wght@300..600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AdminShell role={role}>{children}</AdminShell>
      </body>
    </html>
  )
}
