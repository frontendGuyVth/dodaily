This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Supabase authentication

Sign-in and signup support email/password, Google and Microsoft. For social login:

1. Register a web OAuth client with Google and a web app in Microsoft Entra. In both registrations, set the redirect URI to the callback shown in Supabase, normally `https://<project-ref>.supabase.co/auth/v1/callback`.
2. In Supabase Authentication → Providers, enable Google and Azure (Microsoft) and enter each registration’s client ID and secret. Select the appropriate tenant for your Microsoft account audience.
3. In Authentication → URL Configuration, set the Site URL and allow `http://localhost:3000/auth/callback` for development and the exact HTTPS app callback for production.
4. Set DATABASE_URL to a working Postgres connection from Supabase Connect. Use the session pooler (port 5432) for an IPv4-only environment. For certificate verification, append `?sslmode=verify-full&sslrootcert=certs/supabase-root.crt` to a bare connection URL and run the app from the project root. The Prisma schema must be present before first login.
5. Test each provider in a fresh browser session. Confirm the dashboard loads, survives refresh, and redirects to sign-in after signing out.
