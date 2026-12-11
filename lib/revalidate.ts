// lib/revalidate.ts
import { revalidatePath } from 'next/cache'

/**
 * Refresh every public page that shows apartment data (home, apartment list and detail pages),
 * in every language. Pages live under app/[locale], so one call covers them all.
 */
export function revalidatePublicPages() {
  revalidatePath('/[locale]', 'layout')
}
