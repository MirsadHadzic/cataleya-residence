// app/not-found.tsx
// Fallback for addresses outside the language routes. Pages in a language use app/[locale]/not-found.tsx.
import './globals.css'

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-ivory text-center px-6">
        <div>
          <p className="label-text mb-4">404</p>
          <h1 className="font-serif text-4xl text-charcoal mb-6">This page does not exist</h1>
          <a href="/" className="btn-primary">Back to the home page</a>
        </div>
      </body>
    </html>
  )
}
