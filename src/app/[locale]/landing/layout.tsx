import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'PriceLoop — Intelligence tarifaire pour pharmacies indépendantes',
  description:
    'Surveillez les prix concurrents en temps réel, recevez des alertes quotidiennes actionnables et protégez vos marges sur la parapharmacie et l\'OTC.',
}

// Landing page has its own clean layout — no dashboard sidebar/nav
export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
