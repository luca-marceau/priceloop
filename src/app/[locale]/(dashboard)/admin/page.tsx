import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { formatLocalDate } from '@/lib/locale-config'
import { getTranslations, getLocale } from 'next-intl/server'
import type { Pharmacy } from '@/types'

export default async function AdminPage() {
  const t = await getTranslations('admin')
  const locale = await getLocale()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  // Verify the user belongs to the internal admin pharmacy (plan = 'admin')
  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select()
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) redirect('/dashboard')

  const { data: myPharmacy } = await supabase
    .from('pharmacies')
    .select()
    .eq('id', pharmacyUser.pharmacy_id)
    .single()

  if (myPharmacy?.plan !== 'admin') redirect('/dashboard')

  // Admin data
  const { data: pharmacies } = await supabase
    .from('pharmacies')
    .select('*')
    .order('created_at', { ascending: false })

  const { count: totalProducts } = await supabase
    .from('products')
    .select('*', { count: 'exact', head: true })

  const { count: totalAlerts } = await supabase
    .from('price_alerts')
    .select('*', { count: 'exact', head: true })

  const allPharmacies = (pharmacies ?? []) as Pharmacy[]

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-900">{t('title')}</h1>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-500">{t('stats.pharmacies')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{allPharmacies.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-500">{t('stats.totalProducts')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{totalProducts ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-500">{t('stats.totalAlerts')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{totalAlerts ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('stats.pharmacies')}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('columns.name')}</TableHead>
                <TableHead>{t('columns.city')}</TableHead>
                <TableHead>{t('columns.plan')}</TableHead>
                <TableHead>{t('columns.subscription')}</TableHead>
                <TableHead>{t('columns.registeredAt')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allPharmacies.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>{p.city ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">{p.plan}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.subscription_status === 'active' ? 'default' : 'secondary'}>
                      {p.subscription_status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-gray-500">{formatLocalDate(p.created_at, locale)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
