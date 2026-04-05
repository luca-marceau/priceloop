import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { CompetitorPrice } from '@/types'
import ProductsPageClient from '@/components/products/ProductsPageClient'

export default async function ProductsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <h1 className="text-xl font-bold text-gray-900">Aucune pharmacie liée</h1>
        <p className="mt-2 max-w-md text-sm text-gray-500">
          Votre compte n&apos;est pas encore rattaché à une pharmacie.
          Contactez votre administrateur ou attendez votre invitation.
        </p>
      </div>
    )
  }

  // Fetch products
  const { data: products } = await supabase
    .from('products')
    .select('*')
    .eq('pharmacy_id', pharmacyUser.pharmacy_id)
    .order('name')

  // Fetch latest competitor prices for all products in this pharmacy
  const productIds = (products ?? []).map(p => p.id)

  const { data: competitorPrices } = productIds.length > 0
    ? await supabase
        .from('competitor_prices')
        .select('*')
        .in('product_id', productIds)
        .eq('in_stock', true)
        .order('scraped_at', { ascending: false })
    : { data: [] }

  // Build a map: product_id → cheapest competitor price
  const cheapestByProduct: Record<string, CompetitorPrice> = {}
  for (const cp of (competitorPrices ?? []) as CompetitorPrice[]) {
    const existing = cheapestByProduct[cp.product_id]
    if (!existing || cp.price < existing.price) {
      cheapestByProduct[cp.product_id] = cp
    }
  }

  // Serialize only the fields the client needs
  const serializedProducts = (products ?? []).map(p => ({
    id: p.id as string,
    name: p.name as string,
    brand: (p.brand as string) ?? null,
    ean: p.ean as string,
    our_price: p.our_price as number,
    cost_price: (p.cost_price as number) ?? null,
    target_margin_pct: p.target_margin_pct as number,
    is_active: p.is_active as boolean,
  }))

  return (
    <ProductsPageClient
      products={serializedProducts}
      cheapestByProduct={cheapestByProduct}
    />
  )
}
