This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Contact form

Set `MONGODB_URI` in `.env.local` for development and in your hosting environment for production. Keep the URI server-only; never prefix it with `NEXT_PUBLIC_`.

Set `DATABASE_NAME` to choose the database (defaults to `protofolio`). The contact form posts to `/api/contact` and stores submissions in the `contactsubmissions` collection in that database. Chat logs and rate limits also use this database. Each submission contains `name`, `email`, `message`, `status` (`new` by default; `replied` when updated), `createdAt`, and `updatedAt`. There is no public read endpoint or admin dashboard. Email notifications are not enabled.

Each chatbot interaction is stored in the `chatlogs` collection with the visitor's question, the chatbot response, timestamp, response latency, and IP address. If MongoDB is unavailable, the chatbot still replies but that interaction cannot be saved.

The MongoDB account needs read/write access to this database and permission to create indexes. The existing rate-limit collection uses a unique key index and a TTL index. Contact submissions allow five valid requests per IP per 15-minute fixed window, independently of chat. Deploy behind a trusted proxy that overwrites `x-forwarded-for` / `x-real-ip`; do not expose the server directly with client-controlled forwarded headers. Without these headers, requests share an `unknown` rate-limit bucket.

Submissions use server-side validation, a 24 KB body cap, same-origin checks, and a hidden spam-trap field. Database failures return an error and preserve the form contents. Manage retained submissions and mark messages `replied` using your database tools; submissions do not automatically expire.

Run `npm run test:contact` for validation and API tests using database mocks, followed by `npm run lint` and `npx tsc --noEmit`. To verify a real database, start the app with a development MongoDB URI, send a message through the contact form, and confirm the document exists in `contactsubmissions`. Do not use production data for tests.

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
