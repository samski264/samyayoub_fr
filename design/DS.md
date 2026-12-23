# Design system : samy.pen

Ce fichier est un export du design system de `design/samy.pen` (variables du fichier et frame `Design system v2`, id `BeL2G`, Page 1). C'est le `.pen` qui fait foi. Si ce fichier ne dit pas la même chose que le `.pen`, c'est le `.pen` qui a raison.

Thème : axe `mode` avec deux valeurs, `light` et `dark`. Quand une variable n'a qu'une valeur, elle sert pour les deux modes.

## Couleurs

### Surfaces

| Variable | light | dark |
| --- | --- | --- |
| `bg` | `#ffffff` | `#000000` |
| `surface-hover` | `#ededed` | |
| `nav-fill` | `#ffffffa6` | |
| `glass-tint` | `#ffffff2e` | |
| `ink` | `#0a0a0c` | |
| `border` | `#00000026` | |

### Texte

| Variable | light | dark |
| --- | --- | --- |
| `text` | `#000000` | `#ffffff` |
| `text-body` | `#323232` | |
| `text-muted` | `#afafaf` | `#ffffff66` |
| `text-subtle` | `#bfbfbf` | |
| `on-ink` | `#ffffff` | |

### Signal

| Variable | light | dark |
| --- | --- | --- |
| `accent` | `#ff8c00` | |
| `accent-blue` | `#4e69c2` | |
| `signal-blue` | `#5b8cff` | `#5c4aff` |
| `signal-red` | `#ff3b30` | |
| `signal-mint` | `#00ff8c` | `#00ff8c` |
| `led-off` | `#ffffff14` | |

### Orb

| Variable | Valeur |
| --- | --- |
| `orb-blue` | → `$accent-blue` |
| `orb-warm` | → `$accent` |
| `accent-blue-light` | `#cfd9ff` |
| `accent-blue-pale` | `#e8eefc` |
| `accent-blue-deep` | `#04276c` |

## Typographie

| Variable | Valeur |
| --- | --- |
| `font-sans` | Surt |
| `font-mono` | ibmPlexMono (IBM Plex Mono) |

Les styles de texte sont décrits dans la frame `Type Section`. Le fichier n'a pas de variable pour la taille, la graisse ni l'interlettrage.

| Style | Police | Taille | Graisse | Interlettrage | Interligne | Couleur de l'exemple |
| --- | --- | --- | --- | --- | --- | --- |
| Display | sans | 117 | 200 | -3.5 | | `accent` |
| Heading | sans | 39 | 300 | | | `text` |
| Title (Lead) | sans | 33 | 300, 600 pour les mots en accent | | | `text` |
| Callout | sans | 24 | 300 | | | `text` |
| Body | sans | 16 | 400 | -0.32 | 1.3 | `text-body` |
| Label | sans | 13 | 400 | | | `text` |
| Caption | sans | 10 | 300 | | | `text-muted` |
| Mono | mono | 11 | 300 | | | `accent` |

Les titres de section du DS (Heading 39/300) ont un interlettrage de -1. Dans `Hero Lead`, les spans sont en 33 / 300 ou 600 / -1.5 / 1.33.

## Arrondis

| Variable | Valeur | Usage |
| --- | --- | --- |
| `radius-s` | 9 | survol d'une ligne |
| `radius-m` | 12 | image |
| `radius-l` | 14 | carte, nav |
| `radius-pill` | 40 | bouton, tag |

## Espacements

| Variable | Valeur |
| --- | --- |
| `space-1` | 4 |
| `space-2` | 8 |
| `space-3` | 16 |
| `space-4` | 24 |
| `space-5` | 32 |
| `space-6` | 64 |

## Composants réutilisables

| Composant | ID | Variantes | Note du DS |
| --- | --- | --- | --- |
| Signal Button | `P2T0A4` | `device` : desktop (`XxeHM`), mobile (`UGPtw`) | le bouton Open ; flèche LED et libellé `font-size-3` / `font-weight-3` / -0.4 en `ink`, fond shader `led-off-grid` |
| Kind Label | `QH6w0` | `kind` × `device` : side project (`lpwGa`, `CM4lP`), work (`F4ukJ1`, `cuuKs`), startup (`z2x8uu`, `zJfuv`), lab (`ViPWb`, `FvPS9`) | un label, pas un bouton ; chaque variante est la pastille elle-même (fond `ink`, `radius-pill`, glyphe LED, libellé en `on-ink`), sans instance de Signal Button |
| Link Button | `I54Aai` | `state` : default (`pNyTN`), hover (`NKNcS`) | action secondaire sur fond clair ; default en `text-body`, hover (= focus) en `text` ; 12 / 400 / -0.6 + flèche → |
| Tag | `FbrnJ` | — | année (YearLabel) sur la carte et l'en-tête de projet ; fond `ink`, `radius-pill`, libellé 14 / 600 / -0.4 en `on-ink` |
| Nav | `hQ5jk` | `active` : work (`B7tW1`), about (`WndG6`) | 13 / 400 ; actif en `text`, inactif en `text-subtle` |
| Footer | `V1s8oj` | — | pleine largeur ; callout 24 / 300, nom et liens 10 / 300 en `text-muted` |
| Project Card | `UJ2j8` | `size` : small (`NW0u8`), medium (`CVUCF`), wide (`AkAc1`), large (`SEL4L`), full (`wunYK`), hero (`H7iiH`) | verre, image, titre, Kind Label, Open ; la taille se règle sur l'instance |
| Hero Lead | `u2Qnw0` | `active` : 1 (`OJokb`), 2 (`uwq2o`), 3 (`H3JMyV`) | phrase active en `text` avec mots en 600 ; phrase 1 en `accent-blue`, 2 en `accent`, 3 en `signal-mint` ; marqueur `[●]` / `[ ]` |
| Hero Headline | `CESQE` | — | titre de la page d'accueil ; `font-display` (Scenery Web), nom 24 / 600, lignes 95 / 700 et 95 / 300, en `text` |

La frame `Components Section` montre aussi `LED Matrix`. Ce n'est pas un composant réutilisable : c'est un nœud script, avec les entrées cols, rows, dot, color et peak.

### Contenu de Project Card

Toutes les variantes ont les mêmes éléments :

- `Card Title` : sans 33 / 400 / -2.64
- `Card Summary` : sans 16 / 400 / -0.2 / 1.35, `text`
- `Card Story` : sans 14 / 400 / 1.35, `text-body`
- `Card Meta` : sans 13 / 600 / 1.35, `text-body`
- `Card Stack` : mono 12 / 400 / 1.35, `text-muted`
- `Card Kind` (Kind Label), `Card Year` (Tag), `Card Open` (Signal Button)

## Écarts dans le .pen

- `Value signal-mint` (frame `Signal Colours`) affiche `#46f0cf`, mais la variable `signal-mint` vaut `#00ff8c`.
- `Card Title` dans les six variantes de Project Card a un fill en dur, `#000000`, au lieu d'une variable.
