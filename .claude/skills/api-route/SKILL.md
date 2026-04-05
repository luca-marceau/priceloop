---
name: api-route
description: Create a new Next.js API route handler for PriceLoop. Use when the user says "nouvelle route API", "new API route", "crée un endpoint", "add API endpoint", or "ajoute une route".
---

# API Route — PriceLoop

## What to Do

1. **Create the route file** at `app/api/[name]/route.ts`
   - Use Next.js App Router Route Handlers
   - Include proper HTTP methods (GET, POST, PUT, DELETE)
   - Validate auth via Supabase server client
   - Return proper JSON responses with status codes
   - Handle errors gracefully

2. **Add TypeScript types** for request/response bodies

3. **Provide a curl command** to test the endpoint

## Conventions
- Always check authentication first
- Return JSON: `{ data: T }` or `{ error: string }`
- Status codes: 200, 201, 400, 401, 404, 500
- Validate request body before processing
- Log errors server-side, return safe messages to client

## Example

For "nouvelle route API scrape":

### File: app/api/scrape/route.ts
```typescript
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { product_id, competitor_id } = body

    if (!product_id || !competitor_id) {
      return NextResponse.json(
        { error: "product_id and competitor_id are required" },
        { status: 400 }
      )
    }

    // Business logic here

    return NextResponse.json({ data: { status: "scraping_started" } }, { status: 201 })
  } catch (error) {
    console.error("Scrape API error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
```

### Test with curl
```bash
curl -X POST http://localhost:3000/api/scrape \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{"product_id": "xxx", "competitor_id": "yyy"}'
```
