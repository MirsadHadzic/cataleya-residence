// app/admin/settings/page.tsx
export const dynamic = 'force-dynamic'

import { prisma } from '@/lib/prisma'
import { SettingsForm } from '@/components/admin/SettingsForm'
import { EmailHealth } from '@/components/admin/EmailHealth'
import { AnalyticsSettings } from '@/components/admin/AnalyticsSettings'
import { RatesForm } from '@/components/admin/record/RatesForm'
import { getReportSettings } from '@/lib/record'

export default async function AdminSettingsPage() {
  const [settings, rates] = await Promise.all([prisma.siteSettings.findFirst(), getReportSettings()])

  const defaults = {
    siteName: settings?.siteName ?? 'Cataleya Residence',
    contactEmail: settings?.contactEmail ?? 'sarajevotrips@gmail.com',
    phoneNumber: settings?.phoneNumber ?? '+387 61 000 000',
    whatsappNumber: settings?.whatsappNumber ?? '+387603088762',
    viberNumber: settings?.viberNumber ?? '+387603088762',
    bookingEmail: settings?.bookingEmail ?? 'sarajevotrips@gmail.com',
    currency: settings?.currency ?? 'EUR',
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="font-serif text-2xl text-charcoal mb-1">Postavke</h2>
        <p className="text-gray-500 text-sm font-sans font-light">Opće postavke stranice.</p>
      </div>
      <section className="adm" id="evidencija">
        <div className="card">
          <h2>Evidencija i obračun</h2>
          <RatesForm
            key={rates.updatedAt.toISOString()}
            rates={{
              bookingRate: rates.bookingRate, airbnbRate: rates.airbnbRate, otherRate: rates.otherRate, partnerName: rates.partnerName,
              partnerRate: rates.partnerRate, trackFrom: rates.trackFrom, reminderOn: rates.reminderOn,
            }}
          />
        </div>
      </section>
      <EmailHealth showWhenOk />
      <AnalyticsSettings />
      <SettingsForm defaults={defaults} />
    </div>
  )
}
