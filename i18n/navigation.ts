// i18n/navigation.ts
// Locale-aware Link, redirect and router: links keep the visitor's language.
import { createNavigation } from 'next-intl/navigation'
import { routing } from './routing'

export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing)
