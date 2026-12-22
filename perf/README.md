# Banc de performance WebGL

Le plan est dans `.cursor/plans/webgl_perf_test_plan_ef3a900e.plan.md`. Ce banc sert à trois choses :

- savoir quel composant ralentit une scène ;
- prouver le gain d'une modification ;
- à terme, empêcher qu'une évolution du design system dégrade la fluidité, le rendu ou les interactions.

Ce dossier couvre les parties 1, 2 et 4 du plan pour Chromium et WebKit. La partie 3, le diagnostic sur iPhone réel, est décrite dans [ios.md](ios.md). Le relevé du matériel de référence se fait avec [devices.md](devices.md). Les garanties du DS (partie 5) ne sont pas encore intégrées : voir [la dernière section](#suite--garanties-du-ds-non-intégrées).

## Contenu

| Fichier | Rôle |
|---|---|
| `playwright.config.ts` | Un projet Playwright par navigateur × profil, par exemple `webkit-mobile`. Il sert le build de production sur le port 3100. |
| `profiles.ts` | Les profils du plan : mobile, tablette hybride, bureau, bureau haute densité. |
| `bench.ts` | Le banc commun : ouvrir, préchauffer, mesurer une étape, enregistrer ses données brutes. |
| `probe.ts` | La sonde injectée par Playwright avant la page. Elle mesure l'horloge rAF, les entrées, les entrées de performance, les objets et appels WebGL, la perte de contexte et la visibilité. |
| `gestures.ts` | Les gestes adaptés au profil : molette, doigt (Chromium) ou défilement scripté (WebKit mobile). |
| `lab.ts` | Ce que les parcours savent de `/` : sélecteurs des cartes, état du verre, seuil d'inactivité. |
| `scenarios/` | Les sept parcours, chacun défini une fois pour tous les profils. |
| `report.mts` | Le résumé des résultats et la comparaison A/B. |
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
```

Mettre le filtre de fichier avant `--project=`, avec le signe égal. Sinon Playwright prend le filtre pour un nom de projet.

Variables d'environnement :

| Variable | Effet |
|---|---|
| `PERF_LABEL` | Le dossier des résultats. Par défaut, le commit court, suivi de `-dirty` s'il y a des modifications non commitées. |
| `PERF_URL` | Un autre serveur à mesurer, par exemple la référence d'un A/B. La config ne lance alors rien. |
| `PERF_TRACE=0` | Sans instrumentation (ni trace ni partie WebGL de la sonde), pour en mesurer le surcoût. Les parcours qui en dépendent sont ignorés. |
| `PERF_VARIANT` | Une variante de diagnostic, sous la forme de l'adresse. Exemple : `off=orbit,blur&res=0.5`. Voir [Optimiser et prouver](#optimiser-et-prouver). |

## Projets

| Profil | Vue (px CSS) | DPR | Saisie | Geste Chromium | Geste WebKit | Réseau du chargement |
|---|---|---|---|---|---|---|
| `mobile` | 393 × 852 | 3 | doigt | doigt (inertie native) | scripté | Slow 4G, émulé sur Chromium seulement |
| `tablet` | 820 × 1180 | 2 | doigt + souris | doigt | molette | local |
| `desktop` | 1440 × 900 | 1 | souris | molette | molette | local |
| `desktop-hidpi` | 1440 × 900 | 2 | souris | molette | molette | local |

Le geste « scripté » appelle `scrollTo` à chaque image, sur la même courbe que les autres gestes. Il n'a ni inertie ni freinage, parce que WebKit mobile ne prend pas la molette et que Playwright n'y simule pas le doigt. Le défilement au doigt sur iPhone se mesure avec [ios.md](ios.md).

## Les parcours

Chaque parcours ouvre `/`. Sauf pour le chargement à froid, il préchauffe ensuite la page : il la parcourt une fois pour charger les images et construire les shaders. Chaque étape mesurée enregistre un fichier dans `results/<label>/<projet>/<parcours>/<étape>/`.

| # | Fichier | Étapes | Ce que le parcours relève lui-même |
|---|---|---|---|
| 1 | `01-chargement` | `froid` | Octets par type, réponse, DOMContentLoaded, load, FCP, LCP, CLS, tâches longues, compilation des shaders, premier rendu WebGL, verre affiché |
| 2 | `02-repos` | `hero-animation`, `hero-repos`, `cartes-animation`, `cartes-repos` | Rendus avant et après le seuil d'inactivité de 10 s, boucles rAF encore actives, délai de réveil |
| 3 | `03-scroll` | `descente`, `seuil`, `acceleration`, `remontee` | Cadence, synchronisation et alignement (calculés par `report.mts`) |
| 4 | `04-composants` | `une-carte`, `plusieurs-cartes`, `page-complete`. Avec souris : `survol-orbe`, `survol-carte`, `apercu`, `bouton-led`. Avec doigt : `toucher`, `rotation`. Sur tablette : `mixte` | Cartes visibles, délai entrée → retour visuel, aperçu montré, LED allumée, alignement après rotation, survol bloqué, double navigation |
| 5 | `05-navigation` | `allers-retours` | Dix allers-retours vers `standard-plus` et `immatis`. Ressources au même état, avant et après (`growth.*` ≤ 0), et tas JS |
| 6 | `06-degradation` | `sans-webgl2`, `perte-contexte`, `arriere-plan`, `mouvement-reduit` | Page lisible, boutons utilisables, secours CSS, délai de reprise, rien en double au retour |
| 7 | `07-largeurs` | `cycles`, `seuils` | Trois cycles 1440 → 820 → 393 → 820 → 1440 sans recharger, puis les deux côtés de 767/768 et 1023/1024 sur le conteneur des cartes. Alignement, canvas, colonnes, ressources |

Ces parcours sont ignorés sans instrumentation : `repos`, `navigation`, `perte-contexte`, `arriere-plan`, `largeurs`. `largeurs` ne tourne que sur les profils bureau, puisqu'il part de 1440 px.

Les contrôles qui ne dépendent pas de la vitesse de la machine échouent le test avec `expect.soft`, sans l'arrêter. Ce sont les ressources qui grandissent, la page inutilisable et le secours absent. Les temps ne font jamais échouer un test.

## Les métriques

Le détail est en tête de `report.mts`. En bref, par passage :

- `raf.*` : la cadence du navigateur. Intervalles rAF p50, p95 et p99 en ms ; part des intervalles au-delà de 33,3 ms (`over33`) ; plus longue suite d'intervalles au-delà de 1,5 × p50 (`stalls`).
- `frames.*` : les images du renderer, lues dans la trace. Nombre d'images ; CPU en ms (p50, p95, moyenne) ; GPU en ms (p50, p95), noté « indisponible » sans minuteur GPU ; orbe repeint et flou refait ; écart maximal entre la boîte DOM d'un panneau et son verre soumis (`align`, en px CSS).
- `sync.*` : délai entre la lecture du scroll dans `RisingScene` et la première image qui dessine la lumière pour cette lecture.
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

- **Le banc tourne sur le Mac.** Chromium dessine avec son GPU (canal `chromium`, nouveau headless). Les temps mesurés ne qualifient aucun téléphone ni aucune tablette. Seul le matériel réel valide les budgets de son profil.
- **WebKit (build Playwright)** :
  - pas de minuteur GPU, donc `frames.gpu.*` vaut « indisponible » ;
  - horloge à la milliseconde, donc préférer `frames.cpu.mean` ;
  - pas de protocole DevTools, donc ni `cdp.*`, ni tas JS, ni réseau émulé (le chargement mobile est marqué `not emulated`) ;
  - geste mobile scripté.
- **Un contexte WebGL abandonné sans `loseContext()`** reste compté (`contexts`, `detached`) tant que le navigateur ne l'a pas ramassé. WebKit le garde, et Safari plafonne le nombre de contextes actifs. Chromium le ramasse plus ou moins tôt : sur Chromium, `growth.detached` dépend donc du moment où passe le ramasse-miettes, et c'est WebKit qui fait foi.
- **La rotation** est un changement de taille de la vue, pas une rotation d'appareil.
- **L'arrière-plan** est la visibilité de la page forcée à `hidden`, pas un vrai changement d'onglet.
- **Le délai entrée → retour visuel** s'arrête à la fin de la première image soumise après l'entrée, ou au premier changement du DOM. L'image affichée à l'écran n'est pas mesurée : pour elle, voir la vidéo dans [ios.md](ios.md).
- **Les temps ne se comparent que sur la même machine**, à charge égale. Fermer les autres applications et brancher le secteur.

## Suite : garanties du DS (non intégrées)

La partie 5 du plan n'est pas faite. Elle couvre les contrats versionnés par composant, les budgets par profil, les captures de référence approuvées, le blocage en CI et le rapport par version. Le banc est organisé pour qu'elle s'y ajoute sans tout reprendre :

- **Les mesures sont rangées par projet, parcours et étape**, et les noms de métriques sont stables. Un budget pourra donc viser `chromium-mobile · scroll/descente · raf.p95` sans toucher aux parcours.
- **Les conditions de chaque passage sont dans `meta`** : navigateur, version, GPU, DPR, geste, variante, réseau, commit. Un rapport par version pourra refuser de comparer des passages qui ne se comparent pas, comme le fait déjà `report.mts`.
- **Certains contrôles reproductibles sont déjà distincts des temps.** Les ressources qui grandissent, la page inutilisable et le secours absent échouent un test. Les temps sont seulement enregistrés. C'est la séparation prévue pour la CI : bloquer les premiers, publier les seconds. D'autres contrôles sont mesurés mais pas encore bloquants, faute de seuil validé : les rendus après le seuil d'inactivité (`framesAfterIdle`), les boucles restées actives (`loops`) et l'alignement (`frames.align.*`, `sideways`, `missed`).

Il restera à décider et à construire :

- le format et l'emplacement des contrats (variantes, états, profils, budget isolé et en composition, secours) ;
- une scène de test qui monte 0, 1 puis 4 cartes ;
- les captures de référence à animation figée ;
- le job de CI ;
- le rapport par version.

Tant qu'un test requis n'est pas mesuré sur le matériel de son profil, son résultat reste « non vérifié ».
