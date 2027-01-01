// Tests of everything that is saved, on a real PostgreSQL database.
// Run only against a local database made for tests, because it is emptied before every test:
//   TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:54329/cataleya_test npm test
import assert from 'node:assert/strict'
import { after, beforeEach, describe, test } from 'node:test'

const url = process.env.TEST_DATABASE_URL
if (url) {
  const { hostname, pathname } = new URL(url)
  if (!['localhost', '127.0.0.1'].includes(hostname) || !pathname.includes('test')) {
    throw new Error('TEST_DATABASE_URL must be a local database with "test" in its name.')
  }
  process.env.DATABASE_URL = url
}

describe('database', { skip: url ? false : 'TEST_DATABASE_URL is not set' }, async () => {
  if (!url) return
  const { prisma } = await import('@/lib/prisma')
  const record = await import('@/lib/record')
  const { exportPath, openFeed, saveImportUrl, syncCalendars } = await import('@/lib/calendarSync')
  const { exportCalendar } = await import('@/lib/calendarExport')
  const { previewImport, saveImport } = await import('@/lib/reportImport')
  const { findTasks, loadAdminData } = await import('@/lib/adminData')
  const { sourceOfRequest } = await import('@/lib/visitSource')
  const { buildReport } = await import('@/lib/report')
  const { parseCalendar } = await import('@/lib/ical')

  const NOW = new Date('2027-01-10T10:00:00Z')
  const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000)
  const broken = (pattern: RegExp) => (error: unknown) => error instanceof record.RecordError && pattern.test(error.message)
  const history = async () => (await prisma.auditLog.findMany({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] })).map((line) => line.text)

  beforeEach(async () => {
    await prisma.$executeRawUnsafe('TRUNCATE apartments, booking_inquiries, bookings, blocked_dates, season_prices, channel_feeds, day_checks, audit_logs, report_settings, partner_access CASCADE')
    await prisma.apartment.createMany({
      data: [['a1', 'Cataleya 1', 90], ['a2', 'Cataleya 2', 70]].map(([id, name, pricePerNight]) => ({
        id: String(id), name: String(name), slug: String(id), description: '', location: 'Ilidža', pricePerNight: Number(pricePerNight),
      })),
    })
  })
  after(() => prisma.$disconnect())

  const phone = (values: Partial<Parameters<typeof record.addStay>[0]> = {}) => ({
    apartmentId: 'a1', from: '2027-01-20', to: '2027-01-23', channel: 'PHONE', foundVia: 'BOOKING', country: null,
    amount: 480, currency: 'BAM', guest: ' Amra Hodžić ', phone: '+387 61 123 456', ...values,
  })
  /** Calendar as a platform sends it: [from, to, uid?, summary?] */
  const calendar = (...events: [string, string, string?, string?][]) => async () => [
    'BEGIN:VCALENDAR',
    ...events.flatMap(([from, to, uid = `u-${from}`, summary = 'CLOSED - Not available']) => [
      'BEGIN:VEVENT', `UID:${uid}`, `DTSTART;VALUE=DATE:${from.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${to.replace(/-/g, '')}`, `SUMMARY:${summary}`, 'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ].join('\r\n')
  const connect = async (channel = 'BOOKING', apartmentId = 'a1') =>
    saveImportUrl((await openFeed(apartmentId, channel)).id, `https://ical.example.com/${apartmentId}/${channel}`, 'ADMIN', calendar())
  const stays = async () => (await prisma.booking.findMany({ orderBy: { checkIn: 'asc' } }))
    .map((b) => [record.rangeOf(b).from, record.rangeOf(b).to, b.status, b.syncState] as const)

  describe('entry by hand', () => {
    test('a phone reservation', async () => {
      await prisma.dayCheck.create({ data: { apartmentId: 'a1', night: '2027-01-21' } })
      const booking = await record.addStay(phone(), 'ENTRY', NOW)
      assert.equal(booking.totalPrice, 245.42)
      assert.equal(booking.guestName, 'Amra Hodžić')
      assert.equal(booking.guestCountry, 'BA')
      assert.equal(booking.checkIn.toISOString(), '2027-01-20T12:00:00.000Z')
      assert.ok(booking.bookedAt)
      assert.equal(await prisma.dayCheck.count(), 0)
      assert.deepEqual(await history(), ['Dodano: Telefon, Cataleya 1, 20. do 23. januara 2027., 480 KM.'])
      // Entered after the stay: the day of booking is not known.
      assert.equal((await record.addStay(phone({ from: '2027-01-02', to: '2027-01-04' }), 'ENTRY', NOW)).bookedAt, null)
    })

    test('a night can have only one guest', async () => {
      await record.addStay(phone(), 'ENTRY', NOW)
      await assert.rejects(record.addStay(phone({ from: '2027-01-22', to: '2027-01-24' }), 'ENTRY', NOW), broken(/već zauzete: Telefon, 20\. do 23\. januara/))
      // One guest leaves and another arrives on the same day; another apartment is free as well.
      await record.addStay(phone({ from: '2027-01-23', to: '2027-01-24' }), 'ENTRY', NOW)
      await record.addStay(phone({ apartmentId: 'a2' }), 'ENTRY', NOW)
      await prisma.blockedDate.create({ data: { apartmentId: 'a1', startDate: record.atNoon('2027-02-01'), endDate: record.atNoon('2027-02-03'), reason: 'Krečenje' } })
      await assert.rejects(record.addStay(phone({ from: '2027-02-02', to: '2027-02-05' }), 'ENTRY', NOW), broken(/zatvorene \(Krečenje\)/))
    })

    test('two people entering the same nights at the same moment', async () => {
      const results = await Promise.allSettled(Array.from({ length: 6 }, () => record.addStay(phone(), 'ENTRY', NOW)))
      assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
      assert.equal(await prisma.booking.count(), 1)
    })

    test('wrong input is refused in plain words', async () => {
      await assert.rejects(record.addStay(phone({ to: '2027-01-20' }), 'ENTRY', NOW), broken(/poslije dolaska/))
      await assert.rejects(record.addStay(phone({ channel: 'WEB' }), 'ENTRY', NOW), broken(/kako je gost/))
      await assert.rejects(record.addStay(phone({ amount: 0 }), 'ENTRY', NOW), broken(/cijenu/))
      await connect()
      await assert.rejects(record.addStay(phone({ channel: 'BOOKING' }), 'ENTRY', NOW), broken(/sam upisuje/))
    })

    test('changes, price and cancellation leave a trace', async () => {
      const { id } = await record.addStay(phone(), 'ENTRY', NOW)
      await record.setPrice(id, 260, 'EUR', 'ENTRY')
      await record.changeStay(id, { to: '2027-01-24', guest: 'Selma' }, 'ADMIN')
      const other = await record.addStay(phone({ from: '2027-01-25', to: '2027-01-26' }), 'ENTRY', NOW)
      await assert.rejects(record.changeStay(id, { to: '2027-01-26' }, 'ADMIN'), broken(/već zauzete/))
      await record.changeStay(id, { apartmentId: 'a2' }, 'ADMIN')
      await record.cancelStay(other.id, 'ADMIN')
      const wrong = await record.addStay(phone({ from: '2027-01-25', to: '2027-01-26' }), 'ENTRY', NOW)
      await record.cancelStay(wrong.id, 'ENTRY', true)
      assert.equal((await loadAdminData(NOW)).cancelled.length, 1, 'a wrong entry is not a cancelled guest')
      const lines = await history()
      assert.equal(lines[1], 'Promijenjena cijena s 245,42 € na 260 €: Telefon, Cataleya 1, 20. do 23. januara 2027.')
      assert.match(lines[2], /datumi: 20\. do 23\. januara 2027\. → 20\. do 24\. januara 2027\.; ime gosta promijenjeno\.$/)
      assert.ok(!lines.join().includes('Selma'), 'names of guests are not repeated in the history')
      assert.match(lines[4], /apartman: Cataleya 1 → Cataleya 2/)
      assert.match(lines[5], /^Otkazano: Telefon, Cataleya 1, 25\. do 26\. januara 2027\., 245,42 €/)
      // Saving without a change writes nothing.
      await record.changeStay(id, { guest: 'Selma', to: '2027-01-24' }, 'ADMIN')
      assert.match(lines[7], /^Pogrešan unos uklonjen/)
      assert.equal((await history()).length, 8)
    })
  })

  describe('daily record', () => {
    test('only passed nights without a guest are marked, and undo removes exactly those', async () => {
      await record.addStay(phone({ from: '2027-01-05', to: '2027-01-07' }), 'ENTRY', NOW)
      await assert.rejects(record.markEmpty('a1', { from: '2027-01-09', to: '2027-01-11' }, 'ENTRY', '2027-01-10'), broken(/prošle/))
      await record.markEmpty('a1', { from: '2027-01-04', to: '2027-01-05' }, 'ENTRY', '2027-01-10')
      const nights = await record.markEmpty('a1', { from: '2027-01-04', to: '2027-01-09' }, 'ENTRY', '2027-01-10')
      assert.deepEqual(nights, ['2027-01-07', '2027-01-08'])
      const data = await loadAdminData(NOW)
      assert.deepEqual(findTasks(data).gaps, [
        { apartmentId: 'a1', from: '2027-01-01', to: '2027-01-04' },
        { apartmentId: 'a1', from: '2027-01-09', to: '2027-01-10' },
        { apartmentId: 'a2', from: '2027-01-01', to: '2027-01-10' },
      ])
      await record.unmarkEmpty('a1', nights, 'ENTRY')
      assert.equal(await prisma.dayCheck.count(), 1)
      assert.equal((await history()).at(-1), 'Poništeno „nije rezervisano“: Cataleya 1, 7. i 8. januar 2027.')
    })
  })

  describe('calendars', () => {
    test('a reservation from Booking comes in, stays the same and is locked', async () => {
      await connect()
      const fetcher = calendar(['2027-01-20', '2027-01-23'])
      const [first] = await syncCalendars({ now: NOW, fetcher })
      assert.deepEqual([first.ok, first.changed, first.conflicts], [true, true, []])
      const [booking] = await prisma.booking.findMany()
      assert.equal(booking.bookedAt, null)
      // Read again: nothing changes, even with a new UID.
      const [second] = await syncCalendars({ now: later(11), fetcher: calendar(['2027-01-20', '2027-01-23', 'new-uid']) })
      assert.equal(second.changed, false)
      assert.equal(await prisma.booking.count(), 1)
      await assert.rejects(record.changeStay(booking.id, { to: '2027-01-24' }, 'ADMIN'), broken(/zaključani/))
      await assert.rejects(record.changeStay(booking.id, { channel: 'PHONE' }, 'ADMIN'), broken(/zaključan/))
      await assert.rejects(record.cancelStay(booking.id, 'ADMIN'), broken(/otkazuje na platformi/))
      await record.setPrice(booking.id, 300, 'EUR', 'ENTRY')
      await record.changeStay(booking.id, { guest: 'Lukas Weber', country: 'DE' }, 'ENTRY')
      // A reservation that appears later was booked just now.
      await syncCalendars({ now: later(22), fetcher: calendar(['2027-01-20', '2027-01-23'], ['2027-02-01', '2027-02-03']) })
      assert.equal((await prisma.booking.findFirst({ orderBy: { checkIn: 'desc' } }))?.bookedAt?.toISOString(), later(22).toISOString())
    })

    test('a calendar is not read more often than allowed, whoever asks', async () => {
      await connect()
      let reads = 0
      const fetcher = async () => { reads += 1; return calendar()() }
      await Promise.all(Array.from({ length: 5 }, () => syncCalendars({ now: NOW, fetcher })))
      await syncCalendars({ now: later(5), fetcher })
      assert.equal(reads, 1)
      await syncCalendars({ now: later(11), fetcher })
      assert.equal(reads, 2)
    })

    test('a cancelled reservation frees the dates only after it stayed away', async () => {
      await connect()
      await syncCalendars({ now: NOW, fetcher: calendar(['2027-01-20', '2027-01-23']) })
      await syncCalendars({ now: later(11), fetcher: calendar() })
      assert.deepEqual(await stays(), [['2027-01-20', '2027-01-23', 'CONFIRMED', null]])
      await syncCalendars({ now: later(22), fetcher: calendar() })
      assert.deepEqual(await stays(), [['2027-01-20', '2027-01-23', 'CANCELLED', null]])
      assert.equal((await loadAdminData(NOW)).cancelled.length, 1)
      assert.equal((await history()).at(-1), 'Otkazano na platformi: Booking, Cataleya 1, 20. do 23. januara 2027.')
      await syncCalendars({ now: later(33), fetcher: calendar(['2027-01-20', '2027-01-23']) })
      assert.deepEqual(await stays(), [['2027-01-20', '2027-01-23', 'CONFIRMED', null]])
    })

    test('a calendar that cannot be read changes nothing', async () => {
      await connect()
      await syncCalendars({ now: NOW, fetcher: calendar(['2027-01-20', '2027-01-23']) })
      const [result] = await syncCalendars({ now: later(11), fetcher: async () => '<html>Sign in</html>' })
      assert.equal(result.ok, false)
      assert.equal((await stays())[0][2], 'CONFIRMED')
      const data = await loadAdminData(NOW)
      assert.equal(findTasks(data).brokenFeeds.length, 1)
      await syncCalendars({ now: later(22), fetcher: calendar(['2027-01-20', '2027-01-23']) })
      assert.equal(findTasks(await loadAdminData(NOW)).brokenFeeds.length, 0)
    })

    test('two guests in the same nights are reported once', async () => {
      await connect()
      await record.addStay(phone(), 'ENTRY', NOW)
      const fetcher = calendar(['2027-01-22', '2027-01-25'])
      const [first] = await syncCalendars({ now: NOW, fetcher })
      assert.deepEqual(first.conflicts, [{
        apartmentName: 'Cataleya 1', stays: ['Booking, Cataleya 1, 22. do 25. januara 2027.', 'Telefon, Cataleya 1, 20. do 23. januara 2027.'],
      }])
      const [second] = await syncCalendars({ now: later(11), fetcher })
      assert.deepEqual(second.conflicts, [])
      assert.equal(findTasks(await loadAdminData(NOW)).overlaps.length, 1)
    })

    test('Booking closes the dates of our guest: known dates are quiet, unknown ones are asked about', async () => {
      const feed = await connect()
      const direct = await record.addStay(phone(), 'ENTRY', NOW)
      await syncCalendars({ now: NOW, fetcher: calendar(['2027-01-20', '2027-01-23']) })
      assert.deepEqual((await stays()).map((s) => s[3]).sort(), ['SAME_DATES', null])
      let data = await loadAdminData(NOW)
      assert.equal(data.questions.length, 1)
      assert.equal(data.stays.length, 1)
      assert.equal(data.cancelled.length, 0)
      const [question] = data.questions

      await record.answerClosure(question.id, true, 'ENTRY')
      await syncCalendars({ now: later(11), fetcher: calendar(['2027-01-20', '2027-01-23', 'other-uid']) })
      data = await loadAdminData(NOW)
      assert.equal(data.questions.length, 0)
      assert.equal(await prisma.booking.count(), 2)

      // "No, that is another guest": now it is a real double booking.
      await record.answerClosure(question.id, false, 'ENTRY')
      assert.equal(findTasks(await loadAdminData(NOW)).overlaps.length, 1)
      await record.answerClosure(question.id, true, 'ENTRY')

      // The dates are open again on the platform, so the note goes away.
      await syncCalendars({ now: later(22), fetcher: calendar() })
      await syncCalendars({ now: later(33), fetcher: calendar() })
      assert.equal(await prisma.booking.count(), 1)

      // The platform has read our calendar in the meantime: nothing to ask.
      await prisma.channelFeed.update({ where: { id: feed.id }, data: { lastPulledAt: new Date(direct.updatedAt.getTime() + 1000) } })
      await syncCalendars({ now: later(44), fetcher: calendar(['2027-01-20', '2027-01-23']) })
      data = await loadAdminData(NOW)
      assert.deepEqual([data.questions.length, data.stays.length, data.cancelled.length], [0, 1, 0])
    })

    test('a guest who left early or never came can be cancelled by hand, once the platform drops the stay', async () => {
      await connect()
      await syncCalendars({ now: NOW, fetcher: calendar(['2027-01-09', '2027-01-15']) })
      await syncCalendars({ now: later(11), fetcher: calendar() })
      await syncCalendars({ now: later(60), fetcher: calendar() })
      const [stay] = (await loadAdminData(NOW)).stays
      assert.equal(stay.vanished, true)
      assert.equal((await record.cancelStay(stay.id, 'ENTRY')).status, 'CANCELLED')
    })

    test('links: checked before saving, never the same twice, never in the history', async () => {
      const feed = await openFeed('a1', 'AIRBNB')
      assert.equal((await openFeed('a1', 'AIRBNB')).id, feed.id)
      assert.match(exportPath(feed), /^\/icalendar\/[\w-]{32}\.ics$/)
      await assert.rejects(saveImportUrl(feed.id, 'http://example.com/a.ics', 'ADMIN', calendar()), broken(/https/))
      await assert.rejects(saveImportUrl(feed.id, `https://www.example.com${exportPath(feed)}`, 'ADMIN', calendar()), broken(/naš link/))
      await assert.rejects(saveImportUrl(feed.id, 'https://example.com/a', 'ADMIN', async () => 'nope'), broken(/nije kalendar/))
      await saveImportUrl(feed.id, ' webcal://example.com/tajna-adresa.ics ', 'ADMIN', calendar())
      const other = await openFeed('a2', 'AIRBNB')
      await assert.rejects(saveImportUrl(other.id, 'https://example.com/tajna-adresa.ics', 'ADMIN', calendar()), broken(/već upisan za Airbnb, Cataleya 1/))
      assert.ok(!(await history()).join().includes('tajna'))
      await assert.rejects(openFeed('a1', 'PHONE'), broken(/platformu/))
    })

    test('our calendar: other guests and closed dates, nothing private, not the platform\'s own', async () => {
      const booking = await connect('BOOKING')
      const airbnb = await connect('AIRBNB')
      const fetcher = async (address: string) => address.endsWith('BOOKING')
        ? calendar(['2027-01-20', '2027-01-23'])()
        : calendar(['2027-02-01', '2027-02-04', 'x', 'Reserved'], ['2027-03-01', '2027-03-05', 'y', 'Airbnb (Not available)'])()
      await syncCalendars({ now: NOW, fetcher })
      await record.addStay(phone({ from: '2027-01-25', to: '2027-01-26' }), 'ENTRY', NOW)
      await prisma.blockedDate.create({ data: { apartmentId: 'a1', startDate: record.atNoon('2027-02-10'), endDate: record.atNoon('2027-02-12'), reason: 'Krečenje' } })

      const text = await exportCalendar(booking.exportToken, true, NOW)
      assert.ok(text && !/Amra|Hod|387|Telefon|Kre/.test(text))
      const dates = (value: string | null) => parseCalendar(value!).map((e) => [e.start, e.end])
      assert.deepEqual(dates(text), [['2027-01-07', '2027-01-08'], ['2027-01-25', '2027-01-26'], ['2027-02-01', '2027-02-04'], ['2027-02-10', '2027-02-12']])
      assert.deepEqual(dates(await exportCalendar(airbnb.exportToken, false, NOW)).slice(1), [['2027-01-20', '2027-01-23'], ['2027-01-25', '2027-01-26'], ['2027-02-10', '2027-02-12']])
      assert.equal(await exportCalendar('x'.repeat(32), true, NOW), null)
      const feeds = await prisma.channelFeed.findMany({ orderBy: { channel: 'desc' } })
      assert.deepEqual(feeds.map((f) => f.lastPulledAt?.toISOString() ?? null), [NOW.toISOString(), null])
    })
  })

  describe('platform report', () => {
    const header = ['Book Number', 'Guest Name(s)', 'Check-in', 'Check-out', 'Booked on', 'Status', 'Price', 'Commission Amount', 'Booker country', 'Unit type']
    const report = {
      channel: 'BOOKING', apartments: {}, rows: [
        header,
        ['111', 'Lukas Weber', '2027-01-20', '2027-01-23', '2026-12-01', 'ok', '240.5 EUR', '31.27 EUR', 'de', 'Cataleya 1 - Two-Bedroom'],
        ['112', 'Emre Kaya', '2026-07-01', '2026-07-05', '2026-05-01', 'ok', '400 EUR', '52 EUR', 'tr', 'Cataleya 2 - Studio'],
        ['113', 'Ivana Horvat', '2027-01-25', '2027-01-27', '2026-12-10', 'cancelled_by_guest', '150 EUR', '', 'hr', 'Cataleya 1 - Two-Bedroom'],
      ],
    }

    test('fills in prices, adds older stays, and the second time changes nothing', async () => {
      await connect()
      await syncCalendars({ now: NOW, fetcher: calendar(['2027-01-20', '2027-01-23'], ['2027-01-25', '2027-01-27'], ['2027-01-21', '2027-01-22']) })
      const preview = await previewImport(report)
      assert.deepEqual(preview.plan.steps.map((s) => s.type).sort(), ['ADD', 'CANCEL', 'FILL'])
      assert.equal(await prisma.booking.count({ where: { verifiedAt: { not: null } } }), 0)

      const saved = await saveImport(report, 'IMPORT', NOW)
      assert.deepEqual([saved.filled, saved.added, saved.cancelled], [1, 1, 1])
      const filled = await prisma.booking.findFirstOrThrow({ where: { externalRef: '111' } })
      assert.deepEqual([filled.totalPrice, filled.commissionAmount, filled.guestCountry, filled.guestName, filled.priceCurrency], [240.5, 31.27, 'DE', 'Lukas Weber', 'EUR'])
      await assert.rejects(record.setPrice(filled.id, 1, 'EUR', 'ADMIN'), broken(/zaključana/))
      const lines = (await history()).length

      const again = await saveImport(report, 'IMPORT', later(60))
      assert.deepEqual([again.filled, again.added, again.cancelled], [0, 0, 0])
      assert.equal((await history()).length, lines)
      assert.equal(again.plan.notInReport.length, 1)

      const data = await loadAdminData(NOW, { settlement: true })
      const july = buildReport({ from: '2026-07-01', to: '2026-08-01', stays: data.stays, cancelled: data.cancelled, blocks: data.blocks, apartmentIds: ['a2'], rates: data.rates })
      assert.deepEqual([july.revenue, july.commission, july.leadDays], [400, 52, 61])
    })

    test('a report without apartment names asks which apartment it is for', async () => {
      const rows = report.rows.slice(0, 2).map((row) => row.slice(0, -1))
      assert.deepEqual((await previewImport({ ...report, rows })).unknownNames, [''])
      const saved = await saveImport({ ...report, rows, apartments: { '': 'a1' } }, 'IMPORT', NOW)
      assert.equal(saved.added, 1)
      await assert.rejects(previewImport({ ...report, rows: [['nesto']] }), broken(/dolazak/))
    })
  })

  test('rates are changed with a trace', async () => {
    const before = await record.getReportSettings()
    assert.deepEqual([before.partnerRate, before.partnerName, before.reminderOn], [0, '', false])
    await record.saveReportSettings({ bookingRate: 12.5, partnerRate: 7, reminderOn: true }, 'ADMIN')
    assert.deepEqual((await history()).sort(), ['Obračun: provizija Bookinga (%) 15 → 12,5; dogovoreni dio (%) 0 → 7.', 'Postavke: podsjetnik mailom ne → da.'])
    await assert.rejects(record.saveReportSettings({ partnerRate: 80 }, 'ADMIN'), broken(/između/))
  })

  test('the password of the settlement is chosen once, and only it opens the page', async () => {
    const access = await import('@/lib/partnerAccess')
    const { getSessionSecret, signToken } = await import('@/lib/session')
    process.env.ADMIN_PASSWORD = 'owner-password'
    const soon = Date.now() + 60_000
    assert.equal(await access.partnerPasswordIsSet(), false)
    assert.equal(await access.checkPartnerPassword(''), false)
    await assert.rejects(access.createPartnerPass(soon))

    assert.equal(await access.setPartnerPassword('prva lozinka'), true)
    assert.equal(await access.setPartnerPassword('druga lozinka'), false, 'nobody can replace it')
    assert.equal(await access.partnerPasswordIsSet(), true)
    assert.deepEqual(await Promise.all(['prva lozinka', 'druga lozinka', 'owner-password', ''].map(access.checkPartnerPassword)), [true, false, false, false])
    assert.ok(!JSON.stringify(await prisma.partnerAccess.findMany()).includes('prva'))

    const pass = await access.createPartnerPass(soon)
    assert.equal(await access.readPartnerPass(pass), true)
    assert.equal(await access.readPartnerPass(await access.createPartnerPass(Date.now() - 1)), false)
    assert.equal(await access.readPartnerPass(await signToken({ settlement: true, expires: soon }, getSessionSecret()!)), false, 'the owner cannot make one')
    assert.equal(await access.readPartnerPass(undefined), false)

    await prisma.partnerAccess.deleteMany()
    await access.setPartnerPassword('nova lozinka')
    assert.equal(await access.readPartnerPass(pass), false, 'a new password ends the old sessions')
  })

  test('commissions and the agreed percentage are only in the history of the settlement', async () => {
    const { id } = await record.addStay(phone(), 'ENTRY', NOW)
    await record.saveReportSettings({ partnerRate: 7, partnerName: 'Test', trackFrom: '2027-01-02' }, 'PARTNER')
    await record.changeStay(id, { guests: 3, partnerShare: false }, 'PARTNER')
    // Written before the settlement was a page of its own
    await prisma.auditLog.create({ data: { actor: 'ADMIN', text: 'Postavke: dogovoreni dio (%) 0 → 7.' } })
    const texts = async (settlement: boolean, bookingId?: string) => (await record.readHistory({ take: 50, settlement, bookingId })).map((line) => line.text).sort()

    const open = await texts(false)
    assert.equal(open.length, 3)
    assert.ok(open.every((text) => !/obračun|dogovoren|partner|proviz|Test/i.test(text)), open.join('\n'))
    const closed = await texts(true)
    assert.equal(closed.length, 3)
    assert.match(closed.join('\n'), /Ne ulazi u dogovoreni dio/)
    assert.equal((await texts(false, id)).length, 2)
    assert.equal((await texts(true, id)).length, 1)
    assert.equal((await prisma.booking.findUniqueOrThrow({ where: { id } })).partnerShare, false)
  })

  test('a request from the site is confirmed once, and only while the nights are free', async () => {
    const request = { apartmentId: 'a1', name: 'Anna', email: 'anna@example.com', phone: '+49 170 1234567', checkIn: record.atNoon('2027-03-01'), checkOut: record.atNoon('2027-03-04'), message: 'Kasni dolazak', referrer: 'instagram.com' }
    const [first, second] = [await prisma.bookingInquiry.create({ data: request }), await prisma.bookingInquiry.create({ data: { ...request, name: 'Ben' } })]
    const results = await Promise.allSettled([1, 2, 3].map(() => record.confirmRequest(first.id, 90)))
    assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected', 'rejected'])
    await assert.rejects(record.confirmRequest(first.id, 90), broken(/već potvrđen/))
    await assert.rejects(record.confirmRequest(second.id, 90), broken(/već zauzete: Naš sajt/))
    assert.equal((await prisma.bookingInquiry.findUniqueOrThrow({ where: { id: second.id } })).status, 'PENDING')
    const [stay] = (await loadAdminData(NOW)).stays
    assert.deepEqual([stay.total, stay.guest, stay.notes, stay.country, stay.foundVia], [270, 'Anna', 'Kasni dolazak', 'DE', 'INSTAGRAM'])
  })

  test('closed dates', async () => {
    await record.addStay(phone(), 'ENTRY', NOW)
    await assert.rejects(record.closeNights('a1', { from: '2027-01-19', to: '2027-01-21' }, null, 'ADMIN'), broken(/već zauzete/))
    await record.closeNights('a1', { from: '2027-02-08', to: '2027-02-13' }, ' krečenje ', 'ADMIN')
    const [block] = (await loadAdminData(NOW)).blocks
    assert.deepEqual([block.from, block.to, block.reason], ['2027-02-08', '2027-02-13', 'krečenje'])
    await record.openNights(block.id, 'ADMIN')
    assert.deepEqual((await history()).slice(1), ['Zatvoreno: Cataleya 1, 8. do 13. februara 2027. Razlog: krečenje.', 'Ponovo otvoreno: Cataleya 1, 8. do 13. februara 2027.'])
  })

  test('a request from the site carries its source into the reservation', async () => {
    const inquiry = await prisma.bookingInquiry.create({
      data: {
        apartmentId: 'a1', name: 'Anna', email: 'anna@example.com', phone: '+49 170 1234567', checkIn: record.atNoon('2027-03-01'), checkOut: record.atNoon('2027-03-04'),
        referrer: 'google.com', utmSource: 'google', utmMedium: 'cpc', utmCampaign: 'ilidza',
      },
    })
    const source = sourceOfRequest(inquiry)
    assert.deepEqual([source.channel, source.foundVia, source.marketing, source.guestCountry], ['WEB', 'GOOGLE', 'google / cpc / ilidza', 'DE'])
    await prisma.booking.create({
      data: { apartmentId: 'a1', checkIn: inquiry.checkIn, checkOut: inquiry.checkOut, status: 'CONFIRMED', source: 'WEBSITE', totalPrice: 270, ...source },
    })
    const [stay] = (await loadAdminData(NOW)).stays
    assert.deepEqual([stay.channel, stay.foundVia, stay.locked, stay.fromPlatform], ['WEB', 'GOOGLE', true, false])
  })
})
