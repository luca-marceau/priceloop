---
name: new-page
description: Create a new dashboard page for PriceLoop. Use when the user says "nouvelle page", "new page", "crée la page", "add page", or "ajoute la page" followed by a page name.
---

# New Page — PriceLoop

## What to Do

1. Create the page file at `app/(dashboard)/[name]/page.tsx`
   - Server Component by default (async function)
   - Import Supabase server client from `@/lib/supabase/server`
   - Include a heading with the page title
   - Fetch relevant data from Supabase if applicable
   - Use the standard page layout: `p-6 space-y-6`

2. Add navigation link in `components/dashboard/sidebar.tsx`
   - Add a new entry in the nav items array
   - Use an appropriate Lucide icon
   - Match the href to the new route

3. Verify the page renders by checking for TypeScript errors

## Conventions
- File naming: kebab-case for the folder, page.tsx inside
- Component naming: PascalCase + "Page" suffix (e.g., CompetitorsPage)
- Always use async Server Components for pages that fetch data
- Include basic error handling for Supabase queries
- Tailwind only for styling
- Cards: `rounded-lg border bg-white p-6 shadow-sm`
- Buttons: `rounded-md bg-black text-white px-4 py-2 hover:bg-gray-800`

## Example

For "nouvelle page competitors":

### File: app/(dashboard)/competitors/page.tsx
```tsx
import { createClient } from "@/lib/supabase/server"

export default async function CompetitorsPage() {
  const supabase = await createClient()

  const { data: competitors, error } = await supabase
    .from("competitors")
    .select("*, competitor_prices(count)")

  if (error) {
    return (
      <div className="p-6">
        <p className="text-red-500">Failed to load competitors.</p>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Competitors</h1>
      </div>

      <div className="rounded-lg border bg-white shadow-sm">
        <table className="w-full">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Name</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Products Tracked</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Last Scraped</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {competitors?.map((competitor) => (
              <tr key={competitor.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm font-medium">{competitor.name}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{competitor.competitor_prices?.[0]?.count ?? 0}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{competitor.last_scraped_at ?? "Never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
```

### Sidebar update: add to nav items array
```tsx
{ name: "Competitors", href: "/competitors", icon: Package }
```
