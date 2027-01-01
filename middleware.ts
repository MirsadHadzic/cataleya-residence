// middleware.ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import createIntlMiddleware from 'next-intl/middleware'
import { entryCanOpen, getSessionSecret, verifyToken } from './lib/auth'
import { routing } from './i18n/routing'

// Public pages: picks the language from the URL (or the browser on the first visit).
const intlMiddleware = createIntlMiddleware(routing)

async function readRole(request: NextRequest): Promise<'ADMIN' | 'ENTRY' | null> {
  const token = request.cookies.get('admin_session')?.value
  const secret = getSessionSecret()
  if (!token || !secret) return null
  const session = await verifyToken(token, secret)
  if (!session || !session.expires || session.expires <= Date.now()) return null
  return session.role === 'ENTRY' ? 'ENTRY' : 'ADMIN'
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname !== '/admin' && !pathname.startsWith('/admin/')) {
    return intlMiddleware(request)
  }

  // Handle case where user visits login page
  if (pathname === '/admin/login') {
    if (await readRole(request)) {
      return NextResponse.redirect(new URL('/admin', request.url))
    }
    return NextResponse.next()
  }

  // Every other /admin path (including ones containing a dot) requires a session
  const role = await readRole(request)
  if (!role) {
    // Clear invalid cookie and redirect to login
    const response = NextResponse.redirect(new URL('/admin/login', request.url))
    response.cookies.delete('admin_session')
    return response
  }
  // The entry login sees only the daily record and reservations.
  if (role === 'ENTRY' && !entryCanOpen(pathname)) {
    return NextResponse.redirect(new URL('/admin', request.url))
  }

  return NextResponse.next()
}

// Config to specify the matcher
export const config = {
  matcher: [
    // Admin (every path, including ones containing a dot)
    '/admin',
    '/admin/:path*',
    // Public pages; skips API routes, Next.js internals and files such as /robots.txt
    '/((?!api|admin|_next|_vercel|.*\\..*).*)',
  ],
}
