# Badminton Scoreboard

A public Codex Site for tracking doubles badminton matches, player standings,
constructor-style pair standings, and shareable scorecard images.

## Features

- Add any number of two-versus-two matches per day.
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

The app uses the Sites vinext starter, Cloudflare D1 via binding `DB`, and
Drizzle migrations in `drizzle/`.
