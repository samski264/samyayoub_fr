# Diagnostic du scroll sur Safari iOS

Cette page couvre la partie 3 du plan : le premier diagnostic, sur l'iPhone réel. **La cadence et l'alignement se mesurent séparément** : une page peut défiler régulièrement avec un effet en retard. Le banc ([README.md](README.md)) ne remplace pas cette étape. Son WebKit tourne sur le Mac, sans doigt ni barre Safari. Son projet `safari-mobile` rejoue les parcours au doigt dans le vrai Safari, mais sur le simulateur, avec le GPU du Mac.

## Préparer

1. Faire le build de production et le servir sur le réseau local. `next start` écoute sur toutes les interfaces par défaut :

   ```bash
   npm run build
   npm run start -- -p 3100
   ipconfig getifaddr en0        # l'adresse du Mac sur le Wi-Fi
   ```

2. Sur l'iPhone, sur le même réseau, ouvrir `http://<adresse-du-mac>:3100/`.
3. Consigner l'appareil et les conditions dans [devices.md](devices.md) : modèle, iOS, fréquence, mode économie d'énergie, charge, build.
4. Fermer les autres applications. Ne pas mesurer pendant une charge rapide ni avec un appareil chaud.

## 1. Référence sans inspecteur

L'iPhone n'est pas branché à l'inspecteur, et l'adresse est `/` sans `?perf=1`.

1. Rejouer au doigt le parcours de scroll du banc (`scenarios/03-scroll.spec.ts`) :
   - **descente** : du hero jusqu'à la carte `standard +`, en environ 3 s ;
   - **seuil** : franchir trois fois, dans les deux sens, le moment où la carte entre par le bas de l'écran ;
   - **accélération** : lancer de plus en plus vite jusqu'à `Immatis`, puis freiner du doigt ;
   - **remontée** : revenir en haut.
2. Faire le parcours deux fois :
   - **avec la barre Safari en mouvement** : partir du haut, barre déployée. Le premier geste vers le bas la réduit, et tout geste vers le haut la rouvre ;
   - **sans mouvement de la barre** : la réduire d'abord, puis ne faire que des gestes vers le bas. Faire ensuite la remontée à part.
3. Noter le geste qui déclenche le défaut, et sur quelle carte. Regarder **la marge entre le verre et l'image de la carte**, pas l'inertie de l'orbe, qui est voulue.

## 2. Brancher Web Inspector

Référence : [Enabling Web Inspector](https://webkit.org/web-inspector/enabling-web-inspector/).

1. Sur l'iPhone : Réglages → Apps → Safari → Avancé → Inspecteur web.
2. Sur le Mac : Safari → Réglages → Avancés → « Afficher les fonctionnalités pour les développeurs web ».
3. Brancher l'iPhone en USB, ouvrir `/?perf=1` sur l'iPhone, puis choisir Développement → *iPhone* → la page `/` dans Safari sur le Mac.

L'inspecteur branché ralentit la page. Les temps relevés ici servent à comparer des passages entre eux, pas à remplacer la référence de l'étape 1.

## 3. Enregistrer le geste dans Timelines

Référence : [Timelines Tab](https://webkit.org/web-inspector/timelines-tab/).

1. Dans Timelines, activer les instruments Frames (images), JavaScript & Events, Layout & Rendering et CPU.
2. Dans la console, poser une marque visible à la fois dans Timelines et dans la trace interne :

   ```js
   __perf.reset(); __perf.mark("descente"); console.timeStamp("descente")
   ```

3. Lancer l'enregistrement, faire **un seul** geste sur l'iPhone, puis arrêter.
4. Dans la vue Frames, repérer les images longues. Ouvrir ensuite JavaScript & Events, Layout & Rendering et CPU sur ces images.
5. Exporter l'enregistrement (bouton d'export de Timelines). Le ranger à côté des traces (voir plus bas) : `report.mts` ignore les JSON qui ne viennent pas du banc.

Faire les captures d'écran et le profilage mémoire dans des passages séparés : ils faussent les temps.

## 4. Corréler avec la trace interne

Avec `?perf=1`, la page garde une trace en mémoire, sans journal par image (voir [README.md](README.md#instrumentation-perf1)). Elle suit le même échantillon de bout en bout :

- `read()` dans `components/webgl/RisingScene.tsx` enregistre chaque lecture du scroll (`scrolls`) ;
- `render()` dans `components/webgl/context/renderer.ts` enregistre, à chaque image, le `meshLightScroll` dessiné (`light`). Il y ajoute `follow()` (`follow`), l'écart entre les boîtes DOM et les rectangles soumis au dessin en px CSS (`align`), `scrollY`, `innerHeight` (`vh`) et `visualViewport.height` (`vvh`).

Après le geste, copier la trace depuis la console de l'inspecteur :

```js
copy(JSON.stringify(__perf.export()))
```

L'enregistrer sur le Mac en la rangeant comme une étape du banc. Le dossier de l'appareil prend la place du projet :

```bash
mkdir -p perf/results/<label>/iphone-<modèle>/scroll/descente
pbpaste > perf/results/<label>/iphone-<modèle>/scroll/descente/1.json
npm run perf:report -- perf/results/<label>
```

Le rapport en tire `frames.align.*`, `sync.*` (de la lecture du scroll à la première image qui dessine la lumière correspondante), `scroll.*` (les positions de scroll reçues pendant que la page bouge), `frames.cpu.*` et `frames.gpu.*`. Ces dernières valent « indisponible » si Safari n'expose pas de minuteur GPU. La cadence se lit dans la vue Frames de Timelines.

Pour regarder une image précise, depuis la console :

```js
const { frames, scrolls } = __perf.export();
frames.toSorted((a, b) => b.align - a.align).slice(0, 5)   // les pires écarts DOM/verre
frames.filter((f) => f.vvh !== frames[0].vvh)             // les images pendant un mouvement de la barre
```

Comment lire le résultat :

- **La soumission tarde** (`sync` au-delà d'une image, ou `align` grand) : examiner la chaîne scroll → React → rendu. Commencer par l'écart entre une lecture (`scrolls[i].t`) et l'image qui dessine sa valeur (`frames[j].light`).
- **Le fond saccade pendant le scroll** (`scroll.gap` bien au-delà d'une image, `scroll.stale` loin de 0) : Safari ne donne plus la position de la page à chaque image. Le canvas glisse alors avec la page, puis revient d'un coup, de `scroll.jump` px. `align` ne le voit pas : il est mesuré au moment du dessin. Sur le simulateur, cela arrive pendant que la barre Safari se replie ou se déplie (`vh` change d'une image à l'autre), pas pendant l'élan seul. À confirmer sur l'iPhone avec les deux passages de l'étape 1, avec et sans mouvement de la barre.
- **La soumission est à jour mais le verre saute à l'écran** (`sync` d'environ une image, `align` proche de 0) : le retard vient de la composition du canvas ou de la barre Safari. Comparer `follow`, `vh` et `vvh` d'une image à l'autre pendant le saut.

## 5. Vidéo, en dernier recours

Si un décalage visible reste inexpliqué :

1. Filmer l'écran de face, à 120 ou 240 i/s, **sans inspecteur**.
2. Calibrer avec une largeur connue en px CSS. Par exemple, celle d'une carte, mesurée avant dans la console : `document.querySelector('[data-project-variant="full"]').getBoundingClientRect().width`.
3. Soustraire la marge au repos, puis relever l'écart absolu (p95, maximum) et sa durée.

La trace JS mesure ce qui est soumis au GPU, pas l'image affichée. Le rapport doit distinguer l'écart interne de l'écart filmé, sans déduire l'un de l'autre.

## Essais sous contrainte, hors référence

L'iPhone reste branché au Mac. Dans Xcode, ouvrir Window → Devices and Simulators → l'iPhone → Device Conditions. Changer **une seule condition à la fois**, selon les options disponibles :

- `GPU Performance State` pour le rendu ;
- `Thermal State` pour la réaction à un état thermique signalé ;
- `Network Link Conditioner` pour le chargement à froid.

Noter le réglage dans [devices.md](devices.md). Rejouer le parcours, désactiver la condition, puis refaire un passage normal. Ces essais ne reproduisent pas un autre modèle d'iPhone.

## Simulateur iOS

Le banc rejoue ses parcours dans le Safari du simulateur, au doigt : voir [Safari sur le simulateur iOS](README.md#safari-sur-le-simulateur-ios).

```bash
PERF_SIMULATOR="iPhone 17" npm run perf -- scroll
npm run perf:report -- perf/results/<label>
```

À la main, le simulateur sert aussi à vérifier le rendu, la rotation (⌘← et ⌘→) et la barre Safari sur plusieurs formats et versions d'iOS. Il atteint `http://localhost:3100/` directement. Web Inspector s'y branche par Développement → *Simulator*.

Le simulateur utilise le matériel du Mac : **ses temps ne qualifient aucun modèle d'iPhone**. Ce qu'il montre du comportement de Safari (positions de scroll perdues, barre) reste à confirmer sur l'iPhone réel.
