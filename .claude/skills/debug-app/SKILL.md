---
name: debug-app
description: Systematically debug PriceLoop application errors. Use when the user says "debug", "bug", "erreur", "ça marche pas", "fix", "répare", "corrige", "la page plante", "écran blanc", "500 error", "fetch failed", or pastes any error message.
---

# Debug App — PriceLoop

## Step 1: Gather Context
- Read the terminal output for server-side errors
- If a specific page is mentioned, check the relevant source files
- Identify the error type (runtime, build, type error, network, auth)

## Step 2: Check Common Issues (in order)

1. **Environment variables**
   - Read `.env.local`
   - Verify NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY exist and are non-empty
   - URL must start with `https://` and end with `.supabase.co`

2. **Supabase connection**
   - curl the Supabase URL to confirm the project is reachable
   - If 403/404: project may be paused, tell user to restore at supabase.com
   - If timeout: network issue

3. **TypeScript errors**
   - Run `npx tsc --noEmit` to find type errors
   - Fix type mismatches before anything else

4. **Import errors**
   - Check for missing imports, wrong paths
   - Verify @/ alias is configured in tsconfig.json

5. **Supabase queries**
   - Check table names match the actual schema
   - Verify RLS policies allow the current user's query
   - Test the query in Supabase dashboard SQL editor

6. **Middleware issues**
   - Read middleware.ts
   - Check if it properly handles the auth session
   - Verify it doesn't block public routes (/, /login, /signup)

## Step 3: Fix and Verify
- Make the minimal fix needed
- Explain what was wrong and why
- Refresh the browser or restart the server
- Confirm the fix works

## Rules
- Always explain the root cause, not just the fix
- Never change .env.local without asking the user first
- If the fix requires Supabase changes (schema, RLS), provide the SQL and let the user run it
- After fixing, check that no other pages broke
