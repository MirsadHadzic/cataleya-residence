// components/layout/Header.tsx
'use client'

import { useState, useEffect, useRef } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Check, ChevronDown, Globe, Menu, X } from 'lucide-react'
import { Link, usePathname } from '@/i18n/navigation'
import { LOCALE_NAMES, routing } from '@/i18n/routing'
import { cn } from '@/lib/utils'

const navLinks = [
  { key: 'apartments', href: '/apartments' },
  { key: 'location', href: '/#location' },
  { key: 'nearby', href: '/#nearby' },
  { key: 'sarajevo', href: '/#sarajevo' },
  { key: 'faq', href: '/#faq' },
] as const

// Language picker: plain links, so every language version can be crawled and works without JavaScript.
function LanguageMenu({ transparent }: { transparent: boolean }) {
  const t = useTranslations('nav')
  const locale = useLocale()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={t('language')}
        className={cn(
          'flex items-center gap-1.5 text-xs font-sans font-500 tracking-[0.12em] uppercase transition-colors duration-300',
          transparent ? 'text-white/80 hover:text-white' : 'text-charcoal-muted hover:text-gold-deep'
        )}
      >
        <Globe size={14} strokeWidth={1.5} aria-hidden="true" />
        {locale.toUpperCase()}
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open && (
        <ul className="absolute end-0 mt-3 min-w-[170px] bg-ivory border border-champagne shadow-luxury py-2 z-50">
          {routing.locales.map((code) => (
            <li key={code}>
              <Link
                href={pathname}
                locale={code}
                lang={code}
                hrefLang={code}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-4 px-4 py-2 text-sm text-charcoal hover:bg-champagne-light"
              >
                {LOCALE_NAMES[code]}
                {code === locale && <Check size={14} className="text-gold-deep" aria-hidden="true" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Header() {
  const t = useTranslations('nav')
  const locale = useLocale()
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const isHome = pathname === '/'

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
  }, [menuOpen])

  const isTransparent = isHome && !scrolled && !menuOpen

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-colors duration-500',
          menuOpen
            ? 'bg-charcoal'
            : isTransparent
              ? 'bg-transparent'
              : 'bg-ivory/95 backdrop-blur-sm border-b border-champagne'
        )}
      >
        <div className="container-content">
          <div className="flex items-center justify-between h-20 md:h-24">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-3 group">
              <div className="flex flex-col leading-none">
                <span className="text-xs font-sans font-500 tracking-[0.25em] uppercase text-gold">Cataleya</span>
                <span
                  className={cn(
                    'font-serif text-xl transition-colors duration-300',
                    isTransparent || menuOpen ? 'text-white' : 'text-charcoal'
                  )}
                >
                  Residence
                </span>
              </div>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden lg:flex items-center gap-8">
              {navLinks.map((link) => (
                <Link
                  key={link.key}
                  href={link.href}
                  className={cn(
                    'text-xs font-sans font-500 tracking-[0.18em] uppercase transition-colors duration-300',
                    isTransparent ? 'text-white/80 hover:text-white' : 'text-charcoal-muted hover:text-gold-deep'
                  )}
                >
                  {t(link.key)}
                </Link>
              ))}
            </nav>

            {/* Language + CTA + mobile menu */}
            <div className="flex items-center gap-5">
              <div className="hidden lg:block">
                <LanguageMenu transparent={isTransparent} />
              </div>
              <Link
                href="/apartments"
                className={cn(
                  'hidden lg:inline-flex items-center px-6 py-2.5 text-xs font-sans font-500 tracking-widest uppercase border transition-all duration-300',
                  isTransparent
                    ? 'border-white/60 text-white hover:bg-white hover:text-charcoal'
                    : 'border-gold text-gold-deep hover:bg-gold hover:text-charcoal'
                )}
              >
                {t('bookNow')}
              </Link>

              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className={cn(
                  'lg:hidden p-2 transition-colors duration-300',
                  isTransparent || menuOpen ? 'text-white' : 'text-charcoal'
                )}
                aria-label={menuOpen ? t('closeMenu') : t('openMenu')}
                aria-expanded={menuOpen}
                aria-controls="mobile-navigation"
              >
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      <div
        id="mobile-navigation"
        className={cn(
          'lg:hidden fixed inset-x-0 top-20 md:top-24 bottom-0 bg-charcoal z-50 flex flex-col overflow-y-auto',
          'transition-opacity duration-300',
          menuOpen ? 'opacity-100 pointer-events-auto visible' : 'invisible opacity-0 pointer-events-none'
        )}
        aria-hidden={!menuOpen}
      >
        <div className="flex flex-col items-center justify-center flex-1 gap-8 px-8 py-10">
          {navLinks.map((link) => (
            <Link
              key={link.key}
              onClick={() => setMenuOpen(false)}
              href={link.href}
              className="font-serif text-3xl text-white/90 hover:text-gold transition-colors duration-300"
            >
              {t(link.key)}
            </Link>
          ))}
          <Link href="/apartments" onClick={() => setMenuOpen(false)} className="mt-2 btn-outline-white text-sm">
            {t('bookYourStay')}
          </Link>

          {/* Languages */}
          <ul className="flex flex-wrap justify-center gap-2 mt-4" aria-label={t('language')}>
            {routing.locales.map((code) => (
              <li key={code}>
                <Link
                  href={pathname}
                  locale={code}
                  lang={code}
                  hrefLang={code}
                  onClick={() => setMenuOpen(false)}
                  aria-current={code === locale ? 'true' : undefined}
                  className={cn(
                    'block px-3 py-1.5 text-sm border transition-colors',
                    code === locale ? 'border-gold text-gold' : 'border-white/20 text-white/75 hover:text-white'
                  )}
                >
                  {LOCALE_NAMES[code]}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="pb-12 text-center">
          <p className="text-white/60 text-xs tracking-[0.2em] uppercase font-sans">{t('tagline')}</p>
        </div>
      </div>
    </>
  )
}
