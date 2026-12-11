// app/not-found.tsx -- branded 404 for any unknown address
import Link from 'next/link'

export const metadata = {
  title: 'Page not found',
  robots: { index: false },
}

export default function NotFound() {
  return (
    <main className="min-h-screen bg-ivory flex items-center justify-center px-5">
      <div className="text-center max-w-md">
        <Link href="/" className="inline-flex flex-col leading-none mb-10">
          <span className="text-xs font-sans font-medium tracking-[0.25em] uppercase text-gold">Cataleya</span>
          <span className="font-serif text-2xl text-charcoal">Residence</span>
        </Link>
        <span className="label-text block mb-6">404</span>
        <h1 className="heading-lg text-charcoal mb-5">This page does not exist</h1>
        <p className="text-taupe font-light leading-relaxed mb-10">
          The address may be mistyped or the page may have moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/" className="btn-primary text-sm">
            Home
          </Link>
          <Link href="/apartments" className="btn-outline text-sm">
            View apartments
          </Link>
        </div>
      </div>
    </main>
  )
}
