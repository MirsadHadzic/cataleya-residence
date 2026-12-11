// components/legal/LegalPage.tsx -- shared layout for Privacy and Terms
import type { ReactNode } from 'react'

interface Props {
  eyebrow: string
  title: string
  /** Already translated, e.g. "Last updated: 11 December 2026" */
  updated: string
  /** Shown on pages in other languages: the legal text itself is in English. */
  notice?: string
  children: ReactNode
}

export function LegalPage({ eyebrow, title, updated, notice, children }: Props) {
  return (
    <>
      <div className="pt-40 pb-14 md:pt-48 md:pb-16 bg-ivory-warm text-center">
        <span className="label-text block mb-4">{eyebrow}</span>
        <h1 className="heading-xl text-charcoal mb-4">{title}</h1>
        <p className="text-taupe text-sm font-light">{updated}</p>
        {notice && <p className="text-charcoal-muted text-sm mt-3">{notice}</p>}
      </div>
      <section className="section-padding-sm bg-ivory">
        {/* The text below is English; marking it lets screen readers and RTL pages read it correctly */}
        <div className="container-narrow" lang={notice ? 'en' : undefined} dir={notice ? 'ltr' : undefined}>
          {children}
        </div>
      </section>
    </>
  )
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-12">
      <h2 className="font-serif text-2xl text-charcoal mb-4">{title}</h2>
      <div className="space-y-4 text-charcoal-muted font-light leading-relaxed [&_ul]:list-disc [&_ul]:ps-5 [&_ul]:space-y-2 [&_a]:text-gold-deep [&_a]:underline [&_a]:underline-offset-2">
        {children}
      </div>
    </div>
  )
}
