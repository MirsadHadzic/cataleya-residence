// components/home/CtaSection.tsx
import Link from 'next/link'
import Image from 'next/image'
import { getWhatsAppUrl } from '@/lib/utils'

export function CtaSection() {
  const whatsappUrl = getWhatsAppUrl(
    "Hello, I'd like to book a stay at Cataleya Residence. Could you help me find availability?"
  )

  return (
    <section id="contact" className="relative overflow-hidden">
      {/* Background: our own living room (no stock photography) */}
      <div className="absolute inset-0">
        <Image
          src="/images/apartments/president-suite/hero111.jpg"
          alt=""
          fill
          className="object-cover"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-charcoal/85" />
      </div>

      <div className="reveal relative z-10 container-narrow text-center py-28 md:py-36">
        <span className="label-text text-gold block mb-6">Reserve Your Stay</span>
        <h2 className="heading-xl text-white mb-6">
          Begin Your Sarajevo
          <br />
          <em className="text-gold">Experience</em>
        </h2>
        <p className="text-white/75 font-light leading-relaxed mb-12 max-w-md mx-auto">
          Book directly with us: no booking fees, a quick personal reply and direct
          contact with your hosts from arrival to departure.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/apartments" className="btn-primary text-sm">
            View Apartments
          </Link>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline-white text-sm"
          >
            Contact via WhatsApp
          </a>
        </div>

        <p className="mt-8 text-white/60 text-xs font-sans tracking-wide">
          No booking fees · Personal reply · Direct contact
        </p>
      </div>
    </section>
  )
}
