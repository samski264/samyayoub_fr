# Banc de performance WebGL

Le plan est dans `.cursor/plans/webgl_perf_test_plan_ef3a900e.plan.md`. Ce banc sert à trois choses :

- savoir quel composant ralentit une scène ;
- prouver le gain d'une modification ;
- à terme, empêcher qu'une évolution du design system dégrade la fluidité, le rendu ou les interactions.

Ce dossier couvre les parties 1, 2 et 4 du plan pour Chromium et WebKit, et les mêmes parcours dans le vrai Safari du simulateur iOS ([Safari sur le simulateur iOS](#safari-sur-le-simulateur-ios)). La partie 3, le diagnostic sur iPhone réel, est décrite dans [ios.md](ios.md). Le relevé du matériel de référence se fait avec [devices.md](devices.md). Les garanties du DS (partie 5) ne sont pas encore intégrées : voir [la dernière section](#suite--garanties-du-ds-non-intégrées).

## Contenu

| Fichier | Rôle |
|---|---|
| `playwright.config.ts` | Un projet Playwright par navigateur × profil, par exemple `webkit-mobile`, ou le seul projet `safari-mobile` avec `PERF_SIMULATOR`. Il sert le build de production sur le port 3100. |
| `profiles.ts` | Les profils du plan : mobile, tablette hybride, bureau, bureau haute densité. |
| `bench.ts` | Le banc commun : ouvrir, préchauffer, mesurer une étape, enregistrer ses données brutes, la tenir dans ses limites. |
| `probe.ts` | La sonde injectée avant la page (par Playwright, ou par le relais de `simulator.ts`). Elle mesure l'horloge rAF, les entrées, les entrées de performance, les objets et appels WebGL, la perte de contexte et la visibilité. |
| `gestures.ts` | Les gestes adaptés au profil : molette, doigt (Chromium, simulateur iOS) ou défilement scripté (WebKit mobile). |
| `simulator.ts` | Safari sur le simulateur iOS, piloté par Appium : la page, le doigt posé sur l'écran, et le relais qui ajoute la sonde aux pages. |
| `lab.ts` | Ce que les parcours savent de `/` : sélecteurs des cartes, état du verre, seuil d'inactivité. |
| `scenarios/` | Les sept parcours, chacun défini une fois pour tous les profils. |
| `metrics.mts` | Les métriques d'un passage, calculées à partir de ses données brutes. Le rapport les affiche, le banc les compare aux limites de l'étape. |
| `report.mts` | Le résumé des résultats, le tableau des limites et la comparaison A/B. |
| `results/` | Les données brutes, une étape par fichier JSON. Ce dossier est ignoré par git. |

Côté application, l'instrumentation optionnelle (`?perf=1`) vit dans `components/webgl/context/perf.ts` et `trace.ts`. Voir [Instrumentation](#instrumentation-perf1).

## Préparer

```bash
npm ci
npx playwright install chromium webkit
npm run build
```

Le banc mesure le build de production. Si rien ne répond sur le port 3100, la config lance `npm run start -- -p 3100`. Si un serveur y répond déjà, elle le réutilise. **Après un nouveau build, il faut donc arrêter ce serveur** pour ne pas mesurer l'ancien.

## Lancer

```bash
npm run perf                                       # tout : 7 parcours × 8 projets
npm run perf -- scroll --project=webkit-mobile     # un parcours, un projet
npm run perf -- scroll --project=chromium-desktop --repeat-each=5   # cinq passages
npm run perf:report -- perf/results/<label>        # médiane et IQR par étape
npm run perf:report -- perf/results/<label> --limits   # chaque limite face aux passages
```

Mettre le filtre de fichier avant `--project=`, avec le signe égal. Sinon Playwright prend le filtre pour un nom de projet.

Variables d'environnement :

| Variable | Effet |
|---|---|
| `PERF_LABEL` | Le dossier des résultats. Par défaut, le commit court, suivi de `-dirty` s'il y a des modifications non commitées. |
| `PERF_URL` | Un autre serveur à mesurer, par exemple la référence d'un A/B. La config ne lance alors pas le site. |
| `PERF_TRACE=0` | Sans instrumentation (ni trace ni partie WebGL de la sonde), pour en mesurer le surcoût. Les parcours qui en dépendent sont ignorés, et aucune limite n'est jugée. |
| `PERF_VARIANT` | Une variante de diagnostic, sous la forme de l'adresse. Exemple : `off=orbit,blur&res=0.5`. Voir [Optimiser et prouver](#optimiser-et-prouver). |
| `PERF_SIMULATOR` | Le nom d'un iPhone du simulateur iOS, par exemple `"iPhone 17"`. Les parcours tournent alors dans son Safari, et seulement là. Voir [Safari sur le simulateur iOS](#safari-sur-le-simulateur-ios). |

## Projets

| Profil | Vue (px CSS) | DPR | Saisie | Geste Chromium | Geste WebKit | Réseau du chargement |
|---|---|---|---|---|---|---|
| `mobile` | 393 × 852 | 3 | doigt | doigt (inertie native) | scripté | Slow 4G, émulé sur Chromium seulement |
| `tablet` | 820 × 1180 | 2 | doigt + souris | doigt | molette | local |
| `desktop` | 1440 × 900 | 1 | souris | molette | molette | local |
| `desktop-hidpi` | 1440 × 900 | 2 | souris | molette | molette | local |

Le geste « scripté » appelle `scrollTo` à chaque image, sur la même courbe que les autres gestes. Il n'a ni inertie ni freinage, parce que WebKit mobile ne prend pas la molette et que Playwright n'y simule pas le doigt. Le défilement au doigt dans Safari se mesure sur le simulateur iOS (section suivante) et sur l'iPhone réel avec [ios.md](ios.md).

## Safari sur le simulateur iOS

Le WebKit de Playwright tourne sur le Mac, sans doigt, sans inertie et sans barre Safari. Avec `PERF_SIMULATOR`, les mêmes parcours tournent dans le vrai Safari d'un iPhone du simulateur de Xcode, sous le seul projet `safari-mobile` (profil `mobile`) :

```bash
PERF_SIMULATOR="iPhone 17" npm run perf -- scroll     # un parcours
PERF_SIMULATOR="iPhone 17" npm run perf               # tous (environ 7 minutes)
```

Il faut Xcode et un iPhone dans son simulateur. Le nom est celui que donne `xcrun simctl list devices`. `npm ci` installe Appium et son pilote iOS. La config lance Appium sur le port 4723 et l'arrête à la fin. Au premier lancement, Xcode compile l'outil qui pilote le simulateur : compter une minute de plus.

Ce qui change par rapport aux autres projets :

- **Le doigt est réel.** Il est posé sur l'écran du simulateur. Le scroll, l'inertie, le freinage et la barre Safari sont ceux de Safari. Un long trajet se fait en plusieurs gestes, comme à la main : une étape dure donc plus longtemps qu'ailleurs, à vitesse de doigt égale (`page-complete` : 20 s au lieu de 6).
- **La rotation est une vraie rotation** de l'appareil, et le mouvement réduit est le réglage d'iOS.
- **La sonde passe par un relais.** Appium ne sait pas injecter un script avant la page. Le banc ouvre donc la page à travers un relais local, qui ajoute la sonde en tête de chaque document. Le relais compte aussi les octets du chargement, mais seulement ceux du site : les scripts tiers n'y passent pas.
- **Les liens des cartes sont cliqués par script** dans le parcours de navigation, pas au doigt.

Ce qui n'est pas mesuré sur le simulateur :

| Absent | Raison |
|---|---|
| `survol-*`, `apercu`, `bouton-led`, `mixte` | Pas de souris sur un iPhone. |
| `07-largeurs` | Un écran de téléphone ne change pas de largeur. Le parcours reste sur les profils bureau. |
| `cdp.*`, tas JS | Réservés à Chromium. |
| `frames.gpu.*` | Safari n'expose pas de minuteur GPU. |
| CLS, tâches longues | Safari ne donne pas ces entrées. |
| Réseau émulé | Le chargement est marqué `not emulated`. |
| Chargement vraiment froid | Le cache HTTP est vide à chaque test (le relais change d'adresse), mais Safari garde ses shaders compilés d'un test à l'autre. |
| iPad | Seul le profil `mobile` a un projet. |

**Les temps du simulateur ne qualifient aucun iPhone** : il dessine avec le GPU du Mac. Il sert à vérifier le comportement de Safari (positions de scroll reçues, barre, rotation, reprise après perte du contexte), pas la vitesse. Pour l'iPhone réel, voir [ios.md](ios.md).

## Les parcours

Chaque parcours ouvre `/`. Sauf pour le chargement à froid, il préchauffe ensuite la page : il la parcourt une fois pour charger les images et construire les shaders. Chaque étape mesurée enregistre un fichier dans `results/<label>/<projet>/<parcours>/<étape>/`.

| # | Fichier | Étapes | Ce que le parcours relève lui-même |
|---|---|---|---|
| 1 | `01-chargement` | `froid` | Octets par type, réponse, DOMContentLoaded, load, FCP, LCP, CLS, tâches longues, compilation des shaders, premier rendu WebGL, verre affiché |
| 2 | `02-repos` | `hero-animation`, `hero-repos`, `cartes-animation`, `cartes-repos` | Rendus avant et après le seuil d'inactivité de 10 s, boucles rAF encore actives, délai de réveil |
| 3 | `03-scroll` | `descente`, `seuil`, `acceleration`, `remontee` | Cadence, synchronisation et alignement (calculés par `metrics.mts`) |
| 4 | `04-composants` | `une-carte`, `plusieurs-cartes`, `page-complete`. Avec souris : `survol-orbe`, `survol-carte`, `apercu`, `bouton-led`. Avec doigt : `toucher`, `rotation`. Sur tablette : `mixte` | Cartes visibles, délai entrée → retour visuel, aperçu montré, LED allumée, alignement après rotation, survol bloqué, double navigation |
| 5 | `05-navigation` | `allers-retours` | Dix allers-retours vers `standard-plus` et `immatis`. Ressources au même état, avant et après (`growth.*` ≤ 0), et tas JS |
| 6 | `06-degradation` | `sans-webgl2`, `perte-contexte`, `arriere-plan`, `mouvement-reduit` | Page lisible, boutons utilisables, secours CSS, délai de reprise, rien en double au retour |
| 7 | `07-largeurs` | `cycles`, `seuils` | Trois cycles 1440 → 820 → 393 → 820 → 1440 sans recharger, puis les deux côtés de 767/768 et 1023/1024 sur le conteneur des cartes. Alignement, canvas, colonnes, ressources |

Les 8 écrans tournent en même temps (environ 4 minutes pour toute la suite). Les durées mesurées sont alors plus longues, surtout le temps de dessin de la carte graphique (2 à 3 fois). Pour comparer des durées entre deux versions, lancer un écran à la fois avec `--workers=1`.

`repos` et `arriere-plan` attendent que la page s'endorme (2 minutes par écran). Ils ne tournent donc que sur trois écrans : `chromium-mobile`, `chromium-desktop` et `webkit-mobile`, plus le simulateur. La liste est dans `playwright.config.ts`.

Ces parcours sont ignorés sans instrumentation : `repos`, `navigation`, `perte-contexte`, `arriere-plan`, `largeurs`. `largeurs` ne tourne que sur les profils bureau, puisqu'il part de 1440 px.

## Ce qui fait échouer un test

Un test échoue sans s'arrêter : le parcours va au bout et ses données sont enregistrées.

- **Parcours 5, 6, 7** : les ressources qui grandissent, la page inutilisable, le secours CSS absent.
- **Parcours 1 à 4** : une mesure hors de sa limite. Les limites sont écrites à l'étape qu'elles jugent (`limits`).

| Parcours | Limite | D'où vient la valeur |
|---|---|---|
| Chargement | Premier grand affichage en 2,5 s (`lcp`), décalages de 0,1 au plus (`cls`) | Seuils « bon » des Web Vitals |
| Repos | Une image au plus et aucune boucle (`framesAfterIdle`, `loops`) | La page promet de s'arrêter après 10 s |
| Repos, composants | Réveil et bouton LED en 100 ms (`wake`, `lit`) | Sous 100 ms, une réponse paraît immédiate |
| Scroll, composants | Verre à 1 px de sa carte (`frames.align.max`) | Au-delà, le décalage se voit |
| Scroll, composants | Une image sur vingt au plus sous 30 images par seconde (`raf.over33`) | Choix du banc. Tenue sur le Mac, elle ne prouve rien pour un téléphone |
| Scroll au doigt | Une position de scroll toutes les 58 ms au plus (`scroll.gap.max`) | Deux positions manquées de suite passent, trois font sauter le fond |
| Composants | Aperçu montré en 1 s (`shown`) | Au-delà, le visiteur a décroché |
| Rotation | Canvas aussi net, redessiné, verre à 1 px | Oui ou non |

Sans limite : le poids de la page, le délai d'affichage du verre, le survol et le toucher.

Pour juger une limite, cinq passages puis le tableau :

```bash
npm run perf -- scroll --repeat-each=5
npm run perf:report -- perf/results/<label> --limits
```

| Avis | Lecture |
|---|---|
| `hors limite` | Un passage échoue : défaut de la page, ou limite trop stricte. |
| `serrée` | Moins de 20 % de marge : un passage ordinaire peut échouer. |
| `large` | Plus de 70 % de marge : la page peut beaucoup se dégrader avant l'échec. |
| `tenue` | Un compte à zéro ou un oui : pas de marge à lire. |

## Les métriques

Le détail est en tête de `metrics.mts`. En bref, par passage :

- `raf.*` : la cadence du navigateur. Intervalles rAF p50, p95 et p99 en ms ; part des intervalles au-delà de 33,3 ms (`over33`) ; plus longue suite d'intervalles au-delà de 1,5 × p50 (`stalls`).
- `frames.*` : les images du renderer, lues dans la trace. Nombre d'images ; CPU en ms (p50, p95, moyenne) ; GPU en ms (p50, p95), noté « indisponible » sans minuteur GPU ; orbe repeint et flou refait ; écart maximal entre la boîte DOM d'un panneau et son verre soumis (`align`, en px CSS).
- `sync.*` : délai entre la lecture du scroll dans `RisingScene` et la première image qui dessine la lumière pour cette lecture.
- `scroll.*` : les positions de scroll que le renderer reçoit pendant que la page bouge. Temps entre deux positions (`gap`, en ms : la durée d'une image quand aucune ne manque) ; part des images dessinées avec une position déjà dessinée (`stale`) ; distance parcourue par la page d'une position à la suivante (`jump`, en px CSS). Entre deux images, le canvas suit la page : `jump` est donc aussi la distance dont le fond a glissé à l'écran avant d'être remis en place. C'est la mesure du fond saccadé sur Safari iOS. Elle n'est calculée que pour les étapes où un doigt touche la page : la molette et le défilement scripté déplacent la page par à-coups, et les images intermédiaires n'ont alors rien de nouveau à recevoir.
- `gl.*` : appels de dessin, framebuffers liés et téléversements, par étape ou par image. S'y ajoutent les objets créés (réallocations) et le temps de construction des shaders. Ces nombres décrivent le travail demandé, pas sa durée.
- `cdp.*` (Chromium) : nombre de mises en page et de recalculs de style ; temps script, mise en page et tâches.
- Les autres noms sont mesurés par le parcours lui-même (voir son fichier).

## Instrumentation `?perf=1`

Avec `?perf=1` dans l'adresse, le renderer et `RisingScene` tiennent une trace horodatée en mémoire. Sans ce paramètre, `trace` vaut `null` et rien ne change dans la page.

La trace contient :

- **par image du renderer** : CPU et GPU, taille du canvas, panneaux dessinés, calques LED, orbe repeint, flou refait, `follow()`, `meshLightScroll`, écart DOM/verre, `scrollY`, `innerHeight`, `visualViewport.height` ;
- **à chaque lecture du scroll** : la valeur lue dans `read()`, avec `scrollY` et les hauteurs ;
- **les événements** : marques, verre affiché ou retiré.

La trace n'écrit aucun journal par image et ne fait aucune lecture GPU bloquante. Le minuteur GPU (`EXT_disjoint_timer_query_webgl2`) est interrogé sans attente : un résultat arrive quelques images plus tard, ou jamais. La trace garde au plus 50 000 images.

Depuis la console ou le banc :

```js
__perf.mark("geste")      // une marque horodatée
__perf.reset()            // vide la trace
__perf.export()           // { page, dpr, variant, gpu, frames, scrolls, events, dropped }
```

La sonde de `probe.ts` (`__probe`) n'existe que dans le banc : Playwright l'injecte avant la page. Elle enveloppe les appels WebGL pour compter les contextes, les objets par type, les dessins et les boucles rAF en attente.

**Surcoût de l'instrumentation.** Comparer le même parcours avec et sans :

```bash
for i in 1 2 3 4 5; do
  PERF_LABEL=avec npm run perf -- scroll --project=chromium-desktop
  PERF_LABEL=sans PERF_TRACE=0 npm run perf -- scroll --project=chromium-desktop
done
node perf/report.mts perf/results/sans perf/results/avec --metric raf.p95
```

Sans instrumentation, il ne reste que `raf.*`, `cdp.*` et les valeurs du parcours. C'est sur elles que se juge le surcoût.

## Optimiser et prouver

1. **Référence.** Cinq passages par parcours et profil (`--repeat-each=5`), puis `npm run perf:report`. Le rapport donne la médiane et l'IQR, et signale les passages faits dans des conditions différentes (navigateur, GPU, geste, variante…). Ne pas mélanger navigateurs, appareils, cache froid et cache chaud.

2. **Isoler un coût.** Rejouer le pire passage avec une variante, et comparer avec le rendu complet :

   | `PERF_VARIANT` | Retire ou change |
   |---|---|
   | `off=orbit` | `GlassOrbit` |
   | `off=blur` | les passes de flou (`passes: 0`) |
   | `off=led` | les LED (`LiveLed`, `SignalHero`) |
   | `off=preview` | les aperçus au survol des cartes |
   | `res=0.5` | la résolution interne du verre et de l'orbe |

   Les variantes se combinent : `off=orbit,blur&res=0.5`. Elles servent au diagnostic, jamais à valider un résultat.

3. **Comparer.** Choisir la métrique cible avant le test. Servir la référence (build d'un autre commit, dans un autre dossier) sur un autre port. Alterner ensuite référence et candidat sur la même machine, cinq paires :

   ```bash
   for i in 1 2 3 4 5; do
     PERF_LABEL=ref PERF_URL=http://localhost:3200 npm run perf -- scroll --project=chromium-desktop
     PERF_LABEL=cand npm run perf -- scroll --project=chromium-desktop
   done
   node perf/report.mts perf/results/ref perf/results/cand --metric frames.cpu.p95
   ```

   Le rapport apparie les passages dans l'ordre où ils ont tourné. Le gain est retenu si la médiane des gains dépasse l'IQR de la référence et si au moins quatre paires sur cinq progressent (jamais sur moins de quatre paires). `--higher` s'applique quand une valeur plus haute est meilleure. Les changements confirmés sur les autres métriques sont listés à part, pour juger une régression. Si le verdict est « non concluant », augmenter le nombre de paires.

## Limites

- **Le banc tourne sur le Mac**, simulateur iOS compris. Chromium dessine avec son GPU (canal `chromium`, nouveau headless). Les temps mesurés ne qualifient aucun téléphone ni aucune tablette. Seul le matériel réel valide les budgets de son profil.
- **WebKit (build Playwright)** :
  - pas de minuteur GPU, donc `frames.gpu.*` vaut « indisponible » ;
  - horloge à la milliseconde, donc préférer `frames.cpu.mean` ;
  - pas de protocole DevTools, donc ni `cdp.*`, ni tas JS, ni réseau émulé (le chargement mobile est marqué `not emulated`) ;
  - geste mobile scripté.
- **Un contexte WebGL abandonné sans `loseContext()`** reste compté (`contexts`, `detached`) tant que le navigateur ne l'a pas ramassé. WebKit le garde, et Safari plafonne le nombre de contextes actifs. Chromium le ramasse plus ou moins tôt : sur Chromium, `growth.detached` dépend donc du moment où passe le ramasse-miettes, et c'est WebKit qui fait foi.
- **La rotation** est un changement de taille de la vue, pas une rotation d'appareil, sauf sur le simulateur iOS.
- **L'arrière-plan** est la visibilité de la page forcée à `hidden`, pas un vrai changement d'onglet.
- **Le délai entrée → retour visuel** s'arrête à la fin de la première image soumise après l'entrée, ou au premier changement du DOM. L'image affichée à l'écran n'est pas mesurée : pour elle, voir la vidéo dans [ios.md](ios.md).
- **Les temps ne se comparent que sur la même machine**, à charge égale. Fermer les autres applications et brancher le secteur.

## Suite : garanties du DS (non intégrées)

La partie 5 du plan n'est pas faite. Elle couvre les contrats versionnés par composant, les budgets par profil, les captures de référence approuvées, le blocage en CI et le rapport par version. Le banc est organisé pour qu'elle s'y ajoute sans tout reprendre :

- **Les mesures sont rangées par projet, parcours et étape**, et les noms de métriques sont stables. Un budget pourra donc viser `chromium-mobile · scroll/descente · raf.p95` sans toucher aux parcours.
- **Les conditions de chaque passage sont dans `meta`** : navigateur, version, GPU, DPR, geste, variante, réseau, commit. Un rapport par version pourra refuser de comparer des passages qui ne se comparent pas, comme le fait déjà `report.mts`.
- **Les limites sont déjà à l'étape qu'elles jugent** (voir [Ce qui fait échouer un test](#ce-qui-fait-échouer-un-test)). Un budget par profil s'y ajoute au même endroit. Restent mesurés sans limite : le débordement horizontal et les boutons manqués du parcours des largeurs (`sideways`, `missed`), le poids de la page et le délai d'affichage du verre.

Il restera à décider et à construire :

- le format et l'emplacement des contrats (variantes, états, profils, budget isolé et en composition, secours) ;
- une scène de test qui monte 0, 1 puis 4 cartes ;
- les captures de référence à animation figée ;
- le job de CI ;
- le rapport par version.

Tant qu'un test requis n'est pas mesuré sur le matériel de son profil, son résultat reste « non vérifié ».
