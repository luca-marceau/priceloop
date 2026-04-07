'use client'

import { useState } from 'react'
import { Info, X, TrendingDown, TrendingUp, ShieldAlert, UserPlus, PackageX, Target, BarChart3, Activity, Layers, Clock } from 'lucide-react'

const factors = [
  {
    name: 'Ecart de prix',
    weight: '35%',
    icon: BarChart3,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    description: 'Mesure la distance entre votre prix et celui du concurrent. Un ecart superieur a 5% entraine une perte de conversion mesurable chez les acheteurs sensibles au prix (environ 60% du trafic en parapharmacie en ligne). Au-dela de 15%, la fuite de clientele devient quasi-systematique. Ce facteur capture le risque direct de perte de chiffre d\'affaires lie a l\'elasticite-prix croisee.',
  },
  {
    name: 'Variation du gap',
    weight: '20%',
    icon: Activity,
    color: 'text-violet-400',
    bg: 'bg-violet-500/10',
    description: 'Evalue la dynamique du mouvement tarifaire. Un concurrent qui baisse son prix cree une acceleration du risque : le gap se creuse, et la probabilite de perte de clients augmente de facon non-lineaire. Ce facteur distingue une situation stable (ecart ancien, deja integre par le marche) d\'un choc tarifaire recent qui necessite une reaction rapide.',
  },
  {
    name: 'Impact sur la marge',
    weight: '25%',
    icon: ShieldAlert,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    description: 'Compare votre marge reelle a votre marge cible. Si un alignement tarifaire vous ferait passer sous votre seuil de rentabilite, le score augmente significativement. Une marge reelle inferieure de 5 points a la cible est consideree comme critique : elle menace la viabilite economique du produit. Ce facteur protege votre rentabilite en evitant les guerres de prix destructrices.',
  },
  {
    name: 'Densite concurrentielle',
    weight: '10%',
    icon: Layers,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    description: 'Compte le nombre de concurrents positionnes en dessous de votre prix. Un seul concurrent moins cher peut etre un cas isole ; trois ou quatre indiquent un decrochage structurel par rapport au marche. Ce facteur transforme un signal individuel en diagnostic de positionnement global.',
  },
  {
    name: 'Fraicheur du signal',
    weight: '10%',
    icon: Clock,
    color: 'text-slate-400',
    bg: 'bg-slate-500/10',
    description: 'Penalise les situations anciennes et stables au profit des changements recents. Un mouvement de prix detecte aujourd\'hui est plus actionnable qu\'un ecart qui existait deja hier : la fenetre de reaction est ouverte, et le cout d\'opportunite d\'attendre augmente avec le temps.',
  },
]

const alertTypes = [
  {
    type: 'Baisse de prix',
    icon: TrendingDown,
    color: 'text-red-400',
    trigger: 'Un concurrent baisse son prix de plus de 2%.',
    logic: 'Le seuil de 2% correspond au seuil de perception en e-commerce : en dessous, les consommateurs ne modifient pas leur comportement d\'achat (le cout cognitif du changement depasse le gain percu). Au-dela, l\'elasticite-prix croisee joue : une partie de la demande se deplace vers le concurrent moins cher.',
  },
  {
    type: 'Menace sur la marge',
    icon: ShieldAlert,
    color: 'text-amber-400',
    trigger: 'Vous etes au moins 5% plus cher qu\'un concurrent, sans baisse recente de sa part.',
    logic: 'Detecte les decrochages structurels. Un ecart de 5% ou plus sans mouvement recent signifie que votre prix est durablement au-dessus du marche. Les etudes sectorielles montrent qu\'a ce niveau d\'ecart, le taux de conversion chute de 15 a 25% selon la categorie.',
  },
  {
    type: 'Rupture concurrent',
    icon: PackageX,
    color: 'text-violet-400',
    trigger: 'Un concurrent precedemment en stock passe en rupture.',
    logic: 'En microeconomie, la rupture d\'un offreur redirige sa part de demande vers les offreurs restants. C\'est une fenetre d\'opportunite : vous pouvez capter du volume additionnel, voire ajuster legerement votre prix a la hausse si plusieurs concurrents sont simultanement en rupture.',
  },
  {
    type: 'Nouveau concurrent',
    icon: UserPlus,
    color: 'text-blue-400',
    trigger: 'Premiere detection d\'un concurrent pour ce produit.',
    logic: 'L\'entree d\'un nouvel acteur modifie la structure concurrentielle du marche. Selon son positionnement prix (agressif ou premium), il redistribue les parts de marche. La detection precoce permet d\'anticiper l\'impact plutot que de le subir.',
  },
  {
    type: 'Hausse de prix',
    icon: TrendingUp,
    color: 'text-emerald-400',
    trigger: 'Un concurrent augmente son prix de plus de 2%.',
    logic: 'Signal de repositionnement du marche. Si plusieurs concurrents augmentent simultanement, c\'est un indicateur de pression sur les couts fournisseurs ou de normalisation des marges dans la categorie. Vous pouvez suivre le mouvement pour ameliorer votre marge ou maintenir votre prix pour gagner en competitivite relative.',
  },
]

const severityLevels = [
  {
    label: 'Urgent',
    range: 'Score >= 65',
    dot: 'bg-red-400',
    bg: 'bg-red-500/10 border-red-500/20',
    description: 'Risque reel et immediat de perte de chiffre d\'affaires. Action recommandee dans les 24 heures. Typiquement : un concurrent majeur baisse fortement son prix sur un produit a forte rotation, et votre marge permet un ajustement.',
  },
  {
    label: 'Moyen',
    range: 'Score 35-64',
    dot: 'bg-amber-400',
    bg: 'bg-amber-500/10 border-amber-500/20',
    description: 'Situation a surveiller avec action sous 48 a 72 heures. Le risque est reel mais pas critique : ecart modere, ou marge trop faible pour s\'aligner sans analyse approfondie du volume.',
  },
  {
    label: 'Faible',
    range: 'Score < 35',
    dot: 'bg-slate-400',
    bg: 'bg-slate-500/10 border-slate-500/20',
    description: 'Informatif. Le signal est detecte mais l\'impact est limite : variation faible, concurrent isole, ou produit a faible rotation. A consulter dans le cadre de votre revue tarifaire hebdomadaire.',
  },
]

export function ScoringExplainer() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-white/20 hover:bg-white/[0.05] hover:text-slate-300"
      >
        <Info className="h-3.5 w-3.5" />
        Comment fonctionne le scoring
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 px-4 py-8 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0B1120] shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-white">Moteur de recommandations</h2>
                <p className="text-xs text-slate-500">Intelligence tarifaire deterministe</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="max-h-[70vh] space-y-8 overflow-y-auto px-6 py-6">

              {/* Intro */}
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-slate-300">
                  Chaque alerte est generee par un algorithme de scoring qui analyse vos prix, ceux de vos concurrents, et vos marges pour produire des recommandations actionnables. Aucune decision n'est arbitraire : chaque signal est mesure, pondere et classe selon son impact economique reel.
                </p>
                <p className="text-sm leading-relaxed text-slate-400">
                  Le score final, de 0 a 100, synthetise cinq facteurs economiques. Il determine a la fois la severite de l'alerte et son rang dans votre file d'attente.
                </p>
              </div>

              {/* Scoring factors */}
              <div>
                <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">Les 5 facteurs du score</h3>
                <div className="space-y-3">
                  {factors.map((factor) => (
                    <div key={factor.name} className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                      <div className="flex items-center gap-3">
                        <div className={`rounded-lg ${factor.bg} p-2`}>
                          <factor.icon className={`h-4 w-4 ${factor.color}`} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-semibold text-white">{factor.name}</p>
                            <span className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-xs font-medium text-slate-400">
                              {factor.weight}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-slate-400">
                        {factor.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Formula */}
              <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
                <p className="text-xs font-medium text-blue-300">Score composite</p>
                <p className="mt-2 font-mono text-sm text-blue-400">
                  Score = (Ecart x 0.35) + (Variation x 0.20) + (Marge x 0.25) + (Densite x 0.10) + (Fraicheur x 0.10)
                </p>
                <p className="mt-2 text-xs text-blue-400/70">
                  Chaque sous-facteur est normalise entre 0 et 100 avant ponderation. Le score final est arrondi a l'entier.
                </p>
              </div>

              {/* Alert types */}
              <div>
                <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">Types d'alertes</h3>
                <div className="space-y-3">
                  {alertTypes.map((at) => (
                    <div key={at.type} className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                      <div className="flex items-center gap-2">
                        <at.icon className={`h-4 w-4 ${at.color}`} />
                        <p className="text-sm font-semibold text-white">{at.type}</p>
                      </div>
                      <p className="mt-2 text-xs font-medium text-slate-300">
                        Declencheur : {at.trigger}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        {at.logic}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Severity */}
              <div>
                <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">Niveaux de severite</h3>
                <div className="space-y-3">
                  {severityLevels.map((level) => (
                    <div key={level.label} className={`rounded-xl border ${level.bg} p-4`}>
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${level.dot}`} />
                        <p className="text-sm font-semibold text-white">{level.label}</p>
                        <span className="text-xs text-slate-500">{level.range}</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-400">
                        {level.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommendations */}
              <div>
                <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">Recommandations</h3>
                <div className="space-y-3 text-xs leading-relaxed text-slate-400">
                  <p>
                    Chaque alerte inclut une recommandation calculee en fonction de votre structure de couts. L'algorithme evalue si un alignement tarifaire est economiquement viable en comparant la marge hypothetique post-alignement a votre marge cible.
                  </p>
                  <p>
                    Trois cas de figure :
                  </p>
                  <ul className="ml-4 list-disc space-y-2 text-slate-500">
                    <li>
                      <span className="text-slate-300">Alignement viable</span> : la marge post-alignement reste superieure ou egale a votre cible. L'algorithme recommande le prix exact avec la marge resultante.
                    </li>
                    <li>
                      <span className="text-slate-300">Alignement partiel</span> : la marge post-alignement passe sous la cible mais reste positive. L'algorithme propose un compromis et suggere de compenser par le volume.
                    </li>
                    <li>
                      <span className="text-slate-300">Alignement non rentable</span> : s'aligner detruirait la marge. L'algorithme recommande des strategies alternatives (promotion temporaire, differenciation par le service, repositionnement).
                    </li>
                  </ul>
                  <p className="mt-3 border-t border-white/5 pt-3 text-slate-500">
                    Si le prix de revient n'est pas renseigne, l'algorithme attribue un score neutre au facteur marge et ne peut pas calculer de recommandation chiffree. Renseignez vos couts d'achat pour des recommandations optimales.
                  </p>
                </div>
              </div>

              {/* Limits */}
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                <h3 className="mb-2 text-sm font-semibold text-white">Limites et garde-fous</h3>
                <ul className="space-y-1.5 text-xs text-slate-500">
                  <li>Maximum 2 alertes par produit par cycle (reduction du bruit)</li>
                  <li>Budget quotidien selon votre plan (Starter : 5, Growth : 7, Pro : 10)</li>
                  <li>Deduplication : pas de doublon produit + type + concurrent</li>
                  <li>Seuil de perception a 2% : les micro-variations sont ignorees</li>
                </ul>
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-white/10 px-6 py-4">
              <button
                onClick={() => setOpen(false)}
                className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
