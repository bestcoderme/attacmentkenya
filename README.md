# Attachment Kenya

A multi-organization student attachment platform connecting students, higher education institutions, employers and insurance providers.

## Technology

- React + Vite (web application)
- Firebase Authentication (identity provider)
- Firebase Cloud Functions (trusted registration and custom claims)
- Supabase PostgreSQL and Row Level Security (application database)
- GitHub Actions (automated build checks)

## Run locally on Windows

1. Install Node.js 22 LTS and Git.
2. Open VS Code.
3. Open Terminal → New Terminal.
4. Run:

```powershell
git clone https://github.com/bestcoderme/attacmentkenya.git
cd attacmentkenya
npm install
Copy-Item .env.example .env.local
npm run dev
```

5. Open the local URL printed by Vite (normally http://localhost:5173).

Edit files in VS Code and save; Vite refreshes the browser. To get later GitHub changes:

```powershell
git pull origin main
npm install
```

To send your local changes to GitHub:

```powershell
git add .
git commit -m "Describe your changes"
git push origin main
```

Never commit `.env.local`, service-account JSON, Firebase Admin credentials, or Supabase secret/service-role keys.

## Environment configuration

Copy `.env.example` to `.env.local`. The browser app needs the Firebase web configuration and Supabase publishable key shown in the example. These are client configuration values, not administrator secrets.

## Authentication and access design

Attachment Kenya uses the existing Firebase project `enemind-992f5` for identity and Supabase project `cmkrpouruqkugxguewdf` for application data.

The Firebase Authentication directory is shared with Enemind. Signing in with Firebase does **not** by itself grant Attachment Kenya access. A person must explicitly complete the Attachment Kenya registration flow. The trusted callable Cloud Function `activateAttachmentKenyaAccount` then assigns the custom claims needed for Supabase third-party authentication, including `role: "authenticated"` and `attachment_kenya_access: true`.

Do not add a blanket Firebase Auth user-created trigger or grant claims to all users in this shared Firebase project. The registration function must only be called from the Attachment Kenya registration journey. Custom claims are merged with existing claims to avoid removing claims used by other applications.

### Supabase third-party authentication setup

In Supabase Dashboard → Authentication → Sign In / Providers → Third-Party Auth, add Firebase and set the Firebase Project ID to `enemind-992f5`.

Supabase RLS checks the Firebase UID with `auth.jwt()->>'sub'` and Attachment Kenya eligibility with `auth.jwt()->>'attachment_kenya_access'`. Firebase UIDs are text, not UUIDs.

## Deploy Firebase Functions

After installing Firebase CLI and signing in to an account with access to the `enemind-992f5` project:

```powershell
npm install -g firebase-tools
firebase login
firebase use enemind-992f5
cd functions
npm install
cd ..
firebase deploy --only functions
```

The first deployment may ask you to enable required Google Cloud APIs and configure billing for Cloud Functions. Do not upload service-account keys to GitHub.

## GitHub Actions

Every push to `main` and every pull request runs:
- A production Vite build.
- A JavaScript syntax check for Firebase Cloud Functions.

These checks do not deploy the application or Firebase Functions.

## Current database foundation

The first Supabase migration establishes organizations, organization users, branches, institutions, faculties, departments, programmes, permanent student accounts, institution memberships, institution-link requests, verification logs and audit logs. Institution verification remains separate from platform account registration.
