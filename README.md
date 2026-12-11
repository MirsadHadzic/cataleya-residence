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
   - `DATABASE_URL` — use [Supabase](https://supabase.com), [Neon](https://neon.tech), or Vercel Postgres
   - `RESEND_API_KEY`
   - `RESEND_FROM_EMAIL` — a sender address verified with Resend
   - `BOOKING_EMAIL`
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET` (optional — if unset, admin sessions are signed with `ADMIN_PASSWORD`)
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

