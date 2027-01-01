# Cataleya Residence

Luxury apartment booking site for Cataleya Residence, Sarajevo.

## Stack

- Next.js 15
- PostgreSQL + Prisma
- Tailwind CSS
- Resend (booking emails)

## Local development

```bash
npm install
cp .env.example .env
# Edit .env with your database and API keys
npx prisma db push
npm run db:seed
npm run dev
```

Open http://localhost:3000 — admin panel at `/admin/login`.

## Deploy on Vercel

1. Push this repo to GitHub (images use **Git LFS**).
2. Import the repo at [vercel.com/new](https://vercel.com/new).
3. Add environment variables (same as `.env.example`):
   - `DATABASE_URL` — use [Supabase](https://supabase.com), [Neon](https://neon.tech), or Vercel Postgres.
     With Supabase, Vercel must use the **transaction pooler**: port `6543` with
     `?pgbouncer=true&connection_limit=1` at the end, e.g.
     `postgresql://postgres.<project>:<password>@aws-1-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1`.
     The session pooler (port `5432`) allows only 15 connections: builds then fail with
     `EMAXCONNSESSION` and pages return 500. Keep port `5432` in your local `.env` for `prisma db push`.
   - `RESEND_API_KEY`
   - `RESEND_FROM_EMAIL` — a sender address verified with Resend
   - `BOOKING_EMAIL` — one or more addresses, separated by commas, that get new booking requests
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET` (optional — if unset, admin sessions are signed with `ADMIN_PASSWORD`)
   - `NEXT_PUBLIC_UMAMI_WEBSITE_ID` (optional — another Umami website instead of the one in `lib/analytics.ts`)
   - `ENTRY_PASSWORD` (optional — second login, user `unos`, that sees only the daily record and reservations)
   - `CRON_SECRET` (optional — protects the daily job in `vercel.json`; Vercel sends it by itself)
4. Build command: the default `npm run build`. It also updates the database, see "Database updates".
5. Initialize an empty production database once:
   ```bash
   npx prisma db push
   ```
   Do not run `db:update-apartments` any more: it is outdated and would rename the live apartments
   (on the live site maison-noire is Cataleya 2 at €70 and lumiere-apartment is Cataleya 3 at €80).
   Apartment texts and facts are updated with `npm run content:apply` (see "Apartment content").
   Do not run `db:seed` against a live database; it deletes existing reservations (it refuses unless
   `SEED_ALLOW_RESET=1` is set in production).

## Database updates

New tables and columns for the live database are SQL files in `prisma/updates`. A production build
runs all of them before `next build` (`scripts/apply-db-updates.mjs`). They only add things and are
safe to run again; if one fails, the build stops and the version that is online stays online.
After changing `prisma/schema.prisma`, add a new file there with `IF NOT EXISTS` statements
(`tests/dbUpdates.test.ts` checks the form). On your own computer `npx prisma db push` is enough.

## Tests

```bash
npm test                      # rules and calculations, no database (Node 22 or newer)
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/cataleya_test npm test
```

The second line also runs `tests/db.test.ts` on a real database. It is emptied before every test, so it
must be a local one with "test" in its name; prepare it with `npx prisma db push`.

## Git LFS

Large images and videos are stored with Git LFS. Install [Git LFS](https://git-lfs.com/) before cloning:

```bash
git lfs install
git clone https://github.com/MirsadHadzic/cataleya-residence.git
```

## Languages

The public site is in English (current URLs, no prefix), Bosnian (`/bs`), German (`/de`),
Turkish (`/tr`) and Arabic (`/ar`, right to left). The admin stays in Bosnian.

- Interface texts: `messages/<language>.json`. Every file has the same keys as `messages/en.json`;
  a missing key falls back to English.
- Apartment texts: English is edited in the admin. The other languages are in
  `content/apartmentTranslations.ts` and are shown only while the English text in the admin
  still matches `prisma/apartment-content.json`, so an edit in the admin is never hidden by an
  old translation (it shows in English until the translation is updated).
- Routes, language names and helpers: `i18n/routing.ts`. Language detection and the admin login
  check share `middleware.ts`.

## Apartment content

`prisma/apartment-content.json` holds the checked apartment texts and facts (Booking.com listings,
11 December 2026). On a production build `scripts/apply-apartment-content.mjs` writes them into the
database once, only for apartments that still have the old template text, and never touches prices.
Run it by hand with `npm run content:apply` (needs `DATABASE_URL`).

## Getting here, Nearby, Sarajevo, FAQ

Places, travel times and map routes are in `lib/locationGuide.ts` (routes and coordinates
© OpenStreetMap contributors); their names and descriptions are in `messages/*.json`.

## Visit statistics

The public site sends anonymous visit statistics to [Umami Cloud](https://cloud.umami.is/analytics/eu/websites)
(no cookies, so no consent banner). The website ID is in `lib/analytics.ts`;
`NEXT_PUBLIC_UMAMI_WEBSITE_ID` can override it (read at build time, so redeploy after changing it).
Umami counts visits only on the domain in `NEXT_PUBLIC_SITE_URL` (with and without `www`),
so Vercel previews and local builds are not counted.

Events (names as shown in Umami, with the property `mjesto` = where on the page):

| Event | When |
| --- | --- |
| Upit započet | first tap into the booking form (property `apartman`) |
| Upit poslan | booking request saved (`apartman`, `nocenja`, `gosti`; never names, e-mails or phones) |
| Termin zauzet | the chosen dates were already booked (`apartman`) |
| Poziv, WhatsApp, Viber, E-mail, Instagram | tap on a `tel:`, WhatsApp, Viber, `mailto:` or Instagram link |
| Upute do apartmana, Ruta na mapi | Google Maps directions to the apartments, or from them to a place in the guide |
| Google profil i recenzije, Preporuka na mapi | Google Maps link to our profile, or to a recommended place |

Links are recognised by their address in `lib/analytics.ts`, so new links are counted without
extra code. Mark a part of a page with `data-track-area="..."` to name it in `mjesto`.
Owners can stop counting their own visits in Admin → Postavke ("Ne broji moje posjete na ovom
uređaju"), once per browser.

For links posted elsewhere, add UTM tags so Umami shows the source, for example
`/?utm_source=instagram&utm_medium=social&utm_campaign=bio` (Instagram bio) or
`/?utm_source=google&utm_medium=organic&utm_campaign=gbp` (website link in the Google Business Profile).

## Daily record and reservations

The admin home page asks for everything that is missing: nights nobody has filled in, prices,
double bookings and new requests. The record starts on the day set in Admin → Postavke.

- **Every change goes through `lib/record.ts`**: no two guests in one night, platform data stays
  locked, and each change leaves a line in `audit_logs`. Reservations are never deleted, only
  cancelled (or marked as a wrong entry).
- `channel` says how a guest booked, `foundVia` where they found us (`lib/channels.ts`). Requests from
  the site bring both, from the referring website and the `utm_` tags of the link (`lib/visit.ts`).
- Days are plain `YYYY-MM-DD` text in Sarajevo time (`lib/dates.ts`); a stay is `[arrival, departure)`.
- Amounts are saved in EUR; KM uses the fixed rate (`lib/money.ts`).

## Analytics

Admin → Analitika counts everything from reservations with `lib/report.ts`: a night carries an equal
part of the price of its stay, so days, months, apartments and sources add up to the same total.
Numbers cover nights until yesterday; what is booked ahead is shown separately. The home page shows the
same numbers for a month or a year, there with the guests who have not arrived yet. "Šta dalje" is
`lib/advice.ts`.

`/admin/settlement` (Obračun) has a password of its own. It is chosen once, on the first visit with the
`admin` login; after that the page opens, and is in the menu, only for user `obracun` with that password.
Delete the row of `partner_access` to choose a new one. Commissions, the percentage of direct bookings for a
partner (off by default), what is left after both, and the history of these rates are only there.
Commission is exact when it comes from a platform's report, otherwise from the rates on that page. Other
pages and the normal Excel file must never show them.

## Booking platforms

Admin → Kanali connects an apartment with a platform through two calendar links (iCal):

1. **Their link → our site.** Reservations come in by themselves (`lib/calendarSync.ts`; what an event
   means is decided in `lib/calendarPlan.ts`).
2. **Our link → the platform.** `/icalendar/<secret>.ics` holds the taken dates of that apartment,
   without guest data and without the platform's own reservations.

Calendars are read when somebody opens an apartment page or the admin (at most once in ten minutes),
before a reservation is saved or confirmed, and once a day by the cron job in `vercel.json`. To read
them on a fixed schedule, any outside scheduler can call `POST /api/calendar/sync`.

Calendars carry only dates. Prices, commission and countries come from the platform's own report
(Booking.com: Reservations → Download, or Finance → Reservation statements; Airbnb: Earnings CSV),
which can be imported on the same page as often as you like.

Good to know:

- Booking.com writes the same text for a reservation and for a closed date. When its calendar shows the
  exact dates of one of our own guests, the host is asked who closed them.
- Platforms read our link only every few hours, so two guests can still book the same night. The admin
  and an email then say so at once. A certified channel manager would close that gap.

## Booking emails

Emails are sent with [Resend](https://resend.com) from `bookings@cataleyresidence-sarajevo.com`
(the domain is verified in Resend; its DNS records are in Vercel DNS). All texts are in `lib/email.ts`.

| When | Who gets it |
|---|---|
| A guest sends a request (dates are free) | the hosts: every address in Admin → Postavke, or `BOOKING_EMAIL` |
| The same moment | the guest: "we received your request" |
| A host confirms the request in the admin | the guest: "your booking is confirmed" |
| A host sets the request to "Otkazan" and chooses to notify | the guest: "dates not available", with a link to pick other dates |

Requests for dates that are already booked or blocked are refused on the form, before anything
is saved or sent. Admin → Postavke has a button that sends a test email and shows Resend's exact error.

## To do

- [ ] **Emails in the guest's language.** Guest emails are English only, while the site has five
  languages. The page language is saved with the request (`BookingInquiry.locale`); translate the
  four guest emails into bs, de, tr and ar (Arabic right to left). Host emails stay as they are.
- [ ] **Automatic confirmation.** Today a host confirms every request in the admin. Option: confirm
  the request automatically when the dates are free (with the same availability check as the admin
  "Potvrdi" button), send the guest the confirmation, and tell the hosts. Decide first: for which
  apartments or stays (e.g. a minimum or maximum number of nights), and whether the hosts can still
  cancel it afterwards.
