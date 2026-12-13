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
4. Build command: `prisma generate && next build` (or use the default `npm run build` with postinstall).
5. Initialize an empty production database once:
   ```bash
   npx prisma db push
   ```
   Do not run `db:update-apartments` any more: it is outdated and would rename the live apartments
   (on the live site maison-noire is Cataleya 2 at €70 and lumiere-apartment is Cataleya 3 at €80).
   Apartment texts and facts are updated with `npm run content:apply` (see "Apartment content").
   Do not run `db:seed` against a live database; it deletes existing reservations (it refuses unless
   `SEED_ALLOW_RESET=1` is set in production).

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
  languages. Save the page language with the request (a new `locale` column on `BookingInquiry`;
  the form already sends `locale`), and translate the four guest emails into bs, de, tr and ar
  (Arabic right to left). Host emails stay as they are.
- [ ] **Automatic confirmation.** Today a host confirms every request in the admin. Option: confirm
  the request automatically when the dates are free (with the same availability check as the admin
  "Potvrdi" button), send the guest the confirmation, and tell the hosts. Decide first: for which
  apartments or stays (e.g. a minimum or maximum number of nights), and whether the hosts can still
  cancel it afterwards.
