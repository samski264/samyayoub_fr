---
name: "Performances WebGL et garanties du design system"
overview: "Partager les parcours de test entre mobile, tablette et bureau, puis garantir le rendu et les performances du DS par profil. Premier diagnostic : scroll/WebGL avec Safari Web Inspector sur iPhone réel."
todos:
  - id: mesures
    content: "Instrumenter le rendu et automatiser les parcours communs, y compris les changements de largeur sans rechargement."
    status: pending
  - id: reference
    content: "Établir les références par profil, diagnostiquer le scroll sur iPhone avec Web Inspector et tester les contraintes Xcode séparément."
    status: pending
  - id: optimisation
    content: "Isoler les coûts par composant et valider chaque optimisation par comparaison avant/après."
    status: pending
  - id: garanties
    content: "Versionner les contrats du DS, activer les contrôles fiables en CI et qualifier les versions sur appareils réels."
    status: pending
isProject: false
---

# Protocole de performance — du moteur WebGL au design system

**Objectif :** savoir quel composant ralentit une scène, prouver le gain d’une modification et empêcher qu’une évolution du DS dégrade la fluidité, le rendu ou les interactions. Commencer par `/lab` sur Safari iOS, puis appliquer le même contrat à chaque composant partagé et à ses usages réels.

## 1. Construire un banc de test reproductible

- **Build de production** (`npm run build`, puis `npm start`). Fixer les contenus, réglages, tailles d’écran, DPR, cache et profil réseau. Distinguer chargement à froid et parcours après préchauffage.
- **Playwright sur Chromium et WebKit** : définir chaque parcours une fois. Partager les étapes et les résultats attendus ; adapter les gestes et les budgets au profil. Séparer les captures à positions fixes des mesures en mouvement.
- **Simulateur iOS de Xcode** : rejouer les cas sensibles dans Safari sur plusieurs formats et versions d’iOS disponibles. Vérifier le rendu, la rotation et la barre Safari. Le simulateur utilise le matériel du Mac : ses temps ne qualifient pas un modèle d’iPhone.
- **Matériel de référence** : commencer par l’iPhone concerné, puis tester l’iPhone le moins puissant pris en charge, une tablette hybride et un ordinateur. Consigner appareil, OS, navigateur, fréquence, mode énergie et build. Seul le matériel réel valide les budgets de son profil.
- **Instrumentation optionnelle** (`?perf=1`, à créer) : compléter `Context.onStats` par une trace horodatée en mémoire, exportée en JSON après chaque scénario. Vérifier son surcoût avec/sans instrumentation. Aucun journal par image ni lecture GPU bloquante.

### Profils du parcours commun

- **Mobile** (ex. 393 × 852) : tactile, inertie, freinage, rotation et barre Safari.
- **Tablette hybride** (ex. 820 × 1180) : portrait et paysage. Sur appareil compatible, alterner doigt et souris ou trackpad sans recharger ; vérifier qu’aucun survol ne reste bloqué et qu’un geste ne déclenche pas deux actions.
- **Bureau** (ex. 1440 × 900) : souris, survol, molette, trackpad et redimensionnement. Tester les écrans haute densité séparément.

## 2. Mesurer les mêmes parcours à chaque version

1. **Chargement à froid** — ouvrir `/lab` sans cache. Mesurer les octets JS et médias, le LCP, les décalages de mise en page (CLS), la compilation des shaders et le délai jusqu’au premier rendu WebGL complet.
2. **Hero et repos** — observer l’animation, laisser la page intacte 12 s, puis interagir. Compter les rendus après le seuil d’inactivité de 10 s et mesurer le réveil. Répéter sur les cartes.
3. **Scroll et synchronisation** — descendre du hero à `standard +` en 3 s, franchir trois fois son seuil d’entrée dans les deux sens, accélérer jusqu’à `Immatis`, freiner puis remonter. Sur iPhone, répéter au doigt avec et sans mouvement de la barre Safari.
4. **Composants en charge** — comparer une carte isolée, plusieurs cartes visibles puis la page complète. Sur ordinateur, survoler l’orbe, les cartes, les aperçus et les boutons LED. Sur mobile, tester le toucher et la rotation. Mesurer le délai interaction → retour visuel.
5. **Navigation et endurance** — faire dix allers-retours entre `/lab` et les fiches `standard-plus` et `immatis`. Comparer au même état les contextes, textures, buffers, calques et boucles actifs. Vérifier l’absence de croissance après préchauffage.
6. **Dégradation et reprise** — tester sans WebGL2, avec perte/restauration du contexte, après plus de 60 s en arrière-plan et avec réduction des animations. Vérifier la lisibilité, les actions, le rendu CSS de secours et la reprise sans doublon.
7. **Transitions sans rechargement** — sur `/lab`, avec une carte visible, automatiser trois cycles de largeur `1440 → 820 → 393 → 820 → 1440` px CSS, à DPR constant. Contrôler aussi les deux côtés des seuils `767/768` et `1023/1024` sur le conteneur des cartes. À chaque étape, vérifier l’alignement DOM/WebGL, la taille du canvas et les interactions. Au retour à la taille initiale, vérifier que les ressources et boucles actives n’augmentent pas. Ce test de mise en page ne simule ni le tactile ni la puissance d’un mobile.

Pour chaque parcours animé, relever les intervalles `requestAnimationFrame` (p50, p95, p99), les pauses consécutives, le temps CPU par étape, les recalculs de mise en page, les passes WebGL et les réallocations. Mesurer le temps GPU si disponible ; sinon noter « indisponible ». Les appels de dessin indiquent le travail demandé, pas sa durée.

## 3. Premier diagnostic : scroll sur Safari iOS

**Mesurer séparément la cadence et l’alignement.** Une page peut défiler régulièrement avec un effet en retard.

1. **Référence sans inspecteur** : sur l’iPhone réel, rejouer le parcours de scroll. Repérer le geste qui déclenche le défaut et observer la marge entre le verre et l’image de la carte, pas l’inertie volontaire de l’orbe.
2. **Outil principal : [Safari Web Inspector](https://webkit.org/web-inspector/enabling-web-inspector/)**. Sur iPhone, activer Réglages → Apps → Safari → Avancé → Inspecteur web. Sur Mac, activer les fonctionnalités pour développeurs dans Safari → Réglages → Avancés. Brancher l’iPhone en USB, ouvrir `/lab` sur l’iPhone et choisir Développement → iPhone → page `/lab` sur le Mac.
3. **Enregistrer le geste** dans [Timelines](https://webkit.org/web-inspector/timelines-tab/). Dans la vue Frames, repérer les images longues, puis examiner JavaScript & Events, Layout & Rendering et CPU. Exporter la trace. Réserver les captures et le profilage mémoire à des passages séparés.
4. **Corréler avec la trace interne** : suivre le même échantillon de `read()` dans `RisingScene.tsx` jusqu’à `meshLightScroll` dans `context/renderer.ts`. Comparer positions DOM et rectangles soumis au dessin en px CSS. Relever `follow()`, `innerHeight` et `visualViewport.height`. Si la soumission tarde, examiner scroll → React → rendu. Si elle est à jour mais que le verre saute, examiner la composition du canvas et la barre Safari.
5. **Vidéo en dernier recours** : si un décalage visible reste inexpliqué, filmer de face à 120 ou 240 i/s, sans inspecteur. Calibrer avec la largeur affichée en px CSS, soustraire la marge au repos et relever l’écart absolu (p95, maximum) et sa durée. La trace JS mesure la soumission, pas l’image affichée.

### Essais sous contrainte, hors référence

Sur l’iPhone connecté, rejouer le même parcours en changeant **une seule condition Xcode à la fois**, selon les options disponibles : `GPU Performance State` pour le rendu, `Thermal State` pour la réaction à un état thermique signalé, `Network Link Conditioner` pour le chargement à froid. Noter le réglage, le désactiver puis refaire un passage normal. Ces essais ne reproduisent pas un autre modèle d’iPhone.

## 4. Optimiser et prouver le gain

1. **Établir la référence** : cinq passages par scénario et profil. Calculer les métriques par passage, puis leur médiane et leur écart interquartile. Conserver les traces brutes. Ne pas mélanger navigateurs, appareils, cache froid et cache chaud.
2. **Isoler un coût à la fois** : rejouer le pire passage en désactivant séparément l’orbite (`GlassOrbit`), les passes de flou, les LED, les aperçus ou en réduisant la résolution interne. Comparer avec le rendu complet et identifier le poste dominant. Ces variantes servent au diagnostic, pas à valider le résultat.
3. **Comparer** : choisir la métrique cible avant le test. Alterner référence et candidat sur le même appareil, cinq paires, effets rétablis. Retenir le gain si la médiane des gains dépasse l’écart interquartile de référence et si au moins quatre paires progressent. Rejeter toute régression confirmée du rendu ou des autres parcours. En cas de doute, augmenter le nombre de passages.

## 5. Transformer les mesures en garanties du DS

Chaque composant a un contrat versionné : **variantes et états couverts, profils pris en charge, rendu attendu, budget isolé et budget en composition, comportement de secours**. Commencer par `Card` (`hero`, `full`, `medium`, `header`), le verre, `SignalButton`, les labels et la scène WebGL. Étendre ensuite à tout composant du DS.

- **Exemple `Card`** : dans une scène de test identique, comparer 0, 1 puis 4 cartes montées à nombre de cartes visibles connu. Relever le surcoût CPU, les passes de flou, les ressources et les rendus au repos. Vérifier ensuite la grille de `/lab` et la variante `header` sur les fiches. Un bon résultat isolé ne suffit pas à valider la page.
- **Identité visuelle** : contrôler les tokens de `components/designSystem.ts`, les dimensions, espacements et états interactifs. Comparer les captures à des références approuvées par profil, à animation figée et aux points de rupture. Vérifier la synchronisation en mouvement séparément.
- **Budgets par profil** : versionner les seuils de cadence, chargement, mémoire et interaction par composant, scénario et profil matériel. Exemple à calibrer pour une cible de 60 Hz : intervalle p95 ≤ 20 ms en mouvement et moins de 1 % d’intervalles > 33,3 ms. Ne pas appliquer ce seuil aux autres cadences sans validation.
- **Alignement** : viser un écart DOM/dessin soumis ≤ 2 px CSS au p95 et aucun décalage visible persistant à l’arrêt. Distinguer dans le rapport l’écart interne et l’écart filmé ; ne pas déduire le second du premier.
- **À chaque PR** : exécuter les parcours communs sur les trois formats et le cycle responsive. Bloquer les violations reproductibles (rendu approuvé, comportement, ressources non libérées, rendu continu au repos). Publier les écarts temporels sans bloquer sur les FPS d’un serveur partagé.
- **Avant livraison** : vérifier les budgets sur matériel réel sans inspecteur, notamment le scroll natif sur iPhone et le changement de mode de saisie sur tablette. Un test requis absent ou non mesurable reste « non vérifié ». Toute modification de budget ou de référence visuelle exige une validation explicite.

**Livrable par version** : rapport par composant, scénario et profil avec référence, mesure, budget, écart, verdict et lien vers la trace ou la capture. Un composant n’est garanti que pour les profils et usages effectivement validés.
