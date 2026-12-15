# Phase 1 — Item 1: Critical Security Configuration

## Scope

This change hardens startup configuration and authentication secrets. It does not change business workflows, database schema, file-storage access policy, administrator seeding, database TLS, or API documentation exposure.

## Required environment values

- `DATABASE_URL`: required. Startup rejects an empty value or the documented `[YOUR-...]` template.
- `JWT_ACCESS_SECRET`: required and must be at least 32 characters. Known placeholder prefixes such as `change-me` and `replace-with` are rejected.
- `JWT_ACCESS_EXPIRES_IN`: remains configurable; defaults to `15m`.
- `JWT_REFRESH_EXPIRES_IN`: defaults to `7d`. Supported positive units are seconds (`s`), minutes (`m`), hours (`h`), and days (`d`).

Do not commit real secrets or send them in chat. Generate a unique access secret with:

```sh
openssl rand -base64 48
```

## Supabase server client

Supabase Storage/Auth helpers are optional. To enable the backend Supabase client, configure both `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. To disable it and retain the existing local-upload fallback, leave both empty.

The backend no longer falls back to `SUPABASE_ANON_KEY` for its server-side client. The anon key is not used by this privileged server client.

## Token behavior

Access tokens are signed and verified using the same required `JWT_ACCESS_SECRET`; there is no development fallback.

Refresh tokens remain cryptographically random opaque tokens. Only their SHA-256 hashes are stored in `user_sessions`. No JWT refresh secret is required. The configured `JWT_REFRESH_EXPIRES_IN` now determines the database session expiry instead of a hardcoded seven-day interval.

## Validation and tests

Environment validation runs through Nest ConfigModule before application providers are initialized. Validation errors describe the missing or invalid setting without printing its value.

Run from `backend/`:

```sh
npm test -- --runInBand
npm run build
```

The new `src/config/env.config.spec.ts` covers missing/placeholder access secrets, Supabase credential pairing, accepted/invalid refresh durations, and duration conversion. These commands must pass in the project environment before merging this branch.
