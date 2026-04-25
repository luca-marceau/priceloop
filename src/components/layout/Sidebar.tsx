'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Zap,
  Package,
  Eye,
  TrendingUp,
  ShieldCheck,
  LogOut,
  Clock,
  Settings,
  Plug,
  CreditCard,
  HelpCircle,
  FileText,
  ChevronUp,
  User,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { signOut } from '@/app/[locale]/auth/actions'
import type { Pharmacy } from '@/types'
import { useTranslations } from 'next-intl'

const navKeys = [
  { href: '/dashboard', key: 'dashboard', icon: LayoutDashboard },
  { href: '/actions', key: 'actions', icon: Zap },
  { href: '/catalogue', key: 'catalogue', icon: Package },
  { href: '/veille', key: 'veille', icon: Eye },
  { href: '/performance', key: 'performance', icon: TrendingUp },
] as const

interface SidebarProps {
  pharmacy: Pharmacy | null
  userEmail: string | null
  isAdmin: boolean
}

export function Sidebar({ pharmacy, userEmail, isAdmin }: SidebarProps) {
  const pathname = usePathname()
  const t = useTranslations('nav')
  const tTrial = useTranslations('trial')
  const tSidebar = useTranslations('sidebar')
  const tSettings = useTranslations('settings')

  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [menuOpen])

  const sub = pharmacy?.subscription_status ?? 'trialing'
  const planLabel = sub === 'trialing'
    ? tSettings('statusLabels.trialing')
    : sub === 'active'
      ? (pharmacy?.plan ?? 'Pro')
      : tSettings(`statusLabels.${sub}`)

  const settingsLinks = [
    { href: '/settings?tab=info', label: tSettings('tabs.info'), icon: User },
    { href: '/settings?tab=integrations', label: tSettings('tabs.integrations'), icon: Plug },
    { href: '/settings?tab=upgrade', label: tSettings('tabs.upgrade'), icon: CreditCard },
    { href: '/settings?tab=help', label: tSettings('tabs.help'), icon: HelpCircle },
    { href: '/settings?tab=legal', label: tSettings('tabs.legal'), icon: FileText },
  ]

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-white/10 bg-[#0a0f1e]">
      {/* Logo */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-6">
        <Link href="/dashboard" className="text-lg font-bold tracking-tight">
          <span className="text-blue-400">Price</span>
          <span className="text-white">Loop</span>
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 p-3">
        {navKeys.map(({ href, key, icon: Icon }) => {
          const active = pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-blue-500/15 text-blue-400'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white',
              )}
            >
              <Icon className="h-4 w-4" />
              {t(key)}
            </Link>
          )
        })}

        {isAdmin && (
          <Link
            href="/admin"
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              pathname.startsWith('/admin')
                ? 'bg-blue-500/15 text-blue-400'
                : 'text-slate-400 hover:bg-white/5 hover:text-white',
            )}
          >
            <ShieldCheck className="h-4 w-4" />
            {t('admin')}
          </Link>
        )}
      </nav>

      {/* Trial indicator */}
      {pharmacy?.trial_ends_at && pharmacy.subscription_status === 'trialing' && (() => {
        const daysLeft = Math.max(0, Math.ceil((new Date(pharmacy.trial_ends_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        return (
          <div className="mx-3 mb-1 rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-blue-400" />
              <span className="text-xs font-medium text-blue-300">
                {tTrial('label', { daysLeft })}
              </span>
            </div>
          </div>
        )
      })()}

      {/* Pharmacy profile + dropdown menu */}
      <div className="relative border-t border-white/10 p-3" ref={menuRef}>
        {/* Dropdown menu */}
        {menuOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 overflow-hidden rounded-xl border border-white/10 bg-[#0d1424] shadow-2xl shadow-black/50">
            <div className="p-1.5">
              {settingsLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
                >
                  <link.icon className="h-3.5 w-3.5" />
                  {link.label}
                </Link>
              ))}
            </div>
            <div className="border-t border-white/10 p-1.5">
              <form action={signOut}>
                <button
                  type="submit"
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t('signOut')}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Profile button */}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-white/[0.05]"
        >
          <div className="flex-1 min-w-0 text-left">
            <p className="truncate text-sm font-medium text-white">
              {pharmacy?.name ?? tSidebar('pharmacy')}
            </p>
            <p className="truncate text-[10px] text-slate-500">{planLabel} · {userEmail}</p>
          </div>
          <ChevronUp className={cn(
            'h-4 w-4 shrink-0 text-slate-500 transition-transform',
            menuOpen ? 'rotate-0' : 'rotate-180',
          )} />
        </button>
      </div>
    </aside>
  )
}
