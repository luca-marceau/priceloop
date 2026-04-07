'use client'

import { useState } from 'react'
import { Calculator, FileSpreadsheet, Plug, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

const tabs = [
  { id: 'methode', label: 'Methode de calcul', icon: Calculator },
  { id: 'csv', label: 'Import CSV', icon: FileSpreadsheet },
  { id: 'api', label: 'Integration API / ERP', icon: Plug },
] as const

type TabId = (typeof tabs)[number]['id']

export function RoiExplainer() {
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<TabId>('methode')

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03]">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
      >
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-blue-400" />
          <span className="text-sm font-semibold text-white">Comment le ROI est-il calcule ?</span>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400" />
        )}
      </button>

      {open && (
        <div className="border-t border-white/5 px-5 pb-5">
          {/* Tabs */}
          <div className="flex gap-1 border-b border-white/5 pt-3">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-medium transition-colors',
                  activeTab === tab.id
                    ? 'border-b-2 border-blue-400 text-blue-400'
                    : 'text-slate-500 hover:text-slate-300',
                )}
              >
                <tab.icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="pt-4 text-sm leading-relaxed text-slate-400">
            {activeTab === 'methode' && (
              <div className="space-y-3">
                <p>
                  Le ROI mesure l&apos;impact <span className="text-white">reel</span> de chaque changement de prix
                  sur votre marge brute, en croisant vos repricing avec vos ventes.
                </p>
                <div className="rounded-lg border border-white/5 bg-white/[0.02] p-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Formule</p>
                  <p className="font-mono text-xs text-blue-300">
                    Impact = (nouveau_prix - ancien_prix) x quantites_vendues
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Etapes du calcul :</p>
                  <ol className="list-inside list-decimal space-y-1.5 text-xs">
                    <li>PriceLoop detecte chaque <span className="text-white">ajustement de prix</span> que vous effectuez (via les alertes)</li>
                    <li>Pour chaque ajustement, on recupere les ventes des <span className="text-white">30 jours suivants</span> (J+1 a J+30)</li>
                    <li>On calcule le delta de prix x les quantites vendues = <span className="text-white">impact sur la marge</span></li>
                    <li>Les impacts sont agreges par produit et cumules dans le temps</li>
                  </ol>
                </div>
                <div className="rounded-lg border border-amber-500/10 bg-amber-500/5 p-3">
                  <p className="text-xs text-amber-300">
                    Le calcul est par produit : chaque SKU a sa propre date de repricing et sa propre fenetre de 30 jours.
                    Pas de date globale.
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'csv' && (
              <div className="space-y-3">
                <p>
                  Exportez vos ventes depuis votre logiciel de caisse ou ERP, puis uploadez le fichier CSV ici.
                </p>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Colonnes attendues :</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-left text-slate-500">
                          <th className="pb-2 pr-4 font-medium">Colonne</th>
                          <th className="pb-2 pr-4 font-medium">Requis</th>
                          <th className="pb-2 pr-4 font-medium">Format</th>
                          <th className="pb-2 font-medium">Exemple</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        <tr>
                          <td className="py-2 pr-4 font-mono text-blue-300">sku</td>
                          <td className="py-2 pr-4 text-emerald-400">oui</td>
                          <td className="py-2 pr-4">Code EAN du produit</td>
                          <td className="py-2 font-mono text-slate-300">3400930012345</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-4 font-mono text-blue-300">date</td>
                          <td className="py-2 pr-4 text-emerald-400">oui</td>
                          <td className="py-2 pr-4">YYYY-MM-DD</td>
                          <td className="py-2 font-mono text-slate-300">2026-04-01</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-4 font-mono text-blue-300">qty_sold</td>
                          <td className="py-2 pr-4 text-emerald-400">oui</td>
                          <td className="py-2 pr-4">Entier &gt;= 0</td>
                          <td className="py-2 font-mono text-slate-300">15</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-4 font-mono text-blue-300">channel</td>
                          <td className="py-2 pr-4 text-slate-500">non</td>
                          <td className="py-2 pr-4">Canal de vente</td>
                          <td className="py-2 font-mono text-slate-300">magasin</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
                  <p className="text-xs text-slate-300">
                    <span className="font-semibold text-white">Separateur :</span> virgule ou point-virgule.
                    Les doublons (meme SKU + date + canal) sont mis a jour automatiquement.
                  </p>
                </div>
                <div className="rounded-lg border border-blue-500/10 bg-blue-500/5 p-3">
                  <p className="text-xs text-blue-300">
                    <span className="font-semibold">Astuce :</span> faites un export mensuel de votre caisse.
                    Pas besoin de filtrer par date de repricing — PriceLoop s&apos;en charge.
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'api' && (
              <div className="space-y-3">
                <p>
                  Connectez votre ERP (SAP, Sage, Winpharma...) pour envoyer les ventes automatiquement
                  via webhook ou integration directe.
                </p>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-white">Comment ca marche :</p>
                  <ol className="list-inside list-decimal space-y-1.5 text-xs">
                    <li>Copiez votre <span className="text-white">API Key</span> (visible ci-dessous)</li>
                    <li>Configurez votre ERP pour envoyer un <span className="font-mono text-blue-300">POST</span> a chaque cloture de caisse</li>
                    <li>Les ventes arrivent en temps reel dans PriceLoop</li>
                    <li>Le ROI se met a jour automatiquement</li>
                  </ol>
                </div>
                <div className="rounded-lg border border-white/5 bg-white/[0.02] p-4">
                  <p className="mb-2 text-xs font-semibold text-white">Exemple de requete</p>
                  <pre className="font-mono text-xs text-slate-300">
{`curl -X POST /api/integrations/sales \\
  -H "x-api-key: VOTRE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '[{
    "sku": "3400930012345",
    "date": "2026-04-01",
    "qty_sold": 15,
    "channel": "magasin"
  }]'`}
                  </pre>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Format</p>
                    <p className="mt-1 text-xs text-white">JSON ou CSV</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Limite</p>
                    <p className="mt-1 text-xs text-white">10 000 lignes/requete</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Doublons</p>
                    <p className="mt-1 text-xs text-white">Upsert automatique</p>
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-500/10 bg-emerald-500/5 p-3">
                  <p className="text-xs text-emerald-300">
                    <span className="font-semibold">Compatible :</span> SAP, Sage, Winpharma, LGPI, SmartRx,
                    ou tout systeme capable d&apos;envoyer du JSON via HTTP.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
