This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Technology Stack

| Technology | Version | Purpose | Status |
| --- | --- | --- | --- |
| **Next.js** | `16.4.6` | Frontend framework and App Router | Actively used |
| **React** | `19.3.0` | UI library | Actively used |
| **TypeScript** | `^5` | Programming language and type safety | Actively used |
| **Tailwind CSS** | `4.3.3` | Styling (`@tailwindcss/turbopack`) | Actively used |
| **shadcn/ui with Base UI** | `shadcn ^4.23.1`, `@base-ui/react ^1.9.0` | UI component system | Actively used |
| **React Hook Form** | `^7.92.0` | Form state management (`@hookform/resolvers ^7.0.10`) | Actively used |
| **Zod** | `^4.6.7` | Schema validation (client and Server Actions) | Actively used |
| **Axios** | `^1.21.1` | HTTP client and API communication | Installed / scaffolded in `src/services/api/client/` and `src/services/students/student-api.service.ts` for future Spring Boot backend integration; not yet called by active routes |
| **Redux Toolkit** | `^2.16.0` | State management (`react-redux ^9.3.1`) | Installed only — no `src/store/` directory or active imports verified |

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
