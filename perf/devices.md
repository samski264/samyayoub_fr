# Matériel de référence

Seul le matériel réel valide les budgets de son profil (partie 1 du plan). Ce fichier sert de journal : chaque passage sur un appareil y laisse une ligne, pour savoir ensuite à quoi se compare une mesure.

Ordre prévu :

1. l'iPhone concerné par le défaut de scroll ;
2. l'iPhone le moins puissant pris en charge ;
3. une tablette hybride, au doigt puis à la souris ou au trackpad, sans recharger ;
4. un ordinateur.

## Appareils

Une ligne par appareil. Le **dossier** est celui des résultats, à la place du projet du banc : `perf/results/<label>/<dossier>/…`.

| Dossier | Appareil | Profil | Écran (px CSS × DPR) | Fréquence | Navigateur et version | OS |
|---|---|---|---|---|---|---|
| | | | | | | |

## Passages

Une ligne par passage. Écrire « non vérifié » quand une mesure manque ou n'a pas pu être faite.

| Date | Dossier | Build (commit) | Parcours / étape | Inspecteur | Mode énergie | Charge et température | Condition Xcode | Fichiers | Remarques |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

Colonnes :

- **Build** : le commit servi, `-dirty` en cas de modifications non commitées, comme le label du banc.
- **Inspecteur** : branché ou non. La référence se mesure sans.
- **Mode énergie** : mode économie d'énergie actif ou non, luminosité, appareil branché ou sur batterie.
- **Charge et température** : niveau de batterie, appareil froid ou chaud après d'autres passages.
- **Condition Xcode** : aucune, ou la seule condition active (voir [ios.md](ios.md#essais-sous-contrainte-hors-référence)).
- **Fichiers** : traces (`__perf.export()`), exports Timelines, vidéos.
