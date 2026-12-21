---
name: Lab a la racine
overview: La home lab devient `/`, les sandboxes `/lab/archive` sont supprimées et le dossier `app/lab` disparaît. Toutes les pages projet (standard +, Immatis, DDB, NFC, Fondation Louis Vuitton, Vision +, metrics) prennent la carte partagée `Card` comme header, et la carte de la home se transforme en ce header à l'ouverture. Metrics reçoit une carte sur la home.
todos:
  - id: home
    content: Déplacer app/lab/page.tsx sur app/page.tsx avec home.module.css et projects.module.css (l'ancienne liste de / disparaît)
    status: completed
  - id: sandboxes
    content: Supprimer app/lab/archive et app/lab/layout.tsx, donc /lab et /lab/archive/* passent en 404
    status: completed
  - id: std-immatis
    content: Déplacer les pages lab standard-plus et immatis sur app/standard-plus et app/immatis, sans le bloc metadata noindex, import ./SchemaFlow
    status: completed
  - id: cards
    content: "cards.ts : href racine + transitionId pour les 6 projets de la home, DDB / NFC / FLV / Vision y arrivent depuis la home, la description de leur page devient leur story (METRICS attend son image)"
    status: completed
  - id: headers
    content: Les pages ddb, nfc, flv et vision passent leur header en encart={<Card variant="header" />} (metrics attend son image)
    status: completed
  - id: metrics-card
    content: "Metrics, bloqué par l'image de couverture : constante METRICS, carte dans la grille, header Card, /metrics dans PROJECT_PAGES"
    status: completed
  - id: transition
    content: PROJECT_PAGES contient les 6 pages projet de la home (/metrics à ajouter avec sa carte)
    status: completed
  - id: cleanup
    content: "À valider : supprimer ProjectHeader, la branche ProjectHeader de HeaderElement, Tag et SecondaryButton, qui n'ont plus d'appelant"
    status: completed
  - id: comments
    content: Retirer /lab des commentaires
    status: completed
  - id: verify
    content: npm run build + lint, tester la transition sur les 7 cartes et le retour par la nav
    status: completed
isProject: false
---

# Lab à la racine, et la carte partagée sur toutes les pages projet

Plan revu après le commit 8802a26. La home lab tient dans une seule page client ([app/lab/page.tsx](app/lab/page.tsx)), et un seul composant, [components/card/Card.tsx](components/card/Card.tsx), sert à la fois de carte sur la home et de header sur une page projet (variante `header`). Aujourd'hui, seules standard + et Immatis lisent leurs textes dans [components/card/cards.ts](components/card/cards.ts), et aucune n'a de `transitionId`. On étend ça aux sept pages projet et on active la transition partout.

```mermaid
flowchart LR
  Home["/ : 7 cartes (hero, full, 5 medium)"] -->|"Open (transition project)"| Page["7 pages projet : Card header"]
  Page -->|"nav work"| Home
```

## 1. Home
- `git mv -f app/lab/page.tsx app/page.tsx`. L'ancienne liste de `/` (les lignes `ProjectEntry` par sections) disparaît.
- `git mv app/lab/home.module.css app/home.module.css` et `git mv app/lab/projects.module.css app/projects.module.css`. Les imports `./home.module.css` et `./projects.module.css` restent justes.
- La page est `"use client"` : elle prend les metadata du layout racine ("Samy — Product Engineer"), sans `noindex`.
- Le tableau `PROJECTS` de la page part : ses quatre projets passent dans `cards.ts` (étape 4), et la grille liste les constantes importées, écrites en clair dans le JSX.

## 2. Supprimer les sandboxes
- `git rm -r app/lab/archive` (13 dossiers).
- `git rm app/lab/layout.tsx` : il ne servait qu'à mettre le `noindex` sur la home lab et les sandboxes.
- Avec l'étape 3, le dossier `app/lab` disparaît en entier. `/lab` et `/lab/archive/*` passent en 404.
- Les sandboxes n'utilisent aucun composant ni aucune image que le reste du site n'utilise pas : rien d'autre ne devient orphelin.
- La page `/archives` et `ProjectEntry` restent.

## 3. standard + et Immatis
Les pages lab et les pages racine ne diffèrent que par le header et les metadata, le reste du contenu est identique.
- `git mv -f app/lab/standard-plus/page.tsx app/standard-plus/page.tsx`. On retire le bloc `metadata` "Lab — standard +" en `noindex` et l'import `Metadata`, et on renomme `LabStandardPlus` en `StandardPlus`, son nom actuel à la racine.
- `git mv -f app/lab/immatis/page.tsx app/immatis/page.tsx`. Même chose (`LabImmatis` reprend le nom `Immatis`), et l'import `@/app/immatis/SchemaFlow` redevient `./SchemaFlow`.

## 4. Les textes dans `cards.ts`
Chaque projet a une constante exportée, comme `STANDARD_PLUS` et `IMMATIS` : on ajoute `DDB`, `NFC`, `FLV`, `VISION` et `METRICS`. Chacune a `href` sur sa route et un `transitionId` égal au nom de la route. Pour `STANDARD_PLUS` et `IMMATIS`, `href` passe de `/lab/...` à `/standard-plus` et `/immatis`.

La carte et le header affichent les mêmes textes. Comme pour standard +, la phrase courte de la carte reste en `summary`, et la description du header de la page devient `story` :

| Projet | title | summary (carte de la home) | story (description de la page) | kind | year |
|---|---|---|---|---|---|
| DDB | DDB | Multi-brand social creative production. | Art direction internship at DDB Paris. Social creative production for McDonald's, Volkswagen, Arte. Concept work alongside copywriters, producers and strategists. | Work | 2020 |
| NFC | NFC physical certification | standard + core certification system. | A physical object that proves its own origin. No app, no QR redirect, … | Lab | 2024 |
| FLV | Fondation Louis Vuitton | Real-time installation, student exhibition. | FLVX is a real-time mediation installation built for the Fondation Louis Vuitton auditorium, developed during FLV LAB#4. | Lab | 2020 |
| Vision + | Vision + | VR concept exploring attention as currency. | Explore how persistent AR overlays could be monetized. … | Lab | 2021 |
| Metrics | Server side tracking and metrics | standard + server side metrics system stack. | A first-party, fully server-side analytics stack for standard+, running on Google Cloud. | Lab | 2025 |

- Les `image` et `preview` des quatre premières viennent de la home, telles quelles.
- Le summary de Metrics reprend sa ligne de l'ancienne liste, sans l'année, comme celui de NFC.
- Aucune de ces cinq pages n'a de boutons : leurs headers n'en auront pas.
- Le commentaire de `cards.ts` (aujourd'hui "copies under /lab" et transition en pause) dit que chaque carte de la home ouvre la page de son projet, dont le header est la même carte, et que les deux partagent textes et `transitionId`.

Ce que ça change à l'écran :
- Les cartes medium de la home affichent aussi le story, elles deviennent plus longues.
- Le header de DDB s'appelle "DDB" et plus "DDB Paris".
- Les retours à la ligne forcés des titres NFC et FLV disparaissent, le titre passe à la ligne tout seul.
- Le titre n'est plus en couleur (`titleColor`), comme sur standard + et Immatis.

## 5. Les headers des cinq autres pages
Dans [app/ddb/page.tsx](app/ddb/page.tsx), [app/nfc/page.tsx](app/nfc/page.tsx), [app/flv/page.tsx](app/flv/page.tsx), [app/vision/page.tsx](app/vision/page.tsx) et [app/metrics/page.tsx](app/metrics/page.tsx), les props `title`, `badge`, `titleColor` et `description` de `HeaderElement` sont remplacés par `encart={<Card project={...} variant="header" />}`. `banner`, `bannerHeight`, `encartPaddingTop`, `introText` et `bullets` ne changent pas.

## 6. La carte Metrics sur la home
- Une cinquième carte medium dans la grille, après Vision +. La grille a deux colonnes, donc elle est seule sur sa ligne.
- **Bloquant** : Metrics n'a aucune image dans `public/` (sa page n'en contient pas). Il faut une image de couverture avant de pouvoir faire cette carte.

## 7. Transition
- Dans [components/transition/ProjectTransition.tsx](components/transition/ProjectTransition.tsx), `PROJECT_PAGES` contient les sept routes : `/standard-plus`, `/immatis`, `/ddb`, `/nfc`, `/flv`, `/vision`, `/metrics`. Le lien "work" de la nav anime alors le retour depuis chacune (elles ont toutes la `Nav`).
- Rien d'autre à changer : `Card` passe déjà `transition={!!transitionId}` au bouton "Open", qui étiquette la navigation `PROJECT_TRANSITION`. Elle enveloppe aussi la carte, le titre et chaque partie avec cet id. Le CSS de [app/globals.css](app/globals.css) gère déjà la nav présente d'un seul côté.

## 8. Nettoyage (à valider)
Après l'étape 5, plus aucune page ne passe `title`, `badge`, `description` ou les boutons à `HeaderElement`. Ce qui devient mort :
- La branche `ProjectHeader` de [components/HeaderElement.tsx](components/HeaderElement.tsx). `encart` devient alors obligatoire, et le commentaire d'en-tête est à mettre à jour.
- [components/ProjectHeader.tsx](components/ProjectHeader.tsx).
- `components/label/Tag.tsx` et `components/button/SecondaryButton.tsx`, que seul `ProjectHeader` utilisait en dehors des sandboxes.
- Le commentaire "Design system card (ProjectHeader)" dans `components/webgl/context/glass.css`.

On peut aussi les laisser en place pour l'instant.

## 9. Commentaires
On retire `/lab` comme home, et les lignes de l'ancienne `/` :
- `ProjectTransition.tsx` : l'en-tête ("from the homes (/ and /lab)", "the rows of /", "the glass card of /lab"), le paragraphe "From /lab, all of it is paused", et le commentaire de `Part`.
- `globals.css` : l'en-tête du bloc view transitions, le bloc Card ("from the /lab card", "/lab draws its glass"), "(from /, its row is smaller)" sur le titre, et "(/lab has none)" sur la nav.
- `card.module.css`, ligne 1, et `YearLabel.tsx`, ligne 3.
- `controls/settings.ts`, ligne 245 : "as tuned in /lab/archive/home-pointer" disparaît avec la sandbox.

On ne touche pas à "/lab (scrolled, fond blanc)" dans `RisingScene.tsx` et `settings.ts` : c'est le nom d'un frame de samy.pen, pas la route.

## Non touché
- La page `/archives` et `components/transition/ProjectEntry.tsx`. Le `transitionId` de `ProjectEntry` n'a plus d'appelant, comme le CSS du titre qui voyage seul : c'est à nettoyer plus tard.
- Les images `public/images/lab/*`, qui servent aux cartes standard + et Immatis.

## Points ouverts
- L'image de couverture de Metrics (étape 6).
- Les noms : les constantes `DDB`, `NFC`, `FLV`, `VISION` et `METRICS` suivent `STANDARD_PLUS` et `IMMATIS`. Les composants de la home gardent leurs noms `LabHome` et `LabHomePage`, alors qu'ils sont désormais à `/`. Faut-il les renommer ?
- Le nettoyage de l'étape 8 : le faire maintenant ou plus tard.

## Vérification
- `npm run build`, puis `npm run lint`.
- En dev :
  - `/` montre la home lab (hero, orbe, sept cartes), avec le titre "Samy — Product Engineer" et sans `noindex`.
  - "Open" sur chacune des sept cartes : la carte se transforme en mini header en verre, et chaque texte rejoint sa place.
  - "work" dans la nav ramène à `/` avec le fondu, depuis chaque page.
  - Les cartes medium tiennent dans leur hauteur (667 px) avec le story en plus.
  - `/lab` et `/lab/archive/orb` renvoient une 404, et `/archives` marche toujours.
