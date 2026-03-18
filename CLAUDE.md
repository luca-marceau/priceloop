# PRICELOOP

## What is this project?
PriceLoop is a B2B SaaS that monitors competitor prices for independent French pharmacies and sends them 3-5 daily actionable alerts to protect their margins on parapharma/OTC products.

## Tech Stack
- Frontend: Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Recharts
- Backend: Next.js API Routes, Supabase (PostgreSQL + Auth + RLS), Stripe, Resend
- Hosting: Vercel

## MVP Pages
1. Auth (login/signup)
2. Dashboard (today's alerts + stats)
3. Products (table + CSV import)
4. Alerts (list + detail view)
5. Settings
6. Admin (Luca only)

## Coding Conventions
- TypeScript strict mode
- Server components by default, 'use client' only when needed
- Tailwind for styling, shadcn/ui for components
- French UI text, English code/comments
- All monetary values in EUR as DECIMAL(10,2)
