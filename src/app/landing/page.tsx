'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  TrendingDown,
  Clock,
  DollarSign,
  LineChart,
  Zap,
  BarChart3,
  Mail,
  ArrowDown,
  Menu,
  X,
} from 'lucide-react'

// ─── Navbar ──────────────────────────────────────────────────────────
function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)

  const navLinks = [
    { label: 'Fonctionnalités', href: '#features' },
    { label: 'Manifeste', href: '#manifesto' },
    { label: 'Accès anticipé', href: '#early-access' },
  ]

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/10 bg-[#0B1120]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/landing" className="text-2xl font-bold text-white tracking-tight">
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
          <a
            href="#early-access"
            className="rounded-full bg-blue-500 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-400"
          >
            Demander l&apos;accès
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
          <a
            href="#early-access"
            className="mt-3 block rounded-full bg-blue-500 px-5 py-2 text-center text-sm font-semibold text-white"
            onClick={() => setMobileOpen(false)}
          >
            Demander l&apos;accès
          </a>
        </div>
      )}
    </nav>
  )
}

// ─── Hero ────────────────────────────────────────────────────────────
function Hero() {
  const badges = ['IA embarquée', 'Conçu pour les pharmacies', 'Zéro fatigue dashboard', 'Lancement 2025']

  return (
    <section className="relative flex min-h-screen items-center overflow-hidden pt-20">
      {/* Subtle gradient orbs */}
      <div className="pointer-events-none absolute -top-40 left-1/4 h-[600px] w-[600px] rounded-full bg-blue-500/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-1/4 h-[400px] w-[400px] rounded-full bg-indigo-500/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="max-w-3xl">
          <h1 className="text-5xl font-bold leading-tight tracking-tight text-white sm:text-6xl lg:text-7xl">
            Le e-commerce accélère.{' '}
            <span className="text-blue-400">Votre pharmacie peut faire mieux.</span>
          </h1>

          <p className="mt-4 text-sm font-semibold uppercase tracking-widest text-blue-400/70">
            Concurrencez · Récupérez vos marges · Protégez votre rentabilité
          </p>

          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-400">
            PriceLoop surveille les prix concurrents en temps réel, détecte les menaces et vous donne
            chaque jour des actions claires pour protéger vos marges — pour que vous puissiez vous
            concentrer sur vos patients, pas sur des tableurs.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href="#early-access"
              className="rounded-full bg-blue-500 px-8 py-3 text-base font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:bg-blue-400 hover:shadow-blue-400/25"
            >
              Demander l&apos;accès anticipé
            </a>
            <a
              href="#features"
              className="flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white"
            >
              Voir comment ça marche <ArrowDown size={16} />
            </a>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            {badges.map((badge) => (
              <span
                key={badge}
                className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs text-slate-300"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── Challenge ───────────────────────────────────────────────────────
const challenges = [
  {
    icon: TrendingDown,
    title: 'Érosion invisible des prix',
    description:
      'Amazon, les pharmacies en ligne et les marketplaces cassent vos prix OTC et parapharmacie chaque jour. Le temps que vous le remarquiez, vos clients ont déjà changé.',
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
  },
  {
    icon: Clock,
    title: 'Pertes de péremption silencieuses',
    description:
      'Des produits restent en rayon au-delà de leur fenêtre de vente optimale. Pas parce que vous ne faites pas attention — mais parce que personne ne signale le risque assez tôt.',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
  },
  {
    icon: DollarSign,
    title: 'Trésorerie sous pression',
    description:
      'Le capital immobilisé dans des stocks lents contraint tout — achats, flexibilité, staffing — et votre capacité à investir dans votre officine.',
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
  },
]

function Challenge() {
  return (
    <section className="py-24">
      <div className="mx-auto max-w-7xl px-6">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">Le problème</p>
        <h2 className="mt-3 max-w-2xl text-4xl font-bold text-white sm:text-5xl">
          Le e-commerce grignote vos marges —{' '}
          <span className="text-blue-400">en silence.</span>
        </h2>
        <p className="mt-4 max-w-xl text-lg text-slate-400">
          Les retailers en ligne ajustent leurs prix des milliers de fois par jour. Les pharmacies
          indépendantes ne le savent même pas.
        </p>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {challenges.map((item) => (
            <div
              key={item.title}
              className="group rounded-2xl border border-white/10 bg-white/[0.03] p-8 transition-colors hover:border-white/20 hover:bg-white/[0.05]"
            >
              <div className={`inline-flex rounded-xl ${item.bgColor} p-3`}>
                <item.icon className={item.color} size={24} />
              </div>
              <h3 className="mt-5 text-xl font-semibold text-white">{item.title}</h3>
              <p className="mt-3 leading-relaxed text-slate-400">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Features ────────────────────────────────────────────────────────
function FeaturePriceRadar() {
  return (
    <div className="grid items-center gap-12 md:grid-cols-2">
      <div>
        <h3 className="text-3xl font-bold text-white">Radar concurrentiel de prix</h3>
        <p className="mt-2 font-medium text-blue-400">
          Suivez chaque mouvement. Voyez exactement où vous vous situez.
        </p>
        <p className="mt-4 leading-relaxed text-slate-400">
          PriceLoop surveille en continu les prix sur Amazon, les grandes pharmacies en ligne et les
          marketplaces — pour chaque référence de votre catalogue. Positionnement concurrentiel en
          temps réel, tendances historiques et analyse des écarts dans une vue unifiée.
        </p>
      </div>

      {/* Mockup chart */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <p className="text-sm font-medium text-slate-300">
          Tendance 90 jours — La Roche-Posay Effaclar Duo+ 40ml
        </p>
        <div className="mt-2 flex gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-blue-400" /> Votre prix
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-red-400" /> Amazon
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" /> Moy. en ligne
          </span>
        </div>
        {/* Simplified SVG chart */}
        <svg viewBox="0 0 400 150" className="mt-4 w-full" aria-label="Price trend chart">
          {/* Grid lines */}
          <line x1="0" y1="30" x2="400" y2="30" stroke="rgba(255,255,255,0.05)" />
          <line x1="0" y1="75" x2="400" y2="75" stroke="rgba(255,255,255,0.05)" />
          <line x1="0" y1="120" x2="400" y2="120" stroke="rgba(255,255,255,0.05)" />
          {/* Your price — steady */}
          <polyline
            fill="none"
            stroke="#60a5fa"
            strokeWidth="2.5"
            points="0,60 50,58 100,62 150,55 200,50 250,52 300,48 350,50 400,47"
          />
          {/* Amazon — volatile */}
          <polyline
            fill="none"
            stroke="#f87171"
            strokeWidth="2"
            strokeDasharray="4 2"
            points="0,70 50,65 100,80 150,45 200,40 250,55 300,35 350,60 400,30"
          />
          {/* Online avg — in between */}
          <polyline
            fill="none"
            stroke="#34d399"
            strokeWidth="2"
            strokeDasharray="6 3"
            points="0,65 50,62 100,70 150,52 200,48 250,53 300,44 350,55 400,40"
          />
          {/* Axes labels */}
          <text x="0" y="145" fill="rgba(255,255,255,0.3)" fontSize="10">90 j</text>
          <text x="120" y="145" fill="rgba(255,255,255,0.3)" fontSize="10">60 j</text>
          <text x="260" y="145" fill="rgba(255,255,255,0.3)" fontSize="10">30 j</text>
          <text x="370" y="145" fill="rgba(255,255,255,0.3)" fontSize="10">Auj.</text>
        </svg>
        {/* Stats */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          {[
            { value: '3 847', label: 'Réf. suivies' },
            { value: '12', label: 'Plateformes' },
            { value: '284', label: 'Changements/sem.' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-white/10 p-3 text-center">
              <p className="text-xl font-bold text-blue-400">{stat.value}</p>
              <p className="text-xs text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function FeatureSmartAlerts() {
  const alerts = [
    {
      emoji: '⚡',
      title: 'Alerte ajustement prix',
      desc: 'La Roche-Posay Effaclar Duo+ 40ml — Amazon a baissé à 13,49 € (-14%). Suggestion : baisser à 13,99 € pour rester compétitif. Impact marge : +2,4%.',
    },
    {
      emoji: '📅',
      title: 'Remise proactive',
      desc: 'Prime Day dans 12 jours — Les concurrents baissent le skincare de 15-25%. Envisagez 10% sur votre gamme Bioderma.',
    },
    {
      emoji: '🔥',
      title: 'Signal de tendance',
      desc: "Volume de recherche 'magnésium compléments' en hausse de +180% sur Amazon cette semaine. Placez Granions Zinc en tête de gondole.",
    },
    {
      emoji: '🚫',
      title: 'Alerte réapprovisionnement',
      desc: 'Weleda Arnica Oil 200ml — E-commerce trop agressif (-30% vs. votre coût). Réduisez la prochaine commande de 40%.',
    },
    {
      emoji: '⏰',
      title: 'Risque péremption',
      desc: '47 unités de Nuxe Rêve de Miel Lip Balm — 68 jours avant péremption, sell-through : 1,2/jour. Appliquez -20% maintenant.',
    },
  ]

  return (
    <div className="grid items-center gap-12 md:grid-cols-2">
      {/* Alert cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-300">Actions du jour</p>
          <span className="rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs text-blue-400">
            5 nouvelles
          </span>
        </div>
        {alerts.map((alert) => (
          <div
            key={alert.title}
            className="rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-white/20"
          >
            <p className="flex items-center gap-2 font-semibold text-white">
              <span>{alert.emoji}</span> {alert.title}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">{alert.desc}</p>
            <div className="mt-3 flex gap-3 text-xs">
              <button className="text-blue-400 hover:text-blue-300">Appliquer</button>
              <button className="text-slate-500 hover:text-slate-400">Ignorer</button>
            </div>
          </div>
        ))}
      </div>

      <div>
        <h3 className="text-3xl font-bold text-white">Alertes d&apos;action intelligentes</h3>
        <p className="mt-2 font-medium text-blue-400">
          Recommandations IA. Décisions de pharmacien.
        </p>
        <p className="mt-4 leading-relaxed text-slate-400">
          Chaque matin, PriceLoop analyse vos marges, les mouvements concurrents, les événements
          marché à venir et la vélocité de votre stock — puis vous livre une liste priorisée
          d&apos;actions adaptées à votre officine.
        </p>
      </div>
    </div>
  )
}

function FeatureROI() {
  return (
    <div className="grid items-center gap-12 md:grid-cols-2">
      <div>
        <h3 className="text-3xl font-bold text-white">Suivi du ROI</h3>
        <p className="mt-2 font-medium text-blue-400">
          Chaque action mesurée. Chaque euro comptabilisé.
        </p>
        <p className="mt-4 leading-relaxed text-slate-400">
          Mesurez l&apos;impact réel de chaque recommandation suivie. PriceLoop suit les marges
          préservées, le revenu incrémental, les pertes de péremption évitées et les
          réapprovisionnements optimisés — pour un retour clair et continu sur votre abonnement.
        </p>
      </div>

      {/* ROI Dashboard mockup */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-slate-300">ROI Dashboard — T1 2026</p>
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs text-emerald-400">
            +23x ROI
          </span>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4">
          {[
            { value: '18 420 €', label: 'Marge préservée', color: 'text-emerald-400' },
            { value: '42 800 €', label: 'Revenu protégé', color: 'text-blue-400' },
            { value: '6 230 €', label: 'Pertes évitées', color: 'text-amber-400' },
            { value: '147', label: 'Actions suivies', color: 'text-violet-400' },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-white/10 p-4">
              <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
              <p className="text-xs text-slate-500">{item.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-sm">
          <span className="text-slate-400">Abonnement : 299 €/mois</span>
          <span className="text-slate-400">→</span>
          <span className="font-semibold text-emerald-400">Valeur : 6 840 €/mois</span>
        </div>
      </div>
    </div>
  )
}

function Features() {
  return (
    <section id="features" className="py-24">
      <div className="mx-auto max-w-7xl px-6">
        <p className="text-center text-sm font-semibold uppercase tracking-widest text-blue-400">
          Fonctionnalités
        </p>
        <h2 className="mt-3 text-center text-4xl font-bold text-white sm:text-5xl">
          L&apos;intelligence qui s&apos;intègre à votre routine.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-400">
          Pas de dashboards à déchiffrer. Pas de rapports à exporter. Juste des insights clairs et
          actionnables livrés quand vous en avez besoin.
        </p>

        <div className="mt-20 space-y-32">
          <FeaturePriceRadar />
          <FeatureSmartAlerts />
          <FeatureROI />
        </div>
      </div>
    </section>
  )
}

// ─── Manifesto ───────────────────────────────────────────────────────
function Manifesto() {
  return (
    <section id="manifesto" className="border-t border-white/10 py-24">
      <div className="mx-auto max-w-3xl px-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">
          Notre manifeste
        </p>
        <h2 className="mt-3 text-4xl font-bold text-white sm:text-5xl">
          Les pharmacies méritent{' '}
          <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
            l&apos;intelligence.
          </span>
        </h2>
        <p className="mt-8 text-lg leading-relaxed text-slate-400">
          <span className="font-semibold text-slate-200">
            Les pharmacies indépendantes sont des piliers de leur communauté.
          </span>{' '}
          Elles connaissent leurs patients par leur nom. Elles délivrent leurs ordonnances à minuit.
          Elles conseillent sans facturer. Et elles font tout ça avec des marges qui feraient pâlir
          la plupart des entreprises.
        </p>
      </div>
    </section>
  )
}

// ─── Early Access ────────────────────────────────────────────────────
function EarlyAccess() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return
    // TODO: wire to Supabase / Resend
    setSubmitted(true)
  }

  return (
    <section id="early-access" className="relative overflow-hidden py-24">
      {/* Background glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-2xl px-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">
          Accès anticipé
        </p>
        <h2 className="mt-3 text-4xl font-bold text-white sm:text-5xl">
          Soyez les premiers à apporter l&apos;intelligence à votre pharmacie.
        </h2>
        <p className="mt-4 text-lg text-slate-400">
          Nous embarquons un nombre limité de pharmacies en accès anticipé. Rejoignez la liste
          d&apos;attente et contribuez à façonner le produit.
        </p>

        {submitted ? (
          <div className="mt-8 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-emerald-300">
            Merci ! Nous vous contacterons bientôt.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-1 items-center rounded-xl border border-white/10 bg-white/[0.05] px-4">
              <Mail size={18} className="text-slate-500" />
              <input
                type="email"
                required
                placeholder="pharmacien@exemple.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent py-3 pl-3 text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-blue-500 px-6 py-3 font-semibold text-white transition-colors hover:bg-blue-400"
            >
              Rejoindre la liste
            </button>
          </form>
        )}

        <p className="mt-4 text-sm text-slate-500">
          Pas de carte bancaire · Gratuit pendant la beta · Annulable à tout moment
        </p>
      </div>
    </section>
  )
}

// ─── Footer ──────────────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="border-t border-white/10 py-16">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 md:grid-cols-4">
        <div>
          <p className="text-xl font-bold text-white">
            <span className="text-blue-400">Price</span>Loop
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Intelligence tarifaire pour les pharmacies physiques face au e-commerce.
          </p>
          <p className="mt-4 text-xs text-slate-600">&copy; 2026 PriceLoop. Tous droits réservés.</p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Produit</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li><a href="#features" className="hover:text-white">Fonctionnalités</a></li>
            <li><a href="#" className="hover:text-white">Tarifs</a></li>
            <li><a href="#" className="hover:text-white">Calculateur ROI</a></li>
            <li><a href="#" className="hover:text-white">FAQ</a></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Légal</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li><a href="#" className="hover:text-white">Politique de confidentialité</a></li>
            <li><a href="#" className="hover:text-white">Conditions d&apos;utilisation</a></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Contact</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li>contact@priceloop.io</li>
            <li>+33 1 XX XX XX XX</li>
            <li>Paris, France</li>
          </ul>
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
      <Challenge />
      <Features />
      <Manifesto />
      <EarlyAccess />
      <Footer />
    </div>
  )
}
