// components/admin/EmailHealth.tsx
// Shows whether booking notifications can reach the owner, and what to fix if not.
import { prisma } from '@/lib/prisma'
import { getEmailConfigStatus } from '@/lib/email'
import { TestEmailButton } from '@/components/admin/TestEmailButton'

export async function EmailHealth({ showWhenOk = false }: { showWhenOk?: boolean }) {
  const status = getEmailConfigStatus()
  const settings = await prisma.siteSettings.findFirst({ select: { bookingEmail: true } })
  const bookingEmail = settings?.bookingEmail || status.envBookingEmail

  const problems: string[] = []
  if (!status.hasApiKey) {
    problems.push('RESEND_API_KEY nije postavljen na Vercelu (Settings → Environment Variables).')
  }
  if (status.fromIsTestSender) {
    problems.push(
      `Pošiljalac je testna adresa (${status.from}). Resend s nje šalje samo na e-mail vlasnika Resend računa. ` +
        'Verifikujte domen u Resendu i postavite RESEND_FROM_EMAIL, npr. "Cataleya Residence <bookings@vaš-domen>".'
    )
  }
  if (!bookingEmail) {
    problems.push('Nije podešena adresa na koju stižu obavijesti o upitima (Postavke ili BOOKING_EMAIL).')
  }

  if (problems.length === 0 && !showWhenOk) return null

  return (
    <div
      className={`p-5 border space-y-4 ${problems.length ? 'border-amber-300 bg-amber-50' : 'border-green-200 bg-green-50'}`}
    >
      <div>
        <p className="font-sans text-sm font-medium text-charcoal">
          {problems.length ? 'E-mail obavijesti možda ne stižu' : 'E-mail obavijesti su podešene'}
        </p>
        <p className="font-sans text-sm text-gray-600 mt-1">
          Obavijesti o novim upitima idu na: <strong>{bookingEmail ?? '—'}</strong>
        </p>
      </div>
      {problems.length > 0 && (
        <ul className="list-disc pl-5 space-y-1 font-sans text-sm text-gray-700">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      <TestEmailButton />
    </div>
  )
}
