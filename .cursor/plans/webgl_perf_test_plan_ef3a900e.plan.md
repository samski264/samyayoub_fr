---
name: WebGL Perf Test Plan
overview: Mettre en place une suite automatisée et reproductible en CI/CD de tests de performance pour le contexte WebGL2 unifié de /lab (Chromium + WebKit, focus fluidité scroll iOS), structurée en deux niveaux d'assertions (Tier 1 déterministe bloquant en CI, Tier 2 temporel sur GPU matériel).
todos:
  - id: perf-module
    content: Créer app/components/webgl/perf.ts (zero-overhead par défaut, activé par ?perf=1) exposant compteurs déterministes Tier 1 (drawCalls, fboSwitches, pixelsShaded, scrollSync, fboReallocs, liveObjects) et timings Tier 2 (rAF pacing, CPU, GPU timer queries) via window.__WEBGL_PERF__
    status: pending
  - id: engine-hooks
    content: Instrumenter orb/renderer.ts, glass/renderer.ts, HomeLab.tsx, ledPanel.ts, SignalHero.tsx et webgl/context.ts (compteurs par passe, comptabilité FBO/textures, suivi followFlips/scrollLag, hooks context-loss)
    status: pending
  - id: playwright-suite
    content: Construire le harness app/perf/ (Playwright Chromium+CDP et WebKit iPhone 15 Pro, scénarios déterministes S0-S6 sur build prod, détection software WebGL, export JSON normalisé)
    status: pending
  - id: ci-comparator-workflow
    content: Créer app/perf/compare.mjs (gate Tier 1 bloquant + rapport Tier 2 Markdown), les scripts perf:* dans app/package.json et le workflow .github/workflows/webgl-perf.yml
    status: pending
  - id: baseline-calibration
    content: Exécuter la 1re baseline reproductible sur build prod (Chromium + WebKit), vérifier la stabilité sur 3 runs consécutifs (variance Tier 1 = 0) et figer app/perf/baseline.json
    status: pending
isProject: false
---

# Plan de tests de performance WebGL2 en CI/CD — `/lab`

## Principe directeur : des tests CI/CD non-flaky

En CI/CD (runners partagés, souvent sans GPU matériel / avec fallback SwiftShader), une suite qui ne fait qu'asserter `FPS >= 60` produit des faux positifs constants et finit désactivée. Pour obtenir un dispositif **sérieux et 100 % reproductible**, les métriques sont séparées en **2 niveaux** :

- **Tier 1 — Invariants déterministes (bloquants en CI sur tout runner, même sans GPU matériel)** : ne dépendent pas de la vitesse du runner, varient de 0 d'un run à l'autre sur un scénario scripté, et capturent directement les causes structurelles qui cassent la fluidité au scroll (notamment sur iOS / GPU TBDR).
- **Tier 2 — Métriques temporelles (informatives en CI générique, bloquantes en mode `--strict-timing` sur runner dédié ou Mac local avec GPU matériel)** : frame time `p50 / p95 / p99`, `% frames > 16.67 ms`, temps CPU par étape, temps GPU par passe (`EXT_disjoint_timer_query_webgl2`). Le harness détecte automatiquement `WEBGL_debug_renderer_info` (`isSoftwareWebGL`) pour appliquer la bonne politique de gate.

```mermaid
flowchart LR
  subgraph ciRunner [Pipeline CI/CD - Build Prod next start]
    Build["next build && next start"] --> Chrom["Playwright Chromium + CDP"]
    Build --> WebKit["Playwright WebKit (iPhone 15 Pro DPR 3)"]
  end

  subgraph scenarios [Scenarios deterministes S0-S6 sur /lab?perf=1]
    Chrom --> Run["S0 Cold -> S1 Idle -> S2 Pointer -> S3 Rise -> S4 Scroll Flicks -> S5 URL Bar Resize -> S6 Context Loss"]
    WebKit --> Run
  end

  subgraph gates [Gate de regression perf:compare]
    Run --> Json["Snapshot JSON (Tier 1 + Tier 2 + CDP)"]
    Json --> Tier1["Tier 1 Deterministe (BLOQUANT CI): drawCalls, fboSwitches, pixelsShaded, LayoutCount, followFlips, leaks"]
    Json --> Tier2["Tier 2 Temporel (INFO CI / BLOQUANT GPU reel): p95/p99 rAF, CPU ms, GPU timer queries"]
    Tier1 --> Summary["GitHub Step Summary + Artifact JSON"]
    Tier2 --> Summary
  end
```

---

## Points du contexte WebGL2 `/lab` ciblés par la mesure

Sur `/lab` ([app/app/lab/page.tsx](app/app/lab/page.tsx) -> [app/components/home-lab/HomeLab.tsx](app/components/home-lab/HomeLab.tsx)), tout le rendu passe par le contexte WebGL2 unifié (`GlassCanvas host={true}` dans [app/components/glass/renderer.ts](app/components/glass/renderer.ts)). Les mécanismes mesurés — avec une attention particulière au **scroll sur WebKit / iOS** — sont :

- **Coût GPU TBDR au scroll** : pendant `rise`, `setView` dans [app/components/home-lab/HomeLab.tsx](app/components/home-lab/HomeLab.tsx) re-rend React et passe `sceneDirty = true` dans [app/components/orb/renderer.ts](app/components/orb/renderer.ts), déclenchant raymarch `ORB` + 2 passes `BLUR` + `POST` (`meshLight` + mosaic) + `blitFramebuffer` + `DOWN` 1/4 res + 6 passes `BLUR` Glass (12 draw calls) + `PANEL` (`SCISSOR_TEST` coupé si `halo > 0`). Les compteurs `fboSwitches`, `drawCalls`, `sceneRebuilds`, `blurRebuilds` et `pixelsShadedPerFrame` quantifient exactement cette charge sans dépendre du GPU du runner.
- **Synchronisation scroll / bascule `follow()`** : dans [app/components/glass/renderer.ts](app/components/glass/renderer.ts), `.glass-canvas` (`height: 100lvh` dans [app/components/glass/glass.css](app/components/glass/glass.css)) bascule entre `position: fixed` (`quads.length === 0`) et `position: absolute + translateY(-root.getBoundingClientRect().top)`. On mesure `followFlips`, `scrollToRenderFrameLag` et la stabilité lors d'une variation dynamique de hauteur viewport (`innerHeight` vs `100lvh`).
- **Couplage DOM / forced reflows** : `GlassOrbit` ([app/components/home-lab/GlassOrbit.tsx](app/components/home-lab/GlassOrbit.tsx)) appelle `querySelectorAll("[data-glass]")`, `getBoundingClientRect()`, `elementFromPoint()` et écrit `--orb-merge` inline ; `glass/renderer.ts` relit `getComputedStyle()` et `offsetParent`. Mesuré via CDP `LayoutCount / frame` et `RecalcStyleCount / frame`.
- **Résilience contexte** : `watchContext` (`webglcontextlost`, `webglcontextrestored`, `RELEASE_AFTER`, `RESTORE_WAIT`, `useRetries`) dans [app/components/webgl/context.ts](app/components/webgl/context.ts) et reconstruction `ledPainter` ([app/components/home-lab/ledPanel.ts](app/components/home-lab/ledPanel.ts)).

---

## Chantier 1 — Instrumentation moteur zero-overhead

Créer [app/components/webgl/perf.ts](app/components/webgl/perf.ts), **totalement inactif par défaut** (activé uniquement si `?perf=1` est dans l'URL) : zéro coût en production normale.

- **Compteurs déterministes (Tier 1)** :
  - **Passes GPU** : `drawCalls`, `fboSwitches`, `texUploads`, `sceneRebuilds` (`ORB` + `BLUR` Orb), `blurRebuilds` (`DOWN` + `BLUR` Glass), `visibleQuads`, `unscissoredHaloQuads`, `pixelsShadedPerFrame` (somme `w * h` des passes exécutées).
  - **Scroll & Layout WebKit/iOS** : `reactScrollCommits` (dans [app/components/home-lab/HomeLab.tsx](app/components/home-lab/HomeLab.tsx)), `followFlips` (bascules `fixed <-> absolute` dans `follow()`), `scrollToRenderFrameLag`, `viewportResizesDuringScroll`.
  - **Ressources & Résilience** : `fboReallocs`, `liveFbos`, `liveTextures`, `livePrograms`, `vramBytesEstimate`, `glErrors` (`gl.getError()` en fin de frame), `rafCallbacksPerFrame` (détection de double boucle `rAF`), `contextLostCount`, `contextRestoredCount`, `retryCount`.
- **Timings (Tier 2)** :
  - Ring buffer sur 600 frames (`rAF` delta) -> `fps`, `p50 / p95 / p99 / max`, `% > 16.67 ms`, `% > 33.3 ms`, `maxConsecutiveDrops`, plus `PerformanceObserver` `long-animation-frame` (si supporté).
  - CPU par étape (`performance.now()`) : `orbStep`, `orbAim` (`GlassOrbit`), `glassDomScan`, `glassSubmit`, `ledGrid`, `coldStartToGlassOnMs`, `shaderCompileMs`.
  - Timers GPU asynchrones via `EXT_disjoint_timer_query_webgl2` (pool de requêtes lues 2–3 frames plus tard, sans `gl.finish()`), avec fallback silencieux sur WebKit/SwiftShader.
- **API de pilotage `window.__WEBGL_PERF__`** :
  - `beginScenario(name)`, `endScenario()`, `snapshot()`, `reset()`, `env()` (renderer, vendor, `isSoftwareWebGL`, DPR, viewport).
  - Hooks sur [app/components/webgl/context.ts](app/components/webgl/context.ts) : `loseContext("transient" | "permanent")` pour tester restauration et `useRetries` de manière déterministe.

---

## Chantier 2 — Suite Playwright reproductible (`app/perf/`)

Ajouter `playwright` en `devDependencies` dans [app/package.json](app/package.json) et créer le harness dans `app/perf/`, toujours exécuté contre un **build de production** (`next build && next start`).

- **Garanties de reproductibilité** :
  - Serveur Next lancé en prod sur port dédié, `localStorage` vidé avant chaque scénario, `prefers-reduced-motion: no-preference`, warmup fixe avant chaque capture, trajectoires souris et courbes de scroll purement mathématiques (pas de `Math.random()`, pas de timings dépendant du réseau).
- **Matrice de profils CI** :
  - `chromium-desktop` : Chromium + CDP, `1440x900`, DPR 2, CPU 1x (collecte complète Tier 1 + CDP `LayoutCount`, `RecalcStyleCount`, `JSHeapUsedSize`, `Nodes` + Tier 2).
  - `chromium-mobile-throttled` : Chromium + CDP, `393x852`, DPR 3, `hasTouch: true`, `Emulation.setCPUThrottlingRate(4)`.
  - `webkit-ios-viewport` : **Playwright WebKit**, `393x852`, DPR 3, `hasTouch: true`, `isMobile: true` (valide le comportement du moteur WebKit, le layout mobile `@container (max-width: 767px)`, `ResizeObserver` sans `devicePixelContentBoxSize`, `follow()`, resize barre URL et context loss).
- **7 Scénarios automatisés (`app/perf/scenarios.mjs`)** :
  - **S0 — Cold Start** : navigation froide vers `/lab?perf=1`, attend `.glass-on`, mesure `shaderCompileMs`, `coldStartToGlassOnMs`, `vramBytesEstimate`, `glErrors === 0`.
  - **S1 — Hero Idle (180 frames)** : aucun input. Assert strict : `sceneRebuilds === 0`, `blurRebuilds === 0`, `fboReallocs === 0`, `followFlips === 0`.
  - **S2 — Hero Pointer Sweep** (`chromium-desktop`) : trajectoire Lissajous déterministe sur l'orbe et les 3 lignes d'intro (`heat` + `texImage2D` + `SignalHero` dissolve).
  - **S3 — Scroll Transition "Rise" continu** : scroll piloté par courbe déterministe `0 -> 1.3 * innerHeight -> 0` (aller + retour pour déclencher `meshLightScroll`/`ebb`). Mesure `reactScrollCommits`, `sceneRebuilds`, `blurRebuilds`, `fboSwitches`, `pixelsShadedPerFrame`, `LayoutCount / frame`.
  - **S4 — Scroll Flicks & Seuil `follow()` (focus iOS/WebKit)** : rafales de scroll rapides avec allers-retours répétés autour du seuil d'entrée de la 1re carte `[data-glass]` (`quads: 0 -> 1 -> 0`) + rebond en haut de page. Mesure `followFlips`, `scrollToRenderFrameLag`, `fboSwitches`, `unscissoredHaloQuads`, `LayoutCount / frame`.
  - **S5 — Dynamic Viewport / URL Bar Resize pendant Scroll (focus iOS/WebKit)** : pendant un scroll actif, variation programmée de la hauteur viewport (`852px -> 740px -> 852px` en 6 étapes) simulant la barre d'adresse Safari. Mesure `fboReallocs`, pics de travail GPU, stabilité `liveFbos` / `liveTextures`.
  - **S6 — Context Loss, Tab Backgrounding & Recovery** : (a) simulation `visibilitychange` hidden/visible, (b) `loseContext("transient")` -> vérifie retrait puis retour `.glass-on`, (c) `loseContext("permanent")` -> vérifie recréation via `useRetries`. Assert strict : `glErrors === 0`, `consoleErrors === 0`, `rafCallbacksPerFrame === 1`, `liveFbos`/`liveTextures` stables (0 fuite).

---

## Chantier 3 — Comparateur, budgets et workflow CI/CD

- **Scripts dans [app/package.json](app/package.json)** :
  - `perf:ci` : build prod + exécute `chromium-desktop`, `chromium-mobile-throttled`, `webkit-ios-viewport` -> écrit `app/perf/results/latest.json` et lance `perf:compare --mode=ci`.
  - `perf:local` : exécute 3 runs médians sur GPU matériel local et lance `perf:compare --mode=strict` (Tier 1 + Tier 2 bloquants).
  - `perf:baseline` : génère/met à jour `app/perf/baseline.json` (médiane de 3 runs) à commiter dans le repo.
  - `perf:compare` : compare un rapport à `app/perf/baseline.json`, génère un tableau résumé (console + Markdown pour GitHub Step Summary) et retourne un exit code non-nul en cas de violation.
- **Budgets & règles de gate (`app/perf/budgets.json`)** :
  - **Tier 1 (bloquant en CI sur tous les profils)** :
    - `glErrors === 0`, `consoleErrors === 0`, `rafCallbacksPerFrame <= 1`.
    - S1 Idle : `sceneRebuilds === 0`, `blurRebuilds === 0`, `fboReallocs === 0`.
    - Fuites ressources (fin S5 et S6 vs S0) : delta `liveFbos === 0`, delta `liveTextures === 0`, delta `livePrograms === 0`.
    - Régression maximale tolérée vs `baseline.json` sur S2–S5 : `+0%` sur `fboSwitches/frame`, `drawCalls/frame`, `followFlips`, `fboReallocs` ; `+5%` max sur `pixelsShadedPerFrame`, `LayoutCount/frame`, `RecalcStyleCount/frame`, `reactScrollCommits`.
  - **Tier 2 (bloquant en `perf:local` / GPU matériel ; informatif en CI software WebGL)** :
    - `p95 <= 16.67 ms` (desktop), `0` frame `> 33.3 ms` sur S3/S4, régression max `+15%` sur `p95`, `cpuMs`, `gpuMs` vs baseline locale.
- **Workflow GitHub Actions ([.github/workflows/webgl-perf.yml](.github/workflows/webgl-perf.yml))** :
  - Déclenché sur `pull_request` (quand `app/components/orb/**`, `app/components/glass/**`, `app/components/webgl/**`, `app/components/home-lab/**`, `app/app/lab/**` ou `app/perf/**` changent) et `workflow_dispatch`.
  - Installe Node 24, cache Playwright (`chromium` + `webkit`), lance `npm --prefix app run perf:ci`, publie le diff Tier 1 / Tier 2 dans `$GITHUB_STEP_SUMMARY` et uploade le JSON complet en artifact.

---

## Hors scope immédiat (phase 2 optionnelle)

- HUD visuel mobile `/lab?perf=1` et protocole de capture manuelle sur iPhone physique (le contrat `window.__WEBGL_PERF__` et le format JSON de `perf:compare` sont conçus dès la phase 1 pour pouvoir y brancher des captures iPhone plus tard sans refonte).
