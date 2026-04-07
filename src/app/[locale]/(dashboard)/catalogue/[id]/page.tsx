import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { notFound } from 'next/navigation'
import type { Product, CompetitorPrice } from '@/types'
import ProductDetailClient from './ProductDetailClient'

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { id } = await params

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) redirect('/catalogue')

  const { data: product } = await supabase
    .from('products')
    .select('*')
    .eq('id', id)
    .eq('pharmacy_id', pharmacyUser.pharmacy_id)
    .single()

  if (!product) notFound()

  // Latest competitor prices
  const { data: competitorPrices } = await supabase
    .from('competitor_prices')
    .select('*')
    .eq('product_id', id)
    .order('scraped_at', { ascending: false })

  // Deduplicate: keep latest per competitor
  const latestByCompetitor = new Map<string, CompetitorPrice>()
  for (const cp of (competitorPrices ?? []) as CompetitorPrice[]) {
    if (!latestByCompetitor.has(cp.competitor_name)) {
      latestByCompetitor.set(cp.competitor_name, cp)
    }
  }

  return (
    <ProductDetailClient
      product={product as Product}
      latestPrices={Array.from(latestByCompetitor.values())}
    />
  )
}
