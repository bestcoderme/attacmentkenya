# Attachment Kenya

A multi-organization student attachment platform connecting students, higher education institutions, employers and insurance providers.

## Technology

- React + Vite
- Firebase Authentication (identity provider)
- Supabase PostgreSQL, Storage and Row Level Security
- GitHub for source control

## Local setup

1. Install Node.js (LTS).
2. Clone this repository.
3. Run `npm install`.
4. Copy `.env.example` to `.env.local` and fill in Firebase and Supabase public client configuration.
5. Run `npm run dev`.

## Authentication architecture

Firebase Authentication owns sign-in and user identity. Supabase receives the Firebase ID token through the `accessToken` callback and applies PostgreSQL RLS. Do not enable Supabase password authentication for this client.

Supabase project URL: https://cmkrpouruqkugxguewdf.supabase.co

In Supabase Dashboard → Authentication → Sign In / Providers → Third-Party Auth, add Firebase and set Firebase Project ID to the dedicated Attachment Kenya Firebase project ID.

Firebase ID tokens must contain the custom claim `role: "authenticated"` for Supabase's authenticated database role. Assign this securely using Firebase Admin SDK / Cloud Functions; never attempt to grant this role from browser code.

RLS policies use the Firebase UID claim (`auth.jwt()->>'sub'`). Firebase UIDs are text, not UUIDs.

## Important security notes

- Never commit `.env.local`, Firebase service-account JSON, Supabase secret keys or service-role keys.
- The browser may use Firebase web config and the Supabase publishable key.
- Keep student records private and enforce institution-level authorization on every relevant table and API.
- Institution verification is required before a student is treated as an officially enrolled student.
- An employer's offer and an institution's placement approval are separate decisions.

## Initial database foundation

The first migration establishes organizations, organization users, branches, institutions, faculties, departments, programmes, permanent student accounts, institution memberships, institution-link requests, verification logs and audit logs. Supabase-managed schemas are retained.
