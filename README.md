# Badminton Scoreboard

A public Next.js scoreboard for tracking doubles badminton matches, player
standings, constructor-style pair standings, and shareable scorecard images.

## Features

- Add any number of two-versus-two matches per day.
- Paste chat-style match summaries and preview/import several matches at once.
- Keep score updates behind a shared admin PIN while leaderboards remain public.
- Track daily, weekly, monthly, quarterly, yearly, and all-time standings.
- Rank individual players and unordered doubles pairs by wins, win rate, score
  differential, then name.
- Edit or delete public match entries for quick score corrections.
- Export current standings as Story or Square PNG cards for WhatsApp,
  Instagram, or download.

## Development

```bash
npm install
npm run db:generate
npm run test
npm run lint
npm run build
npm run dev
```

Create `.env.local` from `.env.example` and set:

- `DATABASE_URL`: Neon Postgres connection string.
- `SCORE_ADMIN_PIN`: shared PIN required by score mutation APIs.

The app uses standard Next.js on Vercel, Neon Postgres, and Drizzle migrations
in `drizzle/`.

## Deployment

1. Create a Vercel project from `thisisvikaas/badminton-scoreboard`.
2. Provision Neon Postgres and set `DATABASE_URL` in Vercel for production and
   preview.
3. Set encrypted Vercel env var `SCORE_ADMIN_PIN`.
4. Run `npm run db:migrate` with production `DATABASE_URL`.
5. Deploy with Vercel and attach `badminton.vikaspareek.com`.
6. Add the Vercel-provided DNS record for `badminton.vikaspareek.com` at the
   domain registrar.

## Data Migration

If the old ChatGPT-hosted scoreboard data can be exported, load those players
and matches into Neon before launch. If that backend remains blocked by
workspace authentication, seed the known June 22 results once:

```bash
DATABASE_URL="postgresql://..." npm run db:seed-known
```
