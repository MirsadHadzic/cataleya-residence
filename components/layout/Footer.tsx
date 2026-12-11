// components/layout/Footer.tsx
import Link from 'next/link'
import { Instagram } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { getWhatsAppUrl } from '@/lib/utils'
import { ADDRESS, CONTACT, LINKS } from '@/lib/site'

export async function Footer() {
  // Fetch active apartments so links always match the current slugs in the DB
  const apartments = await prisma.apartment.findMany({
    where: { active: true },
    select: { name: true, slug: true },
    orderBy: { name: 'asc' },
  })

  const whatsappUrl = getWhatsAppUrl(
    'Hello, I am interested in booking an apartment at Cataleya Residence.'
  )

  const linkClass = 'text-sm text-white/70 hover:text-gold transition-colors duration-300 font-light'

  return (
    <footer className="bg-charcoal text-white">
      {/* Main footer: 4 + 2 + 3 + 3 = 12 columns */}
      <div className="container-content py-20 md:py-28">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 md:gap-8 lg:gap-12">

          {/* Brand */}
          <div className="md:col-span-4">
            <div className="mb-6">
              <span className="label-text text-gold block mb-1">Cataleya</span>
              <span className="font-serif text-3xl text-white">Residence</span>
            </div>
            <p className="text-white/70 text-sm font-light leading-relaxed max-w-xs">
              Spacious, fully equipped apartments in Ilidža, Sarajevo.
              Book directly with the hosts.
            </p>
            <a
              href={LINKS.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 text-sm text-white/70 hover:text-gold transition-colors duration-300"
            >
              <Instagram size={16} strokeWidth={1.5} />
              @cataleyaresidence.sarajevo
            </a>
            <div className="mt-8 h-px w-12 bg-gold opacity-60" />
          </div>

          {/* Nav links */}
          <div className="md:col-span-2">
            <h3 className="label-text text-white/60 mb-6">Explore</h3>
            <ul className="space-y-4">
              {[
                { label: 'Our Apartments', href: '/apartments' },
                { label: 'The Experience', href: '/#experience' },
                { label: 'Guest Reviews',  href: '/#reviews' },
                { label: 'Location',       href: '/#location' },
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="md:col-span-3">
            <h3 className="label-text text-white/60 mb-6">Contact</h3>
            <ul className="space-y-4">
              <li>
                <a href={`mailto:${CONTACT.email}`} className={linkClass}>
                  {CONTACT.email}
                </a>
              </li>
              <li>
                <a href={CONTACT.phoneHref} className={linkClass}>
                  {CONTACT.phoneDisplay}
                </a>
              </li>
              <li>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  WhatsApp
                </a>
              </li>
            </ul>

            <div className="mt-8">
              <h3 className="label-text text-white/60 mb-4">Address</h3>
              <p className="text-sm text-white/70 font-light leading-relaxed">
                {ADDRESS.street}, {ADDRESS.postalCode} {ADDRESS.locality}<br />
                {ADDRESS.city}, Bosnia &amp; Herzegovina
              </p>
            </div>
          </div>

          {/* Apartment links -- dynamic from DB */}
          <div className="md:col-span-3">
            <h3 className="label-text text-white/60 mb-6">Apartments</h3>
            <ul className="space-y-4">
              {apartments.map((apt) => (
                <li key={apt.slug}>
                  <Link href={`/apartments/${apt.slug}`} className={linkClass}>
                    {apt.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/10">
        {/* Left-aligned on wide screens so the floating WhatsApp button never covers these links */}
        <div className="container-content py-6 pb-24 sm:pb-6 flex flex-col sm:flex-row items-center sm:justify-start gap-4 sm:gap-10">
          <p className="text-white/60 text-xs tracking-widest uppercase font-sans">
            &copy; {new Date().getFullYear()} Cataleya Residence. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="text-xs text-white/60 hover:text-white transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="text-xs text-white/60 hover:text-white transition-colors">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
