# GYM-STEP

GYM-STEP is a personal-training marketplace built with Next.js, Neon Postgres and Auth, Stream, and ImageKit.

## Requirements

- Node.js 20.9 or newer
- npm
- Neon, Stream, and ImageKit credentials for the features that use those services

## Local setup

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and fill in the service credentials.
3. Apply the database schema with `npm run db:migrate`.
4. Start the development server with `npm run dev`.

Optional demo data can be loaded with `npm run db:seed` after configuring Neon Auth and the database. The seed creates demo accounts; use it only on a development database.

## Production deployment

Deploy as a long-running Node.js server; this app is not a static export. Configure all required variables from `.env.example` in the hosting provider, then run:

```sh
npm ci
npm run db:migrate
npm run build
npm start
```

Set `DATABASE_URL` to the pooled connection string and `DATABASE_URL_UNPOOLED` to the direct connection string. Keep private keys and the auth cookie secret in the host's secret manager. `SENTRY_AUTH_TOKEN` is optional and is only used to upload source maps during builds.

If the public domain changes, update the allowed origin in `neon.ts` and the Neon service configuration before enabling cross-origin realtime connections.

## Deployment limitation

Program purchases and session bookings are demo-only in development. Production actions are disabled until a real payment checkout and verified payment webhook are implemented. Browser uploads are also disabled in production until ImageKit upload authorization is scoped to prevent cross-user file replacement. This build is suitable for a preview deployment, not a live paid marketplace.
