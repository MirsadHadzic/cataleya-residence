// components/admin/AdminShell.tsx
// Menu and page frame of the admin. Rendered inside app/admin/layout.tsx.
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart3, BookOpen, Building2, CalendarCheck, Ellipsis, Globe, Home, Link2, Lock, LogOut, Settings, Tag, type LucideIcon,
} from 'lucide-react'
import { logoutAction } from '@/actions/auth'
import { ToastProvider } from '@/components/admin/record/Toast'
import type { AdminRole } from '@/lib/auth'

interface Item {
  href: string
  label: string
  icon: LucideIcon
  /** Also for the login that only enters reservations */
  entry?: boolean
  /** Only for the partner's login */
  partner?: boolean
  /** In the bar at the bottom of a phone; the others are under "Još" */
  bar?: boolean
}

const ITEMS: Item[] = [
  { href: '/admin', label: 'Početna', icon: Home, entry: true, bar: true },
  { href: '/admin/bookings', label: 'Rezervacije', icon: BookOpen, entry: true, bar: true },
  { href: '/admin/analytics', label: 'Analitika', icon: BarChart3, bar: true },
  { href: '/admin/channels', label: 'Kanali', icon: Link2, bar: true },
  { href: '/admin/inquiries', label: 'Zahtjevi', icon: CalendarCheck },
  { href: '/admin/pricing', label: 'Cijene', icon: Tag },
  { href: '/admin/apartments', label: 'Apartmani', icon: Building2 },
  { href: '/admin/settings', label: 'Postavke', icon: Settings },
  { href: '/admin/settlement', label: 'Obračun', icon: Lock, partner: true },
]

export function AdminShell({ role, children }: { role: AdminRole | null; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  useEffect(() => setOpen(false), [pathname])

  if (pathname === '/admin/login') return <>{children}</>

  const items = ITEMS.filter((item) => role === 'PARTNER' || (role === 'ADMIN' ? !item.partner : item.entry))
  const isCurrent = ({ href }: Item) =>
    href === '/admin' ? pathname === '/admin' || pathname.startsWith('/admin/nights') : pathname.startsWith(href)
  const link = (item: Item, size: number) => (
    <Link key={item.href} href={item.href} className="adm-nav" aria-current={isCurrent(item) ? 'page' : undefined}>
      <item.icon size={size} strokeWidth={1.6} />{item.label}
    </Link>
  )
  const rest = (
    <>
      <Link href="/" className="adm-nav"><Globe size={20} strokeWidth={1.6} />Pogledaj stranicu</Link>
      <form action={logoutAction}><button type="submit" className="adm-nav"><LogOut size={20} strokeWidth={1.6} />Odjavi se</button></form>
    </>
  )

  return (
    <ToastProvider>
      <div className="adm-shell">
        <nav className="adm-side" aria-label="Glavni meni">
          <div className="adm-brand">Cataleya<small>Administracija</small></div>
          {items.filter((item) => item.bar).map((item) => link(item, 20))}
          {items.some((item) => !item.bar) && <hr />}
          {items.filter((item) => !item.bar).map((item) => link(item, 20))}
          <div className="adm-end">{rest}</div>
        </nav>
        <main className="adm-main">{children}</main>
      </div>

      <nav className="adm-bar" aria-label="Meni">
        {items.filter((item) => item.bar).map((item) => link(item, 22))}
        <button type="button" className="adm-nav" aria-expanded={open} onClick={() => setOpen(true)}><Ellipsis size={22} strokeWidth={1.6} />Još</button>
      </nav>
      {open && (
        <>
          <button type="button" className="adm-shade" aria-label="Zatvori meni" onClick={() => setOpen(false)} />
          <nav className="adm-more" aria-label="Još">
            {items.filter((item) => !item.bar).map((item) => link(item, 22))}
            {rest}
          </nav>
        </>
      )}
    </ToastProvider>
  )
}
