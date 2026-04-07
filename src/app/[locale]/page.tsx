'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  TrendingDown,
  Clock,
  DollarSign,
  ArrowRight,
  ArrowDown,
  Menu,
  X,
  Search,
  Bell,
  BarChart3,
  Shield,
  Zap,
  ChevronDown,
  Check,
  AlertTriangle,
  Users,
  Loader2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

// ─── Fade-in on scroll animation hook ───────────────────────────────
function useFadeIn() {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true) },
      { threshold: 0.15 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return {
    ref,
    className: `transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`,
  }
}

// ─── Navbar ──────────────────────────────────────────────────────────
function Navbar() {
  const t = useTranslations('landing.nav')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const navLinks = [
    { label: t('problem'), href: '#challenge' },
    { label: t('howItWorks'), href: '#how-it-works' },
    { label: t('features'), href: '#features' },
    { label: t('beta'), href: '#beta' },
  ]

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'border-b border-white/10 bg-[#0B1120]/95 backdrop-blur-xl' : 'bg-transparent'}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-2xl font-bold text-white tracking-tight">
          <span className="text-blue-400">Price</span>Loop
        </Link>

        {/* Desktop nav */}
        <div className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-slate-300 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          ))}
          <Link
            href="/auth/login"
            className="text-sm text-slate-300 transition-colors hover:text-white"
          >
            {t('login')}
          </Link>
          <a
            href="#beta"
            className="rounded-full bg-blue-500 px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-blue-400 hover:shadow-lg hover:shadow-blue-500/25"
          >
            {t('joinBeta')}
          </a>
        </div>

        {/* Mobile burger */}
        <button
          className="text-white md:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Menu"
        >
          {mobileOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#0B1120] px-6 pb-6 md:hidden">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="block py-3 text-slate-300 hover:text-white"
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <Link
            href="/auth/login"
            className="block py-3 text-slate-300 hover:text-white"
            onClick={() => setMobileOpen(false)}
          >
            {t('login')}
          </Link>
          <a
            href="#beta"
            className="mt-3 block rounded-full bg-blue-500 px-5 py-2 text-center text-sm font-semibold text-white"
            onClick={() => setMobileOpen(false)}
          >
            {t('joinBeta')}
          </a>
        </div>
      )}
    </nav>
  )
}

// ─── Hero ───────────────────────────────────────────────────────────
function Hero() {
  const t = useTranslations('landing.hero')
  return (
    <section className="relative overflow-hidden pt-28 pb-20 lg:pt-36 lg:pb-28">
      {/* Gradient orbs */}
      <div className="pointer-events-none absolute -top-40 left-1/4 h-[600px] w-[600px] rounded-full bg-blue-500/8 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-1/4 h-[400px] w-[400px] rounded-full bg-indigo-500/8 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'40\' height=\'40\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M0 0h40v40H0z\' fill=\'none\' stroke=\'%23fff\' stroke-width=\'.5\'/%3E%3C/svg%3E")' }} />

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left — text */}
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-xs font-medium text-amber-300">
              <Zap size={14} />
              {t('badge')}
            </div>

            <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              {t('title')}{' '}
              <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
                {t('titleHighlight')}
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-400">
              {t('subtitle')}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#beta"
                className="flex items-center gap-2 rounded-full bg-blue-500 px-7 py-3 text-base font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:bg-blue-400 hover:shadow-blue-400/30 hover:-translate-y-0.5"
              >
                {t('ctaPrimary')} <ArrowRight size={18} />
              </a>
              <a
                href="#challenge"
                className="flex items-center gap-2 rounded-full border border-white/10 px-6 py-3 text-sm text-slate-300 transition-all hover:border-white/20 hover:text-white"
              >
                {t('ctaSecondary')} <ArrowDown size={16} />
              </a>
            </div>

            {/* Real stats */}
            <div className="mt-10 flex items-center gap-6 border-t border-white/10 pt-8">
              <div>
                <p className="text-2xl font-bold text-red-400">{t('stats.stat1Value')}</p>
                <p className="text-xs text-slate-500">{t('stats.stat1Label')}</p>
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div>
                <p className="text-2xl font-bold text-amber-400">{t('stats.stat2Value')}</p>
                <p className="text-xs text-slate-500">{t('stats.stat2Label')}</p>
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div>
                <p className="text-2xl font-bold text-blue-400">{t('stats.stat3Value')}</p>
                <p className="text-xs text-slate-500">{t('stats.stat3Label')}</p>
              </div>
            </div>
          </div>

          {/* Right — Product mockup */}
          <HeroMockup />
        </div>
      </div>
    </section>
  )
}

function HeroMockup() {
  const t = useTranslations('landing.mockup')
  return (
    <div className="relative">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-1 shadow-2xl shadow-blue-500/5 backdrop-blur-sm">
        <div className="flex items-center gap-2 rounded-t-xl bg-white/[0.05] px-4 py-3">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400/60" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/60" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/60" />
          </div>
          <div className="ml-4 flex-1 rounded-md bg-white/[0.05] px-3 py-1 text-xs text-slate-500">
            app.priceloop.io/actions
          </div>
        </div>
        <div className="space-y-3 p-4">
          {/* Alert with suggestion */}
          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-400" />
                <span className="text-xs font-medium text-white">{t('urgent')}</span>
              </div>
              <span className="text-[10px] text-slate-500">{t('timeAgo2h')}</span>
            </div>
            <p className="mt-2 text-xs text-slate-300">{t('alertDesc1')}</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs text-slate-500">16,90 EUR</span>
              <span className="text-slate-600">&rarr;</span>
              <span className="text-sm font-bold text-emerald-400">14,29 EUR</span>
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-400">{t('margin')}</span>
            </div>
            <div className="mt-2 flex gap-2">
              <span className="rounded-md bg-emerald-600 px-2.5 py-1 text-[10px] font-medium text-white">{t('apply')}</span>
              <span className="rounded-md border border-white/10 px-2.5 py-1 text-[10px] text-slate-400">{t('ignore')}</span>
            </div>
          </div>
          {/* Second alert */}
          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span className="text-xs font-medium text-white">{t('medium')}</span>
              <span className="ml-auto text-[10px] text-slate-500">{t('timeAgo5h')}</span>
            </div>
            <p className="mt-2 text-xs text-slate-300">{t('alertDesc2')}</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs text-slate-500">12,50 EUR</span>
              <span className="text-slate-600">&rarr;</span>
              <span className="text-sm font-bold text-blue-400">11,49 EUR</span>
              <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] text-blue-400">{t('alignment')}</span>
            </div>
          </div>
          {/* ROI bar */}
          <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
            <span className="text-[10px] text-slate-400">{t('impactLabel')}</span>
            <span className="text-xs font-bold text-emerald-400">{t('impactValue')}</span>
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-blue-500/5 blur-2xl" />
    </div>
  )
}

// ─── Urgency Stats ───────────────────────────────────────────────────
function UrgencyStats() {
  const t = useTranslations('landing.urgency')
  const fade = useFadeIn()

  const colors = [
    { color: 'text-red-400', bgColor: 'bg-red-500/10' },
    { color: 'text-amber-400', bgColor: 'bg-amber-500/10' },
    { color: 'text-blue-400', bgColor: 'bg-blue-500/10' },
    { color: 'text-slate-400', bgColor: 'bg-slate-500/10' },
  ]

  // Access array items via raw
  const statsRaw = t.raw('stats') as Array<{ value: string; label: string; source: string }>

  return (
    <section className="border-y border-white/5 py-16">
      <div ref={fade.ref} className={`mx-auto max-w-7xl px-6 ${fade.className}`}>
        <p className="mb-8 text-center text-sm text-slate-500">
          {t('intro')}
        </p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {statsRaw.map((stat, i) => (
            <div key={i} className="rounded-xl border border-white/10 bg-white/[0.03] p-5 text-center">
              <p className={`text-3xl font-bold ${colors[i].color}`}>{stat.value}</p>
              <p className="mt-1 text-xs text-slate-400">{stat.label}</p>
              <p className="mt-2 text-[10px] text-slate-600">{stat.source}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Challenge ───────────────────────────────────────────────────────
function Challenge() {
  const t = useTranslations('landing.challenge')
  const fade = useFadeIn()

  const cardIcons = [TrendingDown, AlertTriangle, DollarSign]
  const cardStyles = [
    { color: 'text-blue-400', bgColor: 'bg-blue-500/10', borderColor: 'hover:border-blue-500/30' },
    { color: 'text-amber-400', bgColor: 'bg-amber-500/10', borderColor: 'hover:border-amber-500/30' },
    { color: 'text-emerald-400', bgColor: 'bg-emerald-500/10', borderColor: 'hover:border-emerald-500/30' },
  ]

  const cardsRaw = t.raw('cards') as Array<{ title: string; description: string; stat: string; statLabel: string }>

  return (
    <section id="challenge" className="py-24">
      <div ref={fade.ref} className={`mx-auto max-w-7xl px-6 ${fade.className}`}>
        <p className="text-sm font-semibold uppercase tracking-widest text-red-400">{t('sectionLabel')}</p>
        <h2 className="mt-3 max-w-3xl text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
          {t('title')}
          <span className="text-red-400">{t('titleHighlight')}</span>
        </h2>
        <p className="mt-4 max-w-xl text-lg text-slate-400">
          {t('subtitle')}
        </p>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {cardsRaw.map((item, i) => {
            const Icon = cardIcons[i]
            const style = cardStyles[i]
            return (
              <div
                key={i}
                className={`group rounded-2xl border border-white/10 bg-white/[0.03] p-8 transition-all duration-300 hover:bg-white/[0.06] hover:-translate-y-1 ${style.borderColor}`}
              >
                <div className={`inline-flex rounded-xl ${style.bgColor} p-3`}>
                  <Icon className={style.color} size={24} />
                </div>
                <h3 className="mt-5 text-xl font-semibold text-white">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-slate-400">{item.description}</p>
                <div className="mt-5 flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                  <span className={`text-2xl font-bold ${style.color}`}>{item.stat}</span>
                  <span className="text-xs text-slate-500">{item.statLabel}</span>
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-10 text-center">
          <a
            href="#beta"
            className="inline-flex items-center gap-2 text-sm font-medium text-blue-400 transition-colors hover:text-blue-300"
          >
            {t('ctaBottom')} <ArrowDown size={14} />
          </a>
        </div>
      </div>
    </section>
  )
}

// ─── How It Works ───────────────────────────────────────────────────
function HowItWorks() {
  const t = useTranslations('landing.howItWorks')
  const fade = useFadeIn()

  const stepIcons = [Search, Bell, BarChart3]
  const stepStyles = [
    { color: 'text-blue-400', bgColor: 'bg-blue-500/10' },
    { color: 'text-violet-400', bgColor: 'bg-violet-500/10' },
    { color: 'text-emerald-400', bgColor: 'bg-emerald-500/10' },
  ]

  const stepsRaw = t.raw('steps') as Array<{ title: string; description: string }>

  return (
    <section id="how-it-works" className="border-t border-white/5 py-24">
      <div ref={fade.ref} className={`mx-auto max-w-7xl px-6 ${fade.className}`}>
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">{t('sectionLabel')}</p>
          <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            {t('title')}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-slate-400">
            {t('subtitle')}
          </p>
        </div>

        <div className="relative mt-16 grid gap-8 md:grid-cols-3">
          <div className="pointer-events-none absolute top-12 left-[16.67%] right-[16.67%] hidden h-px bg-gradient-to-r from-blue-500/30 via-violet-500/30 to-emerald-500/30 md:block" />

          {stepsRaw.map((step, i) => {
            const Icon = stepIcons[i]
            const style = stepStyles[i]
            return (
              <div key={i} className="relative text-center">
                <div className={`mx-auto inline-flex h-20 w-20 items-center justify-center rounded-2xl ${style.bgColor} border border-white/10`}>
                  <Icon className={style.color} size={32} />
                </div>
                <p className={`mt-1 text-xs font-bold ${style.color}`}>{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-4 text-lg font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.description}</p>
              </div>
            )
          })}
        </div>

        <div className="mt-14 text-center">
          <a
            href="#beta"
            className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-all hover:bg-blue-400 hover:-translate-y-0.5"
          >
            {t('cta')} <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </section>
  )
}

// ─── Features ────────────────────────────────────────────────────────
function FeaturePriceRadar() {
  const t = useTranslations('landing.features.radar')
  const fade = useFadeIn()
  const bulletsRaw = t.raw('bullets') as string[]

  return (
    <div ref={fade.ref} className={`grid items-center gap-12 md:grid-cols-2 ${fade.className}`}>
      <div>
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-400">
          <Shield size={14} /> {t('badge')}
        </div>
        <h3 className="mt-4 text-3xl font-bold text-white">{t('title')}</h3>
        <p className="mt-2 text-lg text-slate-400">
          {t('subtitle')}
        </p>
        <ul className="mt-6 space-y-3">
          {bulletsRaw.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm text-slate-300">
              <Check size={16} className="mt-0.5 shrink-0 text-blue-400" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <p className="text-sm font-medium text-slate-300">
          {t('chartLabel')}
        </p>
        <div className="mt-2 flex gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-blue-400" /> {t('chartLegend.you')}</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-red-400" /> {t('chartLegend.amazon')}</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full bg-emerald-400" /> {t('chartLegend.avgOnline')}</span>
        </div>
        <svg viewBox="0 0 400 150" className="mt-4 w-full" aria-label="Price trend chart">
          <line x1="0" y1="30" x2="400" y2="30" stroke="rgba(255,255,255,0.05)" />
          <line x1="0" y1="75" x2="400" y2="75" stroke="rgba(255,255,255,0.05)" />
          <line x1="0" y1="120" x2="400" y2="120" stroke="rgba(255,255,255,0.05)" />
          <polyline fill="none" stroke="#60a5fa" strokeWidth="2.5" points="0,60 50,58 100,62 150,55 200,50 250,52 300,48 350,50 400,47" />
          <polyline fill="none" stroke="#f87171" strokeWidth="2" strokeDasharray="4 2" points="0,70 50,65 100,80 150,45 200,40 250,55 300,35 350,60 400,30" />
          <polyline fill="none" stroke="#34d399" strokeWidth="2" strokeDasharray="6 3" points="0,65 50,62 100,70 150,52 200,48 250,53 300,44 350,55 400,40" />
        </svg>
      </div>
    </div>
  )
}

function FeatureSmartAlerts() {
  const t = useTranslations('landing.features.alerts')
  const fade = useFadeIn()
  const bulletsRaw = t.raw('bullets') as string[]
  const alertItems = t.raw('alertItems') as Array<{ title: string; desc: string; action: string }>

  return (
    <div ref={fade.ref} className={`grid items-center gap-12 md:grid-cols-2 ${fade.className}`}>
      <div className="order-2 md:order-1 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-300">{t('mockTitle')}</p>
          <span className="rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs text-blue-400">{t('mockNew')}</span>
        </div>
        {alertItems.map((alert) => (
          <div key={alert.title} className="rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-all hover:border-white/20 hover:bg-white/[0.05]">
            <p className="flex items-center gap-2 text-sm font-semibold text-white">
              <span>{alert.title.includes('Suggestion') || alert.title.includes('Price') ? '⚡' : alert.title.includes('Signal') || alert.title.includes('Trend') ? '🔥' : '📦'}</span> {alert.title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">{alert.desc}</p>
            <div className="mt-2 flex gap-3 text-xs">
              <button className="rounded-md bg-blue-500/20 px-2.5 py-1 text-blue-400 hover:bg-blue-500/30">{alert.action}</button>
              <button className="text-slate-500 hover:text-slate-400">{t('ignore')}</button>
            </div>
          </div>
        ))}
      </div>

      <div className="order-1 md:order-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-400">
          <Bell size={14} /> {t('badge')}
        </div>
        <h3 className="mt-4 text-3xl font-bold text-white">{t('title')}</h3>
        <p className="mt-2 text-lg text-slate-400">
          {t('subtitle')}
        </p>
        <ul className="mt-6 space-y-3">
          {bulletsRaw.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm text-slate-300">
              <Check size={16} className="mt-0.5 shrink-0 text-violet-400" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function FeatureROI() {
  const t = useTranslations('landing.features.roi')
  const fade = useFadeIn()
  const bulletsRaw = t.raw('bullets') as string[]
  const roiStats = t.raw('roiStats') as Array<{ value: string; label: string }>

  const statColors = ['text-emerald-400', 'text-blue-400', 'text-amber-400', 'text-violet-400']

  return (
    <div ref={fade.ref} className={`grid items-center gap-12 md:grid-cols-2 ${fade.className}`}>
      <div>
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
          <BarChart3 size={14} /> {t('badge')}
        </div>
        <h3 className="mt-4 text-3xl font-bold text-white">{t('title')}</h3>
        <p className="mt-2 text-lg text-slate-400">
          {t('subtitle')}
        </p>
        <ul className="mt-6 space-y-3">
          {bulletsRaw.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm text-slate-300">
              <Check size={16} className="mt-0.5 shrink-0 text-emerald-400" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-300">{t('chartTitle')}</p>
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">{t('chartBadge')}</span>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4">
          {roiStats.map((item, i) => (
            <div key={i} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className={`text-2xl font-bold ${statColors[i]}`}>{item.value}</p>
              <p className="text-xs text-slate-500">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Features() {
  const t = useTranslations('landing.features')
  const fade = useFadeIn()
  return (
    <section id="features" className="py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div ref={fade.ref} className={`text-center ${fade.className}`}>
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">{t('sectionLabel')}</p>
          <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            {t('title')}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400">
            {t('subtitle')}
          </p>
        </div>

        <div className="mt-20 space-y-28">
          <FeaturePriceRadar />
          <FeatureSmartAlerts />
          <FeatureROI />
        </div>
      </div>
    </section>
  )
}

// ─── Beta Signup ─────────────────────────────────────────────────────
function BetaSignup() {
  const t = useTranslations('landing.beta')
  const fade = useFadeIn()
  const [email, setEmail] = useState('')
  const [pharmacy, setPharmacy] = useState('')
  const [city, setCity] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success'>('idle')
  const benefitsRaw = t.raw('benefits') as string[]

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email || !pharmacy) return

    setStatus('loading')
    setTimeout(() => {
      setStatus('success')
    }, 800)
  }

  return (
    <section id="beta" className="relative overflow-hidden border-t border-white/5 py-24">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/8 blur-3xl" />
      </div>

      <div ref={fade.ref} className={`relative mx-auto max-w-4xl px-6 ${fade.className}`}>
        <div className="grid items-center gap-12 md:grid-cols-2">
          {/* Left — text */}
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <Users size={14} />
              {t('badge')}
            </div>
            <h2 className="text-3xl font-bold text-white sm:text-4xl">
              {t('title')}
              <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
                {t('titleHighlight')}
              </span>
            </h2>
            <p className="mt-4 text-lg text-slate-400">
              {t('subtitle')}
            </p>

            <ul className="mt-6 space-y-3">
              {benefitsRaw.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-slate-300">
                  <Check size={16} className="mt-0.5 shrink-0 text-emerald-400" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Right — form */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8">
            {status === 'success' ? (
              <div className="flex flex-col items-center py-8 text-center">
                <div className="mb-4 rounded-full bg-emerald-500/10 p-4">
                  <Check className="h-8 w-8 text-emerald-400" />
                </div>
                <h3 className="text-xl font-bold text-white">{t('success.title')}</h3>
                <p className="mt-2 text-sm text-slate-400">
                  {t('success.subtitle')}
                </p>
                <Link
                  href="/auth/signup"
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-400"
                >
                  {t('success.cta')} <ArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h3 className="text-lg font-semibold text-white">{t('form.title')}</h3>

                <div>
                  <label className="mb-1 block text-xs text-slate-500">{t('form.email')}</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('form.emailPlaceholder')}
                    className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-500">{t('form.pharmacy')}</label>
                  <input
                    type="text"
                    required
                    value={pharmacy}
                    onChange={(e) => setPharmacy(e.target.value)}
                    placeholder={t('form.pharmacyPlaceholder')}
                    className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-500">{t('form.city')}</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={t('form.cityPlaceholder')}
                    className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                  />
                </div>

                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-500 py-3 font-semibold text-white shadow-lg shadow-blue-500/20 transition-all hover:bg-blue-400 disabled:opacity-50"
                >
                  {status === 'loading' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>{t('form.submit')} <ArrowRight size={16} /></>
                  )}
                </button>

                <p className="text-center text-xs text-slate-600">
                  {t('form.disclaimer')}
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── FAQ ─────────────────────────────────────────────────────────────
function FAQ() {
  const t = useTranslations('landing.faq')
  const [open, setOpen] = useState<number | null>(null)
  const fade = useFadeIn()
  const faqItems = t.raw('items') as Array<{ q: string; a: string }>

  return (
    <section id="faq" className="py-24">
      <div ref={fade.ref} className={`mx-auto max-w-3xl px-6 ${fade.className}`}>
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">{t('sectionLabel')}</p>
          <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
            {t('title')}
          </h2>
        </div>

        <div className="mt-12 space-y-3">
          {faqItems.map((faq, i) => (
            <div
              key={i}
              className="rounded-xl border border-white/10 bg-white/[0.03] transition-colors hover:border-white/15"
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between px-6 py-4 text-left"
              >
                <span className="text-sm font-medium text-white pr-4">{faq.q}</span>
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-slate-400 transition-transform duration-200 ${open === i ? 'rotate-180' : ''}`}
                />
              </button>
              {open === i && (
                <div className="px-6 pb-4">
                  <p className="text-sm leading-relaxed text-slate-400">{faq.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Footer ──────────────────────────────────────────────────────────
function Footer() {
  const t = useTranslations('landing.footer')
  return (
    <footer className="border-t border-white/10 py-16">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 md:grid-cols-4">
        <div>
          <p className="text-xl font-bold text-white">
            <span className="text-blue-400">Price</span>Loop
          </p>
          <p className="mt-2 text-sm text-slate-500">
            {t('tagline')}
          </p>
          <p className="mt-4 text-xs text-slate-600">{t('copyright')}</p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('product')}</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li><a href="#features" className="transition-colors hover:text-white">{t('features')}</a></li>
            <li><a href="#how-it-works" className="transition-colors hover:text-white">{t('howItWorks')}</a></li>
            <li><a href="#faq" className="transition-colors hover:text-white">{t('faq')}</a></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('legal')}</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li><span className="text-slate-600">{t('privacy')}</span></li>
            <li><span className="text-slate-600">{t('terms')}</span></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('contact')}</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li>contact@priceloop.io</li>
            <li>{t('location')}</li>
          </ul>
          <a
            href="#beta"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 transition-colors hover:text-blue-300"
          >
            {t('joinBeta')} <ArrowRight size={14} />
          </a>
        </div>
      </div>
    </footer>
  )
}

// ─── Page ────────────────────────────────────────────────────────────
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0B1120] text-white">
      <Navbar />
      <Hero />
      <UrgencyStats />
      <Challenge />
      <HowItWorks />
      <Features />
      <BetaSignup />
      <FAQ />
      <Footer />
    </div>
  )
}
